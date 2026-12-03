// The prerendered landing page is readable immediately. Load React on the first

// interaction, or when the carousel enters the viewport, then replay a button

// click made while hydration was still loading.

const root = document.getElementById("root")

const publicRoute = () =>
  !/^#\/(panel|login|registro|compartir)/.test(location.hash)

let started = false

let ready = false

let pendingButton

let observer

function start() {
  if (started) return

  started = true

  observer?.disconnect()

  import("./main.jsx").catch(() => {
    started = false

    pendingButton = undefined

    let message = document.querySelector(".load-retry")

    if (!message) {
      message = document.createElement("button")

      message.className = "load-retry"

      message.textContent = "No se pudo cargar la aplicación. Reintentar"

      message.onclick = () => location.reload()

      document.body.append(message)
    }
  })
}

if (!root.dataset.prerendered || !publicRoute()) {
  start()
} else {
  window.addEventListener(
    "petmatch:ready",
    () => {
      ready = true

      if (pendingButton?.isConnected) pendingButton.click()

      pendingButton = undefined
    },
    { once: true },
  )

  document.addEventListener(
    "click",
    (event) => {
      if (ready || event.target.closest(".load-retry")) return

      const button = event.target.closest("button")

      if (button) {
        event.preventDefault()

        event.stopImmediatePropagation()

        pendingButton = button
      }

      start()
    },
    true,
  )

  for (const event of ["pointerdown", "keydown", "scroll"]) {
    window.addEventListener(event, start, { once: true, passive: true })
  }

  window.addEventListener("hashchange", start, { once: true })

  observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) start()
  })

  const carousel = document.getElementById("plataforma")

  if (carousel) observer.observe(carousel)
}
