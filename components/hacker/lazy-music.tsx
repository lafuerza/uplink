"use client"

import dynamic from "next/dynamic"
import { useEffect, useState } from "react"

const ControlDeck = dynamic(
  () => import("@/components/hacker/control-deck").then((module) => module.ControlDeck),
  { ssr: false }
)

/**
 * Monta el centro de control cuando el navegador queda libre, para que su código
 * (síntesis de audio e IndexedDB) no compita con la carga inicial ni con conexiones lentas.
 */
export function LazyMusic() {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    const show = () => {
      if (!cancelled) setReady(true)
    }

    if (typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(show, { timeout: 900 })
      return () => {
        cancelled = true
        window.cancelIdleCallback(idleId)
      }
    }

    const timer = window.setTimeout(show, 1500)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [])

  if (!ready) return null
  return <ControlDeck />
}
