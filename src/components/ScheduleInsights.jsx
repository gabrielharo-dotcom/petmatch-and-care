import { followUpStatus } from "../data/clinicalWorkflow"

import React from "react"

import { usePanel } from "../context/PanelContext"

import { day } from "../data/demo"

import { elapsed } from "../data/schedule"

export default function ScheduleInsights() {
  const { data } = usePanel()

  const start = day(-29),
    end = day()

  const appointments = data.appointments.filter(
    (a) => a.date >= start && a.date <= end,
  )

  const canceled = appointments.filter((a) => a.status === "Cancelada")

  const hours = new Map(),
    waits = new Map()

  canceled.forEach((a) => {
    const hour = a.time.slice(0, 2) + ":00"
    hours.set(hour, (hours.get(hour) || 0) + 1)
  })

  appointments
    .filter((a) => a.arrivedAt && a.startedAt)
    .forEach((a) => {
      const service = a.service || "Consulta general"

      const counts = waits.get(service) || { minutes: 0, count: 0 }

      counts.minutes += elapsed(a.arrivedAt, a.startedAt)
      counts.count += 1
      waits.set(service, counts)
    })

  return (
    <section className="schedule-section">
      <h2>Indicadores de jornada</h2>
      <p>
        Citas del {start} al {end} · {appointments.length} en total.
      </p>
      <div className="schedule-stats">
        <div>
          <h3>Cancelaciones por hora</h3>
          {!hours.size && (
            <p>No se registraron cancelaciones en este período.</p>
          )}
          {[...hours]
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
            .map(([hour, count]) => (
              <div key={hour} className="schedule-line">
                <b>{hour}</b>
                <span>
                  {count} de {canceled.length}
                </span>
              </div>
            ))}
        </div>
        <div>
          <h3>Espera media por servicio</h3>
          {!waits.size && (
            <p>
              Se calcula al registrar la llegada y el inicio de consulta en
              recepción.
            </p>
          )}
          {[...waits]
            .sort(
              (a, b) => b[1].minutes / b[1].count - a[1].minutes / a[1].count,
            )
            .map(([service, stats]) => (
              <div className="schedule-line" key={service}>
                <b>{service}</b>
                <span>
                  {Math.round(stats.minutes / stats.count)} min · {stats.count}{" "}
                  citas
                </span>
              </div>
            ))}
        </div>
        <div>
          <h3>Controles por agendar</h3>
          <strong>
            {
              data.visits.filter(
                (v) =>
                  v.next &&
                  followUpStatus(v, data.appointments) === "Por agendar",
              ).length
            }
          </strong>
          <p>Consultas con una fecha de control y sin cita vinculada.</p>
        </div>
      </div>
    </section>
  )
}
