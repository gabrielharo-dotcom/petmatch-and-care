import React, { useEffect, useRef, useState } from "react"
import { noteFields, structureTranscript } from "../data/clinicalWorkflow"
import "./clinicalWorkflow.css"

export default function ClinicalFields() {
  const [draft, setDraft] = useState("")
  const [fields, setFields] = useState({
    reason: "",
    diagnosis: "",
    treatment: "",
  })
  const [recording, setRecording] = useState(false)
  const [usedDraft, setUsedDraft] = useState(false)
  const [reviewed, setReviewed] = useState(false)
  const [message, setMessage] = useState("")
  const recorder = useRef(null)
  const Voice = window.SpeechRecognition || window.webkitSpeechRecognition

  useEffect(
    () => () => {
      if (recorder.current) {
        recorder.current.onresult =
          recorder.current.onerror =
          recorder.current.onend =
            null
        recorder.current.abort()
      }
    },
    [],
  )

  function start() {
    try {
      const speech = new Voice()
      recorder.current = speech
      speech.lang = "es-PE"
      speech.continuous = true
      speech.interimResults = false
      speech.onresult = (event) => {
        let words = ""
        for (let i = event.resultIndex; i < event.results.length; i++)
          if (event.results[i].isFinal)
            words += " " + event.results[i][0].transcript
        if (words.trim()) setDraft((current) => (current + words).trim())
      }
      speech.onerror = () =>
        setMessage(
          "El dictado no está disponible. Puedes escribir o pegar la transcripción.",
        )
      speech.onend = () => setRecording(false)
      setMessage("")
      speech.start()
      setRecording(true)
    } catch {
      setMessage(
        "No se pudo iniciar el micrófono. Puedes escribir o pegar la transcripción.",
      )
    }
  }

  function insert() {
    const parsed = structureTranscript(draft)
    setFields((old) =>
      Object.fromEntries(
        noteFields.map(([key]) => [
          key,
          [old[key], parsed[key]].filter(Boolean).join("\n"),
        ]),
      ),
    )
    setDraft("")
    setUsedDraft(true)
    setReviewed(false)
    setMessage("Transcripción incorporada. Revisa los campos antes de guardar.")
  }

  return (
    <>
      <details className="clinical-dictation">
        <summary>Dictar o incorporar una transcripción</summary>
        <p>
          Usa «motivo», «hallazgos» e «indicaciones» para separar la nota.
          Puedes corregirla antes de incorporarla.
        </p>
        {Voice ? (
          <>
            <p>
              El dictado usa el servicio de voz del navegador y puede procesar
              el audio en línea.
            </p>
            <button
              type="button"
              onClick={recording ? () => recorder.current?.stop() : start}
            >
              {recording ? "Detener dictado" : "Activar micrófono"}
            </button>
          </>
        ) : (
          <p>Escribe o pega la transcripción en este navegador.</p>
        )}
        <label>
          Transcripción
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} />
        </label>
        <button
          type="button"
          onClick={insert}
          disabled={!draft.trim() || recording}
        >
          Incorporar a la nota
        </button>
        {message && <p role="status">{message}</p>}
      </details>
      {noteFields.map(([key, label]) => (
        <label key={key}>
          {label}
          <textarea
            required
            name={key}
            value={fields[key]}
            onChange={(e) => {
              setFields({ ...fields, [key]: e.target.value })
              setReviewed(false)
            }}
          />
        </label>
      ))}
      {usedDraft && (
        <label className="check">
          <input
            type="checkbox"
            required
            checked={reviewed}
            onChange={(e) => setReviewed(e.target.checked)}
          />
          He revisado y aprobado la nota clínica.
        </label>
      )}
    </>
  )
}
