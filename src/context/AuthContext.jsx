import React, { createContext, useContext, useState } from "react"
import ServerAuth from "./ServerAuth"
import { backendEnabled } from "../data/backend"
const Auth = createContext()
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}
async function digest(password, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  )
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: new TextEncoder().encode(salt),
      iterations: 100000,
      hash: "SHA-256",
    },
    key,
    256,
  )
  return Array.from(new Uint8Array(bits), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("")
}
export const useAuth = () => useContext(Auth)
export function AuthProvider({ children }) {
  return backendEnabled ? <ServerAuth Context={Auth}>{children}</ServerAuth> : <LocalAuth>{children}</LocalAuth>
}

function LocalAuth({ children }) {
  const [user, setUser] = useState(() => {
    const saved = read("pm-session-v2", null)
    return saved && read("pm-accounts-v2", []).some((a) => a.id === saved.id)
      ? saved
      : null
  })
  function session(account) {
    const { hash, salt, ...publicAccount } = account
    localStorage.setItem("pm-session-v2", JSON.stringify(publicAccount))
    setUser(publicAccount)
    location.hash = "/panel/inicio"
  }
  async function login(email, password) {
    let accounts = read("pm-accounts-v2", [])
    if (
      email.toLowerCase().trim() === "hola@central.petmatch.pe" &&
      password === "Demo2026!" &&
      !accounts.some((a) => a.id === "central-demo")
    ) {
      const salt = crypto.randomUUID()
      const demo = {
        id: "central-demo",
        name: "Sofía Mejía",
        clinic: "Clínica Veterinaria Central Lima",
        email: "hola@central.petmatch.pe",
        slug: "central",
        phone: "999888777",
        address: "Av. Arequipa 1450, Lima",
        salt,
        hash: await digest(password, salt),
      }
      accounts.push(demo)
      localStorage.setItem("pm-accounts-v2", JSON.stringify(accounts))
    }
    const account = accounts.find((a) => a.email === email.toLowerCase().trim())
    if (!account || (await digest(password, account.salt)) !== account.hash)
      throw Error("El correo o la contraseña no coinciden.")
    session(account)
  }
  async function register(values) {
    const accounts = read("pm-accounts-v2", []),
      email = values.email.toLowerCase().trim(),
      slug = values.slug.toLowerCase().trim()
    if (
      accounts.some((a) => a.email === email) ||
      email === "hola@central.petmatch.pe"
    )
      throw Error("Este correo ya tiene una cuenta. Inicia sesión.")
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
      throw Error("Usa letras minúsculas, números y guiones para la dirección.")
    if (slug === "central" || accounts.some((a) => a.slug === slug))
      throw Error("Esta dirección ya está en uso. Prueba con otra.")
    if (values.password.length < 8)
      throw Error("La contraseña debe tener al menos 8 caracteres.")
    if (values.password !== values.confirm)
      throw Error("Las contraseñas no coinciden.")
    const salt = crypto.randomUUID()
    const account = {
      id: crypto.randomUUID(),
      name: values.name.trim(),
      clinic: values.clinic.trim(),
      email,
      slug,
      phone: values.phone,
      address: values.address || "Lima Metropolitana",
      salt,
      hash: await digest(values.password, salt),
    }
    localStorage.setItem(
      "pm-accounts-v2",
      JSON.stringify([...accounts, account]),
    )
    session(account)
  }
  function logout() {
    localStorage.removeItem("pm-session-v2")
    setUser(null)
    location.hash = "/login"
  }
  function profile(values) {
    const next = {
      ...user,
      ...values,
      id: user.id,
      email: user.email,
      slug: user.slug,
    }
    const accounts = read("pm-accounts-v2", []).map((a) =>
      a.id === user.id ? { ...a, ...next } : a,
    )
    localStorage.setItem("pm-accounts-v2", JSON.stringify(accounts))
    localStorage.setItem("pm-session-v2", JSON.stringify(next))
    setUser(next)
  }
  return (
    <Auth.Provider value={{ user, login, register, logout, profile }}>
      {children}
    </Auth.Provider>
  )
}
