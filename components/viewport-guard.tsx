"use client"

import { useEffect } from "react"

function isBrowserZoomShortcut(event: KeyboardEvent) {
  if ((!event.ctrlKey && !event.metaKey) || event.altKey) return false
  return event.key === "+" || event.key === "-" || event.key === "=" || event.key === "_" || event.key === "0"
}

/**
 * Bloquea el zoom de página en móvil, tablet, PC y laptop: pellizco táctil, gesto de
 * Safari/iOS, pinza del trackpad (Ctrl + rueda) y atajos Ctrl/⌘ + / − / 0.
 * El viewport de app/layout.tsx y touch-action en globals.css cubren el resto.
 */
export function ViewportGuard() {
  useEffect(() => {
    const preventGesture = (event: Event) => event.preventDefault()

    const preventPinchTouch = (event: TouchEvent) => {
      if (event.touches.length > 1) event.preventDefault()
    }

    const preventZoomWheel = (event: WheelEvent) => {
      if (event.ctrlKey) event.preventDefault()
    }

    const preventZoomKeys = (event: KeyboardEvent) => {
      if (isBrowserZoomShortcut(event)) event.preventDefault()
    }

    document.addEventListener("gesturestart", preventGesture, { passive: false })
    document.addEventListener("gesturechange", preventGesture, { passive: false })
    document.addEventListener("gestureend", preventGesture, { passive: false })
    document.addEventListener("touchmove", preventPinchTouch, { passive: false })
    window.addEventListener("wheel", preventZoomWheel, { passive: false })
    window.addEventListener("keydown", preventZoomKeys, { capture: true })

    return () => {
      document.removeEventListener("gesturestart", preventGesture)
      document.removeEventListener("gesturechange", preventGesture)
      document.removeEventListener("gestureend", preventGesture)
      document.removeEventListener("touchmove", preventPinchTouch)
      window.removeEventListener("wheel", preventZoomWheel)
      window.removeEventListener("keydown", preventZoomKeys, { capture: true })
    }
  }, [])

  return null
}
