export function reserveOrder(data, order) {
  if (!order.items.length) throw Error("Agrega al menos un producto.")
  for (const item of order.items) {
    const product = data.products.find((entry) => entry.id === item.product)
    if (
      !product?.active ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > product.stock
    ) {
      throw Error("La disponibilidad cambió. Revisa el carrito.")
    }
  }
  return {
    ...data,
    cart: {},
    orders: [order, ...data.orders],
    products: data.products.map((product) => ({
      ...product,
      stock:
        product.stock -
        (order.items.find((item) => item.product === product.id)?.quantity ||
          0),
    })),
  }
}

const transitions = {
  "Pendiente de pago": ["Pagado", "Cancelado"],
  Pagado: ["Preparando"],
  Preparando: ["Listo para retirar"],
  "Listo para retirar": ["Entregado"],
}

export function changeOrderStatus(data, orderId, status, payment) {
  const order = data.orders.find((entry) => entry.id === orderId)
  if (!order) throw Error("No se encuentra el pedido.")
  if (order.status === status) return data
  if (!transitions[order.status]?.includes(status))
    throw Error("El pedido ya cambió de estado. Revisa su detalle.")
  const releaseStock = status === "Cancelado" && order.stockReserved
  return {
    ...data,
    orders: data.orders.map((entry) =>
      entry.id === orderId
        ? {
            ...entry,
            status,
            ...(payment ? { payment } : {}),
            stockReserved: status === "Cancelado" ? false : entry.stockReserved,
            events: [
              ...(entry.events || []),
              {
                at: new Date().toISOString(),
                text: payment || "Estado: " + status,
              },
            ],
          }
        : entry,
    ),
    products: releaseStock
      ? data.products.map((product) => ({
          ...product,
          stock:
            product.stock +
            (order.items.find((item) => item.product === product.id)
              ?.quantity || 0),
        }))
      : data.products,
  }
}
