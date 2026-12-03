import clinicLogo from "../assets/central-lima.png?inline"
import { api, backendEnabled } from "../data/backend"
import { canOpen, homeFor } from "../data/roles"
import { scheduleError } from "../data/schedule"
import React, {
  useState,
  createContext,
  useContext,
  useRef,
  useEffect,
} from "react"

import { day, id, photos } from "../data/demo"

import { normalizeData } from "../data/extended"

import { useAuth } from "./AuthContext"

const viewRoutes = {turno:"Entrega de turno",presupuestos:"Presupuestos",laboratorio:"Laboratorio",inicio:"Inicio",agenda:"Agenda",pacientes:"Pacientes",vacunacion:"Vacunación",tareas:"Tareas",equipo:"Equipo",productos:"Productos",pedidos:"Pedidos",tienda:"Tienda",mensajes:"Mensajes",accesos:"Accesos",importacion:"Importación",configuracion:"Configuración"}
const currentView = () => viewRoutes[location.hash.split("?")[0].split("/")[2]] || "Inicio"
const C = createContext()

export const usePanel = () => useContext(C)

export function PanelProvider({ children }) {
  const [remote,setRemote] = useState(null)
  const [error,setError] = useState("")
  const [attempt,setAttempt] = useState(0)
  useEffect(() => {
    if (!backendEnabled) return
    const controller = new AbortController()
    setError("")
    api("clinic/state",{signal:controller.signal}).then(setRemote).catch(failure => {
      if (failure.name !== "AbortError") setError(failure.message)
    })
    return () => controller.abort()
  },[attempt])
  if (backendEnabled && !remote) return <main className="loading-page">
    {error ? <><p role="alert">{error}</p><button onClick={()=>setAttempt(n=>n+1)}>Reintentar conexión</button><a href="#/">Volver al inicio</a></> :
      <p role="status">Cargando datos de la clínica…</p>}
  </main>
  return <PanelState remote={remote}>{children}</PanelState>
}

function PanelState({ children, remote }) {
  const { user } = useAuth(),
    key = "pm-clinic-v3-" + user.id

  const [data, setData] = useState(() => {
    if (remote) return remote.data
    try {
      return normalizeData(
        JSON.parse(
          localStorage.getItem(key) ||
            (user.id === "central-demo"
              ? localStorage.getItem("petmatch-professional-v1")
              : null) ||
            "null",
        ),

        user, clinicLogo,
      )
    } catch {
      return normalizeData(null, user, clinicLogo)
    }
  })

  useEffect(() => {
    const change = () => { if (location.hash.startsWith("#/panel/")) {setView(allowedView(currentView()));setSelected(null)} }
    window.addEventListener("hashchange", change)
    return () => window.removeEventListener("hashchange", change)
  }, [user.role])

  function allowedView(name) { return canOpen(user.role,name) ? name : viewRoutes[homeFor(user.role)] }
  const current = useRef(data)

  const revision = useRef(remote?.revision)
  const queue = useRef(Promise.resolve())

  const [celebrate, setCelebrate] = useState(0),
    [view, setView] = useState(() => allowedView(currentView())),
    [collapsed, setCollapsed] = useState(false),
    [selected, setSelected] = useState(null),
    [modal, setModal] = useState(null),
    [search, setSearch] = useState(""),
    [date, setDate] = useState(""),
    [status, setStatus] = useState(""),
    [species, setSpecies] = useState(""),
    [toast, setToast] = useState(""),
    [error, setError] = useState(""),
    [photo, setPhoto] = useState("")

  useEffect(() => {
    const t = setTimeout(() => setToast(""), 4200)

    return () => clearTimeout(t)
  }, [toast])

  const clinic = data.settings.clinic,
    pets = data.pets.map((p) => ({
      ...p,

      photo: p.photo || photos[p.species === "Gato" ? 2 : 0],
    })),
    pet = (p) => pets.find((x) => x.id === p),
    active = pets.find((p) => p.id === selected)

  function notify(s) {
    setToast(s)
  }

  function commit(next, message = "Cambios guardados", keepOpen = false) {
    if (!remote) return persist(next, message, keepOpen)
    const pending = queue.current.then(() => persist(next, message, keepOpen))
    queue.current = pending.catch(() => {})
    return pending
  }

  function runCommand(path,input,fallback,message,keepOpen=false) {
    if (!remote) return commit(fallback,message,keepOpen)
    const pending=queue.current.then(()=>persist(null,message,keepOpen,{path,input}))
    queue.current=pending.catch(()=>{})
    return pending
  }

  useEffect(() => {
    if (!remote) return
    let active=true
    const refresh=()=> {
      queue.current=queue.current.then(async()=>{
        const latest=await api("clinic/state")
        if (active && latest.revision!==revision.current) {
          revision.current=latest.revision
          current.current=latest.data
          setData(latest.data)
        }
      }).catch(()=>{})
    }
    const timer=setInterval(()=>{if (!document.hidden) refresh()},15000)
    window.addEventListener("focus",refresh)
    return ()=>{active=false;clearInterval(timer);window.removeEventListener("focus",refresh)}
  },[remote])

  async function persist(next, message, keepOpen, command) {
    try {
      let resolved = typeof next === "function" ? next(current.current) : next
      if (remote) {
        const saved=command
          ? await api("clinic/"+command.path,{method:"POST",data:{revision:revision.current,input:command.input}})
          : await api("clinic/state",{method:"PUT",data:{
              revision:revision.current,
              data:Object.fromEntries(Object.entries(resolved).filter(([key,value])=>current.current[key]!==value)),
            }})
        resolved=saved.data
        revision.current = saved.revision
      } else {
        localStorage.setItem(key, JSON.stringify(resolved))
      }

      current.current = resolved

      setData(resolved)

      if (message === "Cita registrada") setCelebrate(Date.now())

      if (!keepOpen) setModal(null)

      setError("")

      if (message) setToast(message)

      return true
    } catch (failure) {
      if (remote) {
        if (failure.status === 409) {
          try {
            const latest = await api("clinic/state")
            revision.current = latest.revision
            current.current = latest.data
            setData(latest.data)
          } catch {
            setError("No se pudo actualizar el panel. Recarga la página.")
            setToast("No se guardaron los cambios. Recarga la página.")
            return false
          }
        }
        setError(failure.message)
        setToast(failure.message)
        return false
      }
      if (!["QuotaExceededError", "SecurityError"].includes(failure.name)) {
        setError(failure.message || "No se pudieron guardar los cambios.")
        return false
      }
      setError(
        "No se guardaron los cambios. Libera espacio o usa una foto más pequeña.",
      )

      setToast("Almacenamiento lleno: los cambios no se guardaron.")

      return false
    }
  }

  function update(collection, item, message, keepOpen = false) {
    const at = new Date().toISOString()

    return commit(
      (d) => ({
        ...d,

        [collection]: d[collection].some((x) => x.id === item.id)
          ? d[collection].map((x) => (x.id === item.id ? item : x))
          : [item, ...d[collection]],

        activity: [{ id: id(), text: message, at }, ...d.activity].slice(
          0,

          100,
        ),

        audit: [
          { id: id(), actor: user.name, text: message, at },

          ...d.audit,
        ].slice(0, 200),
      }),

      message,

      keepOpen,
    )
  }

  function open(type, item = {}) {
    setError("")

    setPhoto(item.photo || "")

    setModal({ type, item })
  }

  const avatar = (p) => (
    <div className="avatar">
      <img
        src={p?.photo || photos[p?.species === "Gato" ? 2 : 0]}
        alt={p?.name || "Mascota"}
        onError={(e) => {
          e.currentTarget.src = "/pet-placeholder.svg"
        }}
      />
    </div>
  )

  const badge = (s) => (
    <span
      className={
        "badge " +
        ([
          "Confirmada",

          "Autorizado",

          "Completada",

          "Completado",

          "Pagado",

          "Entregado",

          "Activo",

          "Al día",
        ].includes(s)
          ? "green"
          : [
                "Cancelada",

                "Cancelado",

                "Revocado",

                "Vencida",

                "Inactivo",

                "Expirado",
              ].includes(s)
            ? "red"
            : "")
      }
    >
      {s}
    </span>
  )

  const astate = (a) =>
      a.status === "Autorizado" && a.expires < day() ? "Expirado" : a.status,
    alerts = data.vaccines.filter((v) => v.next && v.next <= day(30))

  function navigate(v) {
    v=allowedView(v)
    location.hash = "/panel/" + Object.keys(viewRoutes).find(route => viewRoutes[route] === v)
    setView(v)

    setSelected(null)

    setSearch("")

    setStatus("")

    setDate("")

    setSpecies("")

    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  async function loadPhoto(e) {
    const file = e.target.files?.[0]

    if (!file) return

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
      return setError("Selecciona JPG, PNG o WebP.")

    if (file.size > 8 * 1024 * 1024)
      return setError("La fotografía no puede superar 8 MB.")

    setError("")

    const reader = new FileReader()

    reader.onerror = () => setError("No se pudo leer la foto.")

    reader.onload = () => {
      const img = new Image()

      img.onerror = () => setError("La imagen no es válida.")

      img.onload = () => {
        const c = document.createElement("canvas"),
          ratio = Math.min(1, 640 / Math.max(img.width, img.height))

        c.width = img.width * ratio

        c.height = img.height * ratio

        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height)

        setPhoto(c.toDataURL("image/jpeg", 0.78))
      }

      img.src = reader.result
    }

    reader.readAsDataURL(file)
  }

  function save(e) {
    e.preventDefault()

    const form = new FormData(e.target),
      f = Object.fromEntries(form),
      t = modal.type,
      old = modal.item

    if (t === "Mascota") {
      if (!f.name.trim() || !f.owner.trim())
        return setError("Completa los nombres de mascota y propietario.")

      return update(
        "pets",

        {
          ...old,

          ...f,

          id: old.id || id(),

          photo: photo || old.photo || "",

          weight: Number(f.weight),
        },

        "Ficha de mascota guardada",
      )
    }

    if (t === "Cita" || t === "Reprogramar") {
      if (f.date < day()) return setError("Elige hoy o una fecha futura.")

      if (!pet(f.pet)) return setError("Selecciona una mascota registrada.")

      const appt = {
          ...old,

          ...f,
          duration: Number(f.duration),

          id: old.id || id(),

          status: old.status || "Pendiente",

          history: [
            ...(old.history || []),

            {
              text:
                t === "Cita" ? "Solicitud registrada" : "Fecha reprogramada",

              at: new Date().toISOString(),
            },
          ],
        },
        message = t === "Cita" ? "Cita registrada" : "Cita reprogramada"

      return runCommand("agenda/appointments",{...f,existing:old.id,followUpVisit:appt.followUpVisit,photo},
        (d) => {
          if (appt.followUpVisit) {
            const visit = d.visits.find(v => v.id === appt.followUpVisit)
            if (visit?.pet !== appt.pet || visit.followUpClosed || d.appointments.some(a => a.id !== appt.id && a.followUpVisit === visit.id && a.status !== "Cancelada"))
              throw Error("Revisa la mascota y el estado del control antes de agendar.")
          }
          const failure = scheduleError(d, appt)
          if (failure) throw Error(failure)
          return {
          ...d,

          appointments: old.id
            ? d.appointments.map((a) => (a.id === old.id ? appt : a))
            : [appt, ...d.appointments],

          pets: photo
            ? d.pets.map((p) => (p.id === f.pet ? { ...p, photo } : p))
            : d.pets,

          activity: [
            {
              id: id(),

              text: message + " · " + pet(f.pet).name,

              at: new Date().toISOString(),
            },

            ...d.activity,
          ],
          }
        },

        message,
      )
    }

    if (t === "Atención") {
      if (!active) return setError("Abre la ficha de una mascota.")

      const visit = {
        ...f,

        id: id(),

        pet: selected,

        date: day(),

        origin: clinic,

        professional: user.name,

        weight: Number(f.weight),
      }

      return runCommand("clinical/visits",{...f,pet:selected},
        (d) => ({
          ...d,

          visits: [visit, ...d.visits],

          pets: d.pets.map((p) =>
            p.id === selected ? { ...p, weight: Number(f.weight) } : p,
          ),

          activity: [
            {
              id: id(),

              text: "Atención registrada para " + active.name,

              at: new Date().toISOString(),
            },

            ...d.activity,
          ],
        }),

        "Atención registrada",
      )
    }

    if (t === "Acceso")
      return update(
        "access",

        {
          ...f,

          id: id(),

          status: "Pendiente de aprobación del dueño",

          scope: [],
        },

        "Solicitud externa creada",
      )

    if (t === "Autorizar") {
      const scope = form.getAll("scope")

      if (!scope.length) return setError("Selecciona al menos una categoría.")

      if (f.expires < day())
        return setError("El permiso no puede vencer en el pasado.")

      return update(
        "access",

        {
          ...old,

          status: "Autorizado",

          scope,

          expires: f.expires,

          actor: "Dueño (simulado)",

          authorizedAt: new Date().toISOString(),
        },

        "Autorización simulada registrada",
      )
    }
  }

  const input = (label, name, type = "text", value = "", extra = {}) => (
    <label>
      {label}
      <input name={name} type={type} defaultValue={value} required {...extra} />
    </label>
  )

  const petSelect = (value = "") => (
    <label>
      Mascota
      <select required name="pet" defaultValue={value}>
        <option value="">Seleccionar mascota</option>
        {pets.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} · {p.owner}
          </option>
        ))}
      </select>
    </label>
  )

  const appointments = data.appointments.filter(
    (a) =>
      (!date || a.date === date) &&
      (!status || a.status === status) &&
      (!search ||
        `${pet(a.pet)?.name} ${pet(a.pet)?.owner} ${a.reason}`

          .toLowerCase()

          .includes(search.toLowerCase())),
  )

  return (
    <C.Provider
      value={{
        data,

        setData, runCommand, role:user.role, payments:remote?.payments,

        view,

        collapsed,

        setCollapsed,

        selected,

        setSelected,

        modal,

        setModal,

        search,

        setSearch,

        date,

        setDate,

        status,

        setStatus,

        species,

        setSpecies,

        toast,

        error,

        setError,

        photo,

        setPhoto,

        pets,

        pet,

        active,

        commit,

        update,

        open,

        avatar,

        badge,

        astate,

        alerts,

        navigate,

        loadPhoto,

        save,

        input,

        petSelect,

        appointments,

        celebrate,

        clinic,

        notify,
      }}
    >
      {children}
    </C.Provider>
  )
}
