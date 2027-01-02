"use client"

import { useEffect, useRef } from "react"
import { prefersReducedData } from "@/lib/network"

const GLYPHS = "01アイウエオカキクケコサシスセソタチツテトナニヌネノ<>/{}[];=+$#@%"
const FONT_SIZE = 16
const TRAIL_CELLS = 18
const FRAME_INTERVAL_MS = 1000 / 30
const MAX_DPR = 1.5

interface Column {
  y: number
  speed: number
  depth: number
  wobble: number
  glyphs: string[]
}

const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]

function createColumn(height: number): Column {
  return {
    y: -Math.random() * (height / FONT_SIZE + TRAIL_CELLS),
    speed: 3.5 + Math.random() * 6.5,
    depth: Math.random(),
    wobble: Math.random() * Math.PI * 2,
    glyphs: Array.from({ length: TRAIL_CELLS }, randomGlyph),
  }
}

/**
 * Lluvia de caracteres estilo Matrix. Se dibuja a 30 fps con estelas cortas y sin sombras
 * difuminadas para no cargar la CPU; con "reducir movimiento", ahorro de datos o conexión
 * 2G se dibuja un solo fotograma fijo. Se detiene por completo con la pestaña oculta.
 */
export function MatrixRain() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let columns: Column[] = []
    let width = 0
    let height = 0
    let frame = 0
    let last = 0
    let lastDraw = 0
    let elapsed = 0
    let glyphClock = 0
    let disposed = false

    const shouldFreeze = () => motion.matches || prefersReducedData()

    const palette = () =>
      document.documentElement.classList.contains("dark")
        ? { base: "0, 255, 156", head: "214, 255, 236", accent: "0, 229, 255" }
        : { base: "10, 110, 60", head: "12, 72, 44", accent: "0, 112, 140" }

    const draw = (dt: number, clock: number) => {
      const { base, head, accent } = palette()
      ctx.clearRect(0, 0, width, height)
      ctx.font = `${FONT_SIZE}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`
      ctx.textBaseline = "top"

      const span = height / FONT_SIZE + TRAIL_CELLS
      glyphClock += dt
      const mutateGlyphs = glyphClock > 0.32
      if (mutateGlyphs) glyphClock = 0

      for (let i = 0; i < columns.length; i++) {
        const column = columns[i]

        if (dt > 0) {
          const drift = 0.86 + 0.14 * Math.sin(clock * 0.42 + column.wobble)
          column.y += column.speed * drift * dt
          if (column.y > span) {
            column.y = -Math.random() * TRAIL_CELLS
            column.speed = 3.5 + Math.random() * 6.5
            column.depth = Math.random()
          }
          if (mutateGlyphs && Math.random() < 0.34) {
            column.glyphs[Math.floor(Math.random() * column.glyphs.length)] = randomGlyph()
          }
        }

        const x = i * FONT_SIZE
        const headY = column.y * FONT_SIZE
        const trail = 6 + Math.floor(column.depth * 9)
        const maxAlpha = 0.18 + column.depth * 0.32
        const shimmer = 0.88 + 0.12 * Math.sin(clock * 0.6 + column.wobble)
        const len = column.glyphs.length
        const baseIndex = Math.floor(column.y) + len * 4

        for (let t = trail; t >= 0; t--) {
          const y = headY - t * FONT_SIZE
          if (y < -FONT_SIZE || y > height) continue
          const glyph = column.glyphs[(((baseIndex - t) % len) + len) % len]

          if (t === 0) {
            ctx.fillStyle = `rgba(${head}, ${(0.78 + column.depth * 0.2) * shimmer})`
          } else {
            const fade = (1 - t / (trail + 1)) ** 2.1
            const tinted = column.depth > 0.8 && t % 5 === 2
            ctx.fillStyle = `rgba(${tinted ? accent : base}, ${maxAlpha * fade})`
          }
          ctx.fillText(glyph, x, y)
        }
      }
    }

    const stop = () => {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
    }

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      if (now - lastDraw < FRAME_INTERVAL_MS) return
      const dt = Math.min(0.12, Math.max(0.001, (now - last) / 1000))
      last = now
      lastDraw = now
      elapsed += dt
      draw(dt, elapsed)
    }

    const start = () => {
      if (disposed) return
      stop()
      if (shouldFreeze()) {
        draw(0, elapsed)
        return
      }
      last = performance.now()
      lastDraw = last
      frame = requestAnimationFrame(loop)
    }

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      width = window.innerWidth
      height = window.innerHeight
      if (!width || !height) return
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      columns = Array.from({ length: Math.ceil(width / FONT_SIZE) + 1 }, () => createColumn(height))
      draw(0, elapsed)
    }

    const onVisibility = () => {
      if (document.hidden) stop()
      else start()
    }

    const onMotionChange = () => start()

    let resizeFrame = 0
    const onResize = () => {
      cancelAnimationFrame(resizeFrame)
      resizeFrame = requestAnimationFrame(() => {
        resize()
        if (!frame) draw(0, elapsed)
      })
    }

    resize()
    window.addEventListener("resize", onResize)
    document.addEventListener("visibilitychange", onVisibility)
    motion.addEventListener("change", onMotionChange)

    let idleId = 0
    let startTimer = 0
    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(start, { timeout: 700 })
    } else {
      startTimer = window.setTimeout(start, 200)
    }

    return () => {
      disposed = true
      stop()
      cancelAnimationFrame(resizeFrame)
      if (idleId) window.cancelIdleCallback(idleId)
      window.clearTimeout(startTimer)
      window.removeEventListener("resize", onResize)
      document.removeEventListener("visibilitychange", onVisibility)
      motion.removeEventListener("change", onMotionChange)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-0 h-full w-full opacity-10 dark:opacity-[0.18]"
    />
  )
}
