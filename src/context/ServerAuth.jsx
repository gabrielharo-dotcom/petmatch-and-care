import React, { useEffect, useState } from "react"

import { homeFor } from "../data/roles"

import { api } from "../data/backend"

export default function ServerAuth({ Context, children }) {
  const [user, setUser] = useState(null)

  const [loading, setLoading] = useState(true)

  const [connectionError, setConnectionError] = useState("")

  useEffect(() => {
    const controller = new AbortController()

    async function refresh() {
      try {
        const result = await api("auth/session", { signal: controller.signal })

        if (!controller.signal.aborted) {
          setUser(result.user)

          setConnectionError("")
        }
      } catch (error) {
        if (controller.signal.aborted) return

        if (error.status === 401) {
          setUser(null)

          setConnectionError("")
        } else if (error.name !== "AbortError") {
          setConnectionError("No se pudo consultar la sesión de PetMatch.")
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    refresh()

    const interval = setInterval(() => {
      if (!document.hidden) refresh()
    }, 30000)

    window.addEventListener("focus", refresh)

    return () => {
      controller.abort()

      clearInterval(interval)

      window.removeEventListener("focus", refresh)
    }
  }, [])

  async function authenticate(route, data) {
    const result = await api("auth/" + route, { method: "POST", data })

    setUser(result.user)

    setConnectionError("")

    location.hash = "/panel/" + homeFor(result.user.role)
  }

  async function logout() {
    try {
      await api("auth/logout", { method: "POST", data: {} })

      setUser(null)

      location.hash = "/login"
    } catch {
      setConnectionError("No se pudo cerrar la sesión. Vuelve a intentarlo.")
    }
  }

  return (
    <Context.Provider
      value={{
        user,

        loading,

        connectionError,

        logout,

        login: (email, password) => authenticate("login", { email, password }),

        register: (values) => authenticate("register", values),

        acceptInvite: (token, password) =>
          authenticate("accept-invite", { token, password }),

        profile: (values) =>
          setUser((previous) => ({ ...previous, ...values })),
      }}
    >
      {children}
    </Context.Provider>
  )
}
