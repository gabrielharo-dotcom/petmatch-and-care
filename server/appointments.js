import { randomUUID } from "node:crypto"

import { scheduleError } from "../src/data/schedule.js"

import { problem } from "./validation.js"

export function saveAppointment(data, input) {
  const {
    existing,
    pet,
    date,
    time,
    professional,
    resource,
    service,
    reason,
    followUpVisit,
    photo,
  } = input

  const duration = Number(input.duration)

  const old = existing && data.appointments.find((item) => item.id === existing)

  if (existing && (!old || !["Pendiente", "Confirmada"].includes(old.status)))
    throw problem(409, "Solo se pueden reprogramar citas activas.")

  if (typeof reason !== "string" || !reason.trim() || reason.length > 500)
    throw problem(422, "Completa el motivo de la cita.")

  if (
    photo &&
    (typeof photo !== "string" ||
      !/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(photo) ||
      photo.length > 1600000)
  )
    throw problem(422, "La foto tiene un formato o tamaño inválido.")

  const followUp = old?.followUpVisit || followUpVisit

  if (followUp) {
    const visit = data.visits.find((item) => item.id === followUp)

    if (
      visit?.pet !== pet ||
      visit.followUpClosed ||
      data.appointments.some(
        (a) =>
          a.id !== existing &&
          a.followUpVisit === followUp &&
          a.status !== "Cancelada",
      )
    )
      throw problem(
        422,
        "Revisa la mascota y el estado del control antes de agendar.",
      )
  }

  const at = new Date().toISOString()

  const text = old ? "Fecha reprogramada" : "Solicitud registrada"

  const appointment = {
    ...old,
    id: old?.id || randomUUID(),
    pet,
    date,
    time,
    professional,
    resource,
    service,
    reason: reason.trim(),
    duration,

    ...(followUp ? { followUpVisit: followUp } : {}),
    status: old?.status || "Pendiente",
    history: [...(old?.history || []), { at, text }],
  }

  const failure = scheduleError(data, appointment)

  if (failure) throw problem(422, failure)

  return {
    ...data,

    appointments: old
      ? data.appointments.map((item) =>
          item.id === old.id ? appointment : item,
        )
      : [appointment, ...data.appointments],

    pets: photo
      ? data.pets.map((item) => (item.id === pet ? { ...item, photo } : item))
      : data.pets,

    activity: [
      {
        id: randomUUID(),
        at,
        text: text + " · " + data.pets.find((item) => item.id === pet).name,
      },
      ...data.activity,
    ],
  }
}
