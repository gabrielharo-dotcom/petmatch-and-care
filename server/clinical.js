import { randomUUID } from "node:crypto"

import { day } from "../src/data/demo.js"

import { problem } from "./validation.js"

export function registerVisit(data, input, user) {
  const pet = data.pets.find((item) => item.id === input.pet)

  const weight = Number(input.weight)

  const fields = ["reason", "diagnosis", "treatment"]

  if (
    !pet ||
    !Number.isFinite(weight) ||
    weight <= 0 ||
    weight > 1000 ||
    fields.some(
      (key) =>
        typeof input[key] !== "string" ||
        !input[key].trim() ||
        input[key].length > 8000,
    )
  )
    throw problem(422, "Completa el paciente, peso y las notas de la atención.")

  const next = input.next || ""

  if (
    next &&
    (typeof next !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(next) ||
      !Date.parse(next) ||
      new Date(next).toISOString().slice(0, 10) !== next ||
      next < day())
  )
    throw problem(422, "Selecciona una fecha de control válida.")

  const visit = {
    id: randomUUID(),
    pet: pet.id,
    weight,
    date: day(),
    origin: data.settings.clinic,
    professional: user.name,
    next,

    ...Object.fromEntries(fields.map((key) => [key, input[key].trim()])),
  }

  return {
    ...data,
    visits: [visit, ...data.visits],
    pets: data.pets.map((item) =>
      item.id === pet.id ? { ...item, weight } : item,
    ),

    activity: [
      {
        id: randomUUID(),
        at: new Date().toISOString(),
        text: "Atención registrada para " + pet.name,
      },
      ...data.activity,
    ],
  }
}
