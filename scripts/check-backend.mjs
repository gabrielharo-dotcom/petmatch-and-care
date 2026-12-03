import assert from "node:assert/strict"

import { randomUUID } from "node:crypto"

import pg from "pg"

const origin = process.env.CHECK_ORIGIN || "http://127.0.0.1:3001"

const suffix = randomUUID().slice(0, 8)

const email = (role) => role + "-" + suffix + "@example.test"

const password = randomUUID()

const clients = {
  admin: {},

  owner: {},

  assistant: {},

  clinician: {},

  reception: {},
}

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL })

let clinic

async function request(client, method, path, data, status = 200) {
  const headers = {}

  if (client.cookie) headers.cookie = client.cookie

  if (data !== undefined) headers["content-type"] = "application/json"

  const response = await fetch(origin + "/api/" + path, {
    method,

    headers,

    ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
  })

  const body = response.headers.get("content-type")?.includes("json")
    ? await response.json()
    : Buffer.from(await response.arrayBuffer())

  assert.equal(
    response.status,

    status,

    method +
      " " +
      path +
      " " +
      JSON.stringify(Buffer.isBuffer(body) ? "binary" : body).slice(0, 250),
  )

  if (response.headers.has("set-cookie"))
    client.cookie = response.headers.get("set-cookie").split(";")[0]

  return body
}

const call = (who, method, path, data, status) =>
  request(clients[who], method, path, data, status)

const get = (who, path) => call(who, "GET", path)

const save = (who, revision, data, status = 200) =>
  call(who, "PUT", "clinic/state", { revision, data }, status)

const command = (who, path, revision, input, status = 200) =>
  call(who, "POST", "clinic/" + path, { revision, input }, status)

try {
  const registration = await call(
    "admin",

    "POST",

    "auth/register",

    {
      email: email("admin"),

      password,

      confirm: password,

      slug: "check-" + suffix,

      clinic: "PetMatch QA",

      name: "Administración QA",
    },

    201,
  )

  clinic = registration.user.id

  const first = await get("admin", "clinic/state")

  const pets = ["linked", "private"].map((id, index) => ({
    id,

    name: "Mascota " + index,

    owner: "Propietario " + index,

    species: "Gato",
  }))

  const employees = [
    ...first.data.employees,

    { id: "a", name: "Asistente QA", role: "Asistente", status: "Activo" },

    { id: "v", name: "Veterinario QA", role: "Veterinaria", status: "Activo" },

    { id: "r", name: "Recepción QA", role: "Recepción", status: "Activo" },
  ]

  const seeded = await save("admin", first.revision, {
    pets,

    employees,

    products: [
      { id: "food", name: "Alimento", stock: 3, price: 12.5, active: true },
    ],

    tasks: [
      { id: "task", employee: "a", status: "Pendiente" },

      { id: "other", employee: "v", status: "Pendiente" },
    ],
  })

  assert.equal(seeded.data.pets.length, 2)

  for (const [kind, target, who, role] of [
    ["owner", "linked", "owner", "Propietario"],

    ["staff", "a", "assistant", "Asistente"],

    ["staff", "v", "clinician", "Veterinaria"],

    ["staff", "r", "reception", "Recepción"],
  ]) {
    const { token } = await call(
      "admin",

      "POST",

      "clinic/invites",

      { kind, target, email: email(who) },

      201,
    )

    const accepted = await call(who, "POST", "auth/accept-invite", {
      token,

      password,
    })

    assert.equal(accepted.user.role, role)

    if (who === "owner")
      await call(
        "owner",

        "POST",

        "auth/accept-invite",

        { token, password },

        404,
      )
  }

  const assistant = await get("assistant", "clinic/state")

  assert.deepEqual(assistant.data.pets, [])

  assert.deepEqual(
    assistant.data.tasks.map((item) => item.id),

    ["task"],
  )

  await save(
    "assistant",

    assistant.revision,

    { products: [{ id: "forbidden" }] },

    403,
  )

  const done = await save("assistant", assistant.revision, {
    tasks: [{ ...assistant.data.tasks[0], status: "Completada" }],
  })

  await save("assistant", assistant.revision, { tasks: [] }, 409)

  await command("assistant", "vaccination/lots", done.revision, {}, 403)

  await call("owner", "GET", "clinic/state", undefined, 403)

  await call(
    "owner",

    "POST",

    "owner/messages",

    { pet: "private", text: "Debe rechazarse" },

    404,
  )

  await call("reception", "GET", "owner/portal", undefined, 403)

  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10)

  const today = new Date().toISOString().slice(0, 10)

  const next = new Date(Date.now() + 86400000 * 60).toISOString().slice(0, 10)

  const clinicData = await get("clinician", "clinic/state")

  const stocked = await command(
    "clinician",

    "vaccination/lots",

    clinicData.revision,

    { name: "Rabia", lot: "QA-LOT", quantity: 2, expires: next },
  )

  const lot = stocked.data.vaccineLots[0]

  const applied = await command(
    "clinician",

    "vaccination/applications",

    stocked.revision,

    { pet: "linked", lotId: lot.id, date: today, next },
  )

  assert.equal(applied.data.vaccineLots[0].stock, 1)

  assert.equal(applied.data.vaccines[0].lot, lot.lot)

  await command(
    "clinician",

    "vaccination/applications",

    stocked.revision,

    {},

    409,
  )

  assert.deepEqual((await get("reception", "clinic/state")).data.vaccines, [])

  const slots = await get(
    "owner",

    "owner/slots?pet=linked&date=" + tomorrow + "&service=Consulta+general",
  )

  assert(slots.times.length > 0)

  const appointment = {
    pet: "linked",

    date: tomorrow,

    time: slots.times[0],

    service: "Consulta general",

    reason: "Consulta QA",
  }

  const scheduled = await call(
    "owner",

    "POST",

    "owner/appointments",

    appointment,

    201,
  )

  await call("owner", "POST", "owner/appointments", appointment, 409)

  const staff = await get("reception", "clinic/state")

  assert.equal(staff.data.appointments[0].id, scheduled.id)

  assert.equal(staff.data.appointments[0].status, "Pendiente")

  await save("reception", staff.revision, {
    appointments: staff.data.appointments.map((a) => ({
      ...a,

      status: "Confirmada",
    })),
  })

  const brought = await get("reception", "clinic/state")

  const clinicApp = await command(
    "reception",

    "agenda/appointments",

    brought.revision,

    {
      pet: "private",

      date: tomorrow,

      time: "17:30",

      professional: "v",

      resource: "Consultorio 2",

      service: "Consulta general",

      duration: "30",

      reason: "Cita recepción",
    },
  )

  assert.equal(clinicApp.data.appointments.length, 2)

  await call(
    "owner",

    "POST",

    "owner/messages",

    { pet: "linked", text: "Consulta desde móvil" },

    201,
  )

  assert.equal(
    (await get("reception", "clinic/state")).data.conversations[0].messages[0]
      .sender,

    "owner",
  )

  await call(
    "owner",

    "POST",

    "owner/orders",

    {
      phone: "999 888 777",

      items: [{ product: "food", quantity: 2, price: 1 }],
    },

    201,
  )

  await call(
    "owner",

    "POST",

    "owner/orders",

    { phone: "999 888 777", items: [{ product: "food", quantity: 2 }] },

    409,
  )

  const record = await get("clinician", "clinic/state")

  const visit = await command(
    "clinician",

    "clinical/visits",

    record.revision,

    {
      pet: "linked",

      weight: 5,

      reason: "Consulta QA",

      diagnosis: "Control de rutina",

      treatment: "Seguimiento según evolución",
    },
  )

  assert.equal(visit.data.visits[0].professional, "Veterinario QA")

  const note = visit.data.visits[0]

  const followUp = await save("clinician", visit.revision, {
    visits: [
      {
        ...note,
        homeCheck: {
          question: "¿Cómo estuvo el apetito?",
          due: tomorrow,
          requestedAt: new Date().toISOString(),
        },
      },
    ],
  })

  await call(
    "owner",
    "POST",
    "owner/visits/" + note.id + "/home-response",
    { answer: "Come con normalidad." },
    204,
  )

  await call(
    "owner",
    "POST",
    "owner/visits/" + note.id + "/home-response",
    { answer: "Respuesta repetida." },
    409,
  )

  const updated = await get("clinician", "clinic/state")

  assert(updated.revision > followUp.revision)

  assert.equal(updated.data.visits[0].homeCheck.answer, "Come con normalidad.")

  const access = {
    id: "qr",

    pet: "linked",

    external: "Clínica de referencia",

    reason: "Segunda opinión",

    scope: [],

    status: "Pendiente de aprobación del dueño",
  }

  const requested = await save("clinician", updated.revision, {
    access: [access],
  })

  await save(
    "clinician",

    requested.revision,

    { access: [{ ...access, status: "Autorizado" }] },

    403,
  )

  await call(
    "owner",

    "POST",

    "owner/access/qr",

    { action: "authorize", scope: ["Vacunas"], expires: tomorrow },

    204,
  )

  const shared = await call(
    "clinician",

    "POST",

    "clinic/shares",

    { accessId: "qr" },

    201,
  )

  const publicView = await get("owner", "shared/" + shared.token)

  assert.equal(publicView.data.vaccines.length, 1)

  assert.equal(publicView.data.visits.length, 0)

  await call("owner", "POST", "owner/access/qr", { action: "revoke" }, 204)

  await call("owner", "GET", "shared/" + shared.token, undefined, 404)

  const portal = await get("owner", "owner/portal")

  assert.deepEqual(
    portal.pets.map((item) => item.id),

    ["linked"],
  )

  assert.equal(portal.vaccines[0].lot, "QA-LOT")

  assert.equal(portal.appointments[0].status, "Confirmada")

  assert.equal(portal.orders[0].total, 25)

  const pdf = await get("owner", "owner/history/linked/pdf")

  assert.equal(pdf.subarray(0, 4).toString(), "%PDF")

  await call("owner", "GET", "owner/history/private/pdf", undefined, 404)

  await call(
    "owner",

    "POST",

    "payments/checkout/" + portal.orders[0].id,

    {},

    404,
  )

  const actual = await get("admin", "clinic/state")

  assert.equal(actual.data.products[0].stock, 1)

  const orders = await db.query(
    "SELECT record FROM orders WHERE clinic_id=$1",

    [clinic],
  )

  const metadata = await db.query(
    "SELECT data FROM clinic_state WHERE clinic_id=$1",

    [clinic],
  )

  assert.equal(orders.rows[0].record.id, portal.orders[0].id)

  for (const key of [
    "orders",

    "appointments",

    "vaccines",

    "pets",

    "conversations",
  ])
    assert.equal(Object.hasOwn(metadata.rows[0].data, key), false)

  await save("admin", actual.revision, {
    employees: employees.map((item) =>
      item.id === "a" ? { ...item, status: "Inactivo" } : item,
    ),
  })

  await call("assistant", "GET", "clinic/state", undefined, 401)

  console.log(
    "OK: PostgreSQL por módulo, permisos, invitaciones, citas, vacunación, compra, mensajes y PDF.",
  )
} finally {
  if (clinic) {
    await db.query("DELETE FROM accounts WHERE clinic_id=$1", [clinic])

    await db.query("DELETE FROM clinic_state WHERE clinic_id=$1", [clinic])

    await db.query("DELETE FROM clinics WHERE id=$1", [clinic])
  }

  await db.end()
}
