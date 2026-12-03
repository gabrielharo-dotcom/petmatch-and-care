export const backendEnabled = import.meta.env.MODE === "backend"

export async function api(path, { method = "GET", data, signal } = {}) {
  const response = await fetch("/api/" + path, {
    method,
    signal,
    credentials: "same-origin",

    ...(data !== undefined
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {}),
  })

  if (response.status === 204) return null

  const body = await response.json().catch(() => null)

  if (!response.ok || !body) {
    const error = new Error(
      body?.error || "La API de PetMatch no está disponible.",
    )

    error.status = response.status

    throw error
  }

  return body
}
