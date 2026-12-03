import { jsPDF } from "jspdf"

const ink = "#183037"
const muted = "#4E646B"
const accent = "#AC420C"
const pale = "#FFF2E7"
const margin = 17
const width = 176
const bottom = 268

function dateLabel(value) {
  if (!value) return "Sin registrar"
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return parts ? `${parts[3]}/${parts[2]}/${parts[1]}` : value
}

function recordsInPeriod(records, pet, from, to) {
  return records
    .filter(
      (record) =>
        record.pet === pet.id &&
        (!from || record.date >= from) &&
        (!to || record.date <= to),
    )
    .sort((a, b) => b.date.localeCompare(a.date))
}

export function createHistoryPdf(pet, data, clinic, from = "", to = "", portrait = "") {
  const doc = new jsPDF({ format: "a4", compress: true })
  const settings = data.settings || {}
  const issued = new Date().toLocaleDateString("es-PE")
  const reference = `PM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
  const period = `${from ? dateLabel(from) : "Primer registro"} a ${
    to ? dateLabel(to) : "la actualidad"
  }`
  let y

  doc.setProperties({
    title: `Historial clínico veterinario de ${pet.name}`,
    author: clinic,
  })

  function font(size, bold = false, color = ink) {
    doc.setFont("helvetica", bold ? "bold" : "normal")
    doc.setFontSize(size)
    doc.setTextColor(color)
  }

  function paw(x, top, size) {
    doc.setFillColor("#F97316")
    doc.roundedRect(x, top, size, size, size / 4, size / 4, "F")
    doc.setFillColor("#FFFFFF")
    for (const [dx, dy] of [
      [0.26, 0.42],
      [0.41, 0.29],
      [0.59, 0.29],
      [0.74, 0.42],
    ]) {
      doc.ellipse(
        x + dx * size,
        top + dy * size,
        size * 0.073,
        size * 0.095,
        "F",
      )
    }
    doc.ellipse(
      x + size * 0.5,
      top + size * 0.64,
      size * 0.205,
      size * 0.15,
      "F",
    )
  }

  function clinicLogo() {
    if (settings.logo) {
      try {
        const { width: sourceWidth, height: sourceHeight } =
          doc.getImageProperties(settings.logo)
        const scale = 22 / Math.max(sourceWidth, sourceHeight)
        const w = sourceWidth * scale
        const h = sourceHeight * scale
        doc.addImage(
          settings.logo,
          margin + (22 - w) / 2,
          15 + (22 - h) / 2,
          w,
          h,
        )
        return
      } catch {
        // Older profiles may contain an unsupported image.
      }
    }
    paw(margin, 15, 22)
  }

  function header() {
    doc.setFillColor("#F97316")
    doc.rect(0, 0, 210, 3, "F")
    clinicLogo()
    font(9, true, accent)
    doc.text("CENTRO VETERINARIO", 45, 18)
    font(17, true)
    const name = doc.splitTextToSize(clinic, 148)
    doc.text(name, 45, 26, { lineHeightFactor: 1.1 })
    let detail = 28 + name.length * 6.6
    font(9, false, muted)
    const contact = [
      settings.address,
      settings.phone && `Tel. ${settings.phone}`,
    ]
      .filter(Boolean)
      .join("  ·  ")
    if (contact) {
      const lines = doc.splitTextToSize(contact, 148)
      doc.text(lines, 45, detail)
      detail += lines.length * 4
    }
    y = Math.max(46, detail + 5)
    doc.setDrawColor("#CCDADB")
    doc.line(margin, y, margin + width, y)
    y += 10
  }

  function ensure(height) {
    if (y + height <= bottom) return
    doc.addPage()
    header()
    font(9, true, muted)
    doc.text(`HISTORIAL CLÍNICO  ·  ${reference}`, margin, y)
    y += 8
  }

  function paragraph(
    text,
    { size = 10, bold = false, color = ink, x = margin, maxWidth = width } = {},
  ) {
    font(size, bold, color)
    const lines = doc.splitTextToSize(String(text), maxWidth)
    const step = size * 0.46
    for (const line of lines) {
      ensure(step)
      font(size, bold, color)
      doc.text(line, x, y)
      y += step
    }
  }

  function section(title) {
    ensure(33)
    doc.setFillColor(pale)
    doc.roundedRect(margin, y - 4.5, width, 9, 2, 2, "F")
    paragraph(title, { size: 10, bold: true, color: accent, x: margin + 4 })
    y += 7
  }

  function recordTitle(title) {
    ensure(20)
    paragraph(title, { size: 11, bold: true })
    y += 1
  }

  header()
  paragraph("Historial clínico veterinario", { size: 24, bold: true })
  paragraph(`Emisión ${issued}  ·  Referencia ${reference}`, {
    size: 9,
    color: muted,
  })
  paragraph(`Período: ${period}`, { size: 9, color: muted })
  y += 7
  section("IDENTIFICACIÓN DEL PACIENTE")
  const profileTop = y - 4
  const profileText = portrait ? { x: margin + 34, maxWidth: width - 34 } : {}
  if (portrait) doc.addImage(portrait, "JPEG", margin, profileTop, 28, 28)
  paragraph(pet.name, { ...profileText, size: 16, bold: true })
  paragraph([pet.species, pet.breed, pet.age, pet.weight && `${pet.weight} kg`].filter(Boolean).join("  ·  "), profileText)
  paragraph(`Propietario: ${pet.owner || "Sin registrar"}`, profileText)
  if (portrait) y = Math.max(y, profileTop + 28)
  y += 7

  section("ATENCIONES CLÍNICAS")
  const visits = recordsInPeriod(data.visits, pet, from, to)
  if (!visits.length)
    paragraph("Sin atenciones en el período seleccionado.", { color: muted })
  for (const visit of visits) {
    recordTitle(
      `${dateLabel(visit.date)}  ·  ${visit.reason || "Atención clínica"}`,
    )
    paragraph(`Clínica de origen: ${visit.origin || "Sin registrar"}`)
    paragraph(`Profesional responsable: ${visit.professional || "Sin registrar"}`)
    paragraph(`Hallazgos e impresión clínica: ${visit.diagnosis || "Sin registrar"}`)
    paragraph(`Conducta e indicaciones: ${visit.treatment || "Sin registrar"}`)
    paragraph(
      `Peso: ${
        visit.weight ? `${visit.weight} kg` : "Sin registrar"
      }${visit.next ? "  ·  Control sugerido: " + dateLabel(visit.next) : ""}`,
    )
    y += 5
  }

  y += 3
  section("REGISTRO DE VACUNACIÓN")
  const vaccines = recordsInPeriod(data.vaccines, pet, from, to)
  if (!vaccines.length)
    paragraph("Sin aplicaciones en el período seleccionado.", { color: muted })
  for (const vaccine of vaccines) {
    recordTitle(vaccine.name)
    paragraph(
      `Lote: ${vaccine.lot || "Sin registrar"}  ·  Aplicación: ${dateLabel(vaccine.date)}`,
    )
    paragraph(`Próxima dosis: ${dateLabel(vaccine.next)}`)
    y += 5
  }

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    doc.setDrawColor("#CCDADB")
    doc.line(margin, 275, margin + width, 275)
    paw(margin, 278, 6)
    font(9, true)
    doc.text("PetMatch & Care", 26, 282.5)
    font(8, false, muted)
    doc.text(`Página ${page} de ${pages}`, 193, 282.5, { align: "right" })
  }
  return doc
}

async function loadPortrait(source) {
  if (!source) return ""
  const img = new Image()
  img.crossOrigin = "anonymous"
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Tiempo de espera de la foto agotado")), 10000)
    img.onload = () => { clearTimeout(timeout); resolve() }
    img.onerror = () => { clearTimeout(timeout); reject(new Error("Foto no disponible")) }
    img.src = source
  })
  const side = Math.min(img.naturalWidth, img.naturalHeight)
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 320
  const context = canvas.getContext("2d")
  context.fillStyle = "#fff"
  context.fillRect(0, 0, 320, 320)
  context.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 320, 320)
  return canvas.toDataURL("image/jpeg", 0.9)
}

export async function exportHistory(pet, data, clinic, from, to) {
  const filename =
    pet.name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "-").trim() || "Mascota"
  // Old profiles used remote Unsplash URLs for the same bundled photographs.
  const bundled = pet.photo?.match(/^https:\/\/images\.unsplash\.com\/(photo-[\w-]+)/)?.[1]
  const localPhotos = ["photo-1552053831-71594a27632d", "photo-1514888286974-6c03e2ca1dba", "photo-1573865526739-10659fec78a5"]
  const source = localPhotos.includes(bundled) ? "/images/" + bundled + ".webp" : pet.photo
  const portrait = await loadPortrait(source)
  createHistoryPdf(pet, data, data.settings?.clinic || clinic, from, to, portrait).save(
    `Historial-${filename}.pdf`,
  )
}
