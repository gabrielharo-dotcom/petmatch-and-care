import React, { useState } from "react"

import { api, backendEnabled } from "../data/backend"

import { useAuth } from "../context/AuthContext"

export default function AccountInvite({ target, kind, email = "" }) {
  const { user } = useAuth()

  const [result, setResult] = useState("")

  const [status, setStatus] = useState("")

  const [error, setError] = useState("")

  const [busy, setBusy] = useState(false)

  if (!backendEnabled || user.role !== "Administrador") return null

  async function invite(event) {
    event.preventDefault()

    const address = new FormData(event.currentTarget).get("email")

    setBusy(true)

    setError("")

    setResult("")

    try {
      const { token } = await api("clinic/invites", {
        method: "POST",
        data: { target, kind, email: address },
      })

      setResult(location.origin + location.pathname + "#/invitacion/" + token)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  async function revoke(event) {
    event.preventDefault()

    const address = new FormData(event.currentTarget).get("email")

    setBusy(true)

    setError("")

    setResult("")

    try {
      await api("clinic/owner-links/revoke", {
        method: "POST",
        data: { target, email: address },
      })

      setStatus("Acceso retirado de esta ficha.")
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <details className="account-invite">
      <summary>
        {kind === "owner"
          ? "Invitar al propietario"
          : "Invitar a iniciar sesión"}
      </summary>
      <form onSubmit={invite}>
        <label>
          Correo de la cuenta
          <input
            type="email"
            name="email"
            required
            defaultValue={email}
            maxLength={254}
          />
        </label>
        <button type="submit" disabled={busy}>
          {busy ? "Generando…" : "Generar enlace de 24 horas"}
        </button>
      </form>
      {kind === "owner" && (
        <form onSubmit={revoke}>
          <label>
            Correo para retirar acceso
            <input type="email" name="email" required maxLength={254} />
          </label>
          <button disabled={busy}>Retirar acceso a esta ficha</button>
        </form>
      )}
      {status && <p role="status">{status}</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {result && (
        <>
          <p>
            Entrega este enlace directamente a la persona. Se puede usar una
            vez.
          </p>
          <input
            aria-label="Enlace de invitación"
            readOnly
            value={result}
            onFocus={(event) => event.target.select()}
          />
        </>
      )}
    </details>
  )
}
