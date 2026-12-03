import assert from "node:assert/strict"

import { createHmac, randomUUID, scryptSync } from "node:crypto"

const clinic = "pay-check-" + randomUUID().slice(0, 9)

const password = randomUUID()

const email = clinic + "@example.test"

const webhookSecret = randomUUID()

const merchantToken = randomUUID()

const origin = "http://127.0.0.1:3003"

process.env.BACKEND_PORT = "3003"

process.env.ENABLE_DEMO = "false"

process.env.APP_ORIGIN = "https://petmatch.example.test"

process.env.PAYMENTS_MODE = "mercadopago"

process.env.MP_CLINIC_ID = clinic

process.env.MP_ACCESS_TOKEN = merchantToken

process.env.MP_WEBHOOK_SECRET = webhookSecret

const http = globalThis.fetch

let preferences = 0

let approved = false

let amount = 0

let reference

globalThis.fetch = async (url, options) => {
  const target = new URL(url)

  assert.equal(target.host, "api.mercadopago.com")

  assert.equal(options.headers.Authorization, "Bearer " + merchantToken)

  if (target.pathname === "/checkout/preferences") {
    const data = JSON.parse(options.body)

    reference = data.external_reference

    amount = data.items[0].unit_price

    assert.equal(data.items[0].currency_id, "PEN")

    assert(data.notification_url.endsWith("/" + clinic))

    preferences++

    return Response.json({
      id: "preference-1",
      init_point: "https://www.mercadopago.com.pe/checkout/v1/redirect",
    })
  }

  assert.equal(target.pathname, "/v1/payments/123")

  return Response.json({
    id: 123,
    status: approved ? "approved" : "pending",
    currency_id: "PEN",

    external_reference: reference,
    transaction_amount: amount,
  })
}

const { server } = await import("../server/index.js")

const { pool, transaction, createClinic, changeState } = await import(
  "../server/store.js"
)

let cookie

async function request(
  path,
  { method = "GET", data, headers = {}, status = 200 } = {},
) {
  const response = await http(origin + "/api/" + path, {
    method,

    headers: {
      ...(cookie ? { cookie } : {}),
      ...(data ? { "content-type": "application/json" } : {}),
      ...headers,
    },

    body: data ? JSON.stringify(data) : undefined,
  })

  if (response.headers.has("set-cookie"))
    cookie = response.headers.get("set-cookie").split(";")[0]

  const body = response.status === 204 ? null : await response.json()

  assert.equal(
    response.status,
    status,
    method + " " + path + " " + JSON.stringify(body).slice(0, 220),
  )

  return body
}

try {
  await transaction((db) =>
    createClinic(
      db,
      {
        id: clinic,
        slug: clinic,
        clinic: "QA pagos",
        email,
        name: "Tester",
        address: "Lima",
      },

      "test-salt:" + scryptSync(password, "test-salt", 64).toString("hex"),
    ),
  )

  await changeState(clinic, {
    transform: (data) => ({
      ...data,
      products: [
        {
          id: "product",
          name: "Alimento",
          price: 32.5,
          stock: 3,
          active: true,
        },
      ],
    }),
  })

  await request("auth/login", { method: "POST", data: { email, password } })

  const { revision } = await request("clinic/state")

  const placed = await request("clinic/orders/create", {
    method: "POST",
    data: {
      revision,
      input: {
        owner: "Qa",
        phone: "999888777",
        items: [{ product: "product", quantity: 2 }],
      },
    },
  })

  const id = placed.data.orders[0].id

  const start = { method: "POST", data: {} }

  const first = await request("payments/checkout/" + id, start)

  const again = await request("payments/checkout/" + id, start)

  assert.deepEqual(first, again)

  assert.equal(preferences, 1)

  assert.equal(amount, 65)

  await request("clinic/orders/status", {
    method: "POST",
    data: {
      revision: placed.revision,
      input: { id, status: "Pagado", test: true },
    },
    status: 422,
  })

  const stamp = Math.floor(Date.now() / 1000)

  const hash = createHmac("sha256", webhookSecret)
    .update("id:123;request-id:mock;ts:" + stamp + ";")
    .digest("hex")

  const webhook = "payments/webhook/" + clinic + "?data.id=123&type=payment"

  const event = { type: "payment", data: { id: "123" } }

  await request(webhook, { method: "POST", data: event, status: 401 })

  const signed = {
    method: "POST",
    data: event,
    headers: {
      "x-request-id": "mock",
      "x-signature": "ts=" + stamp + ",v1=" + hash,
    },
  }

  await request(webhook, { ...signed, status: 204 })

  assert.equal(
    (await request("clinic/state")).data.orders[0].status,
    "Pendiente de pago",
  )

  approved = true

  amount = 64.99

  await request(webhook, { ...signed, status: 422 })

  amount = 65

  await request(webhook, { ...signed, status: 204 })

  const paid = await request("clinic/state")

  assert.equal(paid.data.orders[0].status, "Pagado")

  assert.equal(paid.data.products[0].stock, 1)

  await request(webhook, { ...signed, status: 204 })

  assert.equal((await request("clinic/state")).revision, paid.revision)

  console.log(
    "OK: proveedor simulado, firma, monto, confirmación e idempotencia de Mercado Pago.",
  )
} finally {
  await pool.query("DELETE FROM accounts WHERE clinic_id=$1", [clinic])

  await pool.query("DELETE FROM clinic_state WHERE clinic_id=$1", [clinic])

  await pool.query("DELETE FROM clinics WHERE id=$1", [clinic])

  await new Promise((resolve) => server.close(resolve))

  await pool.end()
}
