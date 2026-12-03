import { randomUUID } from "node:crypto"

import { reserveOrder } from "../src/data/commerce.js"

import { day } from "../src/data/demo.js"

import { problem } from "./validation.js"

export function createOrder(data, { items, phone, owner, ownerAccountId }) {
  if (
    !Array.isArray(items) ||
    !items.length ||
    items.length > 50 ||
    items.some(
      (item) =>
        !item ||
        typeof item.product !== "string" ||
        !Number.isSafeInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 100,
    ) ||
    new Set(items.map((item) => item.product)).size !== items.length ||
    typeof phone !== "string" ||
    !/^[+\d ()-]{7,24}$/.test(phone) ||
    typeof owner !== "string" ||
    !owner.trim() ||
    owner.length > 150
  )
    throw problem(422, "Revisa cantidades, nombre y teléfono.")

  const lines = items.map((item) => {
    const product = data.products.find((product) => product.id === item.product)

    if (
      !product?.active ||
      product.stock < item.quantity ||
      !Number.isFinite(product.price) ||
      product.price <= 0
    )
      throw problem(409, "Cambió el stock. Actualiza el catálogo.")

    return {
      product: product.id,
      name: product.name,
      price: product.price,
      quantity: item.quantity,
    }
  })

  const id = randomUUID()

  const at = new Date().toISOString()

  const order = {
    id,
    number: "PM-" + id.slice(0, 8).toUpperCase(),
    date: day(),
    owner: owner.trim(),
    phone,

    ...(ownerAccountId ? { ownerAccountId } : {}),
    items: lines,
    total:
      lines.reduce(
        (sum, line) => sum + Math.round(line.price * 100) * line.quantity,
        0,
      ) / 100,

    status: "Pendiente de pago",
    payment: "Pendiente",
    stockReserved: true,
    events: [{ at, text: "Pedido creado y existencias reservadas" }],
  }

  const next = reserveOrder(data, order)

  return {
    ...next,
    cart: ownerAccountId ? data.cart : next.cart,
    activity: [
      { id: randomUUID(), at, text: "Nuevo pedido " + order.number },
      ...data.activity,
    ],
  }
}
