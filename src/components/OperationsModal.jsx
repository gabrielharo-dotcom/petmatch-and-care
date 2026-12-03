import React, { useEffect, useState } from "react"

import { X, ShieldCheck, CreditCard, PackageCheck } from "lucide-react"

import { usePanel } from "../context/PanelContext"

import { day, id } from "../data/demo"

import { money } from "../utils"

import { useAuth } from "../context/AuthContext"
import { api, backendEnabled } from "../data/backend"
import { changeOrderStatus } from "../data/commerce"

export default function OperationsModal() {
  const {
    modal,
    payments, runCommand,

    setModal,

    data,

    update,

    commit,

    error,

    setError,

    input,

    photo,

    loadPhoto,
  } = usePanel()

  const {user}=useAuth()
  const sandbox=!backendEnabled || user.id==="central-demo"
  const [pay, setPay] = useState("approved")

  useEffect(() => setPay("approved"), [modal?.item?.id])

  if (
    !modal ||
    ![
      "Tarea",

      "Empleado",

      "Producto",

      "Pago",

      "DetallePedido",

      "MensajeDueño",
    ].includes(modal.type)
  )
    return null

  const { type, item } = modal

  function save(e) {
    e.preventDefault()

    const f = Object.fromEntries(new FormData(e.target))

    if (type === "Tarea") {
      if (
        !data.employees.some(
          (x) => x.id === f.employee && x.status === "Activo",
        )
      )
        return setError("Selecciona un empleado activo.")

      return update(
        "tasks",

        {
          ...item,

          ...f,

          id: item.id || id(),

          status: item.status || "Pendiente",
        },

        item.id ? "Tarea actualizada" : "Tarea asignada",
      )
    }

    if (type === "Empleado") {
      if (
        data.employees.some(
          (x) =>
            x.id !== item.id && x.email.toLowerCase() === f.email.toLowerCase(),
        )
      )
        return setError("Ya existe un empleado con ese correo.")

      return update(
        "employees",

        { ...item, ...f, id: item.id || id(), status: item.status || "Activo" },

        "Empleado guardado",
      )
    }

    if (type === "Producto") {
      if (
        Number(f.price) <= 0 ||
        !Number.isInteger(Number(f.stock)) ||
        Number(f.stock) < 0
      )
        return setError(
          "El precio debe ser positivo y el stock un entero igual o mayor a cero.",
        )

      return update(
        "products",

        {
          ...item,

          ...f,

          id: item.id || id(),

          price: Number(f.price),

          stock: Number(f.stock),

          minimum: Number(f.minimum),

          active: item.active ?? true,

          photo: photo || item.photo || "/pet-placeholder.svg",
        },

        "Producto guardado",
      )
    }

    if (type === "MensajeDueño") {
      const at = new Date().toISOString(),
        msg = { id: id(), sender: "owner", text: f.message.trim(), at }

      if (!msg.text) return

      return update(
        "conversations",

        {
          ...item,

          unread: (item.unread || 0) + 1,

          messages: [...item.messages, msg],
        },

        "Mensaje del propietario simulado",
      )
    }
  }

  async function beginCheckout() {
    setError("")
    try {
      const {url}=await api("payments/checkout/"+encodeURIComponent(item.id),{method:"POST",data:{}})
      location.assign(url)
    } catch(failure) {setError(failure.message)}
  }

  function payment() {
    const fresh = data.orders.find((o) => o.id === item.id)

    if (!fresh || fresh.status !== "Pendiente de pago")
      return setError("Este pedido ya fue procesado.")

    const success = pay === "approved"

    runCommand("orders/status",{id:item.id,status:success?"Pagado":"Cancelado",test:true},
      (d) => ({
        ...changeOrderStatus(
          d,
          item.id,
          success ? "Pagado" : "Cancelado",
          success ? "Aprobado (sandbox)" : "Rechazado (sandbox)",
        ),

        activity: [
          {
            id: id(),

            text: success
              ? "Pago de prueba aprobado"
              : "Pago de prueba rechazado. Stock liberado.",

            at: new Date().toISOString(),
          },

          ...d.activity,
        ],
      }),

      success ? "Pago de prueba aprobado" : "Pago rechazado; stock liberado",
    )
  }

  return (
    <div
      className="overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) setModal(null)
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={type}
        className="modal operations-modal"
      >
        <div className="section-title">
          <div>
            <span className="eyebrow">TU CLÍNICA, CONECTADA</span>
            <h2>
              {type === "DetallePedido"
                ? "Detalle de pedido"
                : type === "Pago"
                  ? "Pago de prueba"
                  : `${
                      item.id ? "Editar" : type === "Tarea" ? "Nueva" : "Nuevo"
                    } ${type.toLowerCase()}`}
            </h2>
          </div>
          <button
            className="icon-button"
            aria-label="Cerrar"
            onClick={() => setModal(null)}
          >
            <X size={20} />
          </button>
        </div>
        {["Tarea", "Empleado", "Producto", "MensajeDueño"].includes(type) && (
          <form onSubmit={save}>
            {type === "Tarea" && (
              <>
                {input("Título de la tarea", "title", "text", item.title)}
                <label>
                  Descripción
                  <textarea
                    name="description"
                    defaultValue={item.description}
                    required
                  />
                </label>
                <label>
                  Responsable
                  <select
                    name="employee"
                    defaultValue={item.employee || ""}
                    required
                  >
                    <option value="">Selecciona un empleado</option>
                    {data.employees

                      .filter((e) => e.status === "Activo")

                      .map((e) => (
                        <option value={e.id} key={e.id}>
                          {e.name} · {e.role}
                        </option>
                      ))}
                  </select>
                </label>
                <div className="form-grid">
                  {input("Fecha límite", "due", "date", item.due || day())}
                  <label>
                    Prioridad
                    <select
                      name="priority"
                      defaultValue={item.priority || "Media"}
                    >
                      <option>Alta</option>
                      <option>Media</option>
                      <option>Baja</option>
                    </select>
                  </label>
                </div>
              </>
            )}
            {type === "Empleado" && (
              <>
                {input("Nombre completo", "name", "text", item.name)}
                {input("Correo de prueba", "email", "email", item.email)}
                <label>
                  Rol operativo
                  <select name="role" defaultValue={item.role || "Recepción"}>
                    <option>Veterinaria</option>
                    <option>Recepción</option>
                    <option>Asistente</option>
                    <option>Administrador</option>
                  </select>
                </label>
                <p className="hint">
                  Registro del equipo para asignación de tareas. No crea una
                  cuenta de inicio de sesión independiente.
                </p>
              </>
            )}
            {type === "Producto" && (
              <>
                {input("Nombre del producto", "name", "text", item.name)}
                <label>
                  Categoría
                  <select
                    name="category"
                    defaultValue={item.category || "Alimentación"}
                  >
                    {[
                      "Alimentación",

                      "Accesorios",

                      "Juguetes",

                      "Higiene",

                      "Otros",
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <div className="form-grid">
                  {input("Precio (S/)", "price", "number", item.price, {
                    min: 0.1,

                    step: 0.1,
                  })}
                  {input(
                    "Stock disponible",

                    "stock",

                    "number",

                    item.stock ?? 0,

                    { min: 0, step: 1 },
                  )}
                </div>
                {input(
                  "Alerta de stock mínimo",

                  "minimum",

                  "number",

                  item.minimum ?? 3,

                  { min: 0, step: 1 },
                )}
                <label>
                  Descripción
                  <textarea
                    name="description"
                    defaultValue={item.description}
                    required
                  />
                </label>
                <label>
                  Foto del producto
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={loadPhoto}
                  />
                </label>
                {photo && (
                  <img
                    className="product-preview"
                    src={photo}
                    alt="Foto del producto"
                  />
                )}
              </>
            )}
            {type === "MensajeDueño" && (
              <>
                <p>
                  Simulación de un mensaje entrante de {item.owner}. No se envía
                  a ninguna persona.
                </p>
                <label>
                  Mensaje del propietario
                  <textarea name="message" required maxLength={2000} />
                </label>
              </>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="modal-footer">
              <button type="button" onClick={() => setModal(null)}>
                Cancelar
              </button>
              <button className="primary">Guardar</button>
            </div>
          </form>
        )}
        {type === "Pago" && (
          <div className="payment-content">
            <div className="payment-total">
              <CreditCard size={30} />
              <small>Total del pedido {item.number}</small>
              <strong>{money(item.total)}</strong>
            </div>
            {payments ? <>
              <p>El pedido se confirma cuando Mercado Pago valida el cobro.</p>
              {error && <p role="alert" className="error">{error}</p>}
              <button className="primary" onClick={beginCheckout}>Continuar a Mercado Pago</button>
            </> : sandbox ? <>
            <div className="notice">
              <ShieldCheck size={19} />
              <span>
                Sandbox local. No introduzcas tarjetas ni se realizará un cobro.
              </span>
            </div>
            <label>
              Resultado de la transacción
              <select value={pay} onChange={(e) => setPay(e.target.value)}>
                <option value="approved">Pago aprobado</option>
                <option value="rejected">Pago rechazado</option>
              </select>
            </label>
            <p>
              Un pago rechazado cancela el pedido y libera sus existencias.
              Puedes crear un nuevo pedido para reintentar.
            </p>
            {error && <p className="error">{error}</p>}
            <button className="primary" onClick={payment}>
              Ejecutar pago de prueba
            </button></> : <p>Coordina el pago con la clínica.</p>}
          </div>
        )}
        {type === "DetallePedido" && (
          <>
            <p>
              {item.number} · {item.date}
            </p>
            <h3>{item.owner}</h3>
            <p>
              Teléfono: {item.phone || "No registrado"} · Retiro en
              establecimiento
            </p>
            <div className="order-items">
              {item.items.map((i, n) => (
                <div className="row" key={n}>
                  <span className="grow">
                    {i.name} × {i.quantity}
                  </span>
                  <b>{money(i.price * i.quantity)}</b>
                </div>
              ))}
            </div>
            <div className="row">
              <b className="grow">Total</b>
              <b>{money(item.total)}</b>
            </div>
            <p>Pago: {item.payment || "Pendiente"}</p>
            <h3>Trazabilidad del pedido</h3>
            {item.events?.map((v, i) => (
              <div className="activity" key={i}>
                <PackageCheck size={16} />
                <div>
                  {v.text}
                  <small>{new Date(v.at).toLocaleString("es-PE")}</small>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  )
}
