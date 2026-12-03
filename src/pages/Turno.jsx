import React, { useState } from "react"

import { usePanel } from "../context/PanelContext"

import { useAuth } from "../context/AuthContext"

import { pendingShiftWork, recordHandover } from "../data/handover"

export default function Turno() {
  const { data, runCommand, error, navigate } = usePanel()

  const { user } = useAuth()

  const [note, setNote] = useState("")

  const work = pendingShiftWork(data)

  return (
    <div className="flow-stack">
      <section>
        <h2>Pendientes para el próximo turno</h2>
        {work.length === 0 && <p>Todos los asuntos del turno están al día.</p>}
        {work.map((item) => (
          <div className="flow-row" key={item.key}>
            <div>
              <strong>{item.title}</strong>
              <small>
                {item.group} · {item.owner}
              </small>
            </div>
            <button onClick={() => navigate(item.page)}>
              Abrir {item.page.toLowerCase()}
            </button>
          </div>
        ))}
      </section>
      <section>
        <h2>Registrar entrega</h2>
        <form
          className="flow-fields"
          onSubmit={async (e) => {
            e.preventDefault()
            const recipient = new FormData(e.currentTarget).get("recipient")

            if (
              await runCommand("shift/deliver",{recipient,note},
                (d) => recordHandover(d, recipient, note, user.name),
                "Turno entregado",
              )
            )
              setNote("")
          }}
        >
          <label>
            Recibe el turno
            <select required name="recipient" defaultValue="">
              <option value="">Seleccionar responsable</option>
              {data.employees
                .filter((e) => e.status === "Activo")
                .map((e) => (
                  <option value={e.id} key={e.id}>
                    {e.name} · {e.role}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Indicaciones para quien recibe
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1600}
            />
          </label>
          <button className="primary">
            Guardar entrega con {work.length} pendientes
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      </section>
      <section>
        <h2>Entregas registradas</h2>
        {!data.handovers?.length && <p>Aún no se han entregado turnos.</p>}
        {data.handovers?.map((h) => (
          <details className="flow-box" key={h.id}>
            <summary>
              {new Date(h.createdAt).toLocaleString("es-PE")} · {h.recipient} ·{" "}
              {h.receivedAt ? "Recibido" : "Entregado"}
            </summary>
            <p>
              {h.actor} entregó el turno a {h.recipient}.
            </p>
            {h.note && <p>{h.note}</p>}
            <ul>
              {h.items.map((item) => (
                <li key={item.key}>
                  {item.title} · {item.group} · {item.owner}
                </li>
              ))}
            </ul>
            {h.receivedAt ? (
              <small>
                Recepción registrada por {h.receivedBy} ·{" "}
                {new Date(h.receivedAt).toLocaleString("es-PE")}
              </small>
            ) : (
              <button
                onClick={() =>
                  runCommand("shift/receive",{id:h.id},
                    (d) => ({
                      ...d,
                      handovers: d.handovers.map((record) =>
                        record.id === h.id && !record.receivedAt
                          ? {
                              ...record,
                              receivedAt: new Date().toISOString(),
                              receivedBy: user.name,
                            }
                          : record,
                      ),
                    }),
                    "Recepción registrada",
                  )
                }
              >
                Registrar recepción del turno
              </button>
            )}
          </details>
        ))}
      </section>
    </div>
  )
}
