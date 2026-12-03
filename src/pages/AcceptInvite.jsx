import React, { useState } from "react"

import { useAuth } from "../context/AuthContext"

import "./owner.css"

import Brand from "../components/Brand"

export default function AcceptInvite({ token }) {
  const { acceptInvite } = useAuth()

  const [error, setError] = useState("")

  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()

    const form = new FormData(event.currentTarget)

    if (form.get("password") !== form.get("confirm"))
      return setError("Las contraseñas deben coincidir.")

    setBusy(true)

    setError("")

    try {
      await acceptInvite(token, form.get("password"))
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="content" id="main-content">
      <Brand />
      <section className="portal-card invite-page">
        <h1>Activa tu acceso a PetMatch</h1>
        <p>
          Elige una contraseña. Si ya tienes una cuenta de propietario, usa tu
          contraseña actual para vincular otra mascota.
        </p>
        {acceptInvite ? (
          <form onSubmit={submit}>
            <label>
              Contraseña
              <input
                autoComplete="new-password"
                name="password"
                type="password"
                minLength={8}
                maxLength={128}
                required
              />
            </label>
            <label>
              Confirma la contraseña
              <input
                autoComplete="new-password"
                name="confirm"
                type="password"
                minLength={8}
                maxLength={128}
                required
              />
            </label>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button className="primary" disabled={busy}>
              {busy ? "Activando…" : "Activar acceso"}
            </button>
          </form>
        ) : (
          <p>Abre el enlace en el entorno conectado a la API.</p>
        )}
      </section>
    </main>
  )
}
