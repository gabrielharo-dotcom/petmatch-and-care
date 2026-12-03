import React from "react"

export function WorkflowHistory({ events }) {
  return (
    <details className="care-history">
      <summary>Ver seguimiento</summary>
      <ol>
        {events.map((e, i) => (
          <li key={i}>
            <b>{e.text}</b> · {e.actor}
            <small>{new Date(e.at).toLocaleString("es-PE")}</small>
            {e.note && <p>{e.note}</p>}
          </li>
        ))}
      </ol>
    </details>
  )
}
export function PatientField({ pets, value, onChange }) {
  return (
    <label>
      Paciente
      <select required value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Selecciona una mascota</option>
        {pets.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} · {p.owner}
          </option>
        ))}
      </select>
    </label>
  )
}
export function StaffField({ employees, value, onChange }) {
  return (
    <label>
      Responsable
      <select required value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Selecciona al responsable</option>
        {employees
          .filter((e) => e.status === "Activo")
          .map((e) => (
            <option value={e.id} key={e.id}>
              {e.name} · {e.role}
            </option>
          ))}
      </select>
    </label>
  )
}
