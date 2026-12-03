import { backendEnabled } from "./data/backend"
import Presupuestos from "./pages/Presupuestos"
import Laboratorio from "./pages/Laboratorio"
import "./workflows.css"
import Turno from "./pages/Turno"
import { PatientDuplicates } from "./components/PatientIdentity"
import React, { useState, useEffect } from "react"

import { Plus } from "lucide-react"

import { PanelProvider, usePanel } from "./context/PanelContext"

import Dashboard from "./pages/Dashboard"

import Agenda from "./pages/Agenda"

import Pacientes from "./pages/Pacientes"

import Vacunacion from "./pages/Vacunacion"

import Permisos from "./pages/Permisos"

import Tareas, { Empleados } from "./pages/Tareas"

import Comercio from "./pages/Comercio"

import Mensajes from "./pages/Mensajes"

import Importacion from "./pages/Importacion"

import Configuracion from "./pages/Configuracion"

import Sidebar from "./components/Sidebar"

import Topbar from "./components/Topbar"

import PanelModal from "./components/PanelModal"

import OperationsModal from "./components/OperationsModal"

import PawConfetti from "./components/PawConfetti"

import { useDialogFocus } from "./components/useDialogFocus"

function Panel() {
  useDialogFocus()

  const { view, collapsed, active, open, toast, celebrate, modal, setModal } =
    usePanel()

  useEffect(() => {
    function key(e) {
      if (e.key === "Escape") setModal(null)
    }

    document.addEventListener("keydown", key)

    return () => document.removeEventListener("keydown", key)
  }, [setModal])

  const titles = {
    "Entrega de turno": "Entrega de turno",
    Inicio: "Resumen de la clínica",

    Agenda: "Agenda de citas",

    Pacientes: "Pacientes e historias",

    Vacunación: "Control de vacunación",

    Tareas: "Cada tarea tiene su momento",

    Equipo: "El equipo de tu clínica",

    Productos: "Productos e inventario",

    Pedidos: "Pedidos y pagos",

    Tienda: "La tienda de tu clínica",

    Mensajes: "Más cerca de sus dueños",

    Accesos: "Permisos y portabilidad",

    Importación: "Importar pacientes",

    Configuración: "Tu espacio, a tu manera",
  }

  return (
    <div className={"app " + (collapsed ? "compact" : "")}>
      <Sidebar />
      <main id="main-content" tabIndex={-1}>
        <Topbar />
        <div className="content">
          <div className="page-title">
            <div>
              <span className="eyebrow">TU PANEL WEB</span>
              <h1>{active?.name || titles[view] || view}</h1>
              <p>
                {view === "Inicio"
                  ? new Date().toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
                  : backendEnabled ? "Cambios guardados en PostgreSQL" : "Datos de demostración · Cambios guardados en este navegador"}
              </p>
            </div>
            {["Inicio", "Agenda", "Pacientes", "Vacunación"].includes(view) && (
              <button className="primary" onClick={() => open("Cita")}>
                <Plus size={18} /> Nueva cita
              </button>
            )}
          </div>
          <Dashboard />
          {view === "Agenda" && <Agenda/>}
          {view === "Pacientes" && !active && <PatientDuplicates/>}
          <Pacientes />
          {view === "Entrega de turno" && <Turno/>}
          {view === "Laboratorio" && <Laboratorio/>}
          {view === "Presupuestos" && <Presupuestos/>}
          <Vacunacion />
          {view === "Tareas" && <Tareas />}
          {view === "Equipo" && <Empleados />}
          {view === "Productos" && <Comercio key="productos" />}
          {view === "Pedidos" && <Comercio key="pedidos" ordersOnly />}
          {view === "Tienda" && <Comercio key="tienda" store />}
          {view === "Mensajes" && <Mensajes />}
          {view === "Accesos" && <Permisos />}
          {view === "Importación" && <Importacion />}
          {view === "Configuración" && <Configuracion />}
          <footer>
            PetMatch & Care · Prototipo académico Tecsup · Información ficticia
          </footer>
        </div>
      </main>
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
      {modal &&
        [
          "Mascota",

          "Cita",

          "Reprogramar",

          "Atención",

          "Vacuna",

          "Acceso",

          "Autorizar",

          "Lectura",

          "Cancelar",

          "Revocar",
        ].includes(modal.type) && <PanelModal />}
      <OperationsModal />
      <PawConfetti key={celebrate} active={celebrate} />
    </div>
  )
}

export default function PanelApp({ user }) {
  return (
    <PanelProvider key={(user.userId || user.id)+":"+(user.role || "demo")}>
      <Panel />
    </PanelProvider>
  )
}
