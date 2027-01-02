"use client"

import { useEffect, useRef } from "react"
import { prefersReducedData } from "@/lib/network"

const HEX = "0123456789ABCDEF"
const FONT_SIZE = 14
const STREAM_CELLS = 12
const FRAME_INTERVAL_MS = 1000 / 24
const MAX_DPR = 1.25

interface Stream {
  x: number
  y: number
  speed: number
  depth: number
  phase: number
  glyphs: string[]
}

interface Mote {
  x: number
  y: number
  vx: number
  vy: number
  phase: number
  size: number
}

const randomHex = () => HEX[Math.floor(Math.random() * HEX.length)]

/**
 * Fondo suave de la consola de licencias: columnas tenues de hexadecimal que descienden
 * despacio, motas de datos a la deriva y un barrido horizontal muy leve. Un solo canvas
 * a 24 fps, sin sombras ni desenfoques; se congela con "reducir movimiento" o ahorro de
 * datos y se detiene cuando la pestaña queda oculta.
 */
export function ConsoleBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let width = 0
    let height = 0
    let streams: Stream[] = []
    let motes: Mote[] = []
    let frame = 0
    let last = 0
    let lastDraw = 0
    let clock = 0
    let glyphClock = 0
    let disposed = false

    const shouldFreeze = () => motion.matches || prefersReducedData()

    const palette = () =>
      document.documentElement.classList.contains("dark")
        ? { base: "0, 255, 156", alt: "0, 229, 255" }
        : { base: "8, 120, 70", alt: "0, 120, 150" }

    const draw = (dt: number) => {
      const { base, alt } = palette()
      const span = height / FONT_SIZE + STREAM_CELLS

      ctx.clearRect(0, 0, width, height)

      // Resplandor superior muy tenue que respira despacio.
      const glow = ctx.createRadialGradient(
        width / 2,
        -height * 0.08,
        0,
        width / 2,
        -height * 0.08,
        Math.max(width, height) * 0.62,
      )
      const breathe = 0.05 + 0.025 * Math.sin(clock * 0.35)
      glow.addColorStop(0, `rgba(${alt},${breathe})`)
      glow.addColorStop(1, `rgba(${alt},0)`)
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, height)

      // Barrido horizontal lento, como el cabezal de un terminal antiguo.
      const bandHeight = 140
      const bandY = ((clock * 18) % (height + bandHeight * 2)) - bandHeight
      const band = ctx.createLinearGradient(0, bandY, 0, bandY + bandHeight)
      band.addColorStop(0, `rgba(${base},0)`)
      band.addColorStop(0.5, `rgba(${base},0.035)`)
      band.addColorStop(1, `rgba(${base},0)`)
      ctx.fillStyle = band
      ctx.fillRect(0, bandY, width, bandHeight)

      // Columnas de hexadecimal descendentes.
      ctx.font = `${FONT_SIZE}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`
      ctx.textBaseline = "top"
      glyphClock += dt
      const mutate = glyphClock > 0.45
      if (mutate) glyphClock = 0

      for (const stream of streams) {
        if (dt > 0) {
          const sway = 0.82 + 0.18 * Math.sin(clock * 0.3 + stream.phase)
          stream.y += stream.speed * sway * dt
          if (stream.y > span) {
            stream.y = -STREAM_CELLS
            stream.speed = 0.9 + Math.random() * 1.6
            stream.depth = Math.random()
          }
          if (mutate && Math.random() < 0.4) {
            stream.glyphs[Math.floor(Math.random() * stream.glyphs.length)] = randomHex()
          }
        }

        const headY = stream.y * FONT_SIZE
        const maxAlpha = 0.05 + stream.depth * 0.07
        const len = stream.glyphs.length
        const baseIndex = Math.floor(stream.y) + len * 3

        for (let t = STREAM_CELLS - 1; t >= 0; t--) {
          const y = headY - t * FONT_SIZE
          if (y < -FONT_SIZE || y > height) continue
          const glyph = stream.glyphs[(((baseIndex - t) % len) + len) % len]
          if (t === 0) {
            ctx.fillStyle = `rgba(${alt},${maxAlpha * 3.4})`
          } else {
            const fade = (1 - t / STREAM_CELLS) ** 2
            ctx.fillStyle = `rgba(${base},${maxAlpha * fade})`
          }
          ctx.fillText(glyph, stream.x, y)
        }
      }

      // Motas de datos a la deriva, con parpadeo lento.
      for (const mote of motes) {
        if (dt > 0) {
          mote.x += mote.vx * dt
          mote.y += mote.vy * dt
          if (mote.x < -4) mote.x = width + 4
          if (mote.x > width + 4) mote.x = -4
          if (mote.y < -4) mote.y = height + 4
          if (mote.y > height + 4) mote.y = -4
        }
        const twinkle = 0.45 + 0.55 * Math.sin(clock * 0.6 + mote.phase)
        ctx.fillStyle = `rgba(${alt},${0.05 + twinkle * 0.11})`
        ctx.beginPath()
        ctx.arc(mote.x, mote.y, mote.size, 0, Math.PI * 2)
        ctx.fill()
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
      clock += dt
      draw(dt)
    }

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      width = window.innerWidth
      height = window.innerHeight
      if (!width || !height) return
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)

      const streamCount = Math.min(14, Math.max(5, Math.round(width / 150)))
      const step = width / streamCount
      streams = Array.from({ length: streamCount }, (_, index) => ({
        x: Math.round(step * index + step * 0.35),
        y: -STREAM_CELLS - Math.random() * (height / FONT_SIZE) * 0.6,
        speed: 0.9 + Math.random() * 1.6,
        depth: Math.random(),
        phase: Math.random() * Math.PI * 2,
        glyphs: Array.from({ length: STREAM_CELLS }, randomHex),
      }))

      const moteCount = Math.min(46, Math.max(18, Math.round((width * height) / 52000)))
      motes = Array.from({ length: moteCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 9,
        vy: (Math.random() - 0.5) * 9,
        phase: Math.random() * Math.PI * 2,
        size: 0.8 + Math.random() * 1.1,
      }))

      if (!frame) draw(0)
    }

    const start = () => {
      if (disposed) return
      stop()
      if (shouldFreeze()) {
        draw(0)
        return
      }
      last = performance.now()
      lastDraw = last
      frame = requestAnimationFrame(loop)
    }

    const onVisibility = () => {
      if (document.hidden) stop()
      else start()
    }

    let resizeTimer = 0
    const onResize = () => {
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => {
        resize()
        if (!frame) draw(0)
      }, 140)
    }

    resize()
    start()
    window.addEventListener("resize", onResize)
    document.addEventListener("visibilitychange", onVisibility)
    motion.addEventListener("change", start)

    return () => {
      disposed = true
      stop()
      window.clearTimeout(resizeTimer)
      window.removeEventListener("resize", onResize)
      document.removeEventListener("visibilitychange", onVisibility)
      motion.removeEventListener("change", start)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="console-backdrop pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  )
}
