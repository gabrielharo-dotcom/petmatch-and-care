import { createHmac, randomUUID, timingSafeEqual } from "node:crypto"

import { requireSession } from "./auth.js"

import { changeState, pool, transaction } from "./store.js"

import { problem, validateState } from "./validation.js"

import { changeOrderStatus } from "../src/data/commerce.js"

const origin = process.env.APP_ORIGIN

const merchant = process.env.MP_CLINIC_ID

const configured = process.env.MP_MERCHANTS_JSON
  ? JSON.parse(process.env.MP_MERCHANTS_JSON)
  : {}

function credentials(clinicId) {
  if (Object.hasOwn(configured, clinicId)) return configured[clinicId]

  if (clinicId === merchant)
    return {
      accessToken: process.env.MP_ACCESS_TOKEN,
      webhookSecret: process.env.MP_WEBHOOK_SECRET,
    }

  return null
}

export function paymentsEnabled(clinicId) {
  const entry = credentials(clinicId)

  return Boolean(
    process.env.PAYMENTS_MODE === "mercadopago" &&
      entry?.accessToken &&
      entry?.webhookSecret &&
      origin?.startsWith("https://"),
  )
}

async function mercadoPago(
  clinicId,
  path,
  { method = "GET", data, idempotencyKey } = {},
) {
  const headers = {
    Authorization: "Bearer " + credentials(clinicId).accessToken,
    Accept: "application/json",
  }

  if (data) headers["Content-Type"] = "application/json"

  if (idempotencyKey) headers["X-Idempotency-Key"] = idempotencyKey

  let response

  try {
    response = await fetch("https://api.mercadopago.com" + path, {
      method,
      headers,
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(7000),
    })
  } catch {
    throw Object.assign(
      Error("Mercado Pago no respondió. Inténtalo nuevamente."),
      { status: 503 },
    )
  }

  if (!response.ok)
    throw Object.assign(Error("Mercado Pago no pudo completar la solicitud."), {
      status: 503,
    })

  return response.json()
}

export function validSignature(
  signature,
  requestId,
  id,
  secret,
  now = Date.now(),
) {
  if (!id || !requestId || !signature || !secret) return false

  const parts = Object.fromEntries(
    signature.split(",").map((part) => part.trim().split("=", 2)),
  )

  if (
    !/^\d{10,13}$/.test(parts.ts || "") ||
    !/^[\da-f]{64}$/i.test(parts.v1 || "")
  )
    return false

  const time = Number(parts.ts) * (parts.ts.length === 10 ? 1000 : 1)

  if (Math.abs(now - time) > 600000) return false

  const manifest = `id:${id.toLowerCase()};request-id:${requestId};ts:${parts.ts};`

  const expected = createHmac("sha256", secret).update(manifest).digest()

  return timingSafeEqual(expected, Buffer.from(parts.v1, "hex"))
}

export async function validatePaymentCancellation(
  db,
  clinicId,
  previous,
  next,
) {
  const ids = previous.orders
    .filter(
      (order) =>
        order.status === "Pendiente de pago" &&
        next.orders?.find((current) => current.id === order.id)?.status ===
          "Cancelado",
    )
    .map((order) => order.id)

  if (!ids.length) return

  const { rows } = await db.query(
    "SELECT id,expires_at,approved_at FROM payment_intents WHERE clinic_id=$1 AND order_id=ANY($2::text[])",
    [clinicId, ids],
  )

  for (const intent of rows) {
    if (
      !paymentsEnabled(clinicId) ||
      intent.approved_at ||
      Date.now() < new Date(intent.expires_at).getTime() + 2 * 3600000
    )
      throw problem(
        409,
        "El cobro sigue en revisión. Espera a que se concilie antes de cancelar este pedido.",
      )

    const query = new URLSearchParams({
      external_reference: intent.id,
      sort: "date_created",
      criteria: "desc",

      range: "date_created",
      begin_date: "NOW-30DAYS",
      end_date: "NOW",
      limit: "50",
    })

    const provider = await mercadoPago(clinicId, "/v1/payments/search?" + query)

    const total = provider.paging?.total

    if (
      !Array.isArray(provider.results) ||
      !Number.isInteger(total) ||
      total !== provider.results.length ||
      provider.results.some(
        (payment) => !["rejected", "cancelled"].includes(payment.status),
      )
    )
      throw problem(
        409,
        "Mercado Pago aún tiene una operación que requiere revisión.",
      )
  }
}

export function paymentRoutes(app) {
  app.post(
    "/api/payments/checkout/:order",
    requireSession,
    async (req, res) => {
      const user = req.user

      if (!paymentsEnabled(user.id))
        throw problem(
          404,
          "El pago en línea no está habilitado para esta clínica.",
        )

      if (!["Administrador", "Recepción", "Propietario"].includes(user.role))
        throw problem(403, "Tu rol no permite iniciar cobros.")

      const intent = await transaction(async (db) => {
        await db.query(
          "SELECT revision FROM clinic_state WHERE clinic_id=$1 FOR UPDATE",
          [user.id],
        )

        const {
          rows: [row],
        } = await db.query(
          "SELECT record FROM orders WHERE clinic_id=$1 AND id=$2",
          [user.id, req.params.order],
        )

        const order = row?.record

        if (
          !order ||
          (user.role === "Propietario" && order.ownerAccountId !== user.userId)
        )
          throw problem(404, "Pedido no disponible.")

        if (order.status !== "Pendiente de pago" || !order.stockReserved)
          throw problem(409, "El pedido ya no está pendiente de pago.")

        const cents = Math.round(order.total * 100)

        if (!Number.isSafeInteger(cents) || cents < 1)
          throw problem(422, "El monto no es válido.")

        const {
          rows: [existing],
        } = await db.query(
          "SELECT * FROM payment_intents WHERE clinic_id=$1 AND order_id=$2",
          [user.id, order.id],
        )

        if (existing) return existing

        const {
          rows: [created],
        } = await db.query(
          "INSERT INTO payment_intents(id,clinic_id,order_id,amount_cents,expires_at) VALUES($1,$2,$3,$4,now()+interval '30 minutes') RETURNING *",

          [randomUUID(), user.id, order.id, cents],
        )

        return created
      })

      if (new Date(intent.expires_at) <= new Date())
        throw problem(
          409,
          "La sesión de pago venció. Solicita a la clínica verificar el pedido.",
        )

      const url = await transaction(async (db) => {
        const {
          rows: [locked],
        } = await db.query(
          "SELECT * FROM payment_intents WHERE id=$1 FOR UPDATE",
          [intent.id],
        )

        if (locked.checkout_url) return locked.checkout_url

        const redirect =
          origin.replace(/\/$/, "") +
          "/#/panel/" +
          (user.role === "Propietario" ? "propietario" : "pedidos")

        const created = await mercadoPago(user.id, "/checkout/preferences", {
          method: "POST",
          idempotencyKey: locked.id,
          data: {
            items: [
              {
                id: locked.order_id,
                title: "Pedido PetMatch & Care",
                quantity: 1,
                currency_id: "PEN",
                unit_price: Number(locked.amount_cents) / 100,
              },
            ],

            external_reference: locked.id,
            notification_url:
              origin.replace(/\/$/, "") +
              "/api/payments/webhook/" +
              encodeURIComponent(user.id),

            expires: true,

            expiration_date_from: new Date(Date.now() - 60000).toISOString(),

            expiration_date_to: new Date(locked.expires_at).toISOString(),

            date_of_expiration: new Date(locked.expires_at).toISOString(),

            back_urls: {
              success: redirect,
              pending: redirect,
              failure: redirect,
            },
          },
        })

        if (
          typeof created.id !== "string" ||
          !/^https:\/\/(?:[a-z0-9-]+\.)*mercadopago\.com(?:\.pe)?\//i.test(
            created.init_point || "",
          )
        )
          throw Error("Respuesta de pago inválida.")

        await db.query(
          "UPDATE payment_intents SET checkout_url=$1,reference=$2 WHERE id=$3",
          [created.init_point, created.id, locked.id],
        )

        return created.init_point
      })

      res.json({ url })
    },
  )

  app.post(
    ["/api/payments/webhook", "/api/payments/webhook/:clinic"],
    async (req, res) => {
      const clinic = req.params.clinic || merchant

      if (!paymentsEnabled(clinic))
        throw problem(404, "Integración no habilitada.")

      const id = req.query["data.id"]

      const bodyId = req.body?.data?.id

      if (
        typeof id !== "string" ||
        !/^\d{1,40}$/.test(id) ||
        (bodyId !== undefined && String(bodyId) !== id) ||
        !validSignature(
          req.get("x-signature"),
          req.get("x-request-id"),
          id,
          credentials(clinic).webhookSecret,
        )
      )
        throw problem(401, "Notificación sin firma válida.")

      if (req.body?.type !== "payment" && req.query.type !== "payment")
        return res.sendStatus(204)

      const payment = await mercadoPago(clinic, "/v1/payments/" + id)

      if (
        String(payment.id) !== id ||
        payment.status !== "approved" ||
        payment.currency_id !== "PEN" ||
        typeof payment.external_reference !== "string" ||
        !(payment.transaction_amount > 0)
      )
        return res.sendStatus(204)

      const {
        rows: [intent],
      } = await pool.query(
        "SELECT * FROM payment_intents WHERE id=$1 AND clinic_id=$2",
        [payment.external_reference, clinic],
      )

      if (!intent) return res.sendStatus(204)

      if (
        Math.round(payment.transaction_amount * 100) !==
        Number(intent.amount_cents)
      )
        throw problem(422, "El monto confirmado no coincide con el pedido.")

      await changeState(clinic, {
        validate: validateState,

        async transform(data, db) {
          const {
            rows: [current],
          } = await db.query(
            "SELECT approved_at FROM payment_intents WHERE id=$1 FOR UPDATE",
            [intent.id],
          )

          if (current.approved_at) return data

          const order = data.orders.find((item) => item.id === intent.order_id)

          if (order?.status !== "Pendiente de pago" || !order.stockReserved)
            throw problem(409, "El pedido aprobado requiere revisión.")

          const result = changeOrderStatus(
            data,
            order.id,
            "Pagado",
            "Mercado Pago · " + id,
          )

          await db.query(
            "UPDATE payment_intents SET approved_at=now() WHERE id=$1",
            [intent.id],
          )

          return result
        },
      })

      res.sendStatus(204)
    },
  )
}
