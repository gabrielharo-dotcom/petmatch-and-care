import React, { useState } from "react"
import {
  Building2,
  Search,
  Bell,
  ChevronDown,
  LogOut,
  Settings,
  Home,
} from "lucide-react"
import { canOpen } from "../data/roles"
import { usePanel } from "../context/PanelContext"
import { useAuth } from "../context/AuthContext"
export default function Topbar() {
  const { data, navigate, setSearch, alerts } = usePanel(),
    { user, logout } = useAuth(),
    [q, setQ] = useState(""),
    [menu, setMenu] = useState(false)
  function search(e) {
    e.preventDefault()
    navigate("Pacientes")
    setSearch(q)
  }
  return (
    <header className="panel-topbar">
      <div className="clinic-logo">
        {data.settings.logo ? (
          <img src={data.settings.logo} alt="Logo" />
        ) : (
          <Building2 size={23} />
        )}
      </div>
      <div className="topbar-clinic">
        <strong>{data.settings.clinic}</strong>
        <small>Lima, Perú · Panel web</small>
      </div>
      {canOpen(user.role,"Pacientes") && <form className="global-search" onSubmit={search}>
        <Search size={17} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Buscar paciente en el panel"
          placeholder="Buscar un paciente…"
        />
        <button className="sr-only">Buscar</button>
      </form>}
      {canOpen(user.role,"Vacunación") && <button
        className="notification-button"
        aria-label={"Ver alertas de vacunas: " + alerts.length}
        onClick={() => navigate("Vacunación")}
      >
        <Bell size={20} />
        {alerts.length > 0 && <i>{alerts.length}</i>}
      </button>}
      <div className="profile-menu">
        <button
          className="profile-trigger"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          <span className="user-initials">
            {user.name
              .split(" ")
              .map((w) => w[0])
              .slice(0, 2)
              .join("")}
          </span>
          <span>
            <b>{user.name}</b>
            <small>{user.role || "Administración"}</small>
          </span>
          <ChevronDown size={15} />
        </button>
        {menu && (
          <div className="profile-dropdown">
            {canOpen(user.role,"Configuración") && <button
              onClick={() => {
                navigate("Configuración")
                setMenu(false)
              }}
            >
              <Settings size={16} /> Mi clínica
            </button>}
            <a href="#/" onClick={() => setMenu(false)}>
              <Home size={16} /> Página principal
            </a>
            <button onClick={logout}>
              <LogOut size={16} /> Cerrar sesión
            </button>
          </div>
        )}
      </div>
    </header>
  )
}
