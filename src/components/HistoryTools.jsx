import React, { useState } from "react"

import { createPortal } from "react-dom"

import { Download, X } from "lucide-react"

import { usePanel } from "../context/PanelContext"

export default function HistoryTools() {
  const { active, data, clinic, notify } = usePanel(),
    [show, setShow] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false)

  if (!active) return null

  async function submit(e) {
    e.preventDefault()

    const f = Object.fromEntries(new FormData(e.target))

    if (f.from && f.to && f.from > f.to)
      return setError("La fecha inicial debe ser anterior a la final.")

    setBusy(true)

    setError("")

    try {
      const { exportHistory } = await import("../historyPdf")

      await exportHistory(active, data, clinic, f.from, f.to)

      setShow(false)

      notify("Historial PDF generado")
    } catch {
      setError("No se pudo generar el documento. Inténtalo nuevamente.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button onClick={() => setShow(true)}>
        <Download size={17} /> Exportar historial PDF
      </button>
      {show &&
        createPortal(
          <div className="overlay">
            <div
              className="modal"
              role="dialog"
              aria-modal="true"
              aria-label="Exportar historial"
            >
              <div className="section-title">
                <h2>Una copia para {active.name}</h2>
                <button
                  aria-label="Cerrar exportación"
                  onClick={() => setShow(false)}
                >
                  <X size={18} />
                </button>
              </div>
              <p>
                El documento incluye atenciones y vacunas disponibles con sus
                fechas y la clínica de origen.
              </p>
              <form onSubmit={submit}>
                <div className="form-grid">
                  <label>
                    Desde (opcional)
                    <input type="date" name="from" />
                  </label>
                  <label>
                    Hasta (opcional)
                    <input type="date" name="to" />
                  </label>
                </div>
                <label className="check">
                  <input type="checkbox" required />
                  Entiendo que un PDF descargado puede compartirse y no se puede
                  revocar.
                </label>
                {error && <p className="error">{error}</p>}
                <button className="primary" disabled={busy}>
                  <Download size={17} />{" "}
                  {busy ? "Generando PDF…" : "Descargar copia"}
                </button>
              </form>
            </div>
          </div>,

          document.body,
        )}
    </>
  )
}
