import React, { useState } from "react"
import { usePanel } from "../context/PanelContext"
import { day } from "../data/demo"
import { receiveLot } from "../data/clinicOperations"
import "./clinical-operations.css"

export default function Vacunacion() {
  const {
    data,
    view,
    open,
    search,
    setSearch,
    pet,
    badge,
    avatar,
    runCommand,
    error,
  } = usePanel()
  const [receiving, setReceiving] = useState(false)
  const [trace, setTrace] = useState(null)
  if (view !== "Vacunación") return null
  const lots = data.vaccineLots || []
  const selectedLot = lots.find((l) => l.id === trace)
  async function receive(e) {
    e.preventDefault()
    const form = Object.fromEntries(new FormData(e.currentTarget))
    if (await runCommand("vaccination/lots",form,(d) => receiveLot(d, form), "Ingreso registrado", true))
      setReceiving(false)
  }
  const shown = data.vaccines.filter((v) => {
    const matches =
      !selectedLot ||
      v.lotId === selectedLot.id ||
      (!v.lotId && v.name === selectedLot.name && v.lot === selectedLot.lot)
    return (
      matches &&
      [pet(v.pet)?.name, v.name, v.lot]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase())
    )
  })
  return (
    <div className="care-ops">
      <section>
        <div className="section-title">
          <h2>Inventario de vacunas</h2>
          <button onClick={() => setReceiving(!receiving)}>
            {receiving ? "Cerrar ingreso" : "Ingresar lote"}
          </button>
        </div>
        {receiving && (
          <form className="care-form" onSubmit={receive}>
            <label>
              Nombre de vacuna
              <input
                name="name"
                maxLength={100}
                required
                list="vaccine-names"
              />
            </label>
            <datalist id="vaccine-names">
              {[...new Set(lots.map((l) => l.name))].map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            <label>
              Código de lote
              <input name="lot" maxLength={60} required />
            </label>
            <label>
              Vencimiento
              <input name="expires" type="date" min={day()} required />
            </label>
            <label>
              Dosis ingresadas
              <input
                name="quantity"
                type="number"
                min="1"
                max="100000"
                step="1"
                required
              />
            </label>
            <button className="primary">Guardar ingreso</button>
            {error && <p role="alert">{error}</p>}
          </form>
        )}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {[
                  "Vacuna",
                  "Lote",
                  "Vencimiento",
                  "Dosis disponibles",
                  "Estado",
                  "Aplicaciones",
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...lots]
                .sort((a, b) => a.expires.localeCompare(b.expires))
                .map((l) => (
                  <tr key={l.id}>
                    <td>{l.name}</td>
                    <td>{l.lot}</td>
                    <td>{l.expires}</td>
                    <td>{l.stock}</td>
                    <td>
                      {l.expires < day()
                        ? "Vencido"
                        : l.stock === 0
                          ? "Agotado"
                          : l.expires <= day(30)
                            ? "Vence en 30 días o menos"
                            : "Vigente"}
                    </td>
                    <td>
                      <button
                        onClick={() => {
                          setTrace(l.id)
                          setSearch("")
                        }}
                      >
                        Ver pacientes
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {!lots.length && (
          <p>Ingresa el primer lote para registrar aplicaciones.</p>
        )}
      </section>
      <section>
        <div className="section-title">
          <h2>Registro de vacunas</h2>
          <button className="primary" onClick={() => open("Vacuna")}>
            Registrar aplicación
          </button>
        </div>
        <div className="filters">
          <input
            placeholder="Buscar mascota, vacuna o lote…"
            aria-label="Buscar vacuna"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {selectedLot && (
            <button onClick={() => setTrace(null)}>
              Quitar filtro · {selectedLot.lot}
            </button>
          )}
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {[
                  "Paciente",
                  "Vacuna",
                  "Lote",
                  "Aplicación",
                  "Próxima dosis",
                  "Estado",
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((v) => (
                <tr key={v.id}>
                  <td>
                    <span className="care-pet">
                      {avatar(pet(v.pet))}
                      {pet(v.pet)?.name}
                    </span>
                  </td>
                  <td>{v.name}</td>
                  <td>{v.lot}</td>
                  <td>{v.date}</td>
                  <td>{v.next || "Por definir"}</td>
                  <td>
                    {badge(
                      !v.next
                        ? "Sin fecha"
                        : v.next < day()
                          ? "Vencida"
                          : v.next <= day(30)
                            ? "Próxima"
                            : "Al día",
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!shown.length && <p>Sin aplicaciones para la selección actual.</p>}
      </section>
    </div>
  )
}
