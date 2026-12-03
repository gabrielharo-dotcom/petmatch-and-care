import { backendEnabled } from "../data/backend"
import React, { useEffect } from "react"

import { Save, Download, Building2, Image, ShieldCheck } from "lucide-react"

import { usePanel } from "../context/PanelContext"

import { useAuth } from "../context/AuthContext"

import { download } from "../utils"

export default function Configuracion() {
  const { data, commit, photo, loadPhoto, setPhoto, error } = usePanel(),
    { user, profile } = useAuth()

  useEffect(() => {
    setPhoto("")
  }, [])

  async function save(e) {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.target)),
      settings = { ...data.settings, ...f, logo: photo || data.settings.logo }
    if (await commit((d) => ({ ...d, settings }), "Configuración guardada"))
      profile({
        clinic: settings.clinic,
        phone: settings.phone,
        address: settings.address,
      })
  }

  return (
    <div className="settings-grid">
      <section>
        <div className="section-title">
          <div>
            <h2>La identidad de tu clínica</h2>
            <p>Estos datos también aparecen en tu tienda.</p>
          </div>
          <Building2 size={26} />
        </div>
        <form className="settings-form" onSubmit={save}>
          <div className="logo-upload">
            {photo || data.settings.logo ? (
              <img src={photo || data.settings.logo} alt="Logo de la clínica" />
            ) : (
              <Building2 size={32} />
            )}
            <label>
              Logo
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={loadPhoto}
              />
            </label>
          </div>
          <label>
            Nombre de la clínica
            <input
              name="clinic"
              defaultValue={data.settings.clinic}
              required
              maxLength={100}
            />
          </label>
          <div className="form-grid">
            <label>
              Teléfono
              <input
                name="phone"
                type="tel"
                defaultValue={data.settings.phone}
                pattern="[0-9]{9}"
                maxLength={9}
                required
              />
            </label>
            <label>
              Color de la tienda
              <input
                name="color"
                type="color"
                defaultValue={data.settings.color}
              />
            </label>
          </div>
          <label>
            Dirección de retiro
            <input
              name="address"
              defaultValue={data.settings.address}
              required
            />
          </label>
          <label>
            Horario de atención
            <input name="hours" defaultValue={data.settings.hours} required />
          </label>
          <label>
            Bienvenida de la tienda
            <textarea
              name="welcome"
              defaultValue={data.settings.welcome}
              required
              maxLength={300}
            />
          </label>
          <label>
            Servicios disponibles
            <textarea
              name="services"
              defaultValue={data.settings.services}
              required
            />
          </label>
          <label>
            Dirección ilustrativa
            <input value={user.slug + ".petmatch.pe"} disabled />
            <small>
              La dirección se definió al registrar la cuenta. No es un dominio
              publicado.
            </small>
          </label>
          {error && <p className="error">{error}</p>}
          <button className="primary">
            <Save size={17} /> Guardar configuración
          </button>
        </form>
      </section>
      <div>
        <section>
          <h2>Tu cuenta</h2>
          <p>{user.name}</p>
          <small>{user.email}</small>
          <div className="notice">
            <ShieldCheck size={20} />
            <span>
              {backendEnabled ? "Datos de prueba de esta clínica guardados en PostgreSQL." : "Datos de prueba locales a esta cuenta y navegador."} El prototipo no
              reemplaza un backend seguro.
            </span>
          </div>
        </section>
        <section>
          <h2>Una copia de tu trabajo</h2>
          <p>
            Descarga un respaldo JSON de esta clínica para conservar los datos
            de tu demostración.
          </p>
          <button
            onClick={() =>
              download(
                "PetMatch-respaldo-" + user.slug + ".json",
                JSON.stringify(
                  {
                    exportedAt: new Date().toISOString(),
                    clinic: data.settings.clinic,
                    data,
                  },
                  null,
                  2,
                ),
                "application/json",
              )
            }
          >
            <Download size={17} /> Descargar respaldo
          </button>
        </section>
        <section>
          <h2>Actividad y auditoría local</h2>
          {data.audit.slice(0, 12).map((a) => (
            <div className="activity" key={a.id}>
              <span className="dot" />
              <div>
                {a.text}
                <small>
                  {a.actor} · {new Date(a.at).toLocaleString("es-PE")}
                </small>
              </div>
            </div>
          ))}
          {!data.audit.length && (
            <p>Las modificaciones del equipo aparecen aquí.</p>
          )}
        </section>
      </div>
    </div>
  )
}
