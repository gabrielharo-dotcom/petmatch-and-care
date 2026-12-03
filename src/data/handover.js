import { day } from "./demo.js"

export function pendingShiftWork(data, date = day()) {
  const staff = (id) =>
    data.employees.find((e) => e.id === id)?.name || "Recepción"

  const animal = (id) => data.pets.find((p) => p.id === id)?.name || "Paciente"

  const items = []

  function add(group, id, title, owner, page) {
    items.push({ key: group + "-" + id, group, title, owner, page })
  }

  for (const a of data.appointments) {
    if (a.status === "Pendiente" && a.date <= date)
      add(
        "Confirmar o reprogramar",
        a.id,
        animal(a.pet) + " · " + a.date + " " + a.time,
        staff(a.professional || "e1"),
        "Agenda",
      )

    if (a.status === "Cancelada" && a.date >= date && !a.replacementId)
      add(
        "Cupo cancelado",
        a.id,
        animal(a.pet) + " · " + a.date + " " + a.time,
        "Recepción",
        "Agenda",
      )
  }

  for (const c of data.conversations)
    if (c.messages.at(-1)?.sender === "owner")
      add("Responder mensaje", c.id, c.owner, "Recepción", "Mensajes")

  for (const o of data.orders)
    if (["Pagado", "Preparando", "Listo para retirar"].includes(o.status))
      add(
        "Pedido pendiente de retiro",
        o.id,
        o.number + " · " + o.owner + " · " + o.status,
        "Recepción",
        "Pedidos",
      )

  for (const t of data.tasks)
    if (t.status !== "Completada")
      add("Tarea abierta", t.id, t.title, staff(t.employee), "Tareas")

  return items
}

export function recordHandover(data, recipient, note, actor) {
  const employee = data.employees.find(
    (e) => e.id === recipient && e.status === "Activo",
  )

  if (!employee) throw Error("Selecciona a una persona activa del equipo.")

  const entry = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    actor,
    recipient: employee.name,
    recipientId: employee.id,
    note: note.trim(),
    items: pendingShiftWork(data),
    receivedAt: null,
  }

  return { ...data, handovers: [entry, ...(data.handovers || [])] }
}
