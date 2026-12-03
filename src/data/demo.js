export const photos = [
  "/images/photo-1552053831-71594a27632d.webp",
  "/images/photo-1514888286974-6c03e2ca1dba.webp",
  "/images/photo-1573865526739-10659fec78a5.webp",
]

export const day = (n = 0) => {
  let d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export const id = () => crypto.randomUUID()

export const clinic = "Clínica Veterinaria Central Lima"

export const seed = () => ({
  pets: [
    ["Firulais", "Perro", "Mestizo", "4 años", 14, "Valeria Rojas", "00000001"],
    ["Luna", "Gato", "Europeo", "2 años", 4, "Diego Salazar", "00000002"],
    ["Benito", "Gato", "Mestizo", "3 años", 5, "Camila Torres", "00000003"],
  ].map((p, i) => ({
    id: String(i + 1),
    name: p[0],
    species: p[1],
    breed: p[2],
    age: p[3],
    weight: p[4],
    owner: p[5],
    dni: p[6],
    phone: "90000000" + i,
    photo: photos[i],
  })),
  appointments: [
    {
      id: "a1",
      pet: "1",
      date: day(),
      time: "09:30",
      reason: "Control general",
      status: "Pendiente",
    },
    {
      id: "a2",
      pet: "2",
      date: day(),
      time: "11:00",
      reason: "Vacunación",
      status: "Confirmada",
    },
    {
      id: "a3",
      pet: "3",
      date: day(1),
      time: "15:00",
      reason: "Control de peso",
      status: "Pendiente",
    },
  ],
  visits: [
    {
      id: "v1",
      pet: "1",
      date: day(-14),
      reason: "Revisión general",
      diagnosis: "Evaluación de demostración",
      treatment: "Seguimiento de prueba",
      weight: 14,
      next: day(14),
      origin: clinic,
    },
  ],
  vaccines: [
    {
      id: "vac1",
      pet: "2",
      name: "Triple felina",
      lot: "DEMO-240",
      date: day(-350),
      next: day(7),
    },
  ],
  access: [
    {
      id: "ac1",
      pet: "1",
      external: "Veterinaria San Borja (demo)",
      reason: "Continuidad de atención",
      status: "Pendiente de aprobación del dueño",
      expires: day(7),
      scope: ["Atenciones"],
    },
  ],
  activity: [
    {
      id: "e1",
      text: "Solicitud de Firulais recibida desde el perfil del dueño (simulación)",
      at: new Date().toISOString(),
    },
  ],
})
