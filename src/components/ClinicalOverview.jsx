import React, { useState } from "react"

import { usePanel } from "../context/PanelContext"

import { day } from "../data/demo"

import { followUpStatus, editVisit } from "../data/clinicalWorkflow"

export function ConsultationBrief({ patient }) {
  const { data } = usePanel()

  const visits = data.visits
    .filter((v) => v.pet === patient.id)
    .sort((a, b) => b.date.localeCompare(a.date))

  const appointment = data.appointments
    .filter(
      (a) =>
        a.pet === patient.id &&
        a.date >= day() &&
        !["Cancelada", "Completada"].includes(a.status),
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0]

  const vaccines = data.vaccines
    .filter((v) => v.pet === patient.id)
    .sort((a, b) => b.date.localeCompare(a.date))

  const last = visits[0]

  return (
    <section>
      <h2>Preparar consulta de {patient.name}</h2>
      <p>
        <b>Próxima cita</b> ·{" "}
        {appointment
          ? appointment.date +
            " a las " +
            appointment.time +
            " · " +
            appointment.reason
          : "Sin cita próxima"}
      </p>
      {last ? (
        <>
          <p>
            <b>Última atención</b> ·{" "}
            <a
              href={"#visit-" + last.id}
              onClick={(e) => {
                e.preventDefault()
                document
                  .getElementById("visit-" + last.id)
                  ?.scrollIntoView({ block: "center" })
              }}
            >
              {last.date} · {last.origin}
            </a>
          </p>
          <p>{last.diagnosis}</p>
          <p>
            <b>Últimas indicaciones</b> · {last.treatment}
          </p>
        </>
      ) : (
        <p>Sin atenciones anteriores.</p>
      )}
      <p>
        <b>Evolución de peso</b> ·{" "}
        {visits
          .filter((v) => v.weight)
          .slice(0, 4)
          .reverse()
          .map((v) => v.date + " · " + v.weight + " kg")
          .join(" → ") || "Sin pesajes en consultas"}
      </p>
      <details>
        <summary>Vacunas y controles registrados ({vaccines.length})</summary>
        {vaccines.map((v) => (
          <p key={v.id}>
            {v.name} · Aplicación {v.date} · Lote {v.lot} · Próxima dosis{" "}
            {v.next}
          </p>
        ))}
      </details>
    </section>
  )
}

export function FollowUpQueue() {
  const { data, open, setSelected, commit, error, pet } = usePanel()

  const [status, setStatus] = useState("Por agendar")

  const visits = data.visits
    .filter((v) => v.next && followUpStatus(v, data.appointments) === status)
    .sort((a, b) => a.next.localeCompare(b.next))

  return (
    <details className="flow-box">
      <summary>Controles de seguimiento</summary>
      <label>
        Estado del control
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          {["Por agendar", "Agendado", "Resuelto"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      {!visits.length && <p>No hay controles en este estado.</p>}
      {visits.map((v) => (
        <div className="flow-row" key={v.id}>
          <div>
            <b>
              {pet(v.pet)?.name} · {v.next}
            </b>
            <small>
              {v.reason} · Atención del {v.date}
            </small>
          </div>
          <label>
            Responsable
            <select
              value={v.followUpAssignee || ""}
              onChange={(e) => {
                const owner = e.target.value
                commit(
                  (d) =>
                    editVisit(d, v.id, (x) => ({
                      ...x,
                      followUpAssignee: owner,
                    })),
                  "Responsable actualizado",
                )
              }}
            >
              <option value="">Por asignar</option>
              {data.employees
                .filter(
                  (e) => e.status === "Activo" || e.id === v.followUpAssignee,
                )
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
            </select>
          </label>
          <button onClick={() => setSelected(v.pet)}>Abrir ficha</button>
          {status === "Por agendar" && (
            <button
              onClick={() =>
                open("Cita", {
                  pet: v.pet,
                  date: v.next < day() ? day() : v.next,
                  reason: "Control · " + v.reason,
                  service: "Control de seguimiento",
                  duration: 20,
                  followUpVisit: v.id,
                })
              }
            >
              Agendar control
            </button>
          )}
          {status !== "Resuelto" && (
            <button
              onClick={() =>
                commit(
                  (d) =>
                    editVisit(d, v.id, (x) => ({ ...x, followUpClosed: true })),
                  "Control resuelto",
                )
              }
            >
              Marcar resuelto
            </button>
          )}
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
    </details>
  )
}
