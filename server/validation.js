import { isDeepStrictEqual } from "node:util"

import { scheduleError } from "../src/data/schedule.js"

export function problem(status, message) {
  return Object.assign(new Error(message), { status })
}

const collections = [
  "pets",
  "appointments",
  "visits",
  "vaccines",
  "access",
  "activity",
  "employees",
  "tasks",
  "products",
  "orders",
  "conversations",
  "imports",
  "audit",
  "waitlist",
  "vaccineLots",
  "quotes",
  "labTests",
  "handovers",
  "patientMerges",
]

const mandatory = collections.slice(0, 13)

const linked = [
  "appointments",
  "visits",
  "vaccines",
  "access",
  "conversations",
  "waitlist",
  "quotes",
  "labTests",
]

const allowed = new Set([
  ...collections,
  "version",
  "settings",
  "cart",
  "serviceDurations",

  "demoPatientsAdded",
  "december2026Added",
  "clinicRosterAdded",
  "clinicalNotesUpdated",
  "receptionExamplesAdded",
  "clinicOperationsAdded",
])

const object = (value) =>
  value && typeof value === "object" && !Array.isArray(value)

export function validateState(data, previous) {
  if (
    !object(data) ||
    !object(data.settings) ||
    Object.keys(data).some((key) => !allowed.has(key))
  ) {
    throw problem(422, "El formato de los datos de la clínica no es válido.")
  }

  if (
    typeof data.settings.clinic !== "string" ||
    !data.settings.clinic.trim() ||
    data.settings.clinic.length > 120 ||
    data.settings.slug !== previous.settings.slug
  ) {
    throw problem(422, "La identidad de la clínica no es válida.")
  }

  for (const name of collections) {
    const rows = data[name]

    if (rows === undefined && !mandatory.includes(name)) continue

    if (
      !Array.isArray(rows) ||
      rows.length > 10000 ||
      rows.some(
        (row) =>
          !object(row) ||
          typeof row.id !== "string" ||
          !row.id ||
          row.id.length > 180,
      ) ||
      new Set(rows.map((row) => row.id)).size !== rows.length
    ) {
      throw problem(422, "Hay registros inválidos en " + name + ".")
    }
  }

  for (const patient of data.pets) {
    if (
      ![patient.name, patient.owner, patient.species].every(
        (value) => typeof value === "string" && value.trim(),
      )
    ) {
      throw problem(
        422,
        "Completa el nombre, propietario y especie del paciente.",
      )
    }
  }

  const pets = new Set(data.pets.map((row) => row.id))

  for (const name of linked) {
    if (data[name]?.some((row) => !pets.has(row.pet)))
      throw problem(422, "Hay registros sin paciente válido en " + name + ".")
  }

  for (const item of [...data.products, ...(data.vaccineLots || [])]) {
    if (!Number.isSafeInteger(item.stock) || item.stock < 0)
      throw problem(422, "El inventario no puede tener existencias negativas.")
  }

  const earlier = new Map(previous.appointments.map((a) => [a.id, a]))

  for (const appointment of data.appointments) {
    if (
      !["Pendiente", "Confirmada", "Completada", "Cancelada"].includes(
        appointment.status,
      )
    ) {
      throw problem(422, "Estado de cita inválido.")
    }

    const old = earlier.get(appointment.id)

    const schedulingFields = [
      "pet",
      "date",
      "time",
      "professional",
      "resource",
      "duration",
      "service",
    ]

    if (
      ["Cancelada", "Completada"].includes(appointment.status) ||
      (old &&
        !["Cancelada", "Completada"].includes(old.status) &&
        schedulingFields.every((key) =>
          isDeepStrictEqual(old[key], appointment[key]),
        ))
    )
      continue

    const issue = scheduleError(data, appointment)

    if (issue) throw problem(422, issue)
  }
}
