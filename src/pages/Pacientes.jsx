import { ConsultationBrief, FollowUpQueue } from "../components/ClinicalOverview"
import { HomeFollowUp } from "../components/HomeFollowUp"
import HistoryTools from "../components/HistoryTools"

import React from "react"
import AccountInvite from "../components/AccountInvite"
import { usePanel } from "../context/PanelContext"
import { day, clinic, photos } from "../data/demo"
export default function Pacientes() {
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
      {view === "Pacientes" && !active && (
        <section>
          <div className="filters">
            <input
              aria-label="Buscar pacientes"
              placeholder="Buscar mascota, dueño o DNI…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              value={species}
              onChange={(e) => setSpecies(e.target.value)}
              aria-label="Especie"
            >
              <option value="">Todas las especies</option>
              <option>Perro</option>
              <option>Gato</option>
              <option>Otro</option>
            </select>
            <button className="primary" onClick={() => open("Mascota")}>
              ＋ Registrar mascota
            </button>
          </div>
          <FollowUpQueue/>
          <div className="pet-grid">
            {pets
              .filter(
                (p) =>
                  (!species || p.species === species) &&
                  `${p.name} ${p.owner} ${p.dni}`
                    .toLowerCase()
                    .includes(search.toLowerCase()),
              )
              .map((p) => (
                <button
                  className="pet-card"
                  key={p.id}
                  onClick={() => setSelected(p.id)}
                >
                  {avatar(p)}
                  <h2>{p.name}</h2>
                  <p>
                    {p.species} · {p.breed}
                  </p>
                  <small>{p.owner}</small>
                  <span>Ver ficha clínica →</span>
                </button>
              ))}
          </div>
          {!pets.some(
            (p) =>
              (!species || p.species === species) &&
              `${p.name} ${p.owner} ${p.dni}`
                .toLowerCase()
                .includes(search.toLowerCase()),
          ) && (
            <p className="empty">
              No encontramos pacientes para esta búsqueda.
            </p>
          )}
        </section>
      )}
      {active && view === "Pacientes" && (
        <>
          <button onClick={() => setSelected(null)}>
            ← Todos los pacientes
          </button>
          <section className="profile">
            {avatar(active)}
            <div>
              <h2>{active.name}</h2>
              <p>
                {active.species} · {active.breed} · {active.age} ·{" "}
                {active.weight} kg
              </p>
              <small>
                {active.owner} · DNI de prueba {active.dni} · {active.phone}
              </small>
            </div>
            <div className="profile-actions">
              <HistoryTools />
              <button onClick={() => open("Mascota", active)}>
                Editar ficha y foto
              </button>
            </div>
          </section>
          <AccountInvite key={active.id} target={active.id} kind="owner" email={active.email || ""}/>
          <ConsultationBrief patient={active}/>
          <section>
            <div className="section-title">
              <h2>Historial de atenciones</h2>
              <button className="primary" onClick={() => open("Atención")}>
                ＋ Nueva atención
              </button>
            </div>
            {data.visits.filter((v) => v.pet === selected).length === 0 && (
              <p className="empty">Todavía no hay atenciones registradas.</p>
            )}
            {data.visits
              .filter((v) => v.pet === selected)
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((v) => (
                <article key={v.id} id={"visit-"+v.id}>
                  <small>
                    {v.date} · {v.origin} ·{" "}
                    {v.professional || "Equipo clínico de prueba"}
                  </small>
                  <h3>{v.reason}</h3>
                  <p>
                    <b>Diagnóstico:</b> {v.diagnosis}
                  </p>
                  <p>
                    <b>Tratamiento:</b> {v.treatment}
                  </p>
                  <small>
                    Peso: {v.weight} kg · Próximo control:{" "}
                    {v.next || "Sin definir"}
                  </small>
                  <HomeFollowUp visit={v}/>
                </article>
              ))}
          </section>
          <section>
            <h2>Citas de {active.name}</h2>
            {data.appointments
              .filter((a) => a.pet === selected)
              .map((a) => (
                <div className="row" key={a.id}>
                  <b>
                    {a.date} · {a.time}
                  </b>
                  <span>{a.reason}</span>
                  {badge(a.status)}
                </div>
              ))}
          </section>
        </>
      )}
    </>
  )
}
