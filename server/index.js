import express from "express"

import { resolve } from "node:path"

import chat from "../api/petmatch-chat.js"

import { authRoutes, hashToken, requireSession, seedDemo } from "./auth.js"

import { applyStaffChanges, requireStaff, visibleState } from "./permissions.js"

import { validatePanelChanges } from "./modules.js"

import { commandRoutes } from "./commands.js"

import { ownerRoutes } from "./owner.js"

import {
  paymentRoutes,
  paymentsEnabled,
  validatePaymentCancellation,
} from "./payments.js"

import { migrate, pool, readState, changeState } from "./store.js"

import { problem, validateState } from "./validation.js"

import { day } from "../src/data/demo.js"

if (!process.env.DATABASE_URL)
  throw Error("Configura DATABASE_URL antes de iniciar PetMatch.")

process.env.TZ ||= "America/Lima"

await migrate()

await seedDemo()

const app = express()

app.disable("x-powered-by")

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store")

  res.set("X-Content-Type-Options", "nosniff")

  if (!["GET", "HEAD"].includes(req.method)) {
    const origin = req.get("Origin")

    const allowed =
      process.env.APP_ORIGIN || req.protocol + "://" + req.get("host")

    if (origin && origin !== allowed)
      return next(problem(403, "Origen de solicitud no permitido."))

    if (!req.is("application/json"))
      return next(problem(415, "Envía los datos como JSON."))
  }

  next()
})

app.use("/api", express.json({ limit: "8mb" }))

app.get("/api/health", async (req, res) => {
  await pool.query("SELECT 1")

  res.json({ status: "ok", database: "postgresql" })
})

authRoutes(app)

ownerRoutes(app)

commandRoutes(app)

paymentRoutes(app)

app.get("/api/clinic/state", requireSession, requireStaff, async (req, res) =>
  res.json({
    ...visibleState(await readState(req.user.id), req.user),
    payments: paymentsEnabled(req.user.id),
  }),
)

app.put("/api/clinic/state", requireSession, requireStaff, async (req, res) => {
  const { revision, data } = req.body

  if (!Number.isInteger(revision) || revision < 0)
    throw problem(400, "Revisión inválida.")

  if (!data || typeof data !== "object" || Array.isArray(data))
    throw problem(422, "Datos inválidos.")

  const saved = await changeState(req.user.id, {
    revision,

    transform: async (current, db) => {
      const next = applyStaffChanges(data, current, req.user)

      if (
        req.user.id !== "central-demo" &&
        next.access.some(
          (access) =>
            access.status === "Autorizado" &&
            !current.access.some(
              (old) =>
                old.id === access.id &&
                old.status === "Autorizado" &&
                JSON.stringify(old) === JSON.stringify(access),
            ),
        )
      )
        throw problem(
          403,
          "El propietario debe autorizar el acceso desde su cuenta.",
        )

      if (
        req.user.id !== "central-demo" &&
        next.visits.some((visit) => {
          const before = current.visits.find((item) => item.id === visit.id)
            ?.homeCheck

          return ["answer", "photo", "answeredAt"].some(
            (key) => before?.[key] !== visit.homeCheck?.[key],
          )
        })
      )
        throw problem(
          403,
          "La respuesta de seguimiento se registra desde la cuenta del propietario.",
        )

      if (next.pets.length < current.pets.length) {
        const removed = current.pets
          .filter((pet) => !next.pets.some((item) => item.id === pet.id))
          .map((pet) => pet.id)

        const linked = await db.query(
          "SELECT 1 FROM owner_patients WHERE clinic_id=$1 AND patient_id=ANY($2::text[])",
          [req.user.id, removed],
        )

        if (linked.rowCount)
          throw problem(
            409,
            "Retira primero el acceso del propietario de la ficha que se va a retirar.",
          )
      }

      await validatePaymentCancellation(db, req.user.id, current, next)

      return next
    },

    validate(next, current) {
      validateState(next, current)

      validatePanelChanges(next, current)
    },
  })

  if (!saved)
    throw problem(
      409,

      "Otro dispositivo guardó cambios. Revisa la información actual e inténtalo otra vez.",
    )

  res.json({
    ...visibleState(saved, req.user),
    payments: paymentsEnabled(req.user.id),
  })
})

function validAccess(data, accessId) {
  const access = data?.access.find((a) => a.id === accessId)

  return access?.status === "Autorizado" &&
    access.expires >= day() &&
    access.authorizedAt
    ? access
    : null
}

app.post(
  "/api/clinic/shares",
  requireSession,
  requireStaff,
  async (req, res) => {
    if (!["Administrador", "Veterinaria"].includes(req.user.role))
      throw problem(403, "No tienes acceso a antecedentes.")

    const { randomBytes } = await import("node:crypto")

    const state = await readState(req.user.id)

    const access = validAccess(state?.data, req.body?.accessId)

    if (!access) throw problem(404, "El permiso de acceso no está disponible.")

    const token = randomBytes(32).toString("hex")

    await pool.query(
      "INSERT INTO share_links(token_hash,clinic_id,access_id,authorization_version) VALUES ($1,$2,$3,$4)",

      [hashToken(token), req.user.id, access.id, access.authorizedAt],
    )

    res.status(201).json({ token })
  },
)

app.get("/api/shared/:token", async (req, res) => {
  if (!/^[a-f0-9]{64}$/.test(req.params.token))
    throw problem(404, "El enlace no está disponible.")

  const {
    rows: [row],
  } = await pool.query(
    "SELECT clinic_id,access_id,authorization_version FROM share_links WHERE token_hash=$1",

    [hashToken(req.params.token)],
  )

  if (row) row.data = (await readState(row.clinic_id))?.data

  const access = validAccess(row?.data, row?.access_id)

  const pet = row?.data?.pets.find((p) => p.id === access?.pet)

  if (!pet || !access || access.authorizedAt !== row.authorization_version)
    throw problem(404, "El enlace no está disponible.")

  res.json({
    access: {
      external: access.external,

      expires: access.expires,

      scope: access.scope,
    },

    pet: { id: pet.id, name: pet.name },

    data: {
      settings: { clinic: row.data.settings.clinic },

      visits: access.scope.includes("Atenciones")
        ? row.data.visits

            .filter((v) => v.pet === pet.id)

            .map(({ id, pet, date, origin, reason, diagnosis, treatment }) => ({
              id,

              pet,

              date,

              origin,

              reason,

              diagnosis,

              treatment,
            }))
        : [],

      vaccines: access.scope.includes("Vacunas")
        ? row.data.vaccines

            .filter((v) => v.pet === pet.id)

            .map(({ id, pet, name, lot, date, next }) => ({
              id,

              pet,

              name,

              lot,

              date,

              next,
            }))
        : [],
    },
  })
})

app.post("/api/petmatch-chat", chat)

app.use("/api", (req, res) =>
  res.status(404).json({ error: "Ruta desconocida." }),
)

app.use(express.static(resolve("dist"), { index: "index.html" }))

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)

  const status =
    Number.isInteger(error.status) && error.status >= 400 && error.status <= 503
      ? error.status
      : 500

  if (status >= 500)
    console.error("Error en PetMatch:", error.code || error.name)

  res

    .status(status)

    .json({
      error:
        status === 500
          ? "No se pudo completar la operación."
          : status === 413
            ? "El envío supera el tamaño permitido."
            : status === 400
              ? "La solicitud no es válida."
              : error.message,
    })
})

export const server = app.listen(
  Number(process.env.BACKEND_PORT || 3001),

  process.env.BACKEND_HOST || "127.0.0.1",

  () => {
    console.log(
      "PetMatch API conectado a PostgreSQL en el puerto",

      server.address().port,
    )
  },
)

for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () =>
    server.close(async () => {
      await pool.end()
    }),
  )
