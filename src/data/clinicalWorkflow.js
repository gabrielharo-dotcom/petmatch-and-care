export const noteFields = [
  ["reason", "Motivo de consulta"],
  ["diagnosis", "Diagnóstico o hallazgos"],
  ["treatment", "Tratamiento e indicaciones"],
]

const labels = {
  motivo: "reason",
  anamnesis: "reason",
  diagnóstico: "diagnosis",
  diagnostico: "diagnosis",
  hallazgos: "diagnosis",
  tratamiento: "treatment",
  indicaciones: "treatment",
  plan: "treatment",
}

// Preserve words that do not belong to a labeled section. Never infer a finding.
export function structureTranscript(text) {
  const result = { reason: "", diagnosis: "", treatment: "" }
  const markers = [
    ...text.matchAll(
      /(?:^|[\s.;])(?:secci[oó]n\s+)?(motivo(?: de consulta)?|anamnesis|diagn[oó]stico|hallazgos|tratamiento|indicaciones|plan)(?=[:\s]|$)\s*:?\s*/giu,
    ),
  ]
  let current = "reason"
  let start = 0
  for (const marker of markers) {
    const part = text.slice(start, marker.index).trim()
    if (part)
      result[current] = [result[current], part].filter(Boolean).join(" ")
    current = labels[marker[1].toLowerCase().split(" ")[0]]
    start = marker.index + marker[0].length
  }
  result[current] = [result[current], text.slice(start).trim()]
    .filter(Boolean)
    .join(" ")
  return result
}

export function followUpStatus(visit, appointments) {
  const linked = appointments.filter(
    (a) =>
      a.followUpVisit === visit.id &&
      a.pet === visit.pet &&
      a.status !== "Cancelada",
  )
  if (visit.followUpClosed || linked.some((a) => a.status === "Completada"))
    return "Resuelto"
  if (linked.length) return "Agendado"
  return "Por agendar"
}

export function editVisit(data, visitId, transform) {
  const visit = data.visits.find((v) => v.id === visitId)
  if (!visit) throw Error("La atención ya no está disponible.")
  const updated = transform(visit)
  return {
    ...data,
    visits: data.visits.map((v) => (v.id === visitId ? updated : v)),
  }
}

export function submitHomeResponse(visit, response) {
  if (!visit.homeCheck || visit.homeCheck.answer)
    throw Error("La solicitud ya cambió. Revisa su estado.")
  if (!response.answer.trim())
    throw Error("Escribe una actualización para el equipo.")
  return {
    ...visit,
    homeCheck: {
      ...visit.homeCheck,
      ...response,
      answer: response.answer.trim(),
    },
  }
}
