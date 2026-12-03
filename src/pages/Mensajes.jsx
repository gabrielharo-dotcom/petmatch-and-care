import React, { useState, useEffect, useRef } from "react"

import { Send, MessageCircle, Plus, Search, ShieldCheck } from "lucide-react"

import { usePanel } from "../context/PanelContext"

import { backendEnabled } from "../data/backend"
import { id } from "../data/demo"

export default function Mensajes() {
  const { data, commit, update, open, notify } = usePanel(),
    [selected, setSelected] = useState(data.conversations[0]?.id),
    [query, setQuery] = useState(""),
    [text, setText] = useState(""),
    end = useRef(null)
  const conversation = data.conversations.find((c) => c.id === selected)
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" })
  }, [selected, conversation?.messages.length])

  useEffect(() => {
    if (conversation?.unread)
      commit(
        (d) => ({
          ...d,
          conversations: d.conversations.map((c) =>
            c.id === selected ? { ...c, unread: 0 } : c,
          ),
        }),
        "",
        true,
      )
  }, [selected, conversation?.unread])

  function choose(c) {
    setSelected(c.id)
    setText("")
    if (c.unread) update("conversations", { ...c, unread: 0 }, "", true)
  }

  async function send(e) {
    e.preventDefault()
    if (!text.trim() || !conversation) return
    const ok = await update(
      "conversations",
      {
        ...conversation,
        messages: [
          ...conversation.messages,
          {
            id: id(),
            sender: "clinic",
            text: text.trim(),
            at: new Date().toISOString(),
          },
        ],
      },
      "Mensaje guardado",
      true,
    )
    if (ok) setText("")
  }

  async function start(e) {
    const pet = data.pets.find((p) => p.id === e.target.value)
    if (!pet) return
    const existing = data.conversations.find((c) => c.pet === pet.id)
    if (existing) {
      choose(existing)
      return
    }
    const c = {
      id: id(),
      owner: pet.owner,
      pet: pet.id,
      unread: 0,
      messages: [],
    }
    if (await update("conversations", c, "Conversación creada", true)) setSelected(c.id)
  }

  return (
    <section className="messaging">
      <div className="chat-list">
        <h2>Conversaciones</h2>
        <div className="search-field">
          <Search size={17} />
          <input
            aria-label="Buscar conversaciones"
            placeholder="Buscar propietario…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select aria-label="Nueva conversación" value="" onChange={start}>
          <option value="">+ Nueva conversación por mascota</option>
          {data.pets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {p.owner}
            </option>
          ))}
        </select>
        {data.conversations
          .filter((c) => c.owner.toLowerCase().includes(query.toLowerCase()))
          .map((c) => (
            <button
              className={
                "conversation " + (c.id === selected ? "selected" : "")
              }
              key={c.id}
              onClick={() => choose(c)}
            >
              <span className="contact-initial">
                {c.owner
                  .split(" ")
                  .map((w) => w[0])
                  .slice(0, 2)
                  .join("")}
              </span>
              <span>
                <b>{c.owner}</b>
                <small>{c.messages.at(-1)?.text || "Sin mensajes"}</small>
              </span>
              {c.unread > 0 && <i>{c.unread}</i>}
            </button>
          ))}
      </div>
      <div className="chat-body">
        {conversation ? (
          <>
            <div className="chat-header">
              <div>
                <b>{conversation.owner}</b>
                <small>
                  {data.pets.find((p) => p.id === conversation.pet)?.name} ·
                  Canal de la clínica
                </small>
              </div>
              {!backendEnabled && <button onClick={() => open("MensajeDueño", conversation)}>
                Simular mensaje entrante
              </button>}
            </div>
            <div className="chat-notice">
              <ShieldCheck size={15} /> {backendEnabled ? "Canal de mensajes de PetMatch. Para una emergencia, contacta por teléfono." : "Conversación local de prueba."}
            </div>
            <div className="chat-messages">
              {conversation.messages.map((m) => (
                <div className={"bubble " + m.sender} key={m.id}>
                  <p>{m.text}</p>
                  <small>
                    {m.sender === "clinic" ? "Tu clínica" : "Propietario"} ·{" "}
                    {new Date(m.at).toLocaleTimeString("es-PE", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </small>
                </div>
              ))}
              {!conversation.messages.length && (
                <div className="empty">
                  <MessageCircle size={34} />
                  <p>Comienza la conversación.</p>
                </div>
              )}
              <div ref={end} />
            </div>
            <form className="chat-compose" onSubmit={send}>
              <textarea
                aria-label="Mensaje a propietario"
                placeholder="Escribe una respuesta…"
                maxLength={2000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                required
              />
              <button
                className="primary"
                disabled={!text.trim()}
                aria-label="Enviar mensaje"
              >
                <Send size={20} />
              </button>
            </form>
          </>
        ) : (
          <div className="empty">
            <MessageCircle size={40} />
            <p>Selecciona o crea una conversación.</p>
          </div>
        )}
      </div>
    </section>
  )
}
