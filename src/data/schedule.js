import { day, id } from "./demo.js"

export const rooms = ["Consultorio 1", "Consultorio 2", "Ecógrafo"]

export const services = {
  "Consulta general": { duration: 30, resources: rooms.slice(0, 2) },

  Vacunación: { duration: 15, resources: rooms.slice(0, 2) },

  "Control de seguimiento": { duration: 20, resources: rooms.slice(0, 2) },

  Ecografía: { duration: 45, resources: ["Ecógrafo"] },
}

export const defaultService = "Consulta general"

export const scheduleSpec = (a) => ({
  service: a.service || defaultService,

  resource: a.resource || rooms[0],

  duration: Number(a.duration || 30),

  professional: a.professional || "e1",
})

export const clinicians = (data) =>
  data.employees.filter(
    (e) =>
      e.status === "Activo" &&
      ["Veterinaria", "Administrador"].includes(e.role),
  )

const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))

export const elapsed = (start, end) =>
  Math.max(0, Math.floor((new Date(end) - new Date(start)) / 60000))

export function scheduleError(data, appointment) {
  const a = scheduleSpec(appointment)

  if (!data.pets.some((p) => p.id === appointment.pet))
    return "Selecciona un paciente registrado."

  if (!clinicians(data).some((e) => e.id === a.professional))
    return "Selecciona un profesional activo."

  if (!services[a.service]?.resources.includes(a.resource))
    return "Selecciona un recurso compatible con el servicio."

  if (!Number.isInteger(a.duration) || a.duration < 5 || a.duration > 240)
    return "La duración debe estar entre 5 y 240 minutos."

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(appointment.date) ||
    !Date.parse(appointment.date) ||
    new Date(appointment.date).toISOString().slice(0,10)!==appointment.date ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(appointment.time)
  )
    return "Selecciona fecha y hora."

  if (appointment.date < day()) return "Elige hoy o una fecha futura."

  const start = minutes(appointment.time)

  if (start + a.duration > 24 * 60) return "La cita debe terminar el mismo día."

  for (const other of data.appointments) {
    if (
      other.id === appointment.id ||
      other.date !== appointment.date ||
      ["Cancelada", "Completada"].includes(other.status)
    )
      continue

    const b = scheduleSpec(other),
      startB = minutes(other.time)

    if (start >= startB + b.duration || startB >= start + a.duration) continue

    if (a.professional === b.professional)
      return "El profesional ya tiene una cita durante ese intervalo."

    if (a.resource === b.resource)
      return a.resource + " está ocupado durante ese intervalo."

    if (appointment.pet === other.pet)
      return "El paciente ya tiene una cita durante ese intervalo."
  }

  return ""
}

export function availableTimes(data, candidate) {
  const result = []

  for (
    let start = 9 * 60;
    start + Number(candidate.duration) <= 19 * 60;
    start += 15
  ) {
    const time =
      String(Math.floor(start / 60)).padStart(2, "0") +
      ":" +
      String(start % 60).padStart(2, "0")

    if (!scheduleError(data, { ...candidate, time })) result.push(time)
  }

  return result
}

export function seedSchedule(data, account) {
  if (account.id !== "central-demo" || data.receptionExamplesAdded) return data

  const waitlist = data.waitlist ?? data.pets.slice(0, 2).map((pet) => ({
      id: "wait-demo-" + pet.id,
      pet: pet.id,
      service: defaultService,
      duration: 30,

      from: day(),
      to: day(20),
      professional: "",
      earliest: "09:00",
      latest: "19:00",
      status: "En espera",
    }))

  const appointments = [...data.appointments]

  const patient = data.pets[2] || data.pets[0]

  const staff = clinicians(data)[0]

  if (patient && staff) {
    const record = {
      pet: patient.id,
      resource: rooms[0],
      professional: staff.id,
      duration: 30,
      service: defaultService,
    }

    const released = {
      ...record,
      id: "demo-released-appointment",
      date: day(1),
      time: "16:00",
      reason: "Control preventivo",
      status: "Cancelada",
      cancelReason: "Cambio de disponibilidad del propietario",
    }

    const available = availableTimes(data, released)

    if (available.length)
      appointments.push({
        ...released,
        time: available.includes("16:00") ? "16:00" : available.at(-1),
      })

    const date = day(-2)

    const stamp = (time) => new Date(date + "T" + time + ":00").toISOString()

    appointments.push({
      ...record,
      id: "demo-reception-completed",
      date,
      time: "16:00",
      reason: "Consulta de seguimiento",
      status: "Completada",
      arrivedAt: stamp("15:52"),
      startedAt: stamp("16:03"),
      readyAt: stamp("16:25"),
      finishedAt: stamp("16:32"),
    })
  }

  return { ...data, appointments, waitlist, receptionExamplesAdded: true }
}

export function candidateFor(data, entry, slot) {
  if (
    !entry ||
    entry.status !== "En espera" ||
    !slot ||
    slot.status !== "Cancelada" ||
    slot.replacementId
  )
    return null

  const spec = scheduleSpec(slot)

  const duration = Number(entry.duration)

  if (
    entry.from > slot.date ||
    entry.to < slot.date ||
    entry.earliest > slot.time ||
    minutes(slot.time) + duration > minutes(entry.latest)
  )
    return null

  if (entry.professional && spec.professional !== entry.professional)
    return null

  if (spec.service !== entry.service || duration > spec.duration) return null

  const appointment = {
    pet: entry.pet,
    date: slot.date,
    time: slot.time,
    professional: spec.professional,

    resource: spec.resource,
    duration,
    service: entry.service,
    reason: entry.service,
    status: "Confirmada",
  }

  return scheduleError(data, appointment) ? null : appointment
}

export function useVacancy(data, entryId, slotId) {
  const entry = (data.waitlist || []).find((e) => e.id === entryId)

  const slot = data.appointments.find((a) => a.id === slotId)

  const appointment = candidateFor(data, entry, slot)

  if (!appointment)
    throw Error("El cupo ya no está disponible para esta solicitud.")

  appointment.id = id()

  const event = {
    at: new Date().toISOString(),
    text: "Cupo asignado desde lista de espera",
  }

  appointment.history = [event]

  return {
    ...data,
    appointments: [
      appointment,
      ...data.appointments.map((a) =>
        a.id === slotId ? { ...a, replacementId: appointment.id } : a,
      ),
    ],

    waitlist: data.waitlist.map((e) =>
      e.id === entryId
        ? { ...e, status: "Agendada", appointment: appointment.id }
        : e,
    ),

    activity: [{ ...event, id: id() }, ...data.activity],
  }
}
