import React, { useState } from "react"

import { usePanel } from "../context/PanelContext"

import { advanceLab, labStates, orderLab } from "../data/clinicOperations"

function StaffSelector({ employees, selected }) {
  return (
    <label>
      Responsable
      <select name="employee" required defaultValue={selected || ""}>
        <option value="">Seleccionar profesional</option>
        {employees
          .filter((e) => e.status === "Activo")
          .map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
      </select>
    </label>
  )
}

export default function Laboratorio() {
  const { data, pet, runCommand, error, petSelect } = usePanel()

  const [filter, setFilter] = useState("")

  const tests = data.labTests.filter((t) => !filter || t.status === filter)

  return (
    <div className="flow-stack">
      <section>
        <details>
          <summary>Solicitar examen de laboratorio</summary>
          <form
            className="flow-fields"
            onSubmit={async (e) => {
              e.preventDefault()

              const form = e.currentTarget

              const values = Object.fromEntries(new FormData(form))

              if (await runCommand("clinical/lab/create",values,(d) => orderLab(d, values), "Examen solicitado"))
                form.reset()
            }}
          >
            {petSelect()}
            <label>
              Examen solicitado
              <input name="name" required maxLength={140} />
            </label>
            <StaffSelector employees={data.employees} />
            <button className="primary">Registrar solicitud</button>
          </form>
        </details>
      </section>
      <section>
        <div className="section-title">
          <h2>Exámenes del laboratorio</h2>
          <select
            aria-label="Filtrar exámenes por estado"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Todos los estados</option>
            {labStates.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        {error && <p role="alert">{error}</p>}
        {!tests.length && <p>No hay exámenes con este estado.</p>}
        {tests.map((t) => {
          const next = labStates[labStates.indexOf(t.status) + 1]

          return (
            <details className="flow-box" key={t.id}>
              <summary>
                {pet(t.pet)?.name} · {t.name} · {t.status}
              </summary>
              <p>
                Solicitud del {t.date} · Responsable:{" "}
                {data.employees.find((e) => e.id === t.employee)?.name}
              </p>
              {t.result && (
                <p>
                  <b>Informe recibido</b> · {t.result}
                </p>
              )}
              {next && (
                <form
                  className="flow-fields"
                  key={next}
                  onSubmit={async (e) => {
                    e.preventDefault()
                    const values = Object.fromEntries(
                      new FormData(e.currentTarget),
                    )

                    runCommand("clinical/lab/advance",{...values,id:t.id,status:next},
                      (d) =>
                        advanceLab(d, t.id, next, values.employee, values.note),
                      "Examen actualizado",
                    )
                  }}
                >
                  <StaffSelector
                    employees={data.employees}
                    selected={t.employee}
                  />
                  <label>
                    {next === "Recibido"
                      ? "Informe del laboratorio"
                      : next === "Revisado"
                        ? "Nota de revisión clínica"
                        : "Constancia de comunicación al propietario"}
                    <textarea required maxLength={8000} name="note" />
                  </label>
                  <button className="primary">
                    Marcar como {next.toLowerCase()}
                  </button>
                </form>
              )}
              <ol>
                {t.events.map((event, i) => (
                  <li key={i}>
                    {event.text} · {event.actor} ·{" "}
                    {new Date(event.at).toLocaleString("es-PE")} {event.note}
                  </li>
                ))}
              </ol>
            </details>
          )
        })}
      </section>
    </div>
  )
}
