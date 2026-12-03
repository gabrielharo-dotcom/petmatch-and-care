import { isDeepStrictEqual } from "node:util"

import { tables } from "./records.js"

import { problem } from "./validation.js"

const readKeys = {
  Recepción: [
    "pets",
    "appointments",
    "employees",
    "waitlist",
    "quotes",
    "tasks",
    "conversations",
    "orders",
    "products",
    "cart",
    "handovers",
    "serviceDurations",
  ],

  Veterinaria: [
    "pets",
    "appointments",
    "employees",
    "visits",
    "vaccines",
    "vaccineLots",
    "labTests",
    "quotes",
    "waitlist",
    "tasks",
    "access",
    "serviceDurations",
    "patientMerges",
  ],

  Asistente: ["tasks"],
}

const writeKeys = {
  Recepción: [
    "pets",
    "appointments",
    "waitlist",
    "quotes",
    "conversations",
    "orders",
    "products",
    "cart",
    "handovers",
    "serviceDurations",
  ],

  Veterinaria: [
    "pets",
    "appointments",
    "waitlist",
    "visits",
    "vaccines",
    "vaccineLots",
    "labTests",
    "quotes",
    "access",
    "patientMerges",
  ],

  Asistente: [],
}

const internalKeys = new Set(["audit", "activity"])

export function requireStaff(req, res, next) {
  if (
    !["Administrador", "Recepción", "Veterinaria", "Asistente"].includes(
      req.user.role,
    )
  )
    return next(
      problem(403, "Esta operación es para el personal de la clínica."),
    )

  next()
}

export function requireAdmin(req, res, next) {
  if (req.user.role !== "Administrador")
    return next(
      problem(403, "La operación requiere permisos de administrador."),
    )

  next()
}

export function visibleState(state, user) {
  if (user.role === "Administrador") return state

  const allowed = new Set(readKeys[user.role] || [])

  const {
    clinic,
    slug,
    phone,
    address,
    logo,
    color,
    hours,
    welcome,
    services,
    price,
  } = state.data.settings

  const data = {
    settings: {
      clinic,
      slug,
      phone,
      address,
      logo,
      color,
      hours,
      welcome,
      services,
      price,
    },
  }

  for (const key of Object.keys(tables))
    data[key] = allowed.has(key) ? state.data[key] : []

  for (const key of ["serviceDurations", "cart"])
    if (allowed.has(key) && state.data[key]) data[key] = state.data[key]

  if (user.role === "Asistente")
    data.tasks = data.tasks.filter((task) => task.employee === user.employeeId)

  if (user.role === "Recepción")
    data.pets = data.pets.map(
      ({
        id,
        name,
        owner,
        phone,
        email,
        dni,
        species,
        breed,
        age,
        weight,
        photo,
      }) => ({
        id,
        name,
        owner,
        phone,
        email,
        dni,
        species,
        breed,
        age,
        weight,
        photo,
      }),
    )

  // The agenda needs contact and identification. Clinical notes never reach reception.

  return { ...state, data }
}

export function applyStaffChanges(body, current, user) {
  if (user.role === "Administrador") return { ...current, ...body }

  const allowed = new Set(writeKeys[user.role] || [])

  const projected = visibleState({ data: current }, user).data

  const result = { ...current }

  for (const [key, value] of Object.entries(body)) {
    if (isDeepStrictEqual(value, projected[key]) || internalKeys.has(key))
      continue

    if (key === "tasks" && Array.isArray(value)) {
      const originals = new Map(projected.tasks.map((task) => [task.id, task]))

      if (
        value.length !== projected.tasks.length ||
        new Set(value.map((task) => task.id)).size !== originals.size ||
        value.some((task) => {
          const original = originals.get(task.id)

          return (
            !original ||
            !["Pendiente", "En curso", "Completada"].includes(task.status) ||
            (!isDeepStrictEqual(task, original) &&
              (original.employee !== user.employeeId ||
                !isDeepStrictEqual(
                  { ...task, status: original.status },
                  original,
                )))
          )
        })
      )
        throw problem(
          403,
          "Solo puedes actualizar el estado de tus propias tareas.",
        )

      const changes = new Map(value.map((task) => [task.id, task.status]))

      result.tasks = current.tasks.map((task) =>
        changes.has(task.id) ? { ...task, status: changes.get(task.id) } : task,
      )

      continue
    }

    if (!allowed.has(key))
      throw problem(403, "Tu rol no permite modificar " + key + ".")

    if (user.role === "Recepción" && key === "pets") {
      const incoming = new Map(value.map((pet) => [pet.id, pet]))

      if (current.pets.some((pet) => !incoming.has(pet.id)))
        throw problem(403, "No puedes eliminar pacientes.")

      const writable = new Set([
        "id",
        "name",
        "owner",
        "phone",
        "email",
        "dni",
        "species",
        "breed",
        "age",
        "weight",
        "photo",
      ])

      result.pets = value.map((pet) => ({
        ...current.pets.find((item) => item.id === pet.id),

        ...Object.fromEntries(
          Object.entries(pet).filter(([field]) => writable.has(field)),
        ),
      }))

      continue
    }

    result[key] = value
  }

  return result
}
