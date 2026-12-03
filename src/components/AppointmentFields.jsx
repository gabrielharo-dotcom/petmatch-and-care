import React, { useState } from "react"

import { day } from "../data/demo"

import {
  clinicians,
  services,
  scheduleSpec,
  availableTimes,
} from "../data/schedule"

export default function AppointmentFields({ data, item }) {
  const current = scheduleSpec(item)

  const [service, setService] = useState(current.service)

  const [duration, setDuration] = useState(
    item.duration ||
      (item.id
        ? current.duration
        : data.serviceDurations?.[current.service] || current.duration),
  )

  const [room, setRoom] = useState(current.resource)

  const [time, setTime] = useState(item.time || "09:00")

  const [feedback, setFeedback] = useState("")

  function suggest(event) {
    const form = Object.fromEntries(new FormData(event.currentTarget.form))

    if (!form.pet) return setFeedback("Selecciona primero una mascota.")

    const options = availableTimes(data, { ...form, id: item.id })

    const next = options.find((t) => t >= time) || options[0]

    if (next) setTime(next)

    setFeedback(
      next
        ? "Horario disponible: " + next
        : "No hay cupos entre las 09:00 y las 19:00. Revisa otra fecha o consultorio.",
    )
  }

  return (
    <fieldset className="schedule-fields" onChange={() => setFeedback("")}>
      <legend>Servicio y disponibilidad</legend>
      <label>
        Servicio
        <select
          name="service"
          value={service}
          onChange={(e) => {
            const chosen = e.target.value

            setService(chosen)
            setDuration(
              data.serviceDurations?.[chosen] || services[chosen].duration,
            )
            setRoom(services[chosen].resources[0])
          }}
        >
          {Object.keys(services).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <div className="form-grid">
        <label>
          Duración (min)
          <input
            name="duration"
            type="number"
            min="5"
            max="240"
            required
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
          />
        </label>
        <label>
          Recurso
          <select
            name="resource"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
          >
            {services[service].resources.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          Fecha
          <input
            name="date"
            type="date"
            min={day()}
            defaultValue={item.date || day()}
            required
          />
        </label>
        <label>
          Hora
          <input
            name="time"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            required
          />
        </label>
      </div>
      <label>
        Profesional
        <select
          name="professional"
          required
          defaultValue={current.professional}
        >
          {clinicians(data).map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </select>
      </label>
      <button type="button" onClick={suggest}>
        Buscar horario disponible
      </button>
      {feedback && <p role="status">{feedback}</p>}
    </fieldset>
  )
}
