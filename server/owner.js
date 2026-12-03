import { readFile } from "node:fs/promises"

import { createHistoryPdf } from "../src/historyPdf.js"

import { day } from "../src/data/demo.js"

import { randomUUID } from "node:crypto"

import { requireSession } from "./auth.js"

import { changeState, readState, pool } from "./store.js"

import { problem, validateState } from "./validation.js"

import { availableTimes, clinicians, services } from "../src/data/schedule.js"

import { editVisit, submitHomeResponse } from "../src/data/clinicalWorkflow.js"

import { changeQuote } from "../src/data/clinicOperations.js"

import { createOrder } from "./orders.js"

import { paymentsEnabled } from "./payments.js"

export function requireOwner(req, res, next) {
  if (req.user.role !== "Propietario")
    return next(problem(403, "Esta operación es para propietarios."))

  next()
}

async function petIds(user, db = pool) {
  const { rows } = await db.query(
    "SELECT patient_id FROM owner_patients WHERE account_id=$1 AND clinic_id=$2",

    [user.userId, user.id],
  )

  return new Set(rows.map((row) => row.patient_id))
}

function select(items, keys) {
  return items.map((item) =>
    Object.fromEntries(
      keys

        .filter((key) => Object.hasOwn(item, key))

        .map((key) => [key, item[key]]),
    ),
  )
}

function slotOptions(data, pet, date, key) {
  const service = services[key]

  if (
    !service ||
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Date.parse(date) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw problem(422, "Selecciona fecha y servicio.")

  const duration = data.serviceDurations?.[key] || service.duration

  const times = new Map()

  for (const professional of clinicians(data)) {
    for (const resource of service.resources) {
      const spec = {
        pet,

        date,

        service: key,

        duration,

        professional: professional.id,

        resource,
      }

      for (const time of availableTimes(data, spec))
        if (!times.has(time)) times.set(time, { ...spec, time })
    }
  }

  if (
    date ===
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Lima",

      year: "numeric",

      month: "2-digit",

      day: "2-digit",
    }).format(new Date())
  ) {
    const now = new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/Lima",

      hour: "2-digit",

      minute: "2-digit",

      hourCycle: "h23",
    }).format(new Date())

    for (const time of times.keys()) if (time <= now) times.delete(time)
  }

  return times
}

export function ownerRoutes(app) {
  app.use("/api/owner", requireSession, requireOwner)

  app.get("/api/owner/portal", async (req, res) => {
    const { data } = await readState(req.user.id)

    const own = await petIds(req.user)

    const scoped = (items) => items.filter((item) => own.has(item.pet))

    res.json({
      clinic: select([data.settings], [
        "clinic",

        "logo",

        "address",

        "phone",
      ])[0],

      pets: select(
        data.pets.filter((item) => own.has(item.id)),

        ["id", "name", "photo", "breed", "species", "age", "weight"],
      ),

      appointments: select(scoped(data.appointments), [
        "id",

        "pet",

        "date",

        "time",

        "reason",

        "service",

        "status",
      ]),

      visits: select(scoped(data.visits), [
        "id",

        "pet",

        "date",

        "origin",

        "reason",

        "diagnosis",

        "treatment",

        "weight",

        "next",

        "homeCheck",
      ]),

      vaccines: select(scoped(data.vaccines), [
        "id",

        "pet",

        "date",

        "name",

        "lot",

        "next",
      ]),

      quotes: select(
        scoped(data.quotes).filter((item) => item.status !== "Borrador"),

        ["id", "pet", "date", "items", "status", "total"],
      ),

      access: select(scoped(data.access), [
        "id",

        "pet",

        "external",

        "reason",

        "status",

        "scope",

        "expires",
      ]),

      conversations: select(scoped(data.conversations), [
        "id",

        "pet",

        "subject",

        "owner",

        "messages",
      ]),

      products: select(
        data.products.filter((item) => item.active && item.stock > 0),

        ["id", "name", "photo", "image", "price", "stock", "category"],
      ),

      orders: select(
        data.orders.filter((item) => item.ownerAccountId === req.user.userId),

        ["id", "number", "date", "total", "status", "payment", "items"],
      ),

      services: Object.keys(services),

      payments: paymentsEnabled(req.user.id),
    })
  })

  app.get("/api/owner/history/:pet/pdf", async (req, res) => {
    const { pet: petId } = req.params

    if (!(await petIds(req.user)).has(petId))
      throw problem(404, "Paciente no disponible.")

    const { data } = await readState(req.user.id)

    const pet = data.pets.find((item) => item.id === petId)

    if (!pet) throw problem(404, "Paciente no disponible.")

    let portrait = ""

    if (
      /^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(
        pet.photo || "",
      )
    )
      portrait = pet.photo
    else {
      const photo = /^\/images\/([a-z0-9._-]+\.(?:webp|jpg|jpeg|png))$/i.exec(
        pet.photo || "",
      )

      if (photo) {
        const binary = await readFile(
          new URL("../public/images/" + photo[1], import.meta.url),
        ).catch(() => null)

        if (binary)
          portrait =
            "data:image/" +
            photo[1].split(".").at(-1) +
            ";base64," +
            binary.toString("base64")
      }
    }

    const doc = createHistoryPdf(
      pet,

      data,

      data.settings.clinic,

      "",

      "",

      portrait,
    )

    res

      .type("application/pdf")

      .attachment("historial-veterinario.pdf")

      .send(Buffer.from(doc.output("arraybuffer")))
  })

  app.get("/api/owner/slots", async (req, res) => {
    const { pet, date, service } = req.query

    if (!(await petIds(req.user)).has(pet))
      throw problem(404, "Paciente no disponible.")

    const { data } = await readState(req.user.id)

    res.json({
      times: [...slotOptions(data, pet, date, service).keys()].sort(),
    })
  })

  app.post("/api/owner/appointments", async (req, res) => {
    const { pet, date, service, time, reason } = req.body || {}

    if (typeof reason !== "string" || !reason.trim() || reason.length > 500)
      throw problem(422, "Completa el motivo de la cita.")

    const id = randomUUID()

    await changeState(req.user.id, {
      validate: validateState,

      async transform(data, db) {
        if (!(await petIds(req.user, db)).has(pet))
          throw problem(404, "Paciente no disponible.")

        const slot = slotOptions(data, pet, date, service).get(time)

        if (!slot)
          throw problem(
            409,

            "El cupo cambió. Consulta los horarios disponibles.",
          )

        return {
          ...data,

          appointments: [
            {
              ...slot,

              id,

              reason: reason.trim(),

              status: "Pendiente",

              source: "Portal del propietario",
            },

            ...data.appointments,
          ],
        }
      },
    })

    res.status(201).json({ id })
  })

  app.post("/api/owner/orders", async (req, res) => {
    const { items, phone } = req.body || {}

    const saved = await changeState(req.user.id, {
      validate: validateState,

      transform: (data) =>
        createOrder(data, {
          items,

          phone,

          owner: req.user.name,

          ownerAccountId: req.user.userId,
        }),
    })

    res.status(201).json({ id: saved.data.orders[0].id })
  })

  app.post("/api/owner/access/:id", async (req, res) => {
    const { action, scope, expires } = req.body || {}

    if (
      !["authorize", "revoke"].includes(action) ||
      (action === "authorize" &&
        (!Array.isArray(scope) ||
          !scope.length ||
          scope.length > 2 ||
          new Set(scope).size !== scope.length ||
          scope.some((item) => !["Atenciones", "Vacunas"].includes(item)) ||
          typeof expires !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(expires) ||
          !Date.parse(expires) ||
          new Date(expires).toISOString().slice(0, 10) !== expires ||
          expires < day() ||
          expires > day(30)))
    )
      throw problem(
        422,

        "Selecciona los antecedentes y una vigencia de hasta 30 días.",
      )

    await changeState(req.user.id, {
      validate: validateState,

      async transform(data, db) {
        const access = data.access.find((item) => item.id === req.params.id)

        if (!access || !(await petIds(req.user, db)).has(access.pet))
          throw problem(404, "Solicitud no disponible.")

        if (
          action === "authorize" &&
          access.status !== "Pendiente de aprobación del dueño"
        )
          throw problem(409, "La clínica debe enviar una nueva solicitud.")

        if (action === "revoke" && access.status !== "Autorizado")
          throw problem(409, "El permiso no está autorizado.")

        const at = new Date().toISOString()

        const updated =
          action === "authorize"
            ? {
                ...access,

                status: "Autorizado",

                scope,

                expires,

                actor: req.user.name,

                authorizedAt: at,
              }
            : {
                ...access,

                status: "Revocado",

                authorizedAt: null,

                revokeReason: "Revocado por el propietario",
              }

        return {
          ...data,

          access: data.access.map((item) =>
            item.id === access.id ? updated : item,
          ),

          audit: [
            {
              id: randomUUID(),

              at,

              actor: req.user.name,

              text:
                "Permiso " +
                updated.status.toLowerCase() +
                " · " +
                access.external,
            },

            ...data.audit,
          ],
        }
      },
    })

    res.status(204).end()
  })

  app.post("/api/owner/visits/:id/home-response", async (req, res) => {
    const { answer, photo = "" } = req.body || {}

    if (
      typeof answer !== "string" ||
      !answer.trim() ||
      answer.length > 1800 ||
      typeof photo !== "string" ||
      (photo &&
        (photo.length > 1600000 ||
          !/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(photo)))
    )
      throw problem(
        422,
        "Completa la actualización y selecciona una foto válida.",
      )

    await changeState(req.user.id, {
      validate: validateState,

      async transform(data, db) {
        const visit = data.visits.find((item) => item.id === req.params.id)

        if (!visit || !(await petIds(req.user, db)).has(visit.pet))
          throw problem(404, "Seguimiento no disponible.")

        const at = new Date().toISOString()

        let next

        try {
          next = editVisit(data, visit.id, (item) =>
            submitHomeResponse(item, { answer, photo, answeredAt: at }),
          )
        } catch (error) {
          throw problem(409, error.message)
        }

        return {
          ...next,
          activity: [
            { id: randomUUID(), at, text: "Respuesta de seguimiento en casa" },
            ...data.activity,
          ],
        }
      },
    })

    res.status(204).end()
  })

  app.post("/api/owner/quotes/:id", async (req, res) => {
    const { status, note = "" } = req.body || {}

    if (
      !["Aprobado", "Aclaración solicitada", "Rechazado"].includes(status) ||
      typeof note !== "string" ||
      note.length > 1000
    )
      throw problem(422, "Selecciona la respuesta o completa el comentario.")

    await changeState(req.user.id, {
      validate: validateState,

      async transform(data, db) {
        const quote = data.quotes.find((item) => item.id === req.params.id)

        if (!quote || !(await petIds(req.user, db)).has(quote.pet))
          throw problem(404, "Presupuesto no disponible.")

        if (quote.status !== "Enviado")
          throw problem(409, "El presupuesto ya tiene una respuesta.")

        try {
          return changeQuote(data, quote.id, status, note)
        } catch (error) {
          throw problem(422, error.message)
        }
      },
    })

    res.status(204).end()
  })

  app.post("/api/owner/messages", async (req, res) => {
    const { pet, text } = req.body || {}

    if (typeof text !== "string" || !text.trim() || text.length > 2000)
      throw problem(422, "Escribe un mensaje de hasta 2000 caracteres.")

    await changeState(req.user.id, {
      validate: validateState,

      async transform(data, db) {
        if (!(await petIds(req.user, db)).has(pet))
          throw problem(404, "Paciente no disponible.")

        const at = new Date().toISOString()

        const message = {
          id: randomUUID(),

          at,

          text: text.trim(),

          sender: "owner",
        }

        const thread = data.conversations.find((item) => item.pet === pet)

        const conversations = thread
          ? data.conversations.map((item) =>
              item.id === thread.id
                ? {
                    ...item,

                    messages: [...item.messages, message],

                    unread: Number(item.unread || 0) + 1,
                  }
                : item,
            )
          : [
              {
                id: randomUUID(),

                pet,

                owner: req.user.name,

                subject: "Consulta del propietario",

                messages: [message],

                unread: 1,
              },

              ...data.conversations,
            ]

        return { ...data, conversations }
      },
    })

    res.status(201).json({ ok: true })
  })
}
