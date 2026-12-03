import { useEffect } from "react"

export function useDialogFocus() {
  useEffect(() => {
    let previousFocus
    let dialog
    const originalOverflow = document.body.style.overflow
    const focusable = () =>
      Array.from(
        dialog?.querySelectorAll(
          'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex="0"]',
        ) || [],
      ).filter((element) => element.getClientRects().length)
    const refresh = () => {
      const next = Array.from(document.querySelectorAll('[role="dialog"]')).at(
        -1,
      )
      if (next === dialog) return
      if (next) {
        if (!dialog) previousFocus = document.activeElement
        dialog = next
        document.body.style.overflow = "hidden"
        focusable()[0]?.focus()
      } else {
        dialog = undefined
        document.body.style.overflow = originalOverflow
        if (previousFocus?.isConnected) previousFocus.focus()
      }
    }
    const keyboard = (event) => {
      if (!dialog) return
      if (event.key === "Escape") {
        dialog.querySelector('button[aria-label^="Cerrar"]')?.click()
      }
      if (event.key !== "Tab") return
      const elements = focusable()
      const first = elements[0]
      const last = elements.at(-1)
      if (!elements.length) return
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          !dialog.contains(document.activeElement))
      ) {
        event.preventDefault()
        last.focus()
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !dialog.contains(document.activeElement))
      ) {
        event.preventDefault()
        first.focus()
      }
    }
    const observer = new MutationObserver(refresh)
    observer.observe(document.body, { childList: true, subtree: true })
    document.addEventListener("keydown", keyboard, true)
    refresh()
    return () => {
      observer.disconnect()
      document.removeEventListener("keydown", keyboard, true)
      document.body.style.overflow = originalOverflow
    }
  }, [])
}
