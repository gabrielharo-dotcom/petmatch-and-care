import React, { useState } from "react"

import { usePanel } from "../context/PanelContext"

import { day, id } from "../data/demo"

import {
  clinicians,
  defaultService,
  services,
  candidateFor,
  useVacancy,
} from "../data/schedule"

export default function WaitingList() {
  const { data, pet, commit, runCommand, notify } = usePanel()

  const [service, setService] = useState(defaultService)

  const [adding, setAdding] = useState(false)

  const entries = (data.waitlist || []).filter((e) => e.status === "En espera")

  const canceled = data.appointments
    .filter(
      (a) => a.status === "Cancelada" && !a.replacementId && a.date >= day(),
    )

    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))

  async function add(event) {
    event.preventDefault()

    const form = Object.fromEntries(new FormData(event.currentTarget))

    if (form.to < form.from || form.latest <= form.earliest)
      return notify("Comprueba las fechas y el intervalo horario.")

    const entry = {
      ...form,
      id: id(),
      service,
      duration: data.serviceDurations?.[service] || services[service].duration,
      status: "En espera",
    }

    if (
      await commit(
        (d) => ({ ...d, waitlist: [...(d.waitlist || []), entry] }),
        "Solicitud en espera registrada",
      )
    )
      setAdding(false)
  }

  return (
    <section className="schedule-section">
      <div className="section-title">
        <h2>Lista de espera</h2>
        <button className="primary" onClick={() => setAdding(!adding)}>
          {adding ? "Cerrar formulario" : "Añadir solicitud"}
        </button>
      </div>
      {adding && (
        <form className="schedule-fields" onSubmit={add}>
          <label>
            Paciente
            <select name="pet" required defaultValue="">
              <option value="" disabled>
                Seleccionar mascota
              </option>
              {data.pets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.owner}
                </option>
              ))}
            </select>
          </label>
          <div className="form-grid">
            <label>
              Servicio
              <select
                value={service}
                onChange={(e) => setService(e.target.value)}
              >
                {Object.keys(services).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Profesional
              <select name="professional">
                <option value="">Cualquier profesional</option>
                {clinicians(data).map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Desde
              <input
                type="date"
                name="from"
                min={day()}
                defaultValue={day()}
                required
              />
            </label>
            <label>
              Hasta
              <input
                type="date"
                name="to"
                min={day()}
                defaultValue={day(14)}
                required
              />
            </label>
            <label>
              Disponible desde
              <input
                type="time"
                name="earliest"
                defaultValue="09:00"
                required
              />
            </label>
            <label>
              Disponible hasta
              <input type="time" name="latest" defaultValue="19:00" required />
            </label>
          </div>
          <button className="primary">Registrar solicitud</button>
        </form>
      )}
      <p>
        Las cancelaciones se comparan con el servicio, la duración, el
        profesional y la disponibilidad del propietario.
      </p>
      {!entries.length && (
        <p className="empty">No hay pacientes en lista de espera.</p>
      )}
      {entries.map((entry) => {
        const slots = canceled.filter((slot) => candidateFor(data, entry, slot))

        return (
          <article className="schedule-line" key={entry.id}>
            <div>
              <strong>
                {pet(entry.pet)?.name} · {entry.service}
              </strong>
              <small>
                {pet(entry.pet)?.owner} · {entry.from} al {entry.to} ·{" "}
                {entry.earliest}–{entry.latest}
              </small>
            </div>
            {slots.length ? (
              <form
                className="schedule-inline"
                onSubmit={(event) => {
                  event.preventDefault()

                  const slotId = new FormData(event.currentTarget).get("slot")

                  runCommand("agenda/reassign",{entry:entry.id,slot:slotId},
                    (d) => useVacancy(d, entry.id, slotId),
                    "Cita registrada",
                  )
                }}
              >
                <label>
                  Cupo compatible
                  <select name="slot">
                    {slots.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.date} · {s.time} ·{" "}
                        {
                          data.employees.find(
                            (e) => e.id === (s.professional || "e1"),
                          )?.name
                        }
                      </option>
                    ))}
                  </select>
                </label>
                <button className="primary">Confirmar asignación</button>
              </form>
            ) : (
              <small>Sin cupos liberados compatibles.</small>
            )}
            <button
              onClick={() =>
                commit(
                  (d) => ({
                    ...d,
                    waitlist: d.waitlist.map((e) =>
                      e.id === entry.id ? { ...e, status: "Retirada" } : e,
                    ),
                  }),
                  "Solicitud retirada",
                )
              }
            >
              Retirar solicitud
            </button>
          </article>
        )
      })}
    </section>
  )
}
