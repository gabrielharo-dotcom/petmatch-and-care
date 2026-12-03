import { services, scheduleSpec } from "../data/schedule"
import WaitingList from "../components/WaitingList"
import Reception from "../components/Reception"
import ScheduleInsights from "../components/ScheduleInsights"
import React from "react"
import { usePanel } from "../context/PanelContext"
import { day, clinic, photos } from "../data/demo"
import Calendar from "../components/Calendar"
export default function Agenda() {
  const [tab,setTab] = React.useState("Citas")
  const {
    data,
    setData,
    view,
    collapsed,
    setCollapsed,
    selected,
    setSelected,
    modal,
    setModal,
    search,
    setSearch,
    date,
    setDate,
    status,
    setStatus,
    species,
    setSpecies,
    toast,
    error,
    photo,
    pets,
    pet,
    active,
    commit,
    update,
    open,
    avatar,
    badge,
    astate,
    alerts,
    navigate,
    loadPhoto,
    save,
    input,
    petSelect,
    appointments,
    celebrate,
  } = usePanel()
  return (
    <>
      {view === "Agenda" && <div className="filters">{["Citas","Recepción","Lista de espera","Indicadores"].map(t=><button key={t} className={tab===t ? "primary" : ""} aria-pressed={tab===t} onClick={()=>setTab(t)}>{t}</button>)}</div>}
      {view === "Agenda" && tab === "Recepción" && <Reception/>}
      {view === "Agenda" && tab === "Lista de espera" && <WaitingList/>}
      {view === "Agenda" && tab === "Indicadores" && <ScheduleInsights/>}
      {view === "Agenda" && tab === "Citas" && (
        <section>
          <details className="flow-box"><summary>Duración habitual por servicio</summary>
            <form className="schedule-fields" onSubmit={e=>{
              e.preventDefault()
              const durations = Object.fromEntries(Array.from(new FormData(e.currentTarget), ([name,value])=>[name,Number(value)]))
              commit(d=>({...d,serviceDurations:durations}),"Duraciones guardadas")
            }}>{Object.entries(services).map(([name,spec])=><label key={name}>{name} (min)<input type="number" name={name} min="5" max="240" required defaultValue={data.serviceDurations?.[name] || spec.duration}/></label>)}
            <button>Guardar duraciones</button></form></details>
          <Calendar value={date} onChange={setDate} />
          <div className="filters">
            <input
              aria-label="Buscar citas"
              placeholder="Mascota, propietario o motivo…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <input
              aria-label="Fecha de citas"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <select
              aria-label="Estado de citas"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">Todos los estados</option>
              {["Pendiente", "Confirmada", "Completada", "Cancelada"].map(
                (s) => (
                  <option key={s}>{s}</option>
                ),
              )}
            </select>
            <button
              onClick={() => {
                setDate("")
                setStatus("")
                setSearch("")
              }}
            >
              Limpiar filtros
            </button>
          </div>
          {!appointments.length && (
            <p className="empty">No hay citas para estos filtros.</p>
          )}
          {appointments
            .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
            .map((a) => (
              <div className="appointment" key={a.id}>
                <div className="time">
                  <b>{a.time}</b>
                  <small>{a.date}</small>
                </div>
                {avatar(pet(a.pet))}
                <div className="grow">
                  <b>{pet(a.pet)?.name}</b>
                  <small>
                    {pet(a.pet)?.owner} · {a.reason} ·{" "}
                    {data.employees.find(
                      (e) => e.id === (a.professional || "e1"),
                    )?.name || "Equipo clínico"}
                  </small>
                </div>
                <small>{scheduleSpec(a).resource} · {scheduleSpec(a).duration} min</small>
                {badge(a.status)}
                <div className="actions">
                  {a.status === "Pendiente" && (
                    <button
                      onClick={() =>
                        update(
                          "appointments",
                          { ...a, status: "Confirmada" },
                          "Cita confirmada",
                        )
                      }
                    >
                      Confirmar
                    </button>
                  )}
                  {a.status === "Confirmada" && !a.arrivedAt && (
                    <button
                      onClick={() =>
                        update(
                          "appointments",
                          { ...a, status: "Completada" },
                          "Cita completada",
                        )
                      }
                    >
                      Completar
                    </button>
                  )}
                  {!a.arrivedAt && !["Completada", "Cancelada"].includes(a.status) && (
                    <>
                      <button onClick={() => open("Reprogramar", a)}>
                        Reprogramar
                      </button>
                      <button
                        className="danger"
                        onClick={() => open("Cancelar", a)}
                      >
                        Cancelar
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
        </section>
      )}
    </>
  )
}
