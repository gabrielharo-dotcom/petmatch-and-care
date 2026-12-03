import React, { useState, useEffect } from "react"
import { usePanel } from "../context/PanelContext"
import { day, id } from "../data/demo"
import { elapsed } from "../data/schedule"

const stages = [
  ["arrivedAt", "Registrar llegada", "En sala"],
  ["startedAt", "Iniciar consulta", "En consulta"],
  ["readyAt", "Finalizar consulta", "Lista para salir"],
  ["finishedAt", "Registrar salida", "Atención finalizada"],
]
const nextStage = (appointment) =>
  stages.findIndex(([field]) => !appointment[field])
export default function Reception() {
  const { data, pet, commit, avatar } = usePanel()
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])
  const appointments = data.appointments
    .filter(
      (a) =>
        (a.date === day() || (a.arrivedAt && !a.finishedAt)) &&
        a.status !== "Cancelada" &&
        (a.status !== "Completada" || a.finishedAt),
    )
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
  function advance(idValue, step) {
    const [field, , label] = stages[step],
      at = new Date().toISOString()
    commit((d) => {
      const record = d.appointments.find((a) => a.id === idValue)
      if (
        !record ||
        nextStage(record) !== step ||
        ["Completada", "Cancelada"].includes(record.status)
      )
        throw Error("La cita cambió. Revisa el estado actual.")
      return {
        ...d,
        appointments: d.appointments.map((a) =>
          a.id === idValue
            ? {
                ...a,
                [field]: at,
                status: step === 3 ? "Completada" : "Confirmada",
                history: [...(a.history || []), { at, text: label }],
              }
            : a,
        ),
        activity: [
          { id: id(), at, text: label + " · " + pet(record.pet)?.name },
          ...d.activity,
        ],
      }
    }, label)
  }
  return (
    <section className="schedule-section">
      <h2>Recepción de hoy</h2>
      <p>
        Registra cada paso del paciente para medir el tiempo de espera desde su
        llegada.
      </p>
      {!appointments.length && (
        <p className="empty">Sin citas previstas para hoy.</p>
      )}
      {appointments.map((a) => {
        const step = nextStage(a),
          state =
            step < 0
              ? stages[3][2]
              : step === 0
                ? "Por llegar"
                : stages[step - 1][2]
        return (
          <article className="schedule-line" key={a.id}>
            {avatar(pet(a.pet))}
            <div className="grow">
              <strong>
                {a.time} · {pet(a.pet)?.name}
              </strong>
              <small>
                {pet(a.pet)?.owner} · {a.reason}
              </small>
              <small>
                {state}
                {a.arrivedAt
                  ? " · Espera: " +
                    elapsed(a.arrivedAt, a.startedAt || now) +
                    " min"
                  : ""}
              </small>
            </div>
            {step >= 0 && (
              <button onClick={() => advance(a.id, step)}>
                {stages[step][1]}
              </button>
            )}
          </article>
        )
      })}
    </section>
  )
}
