import { api, backendEnabled } from "../data/backend"
import React, { useState } from "react"

import { createPortal } from "react-dom"

import QRCode from "qrcode"

import { QrCode, Copy, ShieldCheck, X, Link, Eye, Plus } from "lucide-react"

import { usePanel } from "../context/PanelContext"

import { useAuth } from "../context/AuthContext"

import { day, id } from "../data/demo"

import Brand from "../components/Brand"

export default function Permisos() {
  const { data, pet, badge, astate, open, update, notify } = usePanel(),
    { user } = useAuth(),
    [share, setShare] = useState(null),
    [filter, setFilter] = useState("")

  async function qr(a) {
    try {
      const token = backendEnabled ? (await api("clinic/shares", {method:"POST",data:{accessId:a.id}})).token : id(),
        url = location.origin + location.pathname + "#/compartir/" + token
      if (!backendEnabled) {
        const record = {
          token,
          clinicId: user.id,
          accessId: a.id,
          authorizationVersion: a.authorizedAt || null,
          createdAt: new Date().toISOString(),
        }
        const records = JSON.parse(
          localStorage.getItem("pm-share-links-v1") || "[]",
        )
        localStorage.setItem(
          "pm-share-links-v1",
          JSON.stringify([...records, record].slice(-100)),
        )
      }
      const image = await QRCode.toDataURL(url, {
        width: 240,
        margin: 2,
        color: { dark: "#283a35", light: "#ffffff" },
      })
      setShare({ url, image, access: a })
      notify("Enlace temporal generado")
    } catch {
      notify("No se pudo generar el enlace. Revisa el almacenamiento.")
    }
  }

  return (
    <section>
      <div className="section-title">
        <div>
          <h2>Antecedentes compartidos con permiso</h2>
          <p>
            {backendEnabled ? "El propietario autoriza desde su portal. Comparte mediante un enlace temporal." : "Simula la autorización del propietario en este navegador."}
          </p>
        </div>
        <button className="primary" onClick={() => open("Acceso")}>
          <Plus size={17} /> Nueva solicitud
        </button>
      </div>
      <div className="notice">
        <ShieldCheck size={20} />
        <span>
          La clínica externa recibe acceso de lectura a las categorías autorizadas hasta el vencimiento.
        </span>
      </div>
      <div className="filters">
        <select
          aria-label="Filtrar permisos"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">Todos los permisos</option>
          {[
            "Pendiente de aprobación del dueño",
            "Autorizado",
            "Revocado",
            "Expirado",
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {data.access
        .filter((a) => !filter || astate(a) === filter)
        .map((a) => (
          <article className="access-card" key={a.id}>
            <div className="section-title">
              <div>
                <h3>{a.external}</h3>
                <small>
                  {pet(a.pet)?.name} · {pet(a.pet)?.owner}
                </small>
              </div>
              {badge(astate(a))}
            </div>
            <p>{a.reason}</p>
            <small>
              Alcance: {a.scope.join(", ") || "Pendiente de selección"} ·
              Vigencia hasta: {a.expires || "Sin definir"}
            </small>
            <div className="actions">
              {(!backendEnabled || user.id==="central-demo") && astate(a) !== "Autorizado" && (
                <button
                  className="primary"
                  onClick={() => open("Autorizar", a)}
                >
                  Simular autorización del dueño
                </button>
              )}
              {astate(a) === "Autorizado" && (
                <>
                  <button onClick={() => open("Lectura", a)}>
                    <Eye size={15} /> Consultar selección
                  </button>
                  <button onClick={() => qr(a)}>
                    <QrCode size={15} /> Generar QR temporal
                  </button>
                  <button className="danger" onClick={() => open("Revocar", a)}>
                    Revocar permiso
                  </button>
                </>
              )}
            </div>
          </article>
        ))}
      {!data.access.some((a) => !filter || astate(a) === filter) && (
        <p className="empty">No hay solicitudes para este filtro.</p>
      )}
      {share &&
        createPortal(
          <div className="overlay">
            <div
              className="modal qr-modal"
              role="dialog"
              aria-modal="true"
              aria-label="Código QR temporal"
            >
              <div className="section-title">
                <h2>Acceso temporal</h2>
                <button aria-label="Cerrar QR" onClick={() => setShare(null)}>
                  <X size={18} />
                </button>
              </div>
              <img
                src={share.image}
                alt="QR de acceso a registros seleccionados"
              />
              <p>
                {share.access.external} · {share.access.expires}
              </p>
              <p>
                La revocación bloqueará nuevas consultas. Una copia ya
                descargada no se puede recuperar.
              </p>
              <a
                className="button primary"
                href={share.url}
                target="_blank"
                rel="noreferrer"
              >
                Abrir vista de lectura <Link size={15} />
              </a>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(share.url)
                    notify("Enlace copiado")
                  } catch {
                    notify("No se pudo copiar. Usa el enlace visible.")
                  }
                }}
              >
                <Copy size={15} /> Copiar enlace
              </button>
              <small className="break-all">{share.url}</small>
              <div className="notice">
                Solo este navegador dispone de los registros locales. El QR no
                es una conexión entre clínicas reales.
              </div>
            </div>
          </div>,
          document.body,
        )}
    </section>
  )
}

