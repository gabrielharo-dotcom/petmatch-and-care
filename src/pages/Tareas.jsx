import React, { useState } from "react"
import {
  Plus,
  Clock,
  MoreHorizontal,
  UserRound,
  Users,
  Mail,
  CheckCheck,
} from "lucide-react"
import { usePanel } from "../context/PanelContext"
import { backendEnabled } from "../data/backend"
import AccountInvite from "../components/AccountInvite"
import "../pages/owner.css"
import { day } from "../data/demo"
export function Empleados() {
  const { data, update, open, badge, notify } = usePanel()
  return (
    <section>
      <div className="section-title">
        <div>
          <h2>Un equipo para cuidar</h2>
          <p>Personal y roles operativos de tu clínica.</p>
        </div>
        <button className="primary" onClick={() => open("Empleado")}>
          <Plus size={17} /> Nuevo empleado
        </button>
      </div>
      <div className="employee-grid">
        {data.employees.map((e) => (
          <article className="employee-card" key={e.id}>
            <div className="employee-initials">
              {e.name
                .split(" ")
                .map((w) => w[0])
                .slice(0, 2)
                .join("")}
            </div>
            <h3>{e.name}</h3>
            <p>{e.role}</p>
            <small>
              <Mail size={13} /> {e.email}
            </small>
            {badge(e.status)}
            <div className="actions">
              <button onClick={() => open("Empleado", e)}>Editar</button>
              <button
                onClick={() => {
                  if (
                    e.status === "Activo" &&
                    data.tasks.some(
                      (t) => t.employee === e.id && t.status !== "Completada",
                    )
                  )
                    return notify(
                      "Reasigna o completa sus tareas antes de desactivar.",
                    )
                  update(
                    "employees",
                    {
                      ...e,
                      status: e.status === "Activo" ? "Inactivo" : "Activo",
                    },
                    "Estado del empleado actualizado",
                  )
                }}
              >
                {e.status === "Activo" ? "Desactivar" : "Activar"}
              </button>
            </div>
            {e.status==="Activo" && <AccountInvite target={e.id} kind="staff" email={e.email}/>}
          </article>
        ))}
      </div>
      <p className="hint">
        {backendEnabled ? "Los permisos de cada cuenta siguen el rol y el estado del integrante." : "Los roles individuales están disponibles en la versión conectada a la API."}
      </p>
    </section>
  )
}
export default function Tareas() {
  const { data, update, open, badge, role } = usePanel(),
    [employee, setEmployee] = useState(""),
    [priority, setPriority] = useState("")
  const tasks = data.tasks.filter(
    (t) =>
      (!employee || t.employee === employee) &&
      (!priority || t.priority === priority),
  )
  return (
    <>
      <div className="module-heading">
        <p>Responsabilidades claras para cada día.</p>
        {(!role || role==="Administrador") && <button className="primary" onClick={() => open("Tarea")}>
          <Plus size={17} /> Nueva tarea
        </button>}
      </div>
      <div className="filters">
        <select
          aria-label="Filtrar responsable"
          value={employee}
          onChange={(e) => setEmployee(e.target.value)}
        >
          <option value="">Todo el equipo</option>
          {data.employees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Prioridad"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
        >
          <option value="">Todas las prioridades</option>
          <option>Alta</option>
          <option>Media</option>
          <option>Baja</option>
        </select>
        <button
          onClick={() => {
            setEmployee("")
            setPriority("")
          }}
        >
          Limpiar
        </button>
      </div>
      <div className="kanban">
        {["Pendiente", "En curso", "Completada"].map((state) => (
          <section className="kanban-column" key={state}>
            <h2>
              <span className={"state-dot state-" + state.replace(" ", "")} />
              {state}
              <span className="count">
                {tasks.filter((t) => t.status === state).length}
              </span>
            </h2>
            {tasks
              .filter((t) => t.status === state)
              .map((t) => (
                <article className="task-card" key={t.id}>
                  <div className="section-title">
                    {badge(t.priority)}
                    {(!role || role==="Administrador") && <button
                      className="icon-button"
                      aria-label={"Editar " + t.title}
                      onClick={() => open("Tarea", t)}
                    >
                      <MoreHorizontal size={18} />
                    </button>}
                  </div>
                  <h3>{t.title}</h3>
                  <p>{t.description}</p>
                  <small
                    className={
                      t.due < day() && state !== "Completada" ? "overdue" : ""
                    }
                  >
                    <Clock size={13} /> {t.due}
                    {t.due < day() && state !== "Completada"
                      ? " · Vencida"
                      : ""}
                  </small>
                  <div className="task-assignee">
                    <UserRound size={15} />
                    {data.employees.find((e) => e.id === t.employee)?.name ||
                      "Sin asignar"}
                  </div>
                  <select
                    aria-label={"Estado de " + t.title}
                    value={t.status}
                    onChange={(e) =>
                      update(
                        "tasks",
                        { ...t, status: e.target.value },
                        "Estado de tarea actualizado",
                      )
                    }
                  >
                    <option>Pendiente</option>
                    <option>En curso</option>
                    <option>Completada</option>
                  </select>
                </article>
              ))}
            {!tasks.some((t) => t.status === state) && (
              <div className="empty-kanban">
                <CheckCheck size={25} />
                <p>No hay tareas en este estado.</p>
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  )
}
