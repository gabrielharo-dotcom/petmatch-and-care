const profiles = [
  ["Olivia", "Dachshund", "dachshund", "Elena Cárdenas", 4, 8],
  ["Milo", "Beagle", "beagle", "Renato Villena", 3, 12],
  ["Kira", "Samoyedo", "samoyed", "Daniela Quiroz", 5, 22],
  ["Pipo", "Schnauzer miniatura", "schnauzer", "Andrea Gálvez", 2, 7],
  ["Akira", "Shiba inu", "shiba", "Luis Valdivia", 4, 10],
]

const reasons = ["Control preventivo", "Revisión dental", "Control de peso", "Revisión de piel", "Seguimiento de movilidad"]
const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))

export function addDecemberDemo(data, account, logo) {
  if (account.id !== "central-demo" || data.december2026Added) return data
  const pets = [...data.pets]
  const visits = [...data.visits]
  const appointments = [...data.appointments]
  const settings = { ...data.settings, logo: data.settings.logo || logo }

  profiles.forEach(([name, breed, image, owner, age, weight], index) => {
    const pet = "central-2026-" + image
    pets.push({ id: pet, name, breed, owner, species: "Perro", age: age + " años", weight,
      photo: "/images/" + image + ".webp", dni: String(80 + index).padStart(8, "0"), phone: String(900000080 + index) })
    visits.push({ id: pet + "-visit", pet, date: "2026-11-" + (14 + index), origin: settings.clinic,
      professional: "Dra. Sofía Mejía", reason: reasons[index], diagnosis: "Evaluación de rutina registrada",
      treatment: "Seguimiento en consulta de control", weight, next: "" })
  })

  let slot = 0
  for (let date = new Date(Date.UTC(2026, 10, 26)); date <= new Date(Date.UTC(2026, 11, 15)); date.setUTCDate(date.getUTCDate() + 1)) {
    if (date.getUTCDay() === 0) continue
    const iso = date.toISOString().slice(0, 10)
    for (const hour of [9, 15]) {
      const patientIndex = slot++ % profiles.length
      const pet = "central-2026-" + profiles[patientIndex][2]
      for (let start = hour * 60; start < (hour + 3) * 60; start += 30) {
        if (appointments.some(a => a.date === iso && (a.professional || "e1") === "e1" && a.status !== "Cancelada" && Math.abs(minutes(a.time) - start) < 30)) continue
        const time = String(Math.floor(start / 60)).padStart(2, "0") + ":" + String(start % 60).padStart(2, "0")
        // Alternate between new patients and existing families throughout the campaign.
        const scheduledPet = hour === 9 ? pet : data.pets[(slot >> 1) % data.pets.length]?.id || pet
        appointments.push({ id: "dec26-" + iso + "-" + hour, pet: scheduledPet, date: iso, time, professional: "e1",
          reason: reasons[patientIndex], status: slot % 3 === 0 ? "Pendiente" : "Confirmada" })
        break
      }
    }
  }
  return { ...data, pets, appointments, visits, settings, december2026Added: true }
}
