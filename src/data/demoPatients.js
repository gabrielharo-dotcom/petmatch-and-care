import { day, photos } from "./demo.js"

const patients = [
  {
    name: "Bruno",

    species: "Perro",

    breed: "Labrador",

    age: "5 años",

    weight: 28,

    owner: "Lucía Paredes",

    concern: "Molestia en el oído",

    finding: "Irritación leve del oído externo",

    followUp: "Revisión de oído",
  },

  {
    name: "Nala",

    species: "Gato",

    breed: "Europeo",

    age: "3 años",

    weight: 4.3,

    owner: "Marco Reyes",

    concern: "Control de peso",

    finding: "Peso estable respecto al último control",

    followUp: "Seguimiento nutricional",
  },

  {
    name: "Toby",

    species: "Perro",

    breed: "Mestizo",

    age: "2 años",

    weight: 12.5,

    owner: "Ana Salinas",

    concern: "Revisión de piel",

    finding: "Piel sin lesiones visibles durante la revisión",

    followUp: "Control dermatológico",
  },

  {
    name: "Mía",

    species: "Gato",

    breed: "Mestizo",

    age: "6 años",

    weight: 4.8,

    owner: "Carlos León",

    concern: "Evaluación dental",

    finding: "Acumulación leve de sarro",

    followUp: "Control dental",
  },

  {
    name: "Coco",

    species: "Perro",

    breed: "Poodle",

    age: "7 años",

    weight: 8.2,

    owner: "Paola Mendoza",

    concern: "Revisión de movilidad",

    finding: "Rigidez leve observada en la consulta",

    followUp: "Seguimiento de movilidad",
  },

  {
    name: "Simba",

    species: "Gato",

    breed: "Europeo",

    age: "1 año",

    weight: 3.9,

    owner: "Javier Soto",

    concern: "Consulta preventiva",

    finding: "Evaluación general sin observaciones",

    followUp: "Revisión del carné de vacunas",
  },
]

export function addDemoPatients(data, account) {
  if (account.id !== "central-demo" || data.demoPatientsAdded) return data

  const pets = [...data.pets]

  const visits = [...data.visits]

  const appointments = [...data.appointments]

  const origin = data.settings.clinic

  patients.forEach(({ concern, finding, followUp, ...profile }, index) => {
    const pet = `demo-patient-${index + 1}`

    if (pets.some((record) => record.id === pet)) return

    const previousDate = day(-7 - index)

    const slotTimes =
      index % 2 === 0
        ? ["10:15", "10:45", "11:15"]
        : ["14:45", "15:15", "15:45"]

    let offset = Math.floor(index / 2)

    let nextDate

    let time

    do {
      nextDate = day(offset++)

      time = slotTimes.find(
        (slot) =>
          !appointments.some(
            (appointment) =>
              appointment.date === nextDate &&
              Math.abs((Number(appointment.time.slice(0,2)) * 60 + Number(appointment.time.slice(3))) - (Number(slot.slice(0,2)) * 60 + Number(slot.slice(3)))) < 30 &&
              (appointment.professional || "e1") === "e1" &&
              appointment.status !== "Cancelada",
          ),
      )
    } while (!time)

    pets.push({
      ...profile,

      id: pet,

      dni: String(index + 21).padStart(8, "0"),

      phone: String(900000021 + index),

      photo: photos[profile.species === "Perro" ? 0 : 1],
    })

    visits.push(
      {
        id: `${pet}-visit-initial`,

        pet,

        date: day(-35 - index),

        reason: "Primera evaluación",

        diagnosis: "Evaluación general de demostración",

        treatment: "Registro de antecedentes y programación de control",

        weight: profile.weight,

        next: previousDate,

        origin,

        professional: "Dra. Sofía Mejía",
      },

      {
        id: `${pet}-visit-followup`,

        pet,

        date: previousDate,

        reason: concern,

        diagnosis: finding,

        treatment: "Seguimiento registrado en el escenario de demostración",

        weight: profile.weight,

        next: nextDate,

        origin,

        professional: "Dra. Sofía Mejía",
      },
    )

    appointments.push(
      {
        id: `${pet}-appointment-completed`,

        pet,

        date: previousDate,

        time: "12:00",

        reason: concern,

        status: "Completada",

        professional: "e1",
      },

      {
        id: `${pet}-appointment-upcoming`,

        pet,

        date: nextDate,

        time,

        reason: followUp,

        status: index % 2 === 0 ? "Confirmada" : "Pendiente",

        professional: "e1",
      },
    )
  })

  return { ...data, pets, visits, appointments, demoPatientsAdded: true }
}
