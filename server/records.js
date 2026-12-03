import { isDeepStrictEqual } from "node:util"

// All identifiers come from this static mapping, never from HTTP requests.

export const tables = {
  pets: "patients",
  appointments: "appointments",
  visits: "visits",
  vaccines: "vaccine_applications",

  access: "record_permissions",
  activity: "activity_events",
  employees: "employees",
  tasks: "staff_tasks",

  products: "products",
  orders: "orders",
  conversations: "conversations",
  imports: "patient_imports",

  audit: "audit_events",
  waitlist: "waiting_list",
  vaccineLots: "vaccine_lots",
  quotes: "quotes",

  labTests: "lab_tests",
  handovers: "shift_handovers",
  patientMerges: "patient_merges",
}

const entries = Object.entries(tables)

const withPatient = new Set([
  "appointments",
  "visits",
  "vaccines",
  "access",
  "conversations",
  "waitlist",
  "quotes",
  "labTests",
])

export async function migrateRecords(db) {
  for (const [key, table] of entries) {
    const reference = withPatient.has(key)
      ? `,
      patient_id text GENERATED ALWAYS AS (record->>'pet') STORED NOT NULL,
      FOREIGN KEY (clinic_id,patient_id) REFERENCES patients(clinic_id,id) DEFERRABLE INITIALLY DEFERRED`
      : ""

    await db.query(`CREATE TABLE IF NOT EXISTS ${table} (
      clinic_id text NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      id text NOT NULL,
      position integer NOT NULL CHECK (position>=0),
      record jsonb NOT NULL CHECK (jsonb_typeof(record)='object' AND record->>'id'=id),
      PRIMARY KEY(clinic_id,id)${reference}
    )`)

    if (withPatient.has(key))
      await db.query(
        `CREATE INDEX IF NOT EXISTS ${table}_patient_idx ON ${table}(clinic_id,patient_id)`,
      )

    await db.query(
      `INSERT INTO ${table}(clinic_id,id,position,record)
      SELECT state.clinic_id, item->>'id', ordinal-1, item
      FROM clinic_state state CROSS JOIN LATERAL jsonb_array_elements(
        CASE WHEN jsonb_typeof(state.data->$1)='array' THEN state.data->$1 ELSE '[]'::jsonb END
      ) WITH ORDINALITY AS items(item, ordinal)
      ON CONFLICT (clinic_id,id) DO NOTHING`,
      [key],
    )
  }

  await db.query(
    "UPDATE clinic_state SET data=data-$1::text[] WHERE data ?| $1::text[]",
    [Object.keys(tables)],
  )
}

export async function loadClinic(db, id) {
  const sets = entries.map(
    ([key, table]) => `'${key}', COALESCE(
    (SELECT jsonb_agg(record ORDER BY position,id) FROM ${table} WHERE clinic_id=s.clinic_id), '[]'::jsonb)`,
  )

  const {
    rows: [row],
  } = await db.query(
    `SELECT revision, data || jsonb_build_object(${sets.join(",")}) AS data
    FROM clinic_state s WHERE s.clinic_id=$1`,
    [id],
  )

  return row
}

export async function putClinic(db, clinicId, previous, current) {
  // Foreign keys are checked at commit, after reassignments and mergers.

  for (const [key, table] of entries) {
    const rows = current[key] || []

    const old = previous[key] || []

    if (isDeepStrictEqual(rows, old)) continue

    const oldById = new Map(
      old.map((record, position) => [record.id, { record, position }]),
    )

    const afterIds = new Set(rows.map((row) => row.id))

    const deleted = old.filter((row) => !afterIds.has(row.id))

    if (deleted.length)
      await db.query(
        `DELETE FROM ${table} WHERE clinic_id=$1 AND id=ANY($2::text[])`,
        [clinicId, deleted.map((row) => row.id)],
      )

    const changed = rows
      .map((record, position) => ({ record, position, id: record.id }))

      .filter(
        ({ id, record, position }) =>
          !isDeepStrictEqual(oldById.get(id), { record, position }),
      )

    if (changed.length)
      await db.query(
        `INSERT INTO ${table}(clinic_id,id,position,record)
      SELECT $1,id,position,record FROM jsonb_to_recordset($2::jsonb) AS item(id text,position integer,record jsonb)
      ON CONFLICT (clinic_id,id) DO UPDATE SET position=excluded.position,record=excluded.record`,
        [clinicId, JSON.stringify(changed)],
      )
  }

  return Object.fromEntries(
    Object.entries(current).filter(([key]) => !Object.hasOwn(tables, key)),
  )
}
