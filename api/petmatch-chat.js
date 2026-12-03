const instructions =
  `Eres el asistente de PetMatch & Care. Responde en español claro y breve.
Ayuda con el uso de la plataforma. La demo reúne agenda, lista de espera, recepción, pacientes,
historiales PDF, vacunación por lotes, presupuestos, laboratorio, pedidos y entrega de turno.
En el sitio público explica las funciones, el registro y el acceso a la demo.
Para acciones concretas indica pasos que la persona puede realizar. Nunca afirmes que consultaste o
modificaste datos de la clínica. No pidas datos personales ni emitas diagnósticos o tratamientos.
Si te preguntan por la salud de una mascota, orienta a consultar a un profesional veterinario.`.replace(
    "emit as",
    "emitas",
  )

const limits = new Map()

const demoAnswer = (message, staff) => {
  if (/agenda|cita|cupo|espera/i.test(message))
    return staff
      ? "Abre Agenda para consultar las citas. En Lista de espera puedes revisar los cupos compatibles que deja una cancelación y confirmar una asignación."
      : "La agenda del panel permite registrar citas y organizar los cupos. Puedes probarla con la cuenta demo desde Iniciar sesión."

  if (/historial|pdf|ficha/i.test(message))
    return "En el panel, abre Pacientes, elige una mascota y selecciona Exportar historial PDF desde su ficha."

  if (/vacuna|lote/i.test(message))
    return "En el panel, entra a Vacunación para consultar aplicaciones y dosis disponibles. Usa Ver pacientes junto a un lote para ver sus aplicaciones."

  return "Desde Iniciar sesión puedes abrir la demo de PetMatch & Care. Puedo orientarte sobre la agenda, los historiales PDF y la vacunación."
}

export default async function chat(req, res) {
  const send = (status, data) => {
    res.statusCode = status

    res.setHeader("Content-Type", "application/json; charset=utf-8")

    res.setHeader("Cache-Control", "no-store")

    res.end(JSON.stringify(data))
  }

  if (req.method !== "POST") return send(405, { error: "Usa POST." })

  try {
    let body = req.body

    if (body === undefined) {
      let raw = ""

      for await (const chunk of req) {
        raw += chunk

        if (raw.length > 18000)
          return send(413, { error: "La consulta es demasiado larga." })
      }

      body = raw
    }

    if (typeof body === "string") body = JSON.parse(body)

    const { messages, staff } = body || {}

    if (
      !Array.isArray(messages) ||
      messages.length === 0 ||
      messages.length > 9 ||
      messages.some(
        (m) =>
          !m ||
          !["user", "model"].includes(m.role) ||
          typeof m.text !== "string" ||
          m.text.length > 1500,
      ) ||
      messages.at(-1).role !== "user"
    )
      return send(400, {
        error: "Envía una consulta de hasta 1500 caracteres.",
      })

    const key = process.env.GEMINI_API_KEY

    if (!key)
      return send(200, {
        answer: demoAnswer(messages.at(-1).text, staff),
        source: "demo",
      })

    const now = Date.now()

    for (const [address, limit] of limits)
      if (limit.until <= now) limits.delete(address)

    const address =
      req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
      req.socket?.remoteAddress ||
      "local"

    const limit = limits.get(address) || { until: now + 60000, count: 0 }

    if (limit.count >= 8 || limits.size >= 1500)
      return send(429, {
        error: "Espera un minuto antes de volver a consultar.",
      })

    limit.count++

    limits.set(address, limit)

    const model = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite"

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" +
        encodeURIComponent(model) +
        ":generateContent",
      {
        method: "POST",

        headers: { "Content-Type": "application/json", "x-goog-api-key": key },

        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text:
                  instructions +
                  (staff
                    ? " Estás en el panel de la clínica."
                    : " Estás en una página pública."),
              },
            ],
          },

          contents: messages.map((m) => ({
            role: m.role,
            parts: [{ text: m.text }],
          })),

          generationConfig: { maxOutputTokens: 400 },
        }),

        signal: AbortSignal.timeout(18000),
      },
    )

    if (response.status === 429)
      return send(429, {
        error: "Gemini alcanzó su cuota. Inténtalo en unos minutos.",
      })

    if (!response.ok)
      return send(502, {
        error:
          "Gemini no respondió. Revisa la clave y el modelo configurados en el servidor.",
      })

    const result = await response.json()

    const answer = result.candidates?.[0]?.content?.parts
      ?.filter((part) => !part.thought)
      .map((part) => part.text || "")
      .join("")
      .trim()

    if (!answer)
      return send(502, {
        error: "Gemini no devolvió una respuesta. Reformula tu pregunta.",
      })

    return send(200, { answer, source: "gemini" })
  } catch (error) {
    if (error instanceof SyntaxError)
      return send(400, { error: "La consulta no es válida." })

    return send(502, {
      error: "No se pudo completar la consulta. Vuelve a intentarlo.",
    })
  }
}
