export const money = (n) =>
  Number(n || 0).toLocaleString("es-PE", { style: "currency", currency: "PEN" })

export const labelDate = (value) =>
  value
    ? new Date(value + "T12:00:00").toLocaleDateString("es-PE", {
        day: "numeric",

        month: "short",

        year: "numeric",
      })
    : "Sin definir"

export function download(name, content, type = "text/plain;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([content], { type }))

  const a = document.createElement("a")

  a.href = url

  a.download = name

  a.click()

  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function parseCSV(text) {
  const rows = []

  let row = [],
    cell = "",
    quoted = false

  text = text.replace(/^\uFEFF/, "")

  for (let i = 0; i < text.length; i++) {
    const c = text[i]

    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"'

        i++
      } else quoted = !quoted
    } else if (c === "," && !quoted) {
      row.push(cell.trim())

      cell = ""
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && text[i + 1] === "\n") i++

      row.push(cell.trim())

      if (row.some(Boolean)) rows.push(row)

      row = []

      cell = ""
    } else cell += c
  }

  if (quoted) throw Error("El archivo tiene comillas sin cerrar.")

  row.push(cell.trim())

  if (row.some(Boolean)) rows.push(row)

  const headers = rows.shift()?.map((h) => h.toLowerCase())

  if (
    !headers?.includes("nombre") ||
    !headers.includes("dni") ||
    !headers.includes("propietario")
  )
    throw Error(
      "Usa la plantilla con columnas nombre, especie, raza, edad, peso, propietario, dni y telefono.",
    )

  return rows.map((r, i) => ({
    line: i + 2,

    values: Object.fromEntries(headers.map((h, j) => [h, r[j] || ""])),
  }))
}
