"use client"

import dynamic from "next/dynamic"
import { useEffect, useState } from "react"

const HackerMusic = dynamic(
  () => import("@/components/hacker/hacker-music").then((module) => module.HackerMusic),
  { ssr: false }
)

/**
 * Monta el reproductor cuando el navegador queda libre, para que su código (síntesis de audio
 * e IndexedDB) no compita con la carga inicial ni con conexiones lentas.
 */
export function LazyMusic() {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    const show = () => {
      if (!cancelled) setReady(true)
    }

    if (typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(show, { timeout: 2500 })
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
  return <HackerMusic />
}
