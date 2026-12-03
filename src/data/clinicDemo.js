import { day } from "./demo.js"

const catalog = [
  ["Bocaditos de salmón · 80 g", "Alimentación", 19.9, 22, "Premios en bolsa resellable.", 0],
  ["Correa de paseo · 1,5 m", "Accesorios", 32, 14, "Correa de cinta con mosquetón metálico.", 1],
  ["Ratón de tela con cascabel", "Juguetes", 12, 18, "Juguete textil para gatos.", 2],
  ["Cepillo de doble cara", "Higiene", 28, 10, "Cerdas y púas para el aseo del pelaje.", 1],
  ["Comedero de acero · 500 ml", "Accesorios", 25, 12, "Cuenco lavable con base antideslizante.", 0],
  ["Pelota de cuerda", "Juguetes", 16.5, 16, "Cuerda trenzada de algodón.", 1],
]

const team = [
  ["Mariana Alarcón", "Veterinaria", "mariana"],
  ["Rosa Delgado", "Recepción", "rosa"],
  ["Iván Campos", "Asistente", "ivan"],
  ["Claudia Ríos", "Administrador", "claudia"],
]

const assignments = [
  ["Verificar los lotes de vacunas", "Contrastar el registro con las existencias refrigeradas.", 0, "Alta", "En curso"],
  ["Coordinar los retiros de tienda", "Confirmar el horario con cada propietario.", 1, "Media", "Pendiente"],
  ["Acondicionar el consultorio dos", "Reponer material y registrar la revisión.", 2, "Alta", "Completada"],
  ["Revisar el cierre de caja", "Conciliar el listado de pedidos con las ventas del turno.", 3, "Alta", "Pendiente"],
  ["Actualizar las fichas de seguimiento", "Revisar los controles programados para esta semana.", 0, "Media", "En curso"],
  ["Organizar el estante de accesorios", "Separar productos reservados para retiro.", 2, "Baja", "Pendiente"],
]

const demoPetIds = new Set(["1", "2", "3", ...Array.from({ length: 6 }, (_, i) => "demo-patient-" + (i + 1)),
  ...["dachshund", "beagle", "samoyed", "schnauzer", "shiba"].map(breed => "central-2026-" + breed)])
const orderStates = ["Pendiente de pago", "Pagado", "Preparando", "Listo para retirar", "Entregado"]

// Fingerprint of the previous bundled PNG. Preserve uploaded clinic identities.
function isOldLogo(logo) {
  if (logo?.length !== 7622) return false
  let hash = 2166136261
  for (const character of logo) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
  return (hash >>> 0) === 619291666
}

export function expandClinicDemo(data, account, logo, photos) {
  if (account.id !== "central-demo" || data.clinicRosterAdded) return data
  const settings = { ...data.settings }
  if (!settings.logo || isOldLogo(settings.logo)) settings.logo = logo
  const products = catalog.map(([name, category, price, stock, description, image], i) => ({
    id: "central-product-" + i, name, category, price, stock, description, photo: photos[image], active: true, minimum: 4,
  }))
  const employees = team.map(([name, role, alias]) => ({
    id: "central-staff-" + alias, name, role, email: alias + "@ejemplo.pe", status: "Activo",
  }))
  const tasks = assignments.map(([title, description, staff, priority, status], i) => ({
    id: "central-task-" + i, title, description, employee: employees[staff].id, due: day(i - 1), priority, status,
  }))
  const pets = data.pets.filter(pet => demoPetIds.has(pet.id))
  const orders = []
  if (pets.length) orderStates.forEach((status, i) => {
    const pet = pets[i % pets.length]
    const product = products[i]
    const quantity = i % 2 + 1
    product.stock -= quantity
    const date = day(-i)
    orders.push({
      id: "central-order-" + i, number: "PM-" + (1201 + i), owner: pet.owner, phone: pet.phone, date,
      items: [{ product: product.id, name: product.name, price: product.price, quantity }],
      total: Number((product.price * quantity).toFixed(2)), status, stockReserved: true,
      payment: i ? "Aprobado (sandbox)" : "Pendiente",
      events: orderStates.slice(0, i + 1).map((state, step) => ({ at: new Date(date + "T10:" + String(step * 10).padStart(2, "0") + ":00-05:00").toISOString(), text: state })),
    })
  })
  const visits = [...data.visits]
  const vaccines = [...data.vaccines]
  pets.forEach((pet, i) => {
    if (!visits.some(v => v.pet === pet.id)) visits.push({
      id: "central-check-" + pet.id, pet: pet.id, date: day(-15 - i), origin: settings.clinic, professional: "Dra. Mariana Alarcón",
      reason: "Control preventivo", diagnosis: "Condición general estable en la revisión", treatment: "Control de seguimiento programado",
      weight: pet.weight, next: day(15 + i),
    })
    if (!vaccines.some(v => v.pet === pet.id)) vaccines.push({
      id: "central-vac-" + pet.id, pet: pet.id, name: pet.species === "Gato" ? "Triple felina" : (i % 2 ? "Antirrábica" : "Múltiple canina"),
      lot: "CL-" + (26100 + i), date: day(-360 + i * 6), next: day(5 + i * 6),
    })
  })
  return { ...data, settings, visits, vaccines, products: [...data.products, ...products], orders: [...orders, ...data.orders],
    tasks: [...data.tasks, ...tasks], employees: [...data.employees, ...employees], clinicRosterAdded: true }
}
