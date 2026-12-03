import React, { useState } from "react"
import { ArrowUpRight, CalendarDays, Clock3, PawPrint, Syringe } from "lucide-react"
import { usePanel } from "../context/PanelContext"
import { day, photos } from "../data/demo"
import "./dashboard.css"

function WeekChart({ appointments }) {
  const [offset, setOffset] = useState(0)
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = day(offset + index)
    return {
      date,
      label: new Date(date + "T12:00:00").toLocaleDateString("es-PE", { weekday: "short" }),
      count: appointments.filter(a => a.date === date && a.status !== "Cancelada").length,
    }
  })
  const max = Math.max(1, ...days.map(d => d.count))
  return <section className="db-card db-chart">
    <header><h2>Citas por día</h2><select aria-label="Período del gráfico" value={offset} onChange={e => setOffset(Number(e.target.value))}>
      <option value={0}>Próximos 7 días</option><option value={-6}>Últimos 7 días</option>
    </select></header>
    <div className="db-series">{days.map(d => <div key={d.date} className="db-column" aria-label={d.date + ": " + d.count + " citas"}>
      <div className="db-track"><i style={{ height: (d.count / max * 72) + "%" }}><b>{d.count}</b></i></div>
      <span>{d.label} {Number(d.date.slice(-2))}</span>
    </div>)}</div>
  </section>
}

export default function Dashboard() {
  const { data, view, pet, avatar, badge, navigate, alerts, setDate, setStatus } = usePanel()
  if (view !== "Inicio") return null
  const today = day()
  const appointments = data.appointments
  const upcoming = appointments.filter(a => a.date >= today && ["Confirmada", "Pendiente"].includes(a.status))
    .sort((a,b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0,5)
  const stats = [
    ["Citas de hoy", appointments.filter(a => a.date === today && a.status !== "Cancelada").length, CalendarDays, "orange", () => { navigate("Agenda"); setDate(today) }],
    ["Por confirmar", appointments.filter(a => a.status === "Pendiente").length, Clock3, "violet", () => { navigate("Agenda"); setStatus("Pendiente") }],
    ["Pacientes registrados", data.pets.length, PawPrint, "green", () => navigate("Pacientes")],
    ["Vacunas por revisar", alerts.length, Syringe, "blue", () => navigate("Vacunación")],
  ]
  return <div className="clinic-overview">
    <div className="db-stats">{stats.map(([label, value, Icon, color, action]) =>
      <button key={label} className={"db-stat " + color} onClick={action}>
        <span className="db-stat-head"><i><Icon size={19}/></i><ArrowUpRight size={15}/></span>
        <strong>{value}</strong><span>{label}</span>
      </button>)}</div>
    <div className="db-grid">
      <div className="db-workday">
        <WeekChart appointments={appointments}/>
        <div className="db-lists">
          <section className="db-card"><header><h2>Próximas citas</h2><button onClick={() => navigate("Agenda")}>Ver todas <ArrowUpRight size={15}/></button></header>
            {upcoming.map(a => <div key={a.id} className="db-appointment">
              {avatar(pet(a.pet))}<div><b>{pet(a.pet)?.name}</b><small>{a.reason}</small></div>
              <time><b>{a.time}</b><small>{a.date === today ? "Hoy" : new Date(a.date+"T12:00:00").toLocaleDateString("es-PE",{day:"numeric",month:"short"})}</small></time>{badge(a.status)}
            </div>)}
            {!upcoming.length && <p>No hay citas próximas.</p>}
          </section>
          <section className="db-card"><header><h2>Actividad reciente</h2></header>
            {data.activity.slice(0,5).map(a => <div className="db-event" key={a.id}><i/><div>{a.text}<small>{new Date(a.at).toLocaleString("es-PE",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</small></div></div>)}
            {!data.activity.length && <p>Todavía no hay actividad registrada.</p>}
          </section>
        </div>
      </div>
      <div className="db-benito"><img src={photos[2]} alt="Benito, gato de PetMatch & Care"/>
        <div><small>Benito · PetMatch & Care</small><h2>La agenda de<br/>tu clínica</h2>
        <button onClick={() => navigate("Agenda")}>Abrir agenda <ArrowUpRight size={15}/></button></div>
      </div>
    </div>
  </div>
}
