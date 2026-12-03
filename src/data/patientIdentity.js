function normalized(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
}

export function matchPatients(a, b) {
  if (a.id && a.id === b.id) return ""

  if (a.chip?.trim() && normalized(a.chip) === normalized(b.chip))
    return "Mismo microchip"

  if (
    !normalized(a.name) ||
    normalized(a.name) !== normalized(b.name) ||
    a.species !== b.species
  )
    return ""

  for (const [key, label] of [
    ["dni", "DNI"],
    ["phone", "teléfono"],
    ["owner", "propietario"],
  ]) {
    if (normalized(a[key]) && normalized(a[key]) === normalized(b[key]))
      return "Coinciden el nombre, la especie y el " + label
  }

  return ""
}

export function mergePatients(data, keepId, removeId, actor) {
  const keep = data.pets.find((p) => p.id === keepId)

  const duplicate = data.pets.find((p) => p.id === removeId)

  if (!keep || !duplicate || !matchPatients(keep, duplicate))
    throw Error("La coincidencia ya no está disponible.")

  const merged = { ...data }

  // A merged record can contain additional medical history. Request fresh consent.

  const at = new Date().toISOString()

  for (const [key, items] of Object.entries(data)) {
    if (
      !Array.isArray(items) ||
      !items.some(
        (item) =>
          item?.pet === removeId || (key === "access" && item?.pet === keepId),
      )
    )
      continue

    merged[key] = items.map((item) => {
      if (key === "access" && [keepId, removeId].includes(item.pet))
        return {
          ...item,
          pet: keepId,
          status: "Revocado",
          revokeReason: "Unificación de fichas",
          authorizedAt: null,
        }

      return item.pet === removeId ? { ...item, pet: keepId } : item
    })
  }

  merged.pets = data.pets
    .filter((p) => p.id !== removeId)
    .map((p) =>
      p.id === keepId
        ? {
            ...keep,
            chip: keep.chip || duplicate.chip || "",
            photo: keep.photo || duplicate.photo || "",
          }
        : p,
    )

  merged.patientMerges = [
    {
      id: crypto.randomUUID(),
      at,
      actor,
      keptId: keepId,
      previousProfile: duplicate,
    },
    ...(data.patientMerges || []),
  ]

  const text = "Fichas unificadas · " + keep.name

  merged.audit = [
    { id: crypto.randomUUID(), at, actor, text },
    ...(data.audit || []),
  ]

  merged.activity = [{ id: crypto.randomUUID(), at, text }, ...data.activity]

  return merged
}
