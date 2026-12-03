import React, { useEffect, useRef, useState } from "react"

import { ArrowUp, X } from "lucide-react"

import AssistantDog from "./AssistantDog"

import "./assistant-chat.css"

export default function AssistantChat({ staff }) {
  const [phase, setPhase] = useState("idle")

  const [pose, setPose] = useState("awake")

  const [messages, setMessages] = useState([])

  const [question, setQuestion] = useState("")

  const [busy, setBusy] = useState(false)

  const [error, setError] = useState("")

  const launcher = useRef(null)

  const input = useRef(null)

  const latest = useRef(null)

  const previousFocus = useRef(null)

  useEffect(() => {
    if (phase !== "idle") return

    const timers = [
      [4000, "circle"],
      [6100, "awake"],
      [9000, "sleep"],
      [16000, "awake"],
    ]

    let schedule = []

    const cycle = () => {
      schedule = timers.map(([delay, state]) =>
        setTimeout(() => setPose(state), delay),
      )
    }

    cycle()

    const repeat = setInterval(cycle, 18000)

    return () => {
      clearInterval(repeat)
      schedule.forEach(clearTimeout)
    }
  }, [phase])

  useEffect(() => {
    const next = { leaving: "open", closing: "returning", returning: "idle" }[
      phase
    ]

    if (!next) return

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches

    const timer = setTimeout(
      () => setPhase(next),
      reduced ? 0 : phase === "closing" ? 230 : 420,
    )

    return () => clearTimeout(timer)
  }, [phase])

  useEffect(() => {
    if (phase === "open") input.current?.focus()

    if (phase === "returning")
      previousFocus.current?.isConnected
        ? previousFocus.current.focus()
        : launcher.current?.focus()
  }, [phase])

  useEffect(() => {
    if (phase === "open") latest.current?.scrollIntoView({ block: "nearest" })
  }, [messages, busy, phase])

  async function ask(event) {
    event.preventDefault()

    const text = question.trim()

    if (!text || busy) return

    const user = { role: "user", text }

    const history = [...messages, user]

    setQuestion("")

    setError("")

    setMessages(history)

    setBusy(true)

    try {
      const response = await fetch("/api/petmatch-chat", {
        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({
          staff,
          messages: history
            .slice(-9)
            .map(({ role, text }) => ({ role, text: text.slice(0, 1500) })),
        }),
      })

      const data = await response.json()

      if (!response.ok) throw Error(data.error)

      setMessages((previous) => [
        ...previous,
        { role: "model", text: data.answer, source: data.source },
      ])
    } catch (failure) {
      setError(
        failure instanceof SyntaxError
          ? "El servicio no respondió. Vuelve a intentarlo."
          : failure.message,
      )

      setMessages(messages)

      setQuestion(text)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="pm-assistant"
      onKeyDown={(event) => {
        if (event.key === "Escape" && phase === "open") {
          event.stopPropagation()
          setPhase("closing")
        }
      }}
    >
      {["idle", "leaving", "returning"].includes(phase) && (
        <button
          className={"pm-launch " + phase + " " + pose}
          ref={launcher}
          type="button"
          aria-label="Abrir asistente de PetMatch"
          onClick={() => {
            if (phase === "leaving") return
            previousFocus.current = document.activeElement
            setPose("awake")
            setPhase("leaving")
          }}
        >
          <span className="pm-dog">
            <AssistantDog />
          </span>
          <span className="pm-zzz" aria-hidden="true">
            zZ
          </span>
          <span className="pm-launch-label">Asistente</span>
        </button>
      )}
      {["open", "closing"].includes(phase) && (
        <section
          role="dialog"
          aria-label="Asistente de PetMatch"
          className={"pm-chat " + phase}
        >
          <div className="pm-chat-heading">
            <div>
              <strong>Asistente PetMatch</strong>
              <small>Ayuda con el uso de la plataforma</small>
            </div>
            <button
              type="button"
              aria-label="Cerrar chat"
              onClick={() => setPhase("closing")}
            >
              <X size={19} />
            </button>
          </div>
          <div className="pm-chat-log" role="log" aria-label="Conversación">
            <p className="pm-bubble">
              ¡Hola! Puedo ayudarte con la agenda, las fichas y otras funciones
              de PetMatch & Care.
            </p>
            {messages.map((m, i) => (
              <div key={i} className={"pm-bubble " + m.role}>
                {m.text}
                {m.source && (
                  <small>
                    {m.source === "gemini"
                      ? "Gemini"
                      : "Ayuda local · Gemini sin configurar"}
                  </small>
                )}
              </div>
            ))}
            {busy && <p role="status">Preparando respuesta…</p>}
            <div ref={latest} />
          </div>
          {error && (
            <p className="pm-chat-error" role="alert">
              {error}
            </p>
          )}
          <form onSubmit={ask}>
            <label className="pm-chat-label" htmlFor="pm-chat-query">
              Pregunta sobre PetMatch
            </label>
            <div className="pm-chat-input">
              <input
                ref={input}
                id="pm-chat-query"
                maxLength={1500}
                placeholder="¿Cómo uso la agenda?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
              <button
                aria-label="Enviar pregunta"
                disabled={busy || !question.trim()}
              >
                <ArrowUp size={17} />
              </button>
            </div>
            <small>Para la demo, usa datos ficticios.</small>
          </form>
        </section>
      )}
    </div>
  )
}
