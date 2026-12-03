import React, { useState } from "react"
import { usePanel } from "../context/PanelContext"
import { day } from "../data/demo"
import { administerVaccine } from "../data/clinicOperations"

export default function VaccineApplication({ petId }) {
  const { data, runCommand, error, setModal } = usePanel()
  const available = (data.vaccineLots || [])
    .filter((l) => l.stock > 0 && l.expires >= day())
    .sort((a, b) => a.expires.localeCompare(b.expires))
  const [lotId, setLotId] = useState(available[0]?.id || "")
  const lot = available.find((l) => l.id === lotId)
  function submit(e) {
    e.preventDefault()
    const values = Object.fromEntries(new FormData(e.currentTarget))
    runCommand("vaccination/applications",values,
      (d) => administerVaccine(d, values),
      "Aplicación guardada y stock actualizado",
    )
  }
  return (
    <form onSubmit={submit}>
      <label>
        Paciente
        <select name="pet" defaultValue={petId || ""} required>
          <option value="">Selecciona una mascota</option>
          {data.pets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {p.owner}
            </option>
          ))}
        </select>
      </label>
      <label>
        Lote disponible
        <select
          name="lotId"
          value={lotId}
          onChange={(e) => setLotId(e.target.value)}
          required
        >
          <option value="">Selecciona un lote</option>
          {available.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name} · {l.lot} · {l.stock} dosis · vence {l.expires}
            </option>
          ))}
        </select>
      </label>
      {!available.length && (
        <p role="status">Registra primero un lote vigente en Vacunación.</p>
      )}
      <div className="form-grid">
        <label>
          Fecha de aplicación
          <input
            name="date"
            type="date"
            required
            min={lot?.received}
            max={day()}
            defaultValue={day()}
          />
        </label>
        <label>
          Próxima dosis
          <input name="next" type="date" required />
        </label>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="modal-footer">
        <button type="button" onClick={() => setModal(null)}>
          Cancelar
        </button>
        <button className="primary" disabled={!available.length}>
          Registrar aplicación
        </button>
      </div>
    </form>
  )
}
