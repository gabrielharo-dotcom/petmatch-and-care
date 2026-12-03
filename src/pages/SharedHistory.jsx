import { api, backendEnabled } from "../data/backend"
import React, { useEffect, useState } from "react"

import { day } from "../data/demo"

import Brand from "../components/Brand"

export default function SharedHistory({ token }) {
  const [, refresh] = useState(0)
  const [remote,setRemote] = useState(null)

  useEffect(() => {
    if (backendEnabled) {
      const controller = new AbortController()
      const load = () => api("shared/" + encodeURIComponent(token), {signal:controller.signal})
        .then(result => setRemote({ token, ...result })).catch(() => { if (!controller.signal.aborted) setRemote(null) })
      load()
      const timer = setInterval(load,10000)
      return () => { controller.abort();clearInterval(timer) }
    }
    const update = () => refresh((n) => n + 1)

    window.addEventListener("storage", update)

    const timer = setInterval(update, 30000)

    return () => {
      window.removeEventListener("storage", update)
      clearInterval(timer)
    }
  }, [token])

  let record, data, access, pet

  if (backendEnabled && remote?.token === token) ({data, access, pet} = remote)
  if (!backendEnabled) try {
    record = JSON.parse(localStorage.getItem("pm-share-links-v1") || "[]").find(
      (r) => r.token === token,
    )

    if (record) {
      data = JSON.parse(localStorage.getItem("pm-clinic-v3-" + record.clinicId))

      access = data?.access.find((a) => a.id === record.accessId)

      pet = data?.pets.find((p) => p.id === access?.pet)
    }
  } catch {}

  const valid = backendEnabled ? Boolean(access && pet) :
    access?.status === "Autorizado" &&
    access.expires >= day() &&
    (access.authorizedAt || null) === (record?.authorizationVersion || null)

  return (
    <div className="shared-page">
      <Brand />
      <section>
        <span className="eyebrow">LECTURA TEMPORAL DE DEMOSTRACIÓN</span>
        <h1>
          {valid
            ? "Antecedentes de " + pet?.name
            : "El acceso no está disponible"}
        </h1>
        {valid ? (
          <>
            <p>
              Destinatario: {access.external} · Vigencia: {access.expires}
            </p>
            <small>
              Clínica emisora: {data.settings.clinic} · Entorno de demostración.
            </small>
            {access.scope.includes("Atenciones") &&
              data.visits

                .filter((v) => v.pet === pet.id)

                .map((v) => (
                  <article key={v.id}>
                    <b>
                      {v.date} · {v.origin}
                    </b>
                    <h3>{v.reason}</h3>
                    <p>Diagnóstico: {v.diagnosis}</p>
                    <p>Tratamiento: {v.treatment}</p>
                  </article>
                ))}
            {access.scope.includes("Vacunas") &&
              data.vaccines

                .filter((v) => v.pet === pet.id)

                .map((v) => (
                  <article key={v.id}>
                    <b>{v.name}</b>
                    <p>
                      Aplicación: {v.date} · Lote: {v.lot} · Próxima dosis:{" "}
                      {v.next}
                    </p>
                  </article>
                ))}
          </>
        ) : (
          <p>
            El permiso no está disponible. Solicita una nueva autorización.
          </p>
        )}
        <a className="button" href="#/">
          Volver a PetMatch & Care
        </a>
      </section>
    </div>
  )
}
