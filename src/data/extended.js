import { initializeClinicOperations } from "./clinicOperations.js"
import { seedSchedule } from "./schedule.js"
import { updateSampleNotes } from "./clinicalNotes.js"
import { expandClinicDemo } from "./clinicDemo.js"
import { addDecemberDemo } from "./decemberDemo.js"
import { day, id, seed } from "./demo.js"

import { addDemoPatients } from "./demoPatients.js"

export const productPhotos = [
  "/images/photo-1589924691995-400dc9ecc119.webp",

  "/images/photo-1583337130417-3346a1be7dee.webp",

  "/images/photo-1545249390-6bdfa286032f.webp",
]

export function initialData(account) {
  const base = seed()

  base.visits = base.visits.map((v) => ({
    ...v,

    origin: account.clinic,

    professional: "Dra. Sofía Mejía",
  }))

  return {
    ...base,

    version: 3,

    employees: [
      {
        id: "e1",

        name: "Sofía Mejía",

        role: "Veterinaria",

        email: "sofia@ejemplo.pe",

        status: "Activo",
      },

      {
        id: "e2",

        name: "Luis Mendoza",

        role: "Recepción",

        email: "luis@ejemplo.pe",

        status: "Activo",
      },

      {
        id: "e3",

        name: "Andrea Quispe",

        role: "Asistente",

        email: "andrea@ejemplo.pe",

        status: "Activo",
      },
    ],

    tasks: [
      {
        id: "t1",

        title: "Confirmar los controles de mañana",

        description: "Contactar a los propietarios y actualizar la agenda.",

        employee: "e2",

        due: day(),

        priority: "Alta",

        status: "Pendiente",
      },

      {
        id: "t2",

        title: "Preparar el pedido de Valeria",

        description: "Verificar las unidades antes del retiro.",

        employee: "e3",

        due: day(1),

        priority: "Media",

        status: "En curso",
      },

      {
        id: "t3",

        title: "Revisar próximos refuerzos",

        description: "Comprobar las fechas registradas por el equipo clínico.",

        employee: "e1",

        due: day(2),

        priority: "Media",

        status: "Pendiente",
      },
    ],

    products: [
      {
        id: "p1",

        name: "Alimento adulto para perro · 3 kg",

        category: "Alimentación",

        price: 89.9,

        stock: 18,

        minimum: 5,

        photo: productPhotos[0],

        description:
          "Presentación de demostración para alimentación de perros adultos.",

        active: true,
      },

      {
        id: "p2",

        name: "Arnés de paseo ajustable",

        category: "Accesorios",

        price: 49,

        stock: 8,

        minimum: 3,

        photo: productPhotos[1],

        description: "Arnés ajustable. Consulta la talla al retirar.",

        active: true,
      },

      {
        id: "p3",

        name: "Juguete interactivo para gato",

        category: "Juguetes",

        price: 29.9,

        stock: 4,

        minimum: 5,

        photo: productPhotos[2],

        description: "Juguete para acompañar el tiempo de juego.",

        active: true,
      },

      {
        id: "p4",

        name: "Arena sanitaria · 5 kg",

        category: "Higiene",

        price: 39.9,

        stock: 12,

        minimum: 4,

        photo: productPhotos[2],

        description: "Arena sanitaria de muestra para gatos.",

        active: true,
      },
    ],

    orders: [
      {
        id: "ord-demo",

        number: "PM-1001",

        owner: "Valeria Rojas",

        phone: "999111222",

        date: day(),

        items: [
          {
            product: "p2",

            name: "Arnés de paseo ajustable",

            price: 49,

            quantity: 1,
          },
        ],

        total: 49,

        status: "Pagado",

        payment: "Aprobado (sandbox)",

        stockReserved: true,

        events: [
          { at: new Date().toISOString(), text: "Pago de prueba aprobado" },
        ],
      },
    ],

    conversations: [
      {
        id: "c1",

        owner: "Valeria Rojas",

        pet: "1",

        unread: 1,

        messages: [
          {
            id: id(),

            sender: "owner",

            text: "Hola, ¿puedo recoger mi pedido por la tarde?",

            at: new Date().toISOString(),
          },
        ],
      },

      {
        id: "c2",

        owner: "Camila Torres",

        pet: "3",

        unread: 0,

        messages: [
          {
            id: id(),

            sender: "owner",

            text: "Quisiera consultar el horario para el control de Benito.",

            at: new Date().toISOString(),
          },

          {
            id: id(),

            sender: "clinic",

            text: "¡Hola, Camila! Puedes reservar desde la agenda. Te confirmamos la disponibilidad.",

            at: new Date().toISOString(),
          },
        ],
      },
    ],

    settings: {
      clinic: account.clinic,

      slug: account.slug,

      address: account.address,

      phone: account.phone,

      logo: "",

      color: "#F97316",

      hours: "Lunes a sábado, 9:00 a. m. a 7:00 p. m.",

      welcome: "Cuidamos a tu mascota en cada etapa.",

      services: "Consulta general, vacunación, control preventivo",

      price: "Por validar",
    },

    imports: [],

    audit: [],
  }
}

export function normalizeData(value, account, clinicLogo = "") {
  const fresh = initialData(account)

  const data = addDemoPatients(
    {
      ...fresh,

      ...value,

      settings: { ...fresh.settings, ...(value?.settings || {}) },
    },
    account,
  )
  const expanded = expandClinicDemo(addDecemberDemo(data, account, clinicLogo), account, clinicLogo, productPhotos)
  return initializeClinicOperations(seedSchedule(updateSampleNotes(expanded, account), account), account)
}
