import { day, id } from "./demo.js"

export const labStates = ["Solicitado", "Recibido", "Revisado", "Comunicado"]

export const quoteStates = [
  "Borrador",

  "Enviado",

  "Aclaración solicitada",

  "Aprobado",

  "Rechazado",
]

const clean = (value) => String(value ?? "").trim()

const compare = (value) => clean(value).toLocaleLowerCase("es")

const isDate = (value) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value + "T12:00:00Z")) &&
  new Date(value + "T12:00:00Z").toISOString().slice(0, 10) === value

function requireValue(condition, message) {
  if (!condition) throw new Error(message)
}

function recordActivity(data, text) {
  return {
    ...data,

    activity: [
      { id: id(), at: new Date().toISOString(), text },

      ...(data.activity || []),
    ].slice(0, 100),
  }
}

function event(text, actor, note = "") {
  return { at: new Date().toISOString(), text, actor, note: clean(note) }
}

function knownPet(data, pet) {
  requireValue(
    data.pets.some((p) => p.id === pet),

    "Selecciona un paciente registrado.",
  )
}

function validStaff(data, staff) {
  requireValue(
    data.employees.some((e) => e.id === staff && e.status === "Activo"),

    "Selecciona un responsable activo.",
  )
}

export function receiveLot(data, form) {
  const name = clean(form.name),
    lot = clean(form.lot),
    expires = form.expires,
    quantity = Number(form.quantity)

  requireValue(
    name && lot && isDate(expires),

    "Completa la vacuna, el lote y el vencimiento.",
  )

  requireValue(expires >= day(), "El lote ingresado ya venció.")

  requireValue(
    Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 100000,

    "Ingresa una cantidad entera entre 1 y 100 000.",
  )

  const lots = data.vaccineLots || []

  const same = lots.find(
    (l) => compare(l.name) === compare(name) && compare(l.lot) === compare(lot),
  )

  requireValue(
    !same || same.expires === expires,

    "Este lote ya tiene otra fecha de vencimiento.",
  )

  const updated = same
    ? { ...same, stock: same.stock + quantity }
    : { id: id(), name, lot, expires, stock: quantity, received: day() }

  return recordActivity(
    {
      ...data,

      vaccineLots: same
        ? lots.map((l) => (l.id === same.id ? updated : l))
        : [...lots, updated],
    },

    "Ingreso de " + quantity + " dosis · " + name + " · lote " + lot,
  )
}

export function administerVaccine(data, form) {
  knownPet(data, form.pet)

  const lot = (data.vaccineLots || []).find((l) => l.id === form.lotId)

  requireValue(lot && lot.stock > 0, "El lote ya no tiene dosis disponibles.")

  requireValue(
    isDate(form.date) && form.date <= day(),

    "La fecha de aplicación debe ser válida y no posterior a hoy.",
  )

  requireValue(
    lot.expires >= day() &&
      form.date >= lot.received &&
      form.date <= lot.expires,

    "Revisa la fecha de recepción y el vencimiento del lote.",
  )

  requireValue(
    isDate(form.next) && form.next > form.date,

    "La próxima dosis debe ser posterior a la aplicación.",
  )

  const vaccine = {
    id: id(),

    pet: form.pet,

    name: lot.name,

    date: form.date,

    lot: lot.lot,

    lotId: lot.id,

    next: form.next,

    origin: data.settings.clinic,
  }

  return recordActivity(
    {
      ...data,

      vaccineLots: data.vaccineLots.map((l) =>
        l.id === lot.id ? { ...l, stock: l.stock - 1 } : l,
      ),

      vaccines: [vaccine, ...data.vaccines],
    },

    "Aplicación registrada · " + lot.name + " · lote " + lot.lot,
  )
}

export function saveQuote(data, form, existingId) {
  knownPet(data, form.pet)

  const items = form.items.map((item) => {
    const description = clean(item.description),
      quantity = Number(item.quantity),
      cents = Math.round(Number(item.price) * 100)

    requireValue(
      description &&
        Number.isSafeInteger(quantity) &&
        quantity > 0 &&
        Number.isSafeInteger(cents) &&
        cents > 0,

      "Cada concepto necesita descripción, cantidad entera y precio positivo.",
    )

    requireValue(
      Number.isSafeInteger(quantity * cents),

      "Importe fuera de rango.",
    )

    return { description, quantity, cents }
  })

  const total = items.reduce((sum, i) => sum + i.quantity * i.cents, 0)

  requireValue(
    items.length && Number.isSafeInteger(total),

    "Revisa los conceptos del presupuesto.",
  )

  const quotes = data.quotes || []

  const previous = quotes.find((q) => q.id === existingId)

  requireValue(
    !existingId ||
      (previous &&
        ["Borrador", "Aclaración solicitada"].includes(previous.status)),

    "Este presupuesto ya cambió de estado.",
  )

  const quote = {
    id: existingId || id(),

    pet: form.pet,

    items,

    total,

    status: "Borrador",

    date: previous?.date || day(),

    events: [
      ...(previous?.events || []),

      event(previous ? "Presupuesto revisado" : "Borrador creado", "Clínica"),
    ],
  }

  return recordActivity(
    {
      ...data,

      quotes: previous
        ? quotes.map((q) => (q.id === existingId ? quote : q))
        : [quote, ...quotes],
    },

    "Presupuesto guardado",
  )
}

export function changeQuote(data, quoteId, status, note) {
  const q = data.quotes.find((q) => q.id === quoteId)

  const allowed =
    q?.status === "Borrador"
      ? ["Enviado"]
      : q?.status === "Enviado"
        ? ["Aprobado", "Rechazado", "Aclaración solicitada"]
        : []

  requireValue(allowed.includes(status), "El estado del presupuesto cambió.")

  if (status === "Aclaración solicitada")
    requireValue(clean(note), "Escribe tu consulta para la clínica.")

  const owner = data.pets.find((p) => p.id === q.pet)?.owner || "Propietario"

  const next = {
    ...q,

    status,

    events: [
      ...q.events,

      event(
        status,

        status === "Enviado" ? "Clínica" : owner + " (simulación)",

        note,
      ),
    ],
  }

  return recordActivity(
    {
      ...data,

      quotes: data.quotes.map((item) => (item.id === q.id ? next : item)),
    },

    "Presupuesto · " + status,
  )
}

export function orderLab(data, form) {
  knownPet(data, form.pet)

  validStaff(data, form.employee)

  requireValue(clean(form.name), "Indica el examen solicitado.")

  const actor = data.employees.find((e) => e.id === form.employee).name

  const test = {
    id: id(),

    pet: form.pet,

    employee: form.employee,

    name: clean(form.name),

    date: day(),

    status: "Solicitado",

    result: "",

    events: [event("Examen solicitado", actor)],
  }

  return recordActivity(
    { ...data, labTests: [test, ...(data.labTests || [])] },

    "Examen solicitado · " + test.name,
  )
}

export function advanceLab(data, testId, status, employee, note) {
  const test = data.labTests.find((t) => t.id === testId)

  requireValue(
    test &&
      labStates.indexOf(status) === labStates.indexOf(test.status) + 1 &&
      labStates.includes(status),

    "El estado del examen cambió.",
  )

  validStaff(data, employee)

  requireValue(
    clean(note),

    status === "Recibido"
      ? "Registra el informe recibido."
      : "Deja constancia de esta acción.",
  )

  const actor = data.employees.find((e) => e.id === employee).name

  const next = {
    ...test,

    employee,

    status,

    result: status === "Recibido" ? clean(note) : test.result,

    events: [...test.events, event(status, actor, note)],
  }

  return recordActivity(
    {
      ...data,

      labTests: data.labTests.map((t) => (t.id === testId ? next : t)),
    },

    test.name + " · " + status,
  )
}

export function initializeClinicOperations(data, account) {
  const next = {
    ...data,

    quotes: data.quotes || [],

    labTests: data.labTests || [],

    vaccineLots: data.vaccineLots || [],
  }

  if (account.id !== "central-demo" || data.clinicOperationsAdded) return next

  const pet = data.pets[0]?.id

  const staff = data.employees.find((e) => e.status === "Activo")

  if (!data.vaccineLots) {
    next.vaccineLots = ["Triple felina", "Antirrábica", "Múltiple canina"].map(
      (name, i) => {
        const application = data.vaccines.find(
          (v) => v.name === name && v.lot && isDate(v.date) && v.date <= day(),
        )

        return {
          id: "initial-lot-" + i,
          name,
          lot: application?.lot || "CLV-" + (870 + i),

          received: application?.date || day(-14),
          expires: day([26, 180, 95][i]),
          stock: [8, 20, 12][i],
        }
      },
    )
  }

  if (pet && !data.quotes) {
    const q = saveQuote(next, {
      pet,

      items: [
        { description: "Consulta de control", quantity: 1, price: 55 },

        { description: "Hemograma", quantity: 1, price: 48 },
      ],
    })

    next.quotes = changeQuote(q, q.quotes[0].id, "Enviado").quotes
  }

  if (pet && staff && !data.labTests)
    next.labTests = orderLab(next, {
      pet,

      employee: staff.id,

      name: "Hemograma completo",
    }).labTests

  next.clinicOperationsAdded = true

  return next
}
