import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto"

import { promisify } from "node:util"

import { createClinic, pool, transaction, readState } from "./store.js"

import { requireAdmin } from "./permissions.js"

import { problem } from "./validation.js"

const derive = promisify(scrypt)

const hours = 12

const cookieName = "pm_sid"

const demoEmail = "hola@central.petmatch.pe"

const clean = (value) => (typeof value === "string" ? value.trim() : "")

export const hashToken = (token) =>
  createHash("sha256").update(token).digest("hex")

const cookieOptions = {
  httpOnly: true,

  sameSite: "strict",

  secure: process.env.COOKIE_SECURE === "true",

  path: "/",
}

async function passwordHash(password) {
  const salt = randomBytes(16).toString("hex")

  return salt + ":" + (await derive(password, salt, 64)).toString("hex")
}

async function passwordMatches(password, hash) {
  const [salt, value] = hash.split(":")

  return timingSafeEqual(
    await derive(password, salt, 64),

    Buffer.from(value, "hex"),
  )
}

function sessionToken(req) {
  return (
    req.headers.cookie?.match(/(?:^|;\s*)pm_sid=([a-f0-9]{64})(?:;|$)/)?.[1] ||
    ""
  )
}

const accountSelect = `SELECT a.id, a.clinic_id, a.email, a.name, a.password_hash, c.slug, a.employee_id,
  CASE WHEN a.employee_id IS NULL THEN a.role ELSE e.record->>'role' END AS role,
  (a.employee_id IS NULL OR e.record->>'status'='Activo') AS enabled,
  s.data->'settings' AS settings FROM accounts a JOIN clinics c ON c.id=a.clinic_id
  JOIN clinic_state s ON s.clinic_id=c.id LEFT JOIN employees e ON e.clinic_id=a.clinic_id AND e.id=a.employee_id`

function publicAccount(account) {
  return {
    id: account.clinic_id,

    userId: account.id,

    employeeId: account.employee_id,

    role: account.role,

    name: account.name,

    email: account.email,

    slug: account.slug,

    clinic: account.settings.clinic,

    phone: account.settings.phone,

    address: account.settings.address,
  }
}

export async function seedDemo() {
  if (process.env.ENABLE_DEMO !== "true") return

  const password = process.env.DEMO_PASSWORD || "Demo2026!"

  await transaction(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(98174353)")

    if (
      (await db.query("SELECT 1 FROM accounts WHERE id=$1", ["central-demo"]))
        .rowCount
    )
      return

    await createClinic(
      db,

      {
        id: "central-demo",

        clinic: "Clínica Veterinaria Central Lima",

        name: "Sofía Mejía",

        slug: "central",

        email: demoEmail,

        phone: "999888777",

        address: "Av. Arequipa 1450, Lima",
      },

      await passwordHash(password),
    )
  })
}

async function startSession(req, res, id) {
  const token = randomBytes(32).toString("hex")

  await transaction(async (db) => {
    await db.query(
      "DELETE FROM sessions WHERE expires_at <= now() OR token_hash=$1",

      [hashToken(sessionToken(req))],
    )

    await db.query(
      "INSERT INTO sessions(token_hash, account_id, expires_at) VALUES ($1,$2,now()+interval '12 hours')",

      [hashToken(token), id],
    )
  })

  res.cookie(cookieName, token, { ...cookieOptions, maxAge: hours * 3600000 })
}

const attempts = new Map()

function authLimit(req, res, next) {
  const now = Date.now()

  for (const [ip, record] of attempts)
    if (record.until <= now) attempts.delete(ip)

  const key = req.ip

  const record = attempts.get(key) || { count: 0, until: now + 60000 }

  if (record.count >= 15 || attempts.size >= 5000)
    return next(problem(429, "Espera un minuto antes de volver a intentarlo."))

  record.count++

  attempts.set(key, record)

  next()
}

const staffRoles = new Set([
  "Administrador",
  "Veterinaria",
  "Recepción",
  "Asistente",
])

export function authRoutes(app) {
  app.post(
    "/api/clinic/owner-links/revoke",
    requireSession,
    requireAdmin,
    async (req, res) => {
      const { target, email } = req.body || {}

      if (typeof target !== "string" || !clean(email))
        throw problem(422, "Indica la ficha y el correo de la cuenta.")

      const address = clean(email).toLowerCase()

      const removed = await transaction(async (db) => {
        await db.query(
          "SELECT revision FROM clinic_state WHERE clinic_id=$1 FOR UPDATE",
          [req.user.id],
        )

        await db.query(
          "DELETE FROM account_invites WHERE clinic_id=$1 AND target_id=$2 AND email=$3 AND role='owner'",

          [req.user.id, target, address],
        )

        return db.query(
          `DELETE FROM owner_patients p USING accounts a
        WHERE p.account_id=a.id AND p.clinic_id=$1 AND p.patient_id=$2 AND a.email=$3`,
          [req.user.id, target, address],
        )
      })

      if (!removed.rowCount)
        throw problem(
          404,
          "No hay un acceso activo para ese correo y esa ficha.",
        )

      res.status(204).end()
    },
  )

  app.post(
    "/api/clinic/invites",
    requireSession,
    requireAdmin,
    async (req, res) => {
      const { target, kind } = req.body || {}

      const email = clean(req.body?.email).toLowerCase()

      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        throw problem(422, "Ingresa un correo válido.")

      const { data } = await readState(req.user.id)

      const person = (
        kind === "owner" ? data.pets : kind === "staff" ? data.employees : []
      ).find((item) => item.id === target)

      if (
        !person ||
        (kind === "staff" &&
          (person.status !== "Activo" || !staffRoles.has(person.role)))
      )
        throw problem(422, "Selecciona una mascota o integrante activo.")

      const token = randomBytes(32).toString("hex")

      await transaction(async (db) => {
        await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
          req.user.id,
        ])

        await db.query(
          "DELETE FROM account_invites WHERE expires_at<=now() OR (clinic_id=$1 AND target_id=$2 AND role=$3)",

          [req.user.id, target, kind],
        )

        await db.query(
          "INSERT INTO account_invites VALUES ($1,$2,$3,$4,$5,now()+interval '24 hours')",

          [hashToken(token), req.user.id, kind, target, email],
        )
      })

      res.status(201).json({ token })
    },
  )

  app.post("/api/auth/accept-invite", authLimit, async (req, res) => {
    const { token, password } = req.body || {}

    if (
      typeof token !== "string" ||
      !/^[a-f0-9]{64}$/.test(token) ||
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 128
    )
      throw problem(422, "Elige una contraseña de 8 a 128 caracteres.")

    const hash = await passwordHash(password)

    const accountId = await transaction(async (db) => {
      const {
        rows: [invite],
      } = await db.query(
        "SELECT * FROM account_invites WHERE token_hash=$1 AND expires_at>now() FOR UPDATE",
        [hashToken(token)],
      )

      if (
        !invite ||
        (invite.clinic_id === "central-demo" &&
          process.env.ENABLE_DEMO !== "true")
      )
        throw problem(404, "La invitación venció o ya fue utilizada.")

      const owner = invite.role === "owner"

      const {
        rows: [target],
      } = await db.query(
        owner
          ? "SELECT record FROM patients WHERE clinic_id=$1 AND id=$2 FOR SHARE"
          : "SELECT record FROM employees WHERE clinic_id=$1 AND id=$2 FOR SHARE",

        [invite.clinic_id, invite.target_id],
      )

      if (
        !target ||
        (!owner &&
          (target.record.status !== "Activo" ||
            !staffRoles.has(target.record.role)))
      )
        throw problem(404, "La invitación ya no está disponible.")

      let id = randomUUID()

      if (owner) {
        const {
          rows: [existing],
        } = await db.query(
          "SELECT id,password_hash,role,clinic_id FROM accounts WHERE email=$1 FOR UPDATE",
          [invite.email],
        )

        if (existing) {
          if (
            existing.role !== "Propietario" ||
            existing.clinic_id !== invite.clinic_id ||
            !(await passwordMatches(password, existing.password_hash))
          )
            throw problem(
              409,
              "El correo ya está en uso. Para vincular otra mascota, utiliza la contraseña de tu cuenta.",
            )

          id = existing.id
        } else
          await db.query(
            "INSERT INTO accounts(id,clinic_id,email,name,password_hash,role) VALUES($1,$2,$3,$4,$5,'Propietario')",

            [id, invite.clinic_id, invite.email, target.record.owner, hash],
          )

        await db.query(
          "INSERT INTO owner_patients VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
          [id, invite.clinic_id, invite.target_id],
        )
      } else {
        const created = await db.query(
          "INSERT INTO accounts(id,clinic_id,email,name,password_hash,role,employee_id) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING",

          [
            id,
            invite.clinic_id,
            invite.email,
            target.record.name,
            hash,
            target.record.role,
            invite.target_id,
          ],
        )

        if (!created.rowCount)
          throw problem(409, "Ese correo o integrante ya tiene una cuenta.")
      }

      await db.query("DELETE FROM account_invites WHERE token_hash=$1", [
        invite.token_hash,
      ])

      return id
    })

    const {
      rows: [account],
    } = await pool.query(accountSelect + " WHERE a.id=$1", [accountId])

    await startSession(req, res, accountId)

    res.json({ user: publicAccount(account) })
  })

  app.post("/api/auth/register", authLimit, async (req, res) => {
    const { password, confirm } = req.body || {}

    const email = clean(req.body?.email).toLowerCase()

    const slug = clean(req.body?.slug).toLowerCase()

    const clinic = clean(req.body?.clinic)

    const name = clean(req.body?.name)

    const phone = clean(req.body?.phone)

    const address = clean(req.body?.address) || "Lima Metropolitana"

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 ||
      !name ||
      name.length > 120 ||
      !clinic ||
      clinic.length > 120 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      slug.length > 55 ||
      slug === "central" ||
      email === demoEmail ||
      phone.length > 30 ||
      address.length > 240 ||
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 128 ||
      password !== confirm
    ) {
      throw problem(
        422,

        "Revisa los datos de registro y la confirmación de la contraseña.",
      )
    }

    const profile = {
      id: randomUUID(),

      email,

      slug,

      clinic,

      name,

      phone,

      address,
    }

    const hash = await passwordHash(password)

    try {
      await transaction((db) => createClinic(db, profile, hash))
    } catch (error) {
      if (error.code === "23505")
        throw problem(
          409,

          "El correo o la dirección de clínica ya están en uso.",
        )

      throw error
    }

    await startSession(req, res, profile.id)

    res
      .status(201)
      .json({ user: { ...profile, userId: profile.id, role: "Administrador" } })
  })

  app.post("/api/auth/login", authLimit, async (req, res) => {
    const email = clean(req.body?.email).toLowerCase()

    const password = req.body?.password

    if (typeof password !== "string" || password.length > 128)
      throw problem(401, "Credenciales incorrectas.")

    const {
      rows: [account],
    } = await pool.query(accountSelect + " WHERE a.email=$1", [email])

    if (
      !account?.enabled ||
      !account.role ||
      (account.clinic_id === "central-demo" &&
        process.env.ENABLE_DEMO !== "true") ||
      !(await passwordMatches(password, account.password_hash))
    )
      throw problem(401, "El correo o la contraseña no coinciden.")

    await startSession(req, res, account.id)

    res.json({ user: publicAccount(account) })
  })

  app.get("/api/auth/session", requireSession, (req, res) =>
    res.json({ user: req.user }),
  )

  app.post("/api/auth/logout", async (req, res) => {
    await pool.query("DELETE FROM sessions WHERE token_hash=$1", [
      hashToken(sessionToken(req)),
    ])

    res.clearCookie(cookieName, cookieOptions).status(204).end()
  })
}

export async function requireSession(req, res, next) {
  const token = sessionToken(req)

  if (!token) throw problem(401, "Inicia sesión para continuar.")

  const {
    rows: [account],
  } = await pool.query(
    accountSelect +
      " JOIN sessions ses ON ses.account_id=a.id WHERE ses.token_hash=$1 AND ses.expires_at>now()",

    [hashToken(token)],
  )

  if (
    !account?.enabled ||
    !account.role ||
    (account.clinic_id === "central-demo" && process.env.ENABLE_DEMO !== "true")
  )
    throw problem(401, "La sesión caducó. Inicia sesión nuevamente.")

  req.user = publicAccount(account)

  next()
}
