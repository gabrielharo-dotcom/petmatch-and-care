import React, { lazy, Suspense, useEffect, useState } from "react"

import { useAuth } from "./context/AuthContext"

import Landing from "./pages/Landing"
import AssistantChat from "./components/AssistantChat"


const OwnerPortal = lazy(() => import("./pages/OwnerPortal"))
const AcceptInvite = lazy(() => import("./pages/AcceptInvite"))
const AuthPage = lazy(() => import("./pages/Auth"))

const PanelApp = lazy(() => import("./PanelApp"))

const SharedHistory = lazy(() => import("./pages/SharedHistory"))

export default function App() {
  const { user, loading, connectionError } = useAuth()

  const [hash, setHash] = useState(
    typeof location === "undefined" ? "#/" : location.hash || "#/",
  )

  useEffect(() => {
    const change = () => setHash(location.hash || "#/")

    window.addEventListener("hashchange", change)

    return () => window.removeEventListener("hashchange", change)
  }, [])

  useEffect(() => {
    window.dispatchEvent(new Event("petmatch:ready"))
  }, [])

  const route = hash.split("?")[0]

  const privatePage =
    route.startsWith("#/panel") || route.startsWith("#/compartir") || route.startsWith("#/invitacion")

  useEffect(() => {
    const label =
      route === "#/registro"
        ? "Registrar mi clínica"
        : route === "#/login"
          ? "Iniciar sesión"
          : privatePage
            ? "Panel web"
            : "Un espacio para cuidar"

    document.title = `PetMatch & Care · ${label}`

    document
      .querySelector('meta[name="robots"]')
      ?.setAttribute(
        "content",
        privatePage ? "noindex, nofollow" : "index, follow",
      )
  }, [route, privatePage])

  let page = <Landing />

  if (route.startsWith("#/compartir/"))
    page = <SharedHistory token={route.split("/")[2]} />
  else if (route.startsWith("#/invitacion/"))
    page = <AcceptInvite token={route.split("/")[2]}/>
  else if (
    route.startsWith("#/panel") ||
    route === "#/login" ||
    route === "#/registro"
  ) {
    page = loading ? <main className="loading-page"><p role="status">Verificando sesión…</p></main> : user ? (
      user.role==="Propietario" ? <OwnerPortal/> : <PanelApp user={user} />
    ) : (
      <AuthPage key={route} register={route === "#/registro"} />
    )
  }

  return (
    <>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault()

          const main = document.querySelector("main")

          main?.setAttribute("tabindex", "-1")

          main?.focus()

          main?.scrollIntoView()
        }}
      >
        Saltar al contenido
      </a>
      <Suspense
        fallback={
          <main className="loading-page" aria-busy="true">
            <p role="status">Cargando PetMatch & Care…</p>
          </main>
        }
      >
        {connectionError && <p role="alert" className="error">{connectionError}</p>}
        {page}
      </Suspense>
      {!route.startsWith("#/compartir") && <AssistantChat key={user?.id || "public"} staff={Boolean(user && user.role!=="Propietario" && route.startsWith("#/panel"))}/>}
    </>
  )
}
