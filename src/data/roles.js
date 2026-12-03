const views = {
  Recepción: [
    "Agenda",
    "Mensajes",
    "Presupuestos",
    "Productos",
    "Pedidos",
    "Tienda",
    "Tareas",
    "Entrega de turno",
  ],

  Veterinaria: [
    "Agenda",
    "Pacientes",
    "Vacunación",
    "Laboratorio",
    "Presupuestos",
    "Accesos",
    "Tareas",
  ],

  Asistente: ["Tareas"],
}

export function canOpen(role, view) {
  return !role || role === "Administrador" || (views[role] || []).includes(view)
}

export function homeFor(role) {
  return (
    {
      Recepción: "agenda",
      Veterinaria: "pacientes",
      Asistente: "tareas",
      Propietario: "propietario",
    }[role] || "inicio"
  )
}
