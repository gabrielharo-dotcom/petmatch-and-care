export async function resizePhoto(file) {
  if (!file) return ""

  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 8 * 1024 * 1024
  )
    throw Error("Elige una imagen JPG, PNG o WebP de hasta 8 MB.")

  const url = URL.createObjectURL(file)

  try {
    const image = new Image()

    image.src = url

    await image.decode()

    const ratio = Math.min(
      1,

      800 / Math.max(image.naturalWidth, image.naturalHeight),
    )

    const canvas = document.createElement("canvas")

    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio))

    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio))

    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height)

    return canvas.toDataURL("image/jpeg", 0.8)
  } finally {
    URL.revokeObjectURL(url)
  }
}

