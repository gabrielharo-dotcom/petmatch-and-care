import React, { useState } from "react"

import { usePanel } from "../context/PanelContext"

import { useAuth } from "../context/AuthContext"

import { matchPatients, mergePatients } from "../data/patientIdentity"

export function PatientIdentityFields({ initial }) {
  const { data, input } = usePanel()

  const [draft, setDraft] = useState({
    ...initial,
    species: initial.species || "Perro",
  })

  const matches = data.pets.filter((p) => matchPatients(draft, p))

  return (
    <div
      className="flow-fields"
      onChange={(e) =>
        setDraft((prev) => ({ ...prev, [e.target.name]: e.target.value }))
      }
    >
      {input("Nombre", "name", "text", initial.name)}
      <label>
        Especie
        <select name="species" defaultValue={draft.species}>
          <option>Perro</option>
          <option>Gato</option>
          <option>Otro</option>
        </select>
      </label>
      {input("Raza", "breed", "text", initial.breed)}
      {input("Edad", "age", "text", initial.age)}
      {input("Peso (kg)", "weight", "number", initial.weight, {
        min: 0.1,
        step: 0.1,
      })}
      {input("Nombre del dueño", "owner", "text", initial.owner)}
      {input("DNI de prueba", "dni", "text", initial.dni, {
        pattern: "[0-9]{8}",
        maxLength: 8,
      })}
      {input("Teléfono de prueba", "phone", "tel", initial.phone, {
        pattern: "[0-9]{9}",
        maxLength: 9,
      })}
      {input("Microchip (opcional)", "chip", "text", initial.chip, {
        required: false,
        maxLength: 32,
      })}
      {matches.length > 0 && (
        <div className="flow-note">
          <b>Posibles fichas duplicadas</b>
          {matches.map((p) => (
            <p key={p.id}>
              {p.name} · {p.owner} · {matchPatients(draft, p)}
            </p>
          ))}
          <label className="check">
            <input
              type="checkbox"
              key={matches.map((p) => p.id).join()}
              required
            />
            Revisé las coincidencias y deseo guardar esta ficha.
          </label>
        </div>
      )}
    </div>
  )
}

export function PatientDuplicates() {
  const { data, runCommand, error } = usePanel()

  const { user } = useAuth()

  const [choice, setChoice] = useState(null)

  const pairs = []

  data.pets.forEach((p, index) => {
    for (const q of data.pets.slice(index + 1))
      if (matchPatients(p, q)) pairs.push([p, q])
  })

  return (
    <details className="flow-box">
      <summary>Revisar posibles duplicados ({pairs.length})</summary>
      {!pairs.length && <p>No hay coincidencias entre las fichas actuales.</p>}
      {pairs.map(([a, b]) => (
        <div key={a.id + b.id} className="flow-note">
          <b>{matchPatients(a, b)}</b>
          {[a, b].map((p) => (
            <div className="flow-row" key={p.id}>
              <div>
                <strong>
                  {p.name} · {p.owner}
                </strong>
                <small>
                  {[p.breed, p.age, p.dni, p.phone, p.chip]
                    .filter(Boolean)
                    .join(" · ")}{" "}
                  · {data.visits.filter((v) => v.pet === p.id).length}{" "}
                  atenciones
                </small>
              </div>
              <button
                onClick={() => setChoice([p.id, p.id === a.id ? b.id : a.id])}
              >
                Conservar esta ficha
              </button>
            </div>
          ))}
          {choice &&
            [a.id, b.id].includes(choice[0]) &&
            [a.id, b.id].includes(choice[1]) && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (
                    await runCommand("clinical/patients/merge",{keep:choice[0],remove:choice[1]},
                      (d) => mergePatients(d, ...choice, user.name),
                      "Fichas unificadas",
                    )
                  )
                    setChoice(null)
                }}
              >
                <p>
                  Se reunirán los antecedentes y las citas en la ficha elegida.
                  Los permisos externos requerirán una nueva autorización.
                </p>
                <button className="primary">Confirmar unificación</button>
                <button type="button" onClick={() => setChoice(null)}>
                  Volver
                </button>
              </form>
            )}
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
    </details>
  )
}
