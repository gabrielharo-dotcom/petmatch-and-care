import { backendEnabled } from "../data/backend"
import React, { useState } from "react"
import {
  ArrowLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  PawPrint,
} from "lucide-react"
import { useAuth } from "../context/AuthContext"
import Brand from "../components/Brand"
export default function AuthPage({ register = false }) {
  const { login, register: signup } = useAuth()
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [show, setShow] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setError("")
    setBusy(true)
    const values = Object.fromEntries(new FormData(e.target))
    try {
      register
        ? await signup(values)
        : await login(values.email, values.password)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  async function demo() {
    setBusy(true)
    setError("")
    try {
      await login("hola@central.petmatch.pe", "Demo2026!")
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="auth-page">
      <main id="main-content" tabIndex={-1} className="auth-form-side">
        <Brand />
        <a className="back-link" href="#/">
          <ArrowLeft size={16} /> Volver al inicio
        </a>
        <div className="auth-form">
          <span className="landing-eyebrow">UN ESPACIO PARA CUIDAR</span>
          <h1>
            {register
              ? "Dale un hogar digital\na tu clínica."
              : "Qué bueno verte\nde nuevo."}
          </h1>
          <p>
            {register
              ? "Crea una cuenta de prueba y comienza a explorar."
              : "Tu equipo y tus pacientes te esperan."}
          </p>
          <form onSubmit={submit} key={register ? "register" : "login"}>
            {register && (
              <>
                <div className="form-grid">
                  <label>
                    Tu nombre
                    <input
                      name="name"
                      placeholder="Sofía Mejía"
                      required
                      maxLength={80}
                    />
                  </label>
                  <label>
                    Nombre de la clínica
                    <input
                      name="clinic"
                      placeholder="Veterinaria Central Lima"
                      required
                      maxLength={100}
                    />
                  </label>
                </div>
                <label>
                  Dirección de tu tienda
                  <div className="slug-input">
                    <input
                      name="slug"
                      required
                      pattern="[a-z0-9]+(-[a-z0-9]+)*"
                      placeholder="mi-veterinaria"
                      maxLength={40}
                    />
                    <span>.petmatch.pe</span>
                  </div>
                  <small>Subdominio ilustrativo para tu espacio local.</small>
                </label>
                <label>
                  Teléfono
                  <input
                    name="phone"
                    type="tel"
                    pattern="[0-9]{9}"
                    maxLength={9}
                    placeholder="999888777"
                    required
                  />
                </label>
              </>
            )}
            <label>
              Correo electrónico
              <input
                name="email"
                type="email"
                autoComplete="email"
                placeholder="hola@tuclinica.pe"
                required
              />
            </label>
            <label>
              Contraseña
              <div className="password-input">
                <input
                  name="password"
                  type={show ? "text" : "password"}
                  minLength={register ? 8 : 1}
                  autoComplete={register ? "new-password" : "current-password"}
                  placeholder={
                    register ? "Mínimo 8 caracteres" : "Tu contraseña"
                  }
                  required
                />
                <button
                  type="button"
                  aria-label={
                    show ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            {register && (
              <>
                <label>
                  Confirmar contraseña
                  <input
                    name="confirm"
                    type={show ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete="new-password"
                  />
                </label>
                <label className="check consent">
                  <input type="checkbox" required />
                  Usaré datos ficticios para probar el prototipo.
                </label>
              </>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="primary" disabled={busy}>
              {busy
                ? "Preparando tu espacio…"
                : register
                  ? "Crear cuenta de prueba"
                  : "Iniciar sesión"}
              <ArrowUpRight size={18} />
            </button>
          </form>
          <div className="auth-switch">
            {register
              ? "¿Ya tienes tu espacio?"
              : "¿Tu clínica aún no está aquí?"}{" "}
            <a href={register ? "#/login" : "#/registro"}>
              {register ? "Inicia sesión" : "Regístrala"}
            </a>
          </div>
          <div className="demo-access">
            <img src="/images/central-lima.png" width="44" height="44" alt="" />
            <div>
              <b>Clínica Veterinaria Central Lima</b>
              <small>Explora el panel con pacientes de ejemplo.</small>
            </div>
            <button disabled={busy} onClick={demo}>
              Abrir demo
            </button>
          </div>
          <small className="auth-disclaimer">
            {backendEnabled ? "Cuenta de prueba con sesión de servidor." : "Acceso de demostración en este navegador."} Usa datos ficticios.
          </small>
        </div>
      </main>
      <div className="auth-image">
        <img
          src="/images/photo-1552053831-71594a27632d.webp"
          alt="Perro golden retriever"
        />
        <div>
          <PawPrint size={38} />
          <h2>
            Detrás de cada paciente,
            <br />
            hay una historia
            <br />
            que merece cuidado.
          </h2>
          <p>PetMatch & Care</p>
        </div>
      </div>
    </div>
  )
}
