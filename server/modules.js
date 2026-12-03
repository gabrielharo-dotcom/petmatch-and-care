import { isDeepStrictEqual } from "node:util"

import { problem } from "./validation.js"

const roles = new Set([
  "Administrador",
  "Veterinaria",
  "Recepción",
  "Asistente",
])

const taskStates = new Set(["Pendiente", "En curso", "Completada"])

export function validatePanelChanges(next, previous) {
  for (const [field, label] of Object.entries({
    orders: "Pedidos",
    quotes: "Presupuestos",
    labTests: "Laboratorio",
    handovers: "Entrega de turno",

    vaccineLots: "Vacunación",
  })) {
    if (!isDeepStrictEqual(next[field], previous[field]))
      throw problem(422, "Usa el módulo de " + label + ".")
  }

  const guardCollection = (key, label) => {
    const before = new Map(previous[key].map((record) => [record.id, record]))

    if (
      next[key].length !== previous[key].length ||
      next[key].some((record) => !before.has(record.id))
    )
      throw problem(422, "Usa el módulo de " + label + " para crear registros.")

    return before
  }

  const prior = guardCollection("appointments", "Agenda")

  guardCollection("visits", "Atenciones")

  const vaccinations = guardCollection("vaccines", "Vacunación")

  if (
    next.vaccines.some(
      (record) => !isDeepStrictEqual(record, vaccinations.get(record.id)),
    )
  )
    throw problem(
      422,
      "La aplicación de una vacuna debe conservar su trazabilidad.",
    )

  for (const appointment of next.appointments) {
    const old = prior.get(appointment.id)

    if (isDeepStrictEqual(old, appointment)) continue

    if (
      ["Cancelada", "Completada"].includes(old.status) ||
      (old.status === "Pendiente" && appointment.status === "Completada")
    )
      throw problem(422, "La cita debe seguir su secuencia de atención.")

    const immutable = [
      "pet",
      "date",
      "time",
      "professional",
      "resource",
      "duration",
      "service",
      "replacementId",
      "followUpVisit",
    ]

    if (immutable.some((key) => !isDeepStrictEqual(old[key], appointment[key])))
      throw problem(422, "Reprograma la cita desde la agenda.")
  }

  for (const employee of next.employees) {
    if (
      !roles.has(employee.role) ||
      !["Activo", "Inactivo"].includes(employee.status) ||
      typeof employee.name !== "string" ||
      !employee.name.trim()
    )
      throw problem(422, "Revisa el nombre, rol y estado del personal.")

    if (
      employee.status === "Inactivo" &&
      next.tasks.some(
        (task) => task.employee === employee.id && task.status !== "Completada",
      )
    )
      throw problem(
        422,
        "Reasigna o completa las tareas del integrante antes de desactivarlo.",
      )
  }

  for (const task of next.tasks) {
    if (
      !taskStates.has(task.status) ||
      !next.employees.some((employee) => employee.id === task.employee)
    )
      throw problem(422, "Asigna un responsable y estado válido a la tarea.")
  }
}
