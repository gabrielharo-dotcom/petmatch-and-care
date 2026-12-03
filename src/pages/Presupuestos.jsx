import React, { useState } from "react"
import { usePanel } from "../context/PanelContext"
import { saveQuote, changeQuote, quoteStates } from "../data/clinicOperations"
import { backendEnabled } from "../data/backend"
import { useAuth } from "../context/AuthContext"
import { PatientField, WorkflowHistory } from "../components/CareWorkflow"
import "./clinical-operations.css"

const format = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
})
const amount = (cents) => format.format(cents / 100)
const blankLine = () => ({ description: "", price: "", quantity: 1 })

function QuoteEditor({ existing, close }) {
  const { data, runCommand, error } = usePanel()
  const [pet, setPet] = useState(existing?.pet || "")
  const [items, setItems] = useState(
    existing?.items.map((i) => ({ ...i, price: i.cents / 100 })) || [
      blankLine(),
    ],
  )
  function edit(index, field, value) {
    setItems(
      items.map((item, i) =>
        i === index ? { ...item, [field]: value } : item,
      ),
    )
  }
  async function submit(e) {
    e.preventDefault()
    if (
      await runCommand("quotes/save",{pet,items,existing:existing?.id},
        (d) => saveQuote(d, { pet, items }, existing?.id),
        "Presupuesto guardado",
        true,
      )
    )
      close()
  }
  const total = items.reduce(
    (sum, i) =>
      sum + Math.round(Number(i.price || 0) * 100) * Number(i.quantity || 0),
    0,
  )
  return (
    <section>
      <div className="section-title">
        <h2>{existing ? "Revisar presupuesto" : "Nuevo presupuesto"}</h2>
        <button type="button" onClick={close}>
          Cerrar
        </button>
      </div>
      <form className="care-editor" onSubmit={submit}>
        <PatientField pets={data.pets} value={pet} onChange={setPet} />
        {items.map((item, i) => (
          <fieldset key={i} className="care-line">
            <legend>Concepto {i + 1}</legend>
            <label>
              Servicio o producto
              <input
                required
                maxLength={120}
                value={item.description}
                onChange={(e) => edit(i, "description", e.target.value)}
              />
            </label>
            <label>
              Cantidad
              <input
                required
                type="number"
                min="1"
                max="10000"
                step="1"
                value={item.quantity}
                onChange={(e) => edit(i, "quantity", e.target.value)}
              />
            </label>
            <label>
              Precio unitario (S/)
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                max="1000000"
                value={item.price}
                onChange={(e) => edit(i, "price", e.target.value)}
              />
            </label>
            {items.length > 1 && (
              <button
                type="button"
                onClick={() => setItems(items.filter((_, idx) => i !== idx))}
              >
                Quitar
              </button>
            )}
          </fieldset>
        ))}
        <div className="care-actions">
          <button
            type="button"
            onClick={() => setItems([...items, blankLine()])}
          >
            Añadir concepto
          </button>
          <strong>Total {amount(total)}</strong>
          <button className="primary">Guardar borrador</button>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </form>
    </section>
  )
}
function QuoteCard({ quote: q, edit }) {
  const { pet, runCommand } = usePanel()
  const {user}=useAuth()
  const sandbox=!backendEnabled || user.id==="central-demo"
  const [ownerView, setOwnerView] = useState(false)
  const [note, setNote] = useState("")
  async function change(status) {
    if (
      await runCommand("quotes/status",{id:q.id,status,note},
        (d) => changeQuote(d, q.id, status, note),
        "Presupuesto actualizado",
        true,
      )
    ) {
      setOwnerView(false)
      setNote("")
    }
  }
  const p = pet(q.pet)
  return (
    <article className="care-record">
      <div className="section-title">
        <div>
          <h3>
            {p?.name} · {amount(q.total)}
          </h3>
          <small>
            {p?.owner} · {q.date}
          </small>
        </div>
        <span className="badge">{q.status}</span>
      </div>
      <ul className="care-items">
        {q.items.map((i, n) => (
          <li key={n}>
            <span>
              {i.quantity} × {i.description} · {amount(i.cents)} c/u
            </span>
            <b>{amount(i.quantity * i.cents)}</b>
          </li>
        ))}
      </ul>
      {q.status === "Aclaración solicitada" && (
        <p>
          <b>Consulta del dueño</b> · {q.events.at(-1)?.note}
        </p>
      )}
      <div className="care-actions">
        {["Borrador", "Aclaración solicitada"].includes(q.status) && (
          <button onClick={() => edit(q)}>Editar presupuesto</button>
        )}
        {q.status === "Borrador" && (
          <button className="primary" onClick={() => change("Enviado")}>
            Enviar al propietario
          </button>
        )}
        {sandbox && q.status === "Enviado" && (
          <button onClick={() => setOwnerView(!ownerView)}>
            {ownerView
              ? "Cerrar vista del dueño"
              : "Simular respuesta del dueño"}
          </button>
        )}
      </div>
      {ownerView && q.status === "Enviado" && (
        <div className="care-response">
          <h4>Vista del dueño · {p?.owner}</h4>
          <label>
            Consulta o comentario
            <textarea
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="care-actions">
            <button className="primary" onClick={() => change("Aprobado")}>
              Aprobar {amount(q.total)}
            </button>
            <button
              disabled={!note.trim()}
              onClick={() => change("Aclaración solicitada")}
            >
              Pedir aclaración
            </button>
            <button onClick={() => change("Rechazado")}>Rechazar</button>
          </div>
        </div>
      )}
      <WorkflowHistory events={q.events} />
    </article>
  )
}
export default function Presupuestos() {
  const { data, error } = usePanel()
  const [editor, setEditor] = useState(null)
  const [filter, setFilter] = useState("")
  const rows = (data.quotes || []).filter((q) => !filter || q.status === filter)
  return (
    <div className="care-ops">
      {editor && (
        <QuoteEditor
          key={editor.id || "new"}
          existing={editor.id ? editor : null}
          close={() => setEditor(null)}
        />
      )}
      <section>
        <div className="section-title">
          <h2>Presupuestos de atención</h2>
          <button className="primary" onClick={() => setEditor({})}>
            Nuevo presupuesto
          </button>
        </div>
        <div className="filters">
          <select
            aria-label="Filtrar presupuestos por estado"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Todos los estados</option>
            {quoteStates.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        {error && !editor && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {rows.map((q) => (
          <QuoteCard key={q.id} quote={q} edit={setEditor} />
        ))}
        {!rows.length && <p>Sin presupuestos para este estado.</p>}
      </section>
    </div>
  )
}
