import { isDeepStrictEqual } from "node:util"

import { readFile } from "node:fs/promises"

import pg from "pg"

import { loadClinic, migrateRecords, putClinic } from "./records.js"

import { initialData, normalizeData } from "../src/data/extended.js"

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,

  connectionTimeoutMillis: 4000,

  statement_timeout: 8000,
})

const schema = await readFile(new URL("./schema.sql", import.meta.url), "utf8")

const logo =
  "data:image/png;base64," +
  (await readFile(
    new URL("../src/assets/central-lima.png", import.meta.url),

    "base64",
  ))

export async function transaction(work) {
  const db = await pool.connect()

  try {
    await db.query("BEGIN")

    const result = await work(db)

    await db.query("COMMIT")

    return result
  } catch (error) {
    await db.query("ROLLBACK").catch(() => {})

    throw error
  } finally {
    db.release()
  }
}

export function migrate() {
  return transaction(async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(98174352)")

    await db.query(schema)

    await migrateRecords(db)

    await db.query(`CREATE TABLE IF NOT EXISTS owner_patients (
      account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      clinic_id text NOT NULL,
      patient_id text NOT NULL,
      PRIMARY KEY(account_id,clinic_id,patient_id),
      FOREIGN KEY(clinic_id,patient_id) REFERENCES patients(clinic_id,id)
        DEFERRABLE INITIALLY DEFERRED
    )`)
  })
}

export function stateFor(account) {
  if (account.id === "central-demo") return normalizeData(null, account, logo)

  const data = initialData(account)

  for (const key of Object.keys(data))
    if (Array.isArray(data[key])) data[key] = []

  data.employees = [
    {
      id: "e1",

      name: account.name,

      role: "Administrador",

      email: account.email,

      status: "Activo",
    },
  ]

  return {
    ...data,

    waitlist: [],

    vaccineLots: [],

    quotes: [],

    labTests: [],

    handovers: [],
  }
}

export async function createClinic(db, profile, passwordHash) {
  const { id, slug, clinic, email, name } = profile

  await db.query("INSERT INTO clinics(id, slug, name) VALUES ($1, $2, $3)", [
    id,

    slug,

    clinic,
  ])

  await db.query(
    "INSERT INTO accounts(id, clinic_id, email, name, password_hash) VALUES ($1, $1, $2, $3, $4)",

    [id, email, name, passwordHash],
  )

  await db.query("INSERT INTO clinic_state(clinic_id, data) VALUES ($1, $2)", [
    id,

    await putClinic(db, id, {}, stateFor(profile)),
  ])
}

export function readState(clinicId) {
  return loadClinic(pool, clinicId)
}

export function changeState(
  clinicId,
  { revision, transform, validate, db: connection },
) {
  async function save(db) {
    const locked = await db.query(
      "SELECT revision FROM clinic_state WHERE clinic_id=$1 FOR UPDATE",
      [clinicId],
    )

    if (
      !locked.rowCount ||
      (revision !== undefined && revision !== locked.rows[0].revision)
    )
      return null

    const row = await loadClinic(db, clinicId)

    const data = await transform(row.data, db)

    if (isDeepStrictEqual(data, row.data)) return row

    await validate?.(data, row.data)

    if (data.employees !== row.data.employees) {
      const inactive = row.data.employees
        .filter(
          (employee) =>
            employee.status === "Activo" &&
            !data.employees.some(
              (item) => item.id === employee.id && item.status === "Activo",
            ),
        )
        .map((item) => item.id)

      if (inactive.length)
        await db.query(
          "DELETE FROM sessions WHERE account_id IN (SELECT id FROM accounts WHERE clinic_id=$1 AND employee_id=ANY($2::text[]))",

          [clinicId, inactive],
        )
    }

    const meta = await putClinic(db, clinicId, row.data, data)

    const saved = await db.query(
      "UPDATE clinic_state SET data=$1, revision=revision+1, updated_at=now() WHERE clinic_id=$2 RETURNING revision",

      [meta, clinicId],
    )

    return { revision: saved.rows[0].revision, data }
  }

  return connection ? save(connection) : transaction(save)
}
