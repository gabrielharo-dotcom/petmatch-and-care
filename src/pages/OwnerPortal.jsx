import React, { useCallback, useEffect, useState } from "react"

import {
  CalendarDays,
  ClipboardList,
  MessageCircle,
  ShoppingBag,
  ShieldCheck,
} from "lucide-react"

import { resizePhoto } from "../data/resizePhoto"

import { useAuth } from "../context/AuthContext"

import { api } from "../data/backend"

import { day, photos } from "../data/demo"

import { money } from "../utils"

import "./owner.css"

const tabs = [
  ["Citas", CalendarDays],

  ["Historial", ClipboardList],

  ["Tienda", ShoppingBag],

  ["Mensajes", MessageCircle],

  ["Permisos", ShieldCheck],
]

export default function OwnerPortal() {
  const { user, logout } = useAuth()

  const [data, setData] = useState(null)

  const [tab, setTab] = useState("Citas")

  const [selected, setSelected] = useState("")

  const [date, setDate] = useState(day)

  const [service, setService] = useState("Consulta general")

  const [times, setTimes] = useState(null)

  const [slotRevision, setSlotRevision] = useState(0)

  const [cart, setCart] = useState({})

  const [busy, setBusy] = useState(false)

  const [error, setError] = useState("")

  const [notice, setNotice] = useState("")

  const reload = useCallback(
    async (signal) => setData(await api("owner/portal", { signal })),

    [],
  )

  useEffect(() => {
    const controller = new AbortController()

    const refresh = () =>
      reload(controller.signal).catch((failure) => {
        if (!controller.signal.aborted) setError(failure.message)
      })

    refresh()

    const timer = setInterval(() => {
      if (!document.hidden) refresh()
    }, 15000)

    window.addEventListener("focus", refresh)

    return () => {
      controller.abort()

      clearInterval(timer)

      window.removeEventListener("focus", refresh)
    }
  }, [reload])

  const pet = data?.pets.find((item) => item.id === selected) || data?.pets[0]

  const petId = pet?.id

  useEffect(() => {
    setTimes(null)

    if (!petId || !date || tab !== "Citas") return

    const controller = new AbortController()

    api("owner/slots?" + new URLSearchParams({ pet: petId, date, service }), {
      signal: controller.signal,
    })

      .then((result) => setTimes(result.times))

      .catch((failure) => {
        if (!controller.signal.aborted) {
          setTimes([])

          setError(failure.message)
        }
      })

    return () => controller.abort()
  }, [petId, date, service, tab, slotRevision])

  async function run(work, message) {
    setBusy(true)

    setError("")

    setNotice("")

    try {
      await work()

      if (message) setNotice(message)
    } catch (failure) {
      setError(failure.message)

      if (failure.status === 409 && tab === "Citas")
        setSlotRevision((value) => value + 1)
    } finally {
      setBusy(false)
    }
  }

  function submit(event, path, build, onSuccess, message) {
    event.preventDefault()

    const fields = Object.fromEntries(new FormData(event.currentTarget))

    run(async () => {
      await api("owner/" + path, { method: "POST", data: build(fields) })

      onSuccess?.()

      await reload()
    }, message)
  }

  const clinical = (key) =>
    data[key]

      .filter((item) => item.pet === petId)

      .slice()

      .sort((a, b) => b.date.localeCompare(a.date))

  return (
    <main id="main-content" className="owner-portal">
      <header className="portal-header">
        {data?.clinic.logo && <img src={data.clinic.logo} alt="" />}
        <div>
          <b>{data?.clinic.clinic || user.clinic}</b>
          <small>PetMatch & Care</small>
        </div>
        <button onClick={logout}>Cerrar sesión</button>
      </header>
      <h1>Hola, {user.name.split(" ")[0]}</h1>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="portal-notice">
          {notice}
        </p>
      )}
      {!data ? (
        <button onClick={() => run(reload)}>Actualizar portal</button>
      ) : (
        <>
          <nav className="portal-tabs" aria-label="Portal del propietario">
            {tabs.map(([name, Icon]) => (
              <button
                key={name}
                aria-current={tab === name ? "page" : undefined}
                onClick={() => {
                  setTab(name)

                  setError("")

                  setNotice("")
                }}
              >
                <Icon size={18} />
                {name}
              </button>
            ))}
          </nav>
          {pet && tab !== "Tienda" && (
            <div className="portal-pet">
              <img
                src={pet.photo || photos[pet.species === "Gato" ? 2 : 0]}
                alt=""
              />
              <label>
                Mascota
                <select
                  value={pet.id}
                  onChange={(event) => setSelected(event.target.value)}
                >
                  {data.pets.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {!pet && tab !== "Tienda" && (
            <p>Pide a la clínica que vincule tu mascota.</p>
          )}
          {pet && tab === "Citas" && (
            <>
              <section className="portal-card">
                <h2>Solicitar cita</h2>
                <form
                  onSubmit={(event) =>
                    submit(
                      event,

                      "appointments",

                      (fields) => ({ ...fields, pet: petId, date, service }),

                      () => setSlotRevision((value) => value + 1),

                      "Cita enviada. La clínica puede confirmarla desde su agenda.",
                    )
                  }
                >
                  <label>
                    Servicio
                    <select
                      value={service}
                      onChange={(event) => setService(event.target.value)}
                    >
                      {data.services.map((item) => (
                        <option key={item}>{item}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Fecha
                    <input
                      type="date"
                      min={day()}
                      value={date}
                      required
                      onChange={(event) => setDate(event.target.value)}
                    />
                  </label>
                  <label>
                    Hora disponible
                    <select name="time" required defaultValue="">
                      <option value="">
                        {times === null
                          ? "Consultando…"
                          : times.length
                            ? "Selecciona una hora"
                            : "Sin cupos disponibles"}
                      </option>
                      {(times || []).map((time) => (
                        <option key={time}>{time}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Motivo
                    <input name="reason" required maxLength={500} />
                  </label>
                  <button className="primary" disabled={busy || !times?.length}>
                    Solicitar cita
                  </button>
                </form>
              </section>
              <section className="portal-card">
                <h2>Mis citas</h2>
                {clinical("appointments").length === 0 && (
                  <p>Esta mascota aún no tiene citas.</p>
                )}
                {clinical("appointments").map((item) => (
                  <article key={item.id}>
                    <b>{item.reason}</b>
                    <p>
                      {item.date} · {item.time} · {item.status}
                    </p>
                  </article>
                ))}
              </section>
            </>
          )}
          {pet && tab === "Historial" && (
            <section className="portal-card">
              <h2>Historial de {pet.name}</h2>
              <a
                className="button"
                href={
                  "/api/owner/history/" + encodeURIComponent(pet.id) + "/pdf"
                }
              >
                Descargar historial en PDF
              </a>
              <h3>Atenciones</h3>
              {clinical("visits").length === 0 && (
                <p>Sin atenciones registradas.</p>
              )}
              {clinical("visits").map((item) => (
                <article key={item.id}>
                  <b>{item.reason}</b>
                  <p>
                    {item.date} · {item.origin}
                  </p>
                  <p>{item.diagnosis}</p>
                  <p>{item.treatment}</p>
                  {item.homeCheck && (
                    <details>
                      <summary>Seguimiento en casa</summary>
                      <p>
                        {item.homeCheck.question} · {item.homeCheck.due}
                      </p>
                      {item.homeCheck.answer ? (
                        <p>{item.homeCheck.answer}</p>
                      ) : (
                        <form
                          onSubmit={(event) => {
                            event.preventDefault()

                            const fields = new FormData(event.currentTarget)

                            run(async () => {
                              const file = fields.get("attachment")

                              const photo = await resizePhoto(
                                file?.size ? file : null,
                              )

                              await api(
                                "owner/visits/" +
                                  encodeURIComponent(item.id) +
                                  "/home-response",
                                {
                                  method: "POST",
                                  data: { answer: fields.get("answer"), photo },
                                },
                              )

                              await reload()
                            }, "Seguimiento enviado a la clínica.")
                          }}
                        >
                          <label>
                            Actualización
                            <textarea name="answer" required maxLength={1800} />
                          </label>
                          <label>
                            Foto opcional
                            <input
                              type="file"
                              name="attachment"
                              accept="image/jpeg,image/png,image/webp"
                            />
                          </label>
                          <button disabled={busy}>Enviar seguimiento</button>
                        </form>
                      )}
                    </details>
                  )}
                </article>
              ))}
              <h3>Vacunas</h3>
              {clinical("vaccines").length === 0 && (
                <p>Sin vacunas registradas.</p>
              )}
              {clinical("vaccines").map((item) => (
                <article key={item.id}>
                  <b>{item.name}</b>
                  <p>
                    {item.date} · Lote {item.lot}
                  </p>
                  <p>Próxima dosis {item.next || "por definir"}</p>
                </article>
              ))}
              <h3>Presupuestos</h3>
              {clinical("quotes").length === 0 && (
                <p>Sin presupuestos enviados.</p>
              )}
              {clinical("quotes").map((item) => (
                <article key={item.id}>
                  <b>
                    {money(item.total / 100)} · {item.status}
                  </b>
                  {item.items.map((line, index) => (
                    <p key={index}>
                      {line.quantity} × {line.description}
                    </p>
                  ))}
                  {item.status === "Enviado" && (
                    <form
                      onSubmit={(event) => {
                        event.preventDefault()

                        const status = event.nativeEvent.submitter.value

                        const note = new FormData(event.currentTarget).get(
                          "note",
                        )

                        run(async () => {
                          await api(
                            "owner/quotes/" + encodeURIComponent(item.id),

                            { method: "POST", data: { status, note } },
                          )

                          await reload()
                        }, "Respuesta enviada a la clínica.")
                      }}
                    >
                      <label>
                        Comentario
                        <textarea name="note" maxLength={1000} />
                      </label>
                      <div className="actions">
                        <button value="Aprobado" disabled={busy}>
                          Aprobar
                        </button>
                        <button value="Aclaración solicitada" disabled={busy}>
                          Pedir aclaración
                        </button>
                        <button value="Rechazado" disabled={busy}>
                          Rechazar
                        </button>
                      </div>
                    </form>
                  )}
                </article>
              ))}
            </section>
          )}
          {tab === "Tienda" && (
            <>
              <section className="portal-card">
                <h2>Tienda de la clínica</h2>
                <form
                  onSubmit={(event) =>
                    submit(
                      event,

                      "orders",

                      ({ phone }) => ({
                        phone,

                        items: Object.entries(cart)

                          .filter(([, n]) => n > 0)

                          .map(([product, quantity]) => ({
                            product,

                            quantity,
                          })),
                      }),

                      () => setCart({}),

                      "Pedido registrado.",
                    )
                  }
                >
                  <div className="portal-catalog">
                    {data.products.map((item) => (
                      <article key={item.id}>
                        {(item.photo || item.image) && (
                          <img src={item.photo || item.image} alt="" />
                        )}
                        <p>
                          <b>{item.name}</b>
                          <br />
                          {money(item.price)} · {item.stock} disponibles
                        </p>
                        <label>
                          Cantidad
                          <input
                            type="number"
                            min={0}
                            max={item.stock}
                            value={cart[item.id] || 0}
                            onChange={(event) =>
                              setCart({
                                ...cart,

                                [item.id]: Number(event.target.value),
                              })
                            }
                          />
                        </label>
                      </article>
                    ))}
                  </div>
                  {!data.products.length && (
                    <p>El catálogo aún no tiene productos disponibles.</p>
                  )}
                  <p>
                    Total estimado{" "}
                    {money(
                      data.products.reduce(
                        (sum, item) => sum + item.price * (cart[item.id] || 0),

                        0,
                      ),
                    )}
                  </p>
                  <label>
                    Teléfono para coordinar el retiro
                    <input type="tel" name="phone" required maxLength={24} />
                  </label>
                  <button
                    className="primary"
                    disabled={busy || !Object.values(cart).some((n) => n > 0)}
                  >
                    Registrar pedido
                  </button>
                </form>
              </section>
              <section className="portal-card">
                <h2>Mis pedidos</h2>
                {!data.orders.length && <p>Aún no tienes pedidos.</p>}
                {data.orders.map((item) => (
                  <article key={item.id}>
                    <b>
                      {item.number} · {money(item.total)}
                    </b>
                    <p>{item.status}</p>
                    {item.status === "Pendiente de pago" &&
                      (data.payments ? (
                        <button
                          disabled={busy}
                          onClick={() =>
                            run(async () => {
                              const { url } = await api(
                                "payments/checkout/" +
                                  encodeURIComponent(item.id),

                                { method: "POST", data: {} },
                              )

                              location.assign(url)
                            })
                          }
                        >
                          Pagar con Mercado Pago
                        </button>
                      ) : (
                        <small>Coordina el pago con la clínica.</small>
                      ))}
                  </article>
                ))}
              </section>
            </>
          )}
          {pet && tab === "Permisos" && (
            <section className="portal-card">
              <h2>Permisos de {pet.name}</h2>
              {data.access.filter((item) => item.pet === petId).length ===
                0 && <p>No hay solicitudes de acceso.</p>}
              {data.access

                .filter((item) => item.pet === petId)

                .map((item) => (
                  <article key={item.id}>
                    <b>{item.external}</b>
                    <p>{item.reason}</p>
                    <p>{item.status}</p>
                    {item.status === "Pendiente de aprobación del dueño" && (
                      <form
                        onSubmit={(event) => {
                          event.preventDefault()

                          const form = new FormData(event.currentTarget)

                          run(async () => {
                            await api(
                              "owner/access/" + encodeURIComponent(item.id),

                              {
                                method: "POST",

                                data: {
                                  action: "authorize",

                                  scope: form.getAll("scope"),

                                  expires: form.get("expires"),
                                },
                              },
                            )

                            await reload()
                          }, "Permiso temporal aprobado.")
                        }}
                      >
                        <div>
                          <label>
                            <input
                              type="checkbox"
                              name="scope"
                              value="Atenciones"
                            />{" "}
                            Atenciones
                          </label>
                          <label>
                            <input
                              type="checkbox"
                              name="scope"
                              value="Vacunas"
                            />{" "}
                            Vacunas
                          </label>
                        </div>
                        <label>
                          Vigencia
                          <input
                            type="date"
                            name="expires"
                            min={day()}
                            max={day(30)}
                            defaultValue={day(7)}
                            required
                          />
                        </label>
                        <button className="primary" disabled={busy}>
                          Autorizar selección
                        </button>
                      </form>
                    )}
                    {item.status === "Autorizado" && (
                      <>
                        <p>
                          {item.scope.join(", ")} · Hasta {item.expires}
                        </p>
                        <button
                          disabled={busy}
                          onClick={() =>
                            run(async () => {
                              await api(
                                "owner/access/" + encodeURIComponent(item.id),

                                { method: "POST", data: { action: "revoke" } },
                              )

                              await reload()
                            }, "Permiso revocado.")
                          }
                        >
                          Revocar permiso
                        </button>
                      </>
                    )}
                  </article>
                ))}
            </section>
          )}
          {pet && tab === "Mensajes" && (
            <section className="portal-card">
              <h2>Mensajes sobre {pet.name}</h2>
              <div className="portal-thread">
                {data.conversations

                  .filter((thread) => thread.pet === petId)

                  .flatMap((thread) => thread.messages)

                  .sort((a, b) => a.at.localeCompare(b.at))

                  .map((item) => (
                    <div className={"bubble " + item.sender} key={item.id}>
                      <b>{item.sender === "clinic" ? "Clínica" : "Tú"}</b>
                      <p>{item.text}</p>
                    </div>
                  ))}
              </div>
              <form
                onSubmit={(event) => {
                  const form = event.currentTarget

                  submit(
                    event,

                    "messages",

                    ({ text }) => ({ text, pet: petId }),

                    () => form.reset(),

                    "Mensaje enviado.",
                  )
                }}
              >
                <label>
                  Mensaje
                  <textarea
                    name="text"
                    maxLength={2000}
                    required
                    placeholder="Escribe a la clínica"
                  />
                </label>
                <button className="primary" disabled={busy}>
                  Enviar mensaje
                </button>
              </form>
            </section>
          )}
        </>
      )}
    </main>
  )
}
