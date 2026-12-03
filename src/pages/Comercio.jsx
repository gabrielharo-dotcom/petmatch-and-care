import React, { useState } from "react"

import {
  Plus,
  ShoppingBag,
  ShoppingCart,
  Minus,
  ExternalLink,
  Package,
  Search,
  ArrowUpRight,
  X,
} from "lucide-react"

import { backendEnabled } from "../data/backend"
import { usePanel } from "../context/PanelContext"

import { money } from "../utils"

import { day, id } from "../data/demo"

import { reserveOrder, changeOrderStatus } from "../data/commerce"

export default function Comercio({ store = false, ordersOnly = false }) {
  const { data, commit, runCommand, update, open, badge, notify, payments } = usePanel(),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState(""),
    [filter, setFilter] = useState(""),
    [checkout, setCheckout] = useState(false),
    [error, setError] = useState("")

  const cart = data.cart || {}

  function setCart(next) {
    commit(
      (d) => ({
        ...d,
        cart: typeof next === "function" ? next(d.cart || {}) : next,
      }),
      "",
      true,
    )
  }

  const products = data.products.filter(
    (p) =>
      (!store || p.active) &&
      (!category || p.category === category) &&
      p.name.toLowerCase().includes(query.toLowerCase()),
  )

  const items = Object.entries(cart)

      .map(([pid, quantity]) => ({
        ...data.products.find((p) => p.id === pid),

        quantity,
      }))

      .filter((p) => p.id),
    total = items.reduce((n, p) => n + p.price * p.quantity, 0)

  function add(p, delta = 1) {
    setError("")

    setCart((c) => {
      const quantity = (c[p.id] || 0) + delta

      if (quantity > p.stock) {
        notify("No hay más unidades disponibles.")

        return c
      }

      const next = { ...c }

      if (quantity <= 0) delete next[p.id]
      else next[p.id] = quantity

      return next
    })
  }

  async function createOrder(e) {
    e.preventDefault()

    if (!items.length) return setError("Agrega al menos un producto.")

    if (
      items.some(
        (i) =>
          !i.active ||
          i.quantity > data.products.find((p) => p.id === i.id)?.stock,
      )
    )
      return setError("La disponibilidad cambió. Revisa el carrito.")

    const f = Object.fromEntries(new FormData(e.target)),
      at = new Date().toISOString()

    const order = {
      id: id(),

      number: "PM-" + Date.now().toString().slice(-6),

      owner: f.owner.trim(),

      phone: f.phone,

      date: day(),

      items: items.map((p) => ({
        product: p.id,

        name: p.name,

        quantity: p.quantity,

        price: p.price,
      })),

      total,

      status: "Pendiente de pago",

      stockReserved: true,

      payment: "Pendiente",

      events: [{ at, text: "Pedido creado y existencias reservadas" }],
    }

    const ok = await runCommand("orders/create",order,
      (d) => ({
        ...reserveOrder(d, order),

        activity: [
          { id: id(), text: "Nuevo pedido " + order.number, at },

          ...d.activity,
        ],
      }),

      "Pedido creado",
    )

    if (ok) {
      setCheckout(false)
      if (!backendEnabled) open("Pago",order)

    }
  }

  function transition(o, next) {
    if (
      next === "Cancelado" &&
      !window.confirm(
        "¿Cancelar el pedido y devolver las unidades al stock disponible?",
      )
    )
      return

    runCommand("orders/status",{id:o.id,status:next},(d) => changeOrderStatus(d, o.id, next), "Pedido actualizado")
  }

  return (
    <>
      {store ? (
        <div
          className="store-banner"
          style={{ "--store-color": data.settings.color }}
        >
          <div className="store-identity">
            {data.settings.logo ? (
              <img src={data.settings.logo} alt="Logo de la clínica" />
            ) : (
              <ShoppingBag size={34} />
            )}
            <div>
              <small>VISTA DE TIENDA · {data.settings.slug}.petmatch.pe</small>
              <h2>{data.settings.clinic}</h2>
              <p>{data.settings.welcome}</p>
            </div>
          </div>
          <span className="store-pickup">
            <Package size={19} /> Retiro en el establecimiento
          </span>
        </div>
      ) : (
        !ordersOnly && (
          <div className="module-heading">
            <div>
              <p>Tu catálogo y existencias disponibles.</p>
              <small>
                {
                  data.products.filter((p) => p.stock <= p.minimum && p.active)
                    .length
                }{" "}
                productos con stock por revisar
              </small>
            </div>
            <button className="primary" onClick={() => open("Producto")}>
              <Plus size={17} /> Nuevo producto
            </button>
          </div>
        )
      )}
      {!ordersOnly && (
        <>
          <div className="filters">
            <input
              aria-label="Buscar productos"
              placeholder="Buscar en el catálogo…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              aria-label="Categoría"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">Todas las categorías</option>
              {[...new Set(data.products.map((p) => p.category))].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            {store && (
              <button className="primary" onClick={() => setCheckout(true)}>
                <ShoppingCart size={18} /> Ver carrito (
                {items.reduce((n, p) => n + p.quantity, 0)})
              </button>
            )}
          </div>
          <div className="product-grid">
            {products.map((p) => (
              <article className="product-card" key={p.id}>
                <div className="product-image">
                  <img
                    src={p.photo}
                    alt={p.name}
                    onError={(e) => {
                      e.currentTarget.src = "/pet-placeholder.svg"
                    }}
                  />
                  <span
                    className={
                      "product-stock " + (p.stock <= p.minimum ? "low" : "")
                    }
                  >
                    {p.stock > 0 ? p.stock + " disponibles" : "Agotado"}
                  </span>
                </div>
                <div className="product-info">
                  <small>{p.category}</small>
                  <h3>{p.name}</h3>
                  <p>{p.description}</p>
                  <div className="product-bottom">
                    <strong>{money(p.price)}</strong>
                    {store ? (
                      <button
                        className="primary icon-button"
                        aria-label={"Añadir " + p.name}
                        disabled={!p.stock}
                        onClick={() => add(p)}
                      >
                        <Plus size={20} />
                      </button>
                    ) : (
                      <button onClick={() => open("Producto", p)}>
                        Editar
                      </button>
                    )}
                  </div>
                  {!store && (
                    <div className="actions">
                      {badge(p.active ? "Publicado" : "Oculto")}
                      <button
                        onClick={() =>
                          update(
                            "products",

                            { ...p, active: !p.active },

                            p.active
                              ? "Producto ocultado"
                              : "Producto publicado",
                          )
                        }
                      >
                        {p.active ? "Ocultar de tienda" : "Publicar"}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
          {!products.length && (
            <p className="empty">No hay productos para estos filtros.</p>
          )}
        </>
      )}
      {ordersOnly && (
        <section>
          <div className="section-title">
            <div>
              <h2>Pedidos de tu clínica</h2>
              <p>Pagos de prueba y preparación para retiro.</p>
            </div>
            <select
              aria-label="Estado de pedido"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">Todos los estados</option>
              {[
                "Pendiente de pago",

                "Pagado",

                "Preparando",

                "Listo para retirar",

                "Entregado",

                "Cancelado",
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Pedido</th>
                  <th>Propietario</th>
                  <th>Total</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {data.orders

                  .filter((o) => !filter || o.status === filter)

                  .map((o) => (
                    <tr key={o.id}>
                      <td>
                        <b>{o.number}</b>
                        <small>{o.date}</small>
                      </td>
                      <td>{o.owner}</td>
                      <td>{money(o.total)}</td>
                      <td>{badge(o.status)}</td>
                      <td>
                        <div className="actions">
                          <button onClick={() => open("DetallePedido", o)}>
                            Ver detalle
                          </button>
                          {o.status === "Pendiente de pago" && (
                            <>
                              <button onClick={() => open("Pago", o)}>
                                Probar pago
                              </button>
                              <button
                                className="danger"
                                onClick={() => transition(o, "Cancelado")}
                              >
                                Cancelar
                              </button>
                            </>
                          )}
                          {o.status === "Pagado" && (
                            <button onClick={() => transition(o, "Preparando")}>
                              Preparar
                            </button>
                          )}
                          {o.status === "Preparando" && (
                            <button
                              onClick={() =>
                                transition(o, "Listo para retirar")
                              }
                            >
                              Listo para retirar
                            </button>
                          )}
                          {o.status === "Listo para retirar" && (
                            <button onClick={() => transition(o, "Entregado")}>
                              Registrar entrega
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {!data.orders.some((o) => !filter || o.status === filter) && (
            <p className="empty">No hay pedidos en este estado.</p>
          )}
          <div className="notice">
            Los pagos son simulados. Las devoluciones monetarias reales
            requieren un proveedor de pagos y no se ejecutan desde este
            prototipo.
          </div>
        </section>
      )}
      {checkout && (
        <div
          className="overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCheckout(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Carrito"
            className="modal"
          >
            <div className="section-title">
              <h2>Tu pedido</h2>
              <button
                className="icon-button"
                aria-label="Cerrar carrito"
                onClick={() => setCheckout(false)}
              >
                <X size={19} />
              </button>
            </div>
            {items.length ? (
              <>
                <div>
                  {items.map((p) => (
                    <div className="cart-item" key={p.id}>
                      <img src={p.photo} alt={p.name} />
                      <div className="grow">
                        <b>{p.name}</b>
                        <small>{money(p.price)}</small>
                        <div className="quantity">
                          <button
                            aria-label={"Quitar unidad de " + p.name}
                            onClick={() => add(p, -1)}
                          >
                            <Minus size={13} />
                          </button>
                          <span>{p.quantity}</span>
                          <button
                            aria-label={"Añadir unidad de " + p.name}
                            onClick={() => add(p)}
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                      <b>{money(p.price * p.quantity)}</b>
                    </div>
                  ))}
                </div>
                <div className="row">
                  <b className="grow">Total</b>
                  <strong>{money(total)}</strong>
                </div>
                <form onSubmit={createOrder}>
                  <label>
                    Nombre del propietario
                    <input
                      name="owner"
                      required
                      placeholder="Nombre de prueba"
                    />
                  </label>
                  <label>
                    Teléfono
                    <input
                      name="phone"
                      type="tel"
                      pattern="[0-9]{9}"
                      maxLength={9}
                      required
                      placeholder="999111222"
                    />
                  </label>
                  <div className="notice">
                    Retiro en {data.settings.address}. {payments?"Pago en línea con Mercado Pago.":"Consulta las opciones de pago de la clínica."}
                    reales.
                  </div>
                  {error && <p className="error">{error}</p>}
                  <button className="primary">
                    Crear pedido y probar pago <ArrowUpRight size={16} />
                  </button>
                </form>
              </>
            ) : (
              <div className="empty">
                <ShoppingCart size={40} />
                <h3>Tu carrito está esperando</h3>
                <p>Agrega productos de esta clínica para continuar.</p>
                <button onClick={() => setCheckout(false)}>
                  Seguir explorando
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
