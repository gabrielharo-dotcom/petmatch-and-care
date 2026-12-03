import React from "react"
import {
  LayoutDashboard,
  ClipboardList,
  FlaskConical,
  Receipt,
  CalendarDays,
  HeartPulse,
  Syringe,
  ClipboardCheck,
  Users,
  Package,
  ShoppingBag,
  Store,
  MessageCircle,
  ShieldCheck,
  FileSpreadsheet,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  PawPrint,
} from "lucide-react"
import { canOpen } from "../data/roles"
import { usePanel } from "../context/PanelContext"
export default function Sidebar() {
  const { view, collapsed, setCollapsed, navigate, data, role } = usePanel()
  const groups = [
    [
      "CUIDADO",
      [
        ["Inicio", LayoutDashboard],
        ["Agenda", CalendarDays],
        ["Pacientes", HeartPulse],
        ["Vacunación", Syringe],
        ["Laboratorio", FlaskConical],
      ],
    ],
    [
      "TU CLÍNICA",
      [
        ["Tareas", ClipboardCheck],
        ["Entrega de turno", ClipboardList],
        ["Presupuestos", Receipt],
        ["Equipo", Users],
        ["Productos", Package],
        ["Pedidos", ShoppingBag],
        ["Tienda", Store],
        ["Mensajes", MessageCircle],
      ],
    ],
    [
      "GESTIÓN",
      [
        ["Accesos", ShieldCheck],
        ["Importación", FileSpreadsheet],
        ["Configuración", Settings],
      ],
    ],
  ]
  const unread = data.conversations.reduce((n, c) => n + (c.unread || 0), 0)
  return (
    <aside className="panel-sidebar">
      <button
        className="panel-brand"
        onClick={() => navigate("Inicio")}
        aria-label="PetMatch & Care, ir al inicio"
      >
        <span className="brand-symbol">
          <PawPrint size={24} />
        </span>
        {!collapsed && (
          <span>
            PetMatch <small>& Care</small>
          </span>
        )}
      </button>
      <div className="sidebar-nav">
        {groups.map(([group, items])=>[group,items.filter(([name])=>canOpen(role,name))]).filter(([,items])=>items.length).map(([group,items]) => (
          <div className="nav-group" key={group}>
            {!collapsed && <small>{group}</small>}
            <nav aria-label={group}>
              {items.map(([name, Icon]) => (
                <button
                  key={name}
                  title={name}
                  aria-label={name}
                  aria-current={view === name ? "page" : undefined}
                  className={view === name ? "active" : ""}
                  onClick={() => navigate(name)}
                >
                  <Icon size={19} />
                  {!collapsed && (
                    <>
                      <span>{name}</span>
                      {name === "Mensajes" && unread > 0 && <i>{unread}</i>}
                    </>
                  )}
                </button>
              ))}
            </nav>
          </div>
        ))}
      </div>
      <div className="sidebar-bottom">
        {!collapsed && (
          <small>
            <span className="dot" /> Entorno de demostración
          </small>
        )}
        <button
          aria-label="Alternar menú lateral"
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? (
            <PanelLeftOpen size={18} />
          ) : (
            <>
              <PanelLeftClose size={18} /> Contraer menú
            </>
          )}
        </button>
      </div>
    </aside>
  )
}
