import React, { useState } from "react"

import { usePanel } from "../context/PanelContext"

import { backendEnabled } from "../data/backend"

import { useAuth } from "../context/AuthContext"

import { day } from "../data/demo"

import { editVisit, submitHomeResponse } from "../data/clinicalWorkflow"

import { resizePhoto } from "../data/resizePhoto"

export function HomeFollowUp({ visit }) {
  const { commit, error } = usePanel()

  const { user } = useAuth()

  const simulate = !backendEnabled || user.id === "central-demo"

  const [message, setMessage] = useState("")

  const [busy, setBusy] = useState(false)

  const check = visit.homeCheck

  function save(transform, notice) {
    setMessage("")

    return commit((d) => editVisit(d, visit.id, transform), notice, true)
  }

  function request(e) {
    e.preventDefault()

    const form = new FormData(e.currentTarget)

    const question = form.get("question").trim()

    if (!question)
      return setMessage("Escribe una pregunta para el propietario.")

    save((v) => {
      if (v.homeCheck) throw Error("Esta atención ya tiene una solicitud.")

      return {
        ...v,

        homeCheck: {
          question,

          due: form.get("due"),

          requestedAt: new Date().toISOString(),
        },
      }
    }, "Seguimiento en casa solicitado")
  }

  async function reply(e) {
    e.preventDefault()

    const form = new FormData(e.currentTarget)

    const file = form.get("attachment")

    const answer = form.get("answer").trim()

    if (!answer) return setMessage("Escribe una actualización para el equipo.")

    setBusy(true)

    setMessage("")

    try {
      const photo = await resizePhoto(file?.size ? file : null)

      await save(
        (v) =>
          submitHomeResponse(v, {
            answer,

            photo,

            answeredAt: new Date().toISOString(),
          }),

        "Respuesta del propietario guardada",
      )
    } catch (failure) {
      setMessage(
        failure.name === "EncodingError"
          ? "No se pudo leer la imagen."
          : failure.message,
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="clinical-work">
      <details>
        <summary>
          Seguimiento en casa
          {check
            ? " · " +
              (check.reviewedAt
                ? "Revisado"
                : check.answer
                  ? "Por revisar"
                  : "Esperando respuesta")
            : ""}
        </summary>
        {!check ? (
          <form onSubmit={request}>
            <label>
              Pregunta para el propietario
              <textarea
                name="question"
                required
                maxLength={600}
                placeholder="¿Cómo ha estado hoy el apetito de tu mascota?"
              />
            </label>
            <label>
              Fecha de respuesta solicitada
              <input
                name="due"
                type="date"
                min={day()}
                defaultValue={day(1)}
                required
              />
            </label>
            <button type="submit">Solicitar actualización</button>
          </form>
        ) : (
          <>
            <p>
              <b>{check.question}</b>
              <br />
              Respuesta solicitada para el {check.due}.
            </p>
            {!check.answer ? (
              simulate ? (
                <details>
                  <summary>Responder como propietario · simulación</summary>
                  <form onSubmit={reply}>
                    <label>
                      Actualización
                      <textarea name="answer" required maxLength={1800} />
                    </label>
                    <label>
                      Foto de la evolución (opcional)
                      <input
                        type="file"
                        name="attachment"
                        accept="image/jpeg,image/png,image/webp"
                      />
                    </label>
                    <button disabled={busy}>
                      {busy ? "Guardando…" : "Enviar respuesta al equipo"}
                    </button>
                  </form>
                </details>
              ) : (
                <p>
                  La solicitud está disponible en el portal del propietario.
                </p>
              )
            ) : (
              <>
                <p>
                  <b>Respuesta del propietario</b>
                  <br />
                  {check.answer}
                </p>
                {check.photo && (
                  <img
                    className="clinical-photo"
                    src={check.photo}
                    alt="Fotografía enviada por el propietario"
                  />
                )}
                {check.reviewedAt ? (
                  <p>
                    Revisado el{" "}
                    {new Date(check.reviewedAt).toLocaleString("es-PE")}
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      save(
                        (v) => ({
                          ...v,

                          homeCheck: {
                            ...v.homeCheck,

                            reviewedAt: new Date().toISOString(),
                          },
                        }),

                        "Seguimiento en casa revisado",
                      )
                    }
                  >
                    Marcar como revisado
                  </button>
                )}
              </>
            )}
          </>
        )}
        {(message || error) && <p role="alert">{message || error}</p>}
      </details>
    </div>
  )
}
