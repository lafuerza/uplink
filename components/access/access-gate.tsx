"use client"

import { useActionState, useEffect, useRef, useState, type PointerEvent } from "react"
import { Eye, EyeOff, Lock, ShieldAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { loginAction, type LoginState } from "@/lib/access-actions"
import { useLocalNow } from "@/hooks/use-local-now"
import { getTimeOfDayGreeting } from "@/lib/local-time"
import { EliteBackdrop } from "@/components/access/elite-backdrop"
import { GreetingText } from "@/components/access/greeting-text"
import { HoloLogo } from "@/components/access/holo-logo"
import { ScrambleText } from "@/components/hacker/scramble-text"
import { OriginLine } from "@/components/intel/origin-line"
import { BREACH_LABELS, triggerBreach } from "@/lib/hacker-fx"

const INITIAL_STATE: LoginState = { error: null }

export function AccessGate() {
  const [state, formAction, isPending] = useActionState(loginAction, INITIAL_STATE)
  const [showPassword, setShowPassword] = useState(false)
  const cardRef = useRef<HTMLElement>(null)
  const frameRef = useRef(0)
  const pointerRef = useRef({ x: 0, y: 0 })
  const now = useLocalNow()
  const greeting = now
    ? `${getTimeOfDayGreeting(now)}, la fuerza. Mi nombre es UPLINK, ¿en qué te puedo servir hoy?`
    : ""

  useEffect(() => {
    if (!state.error) return
    triggerBreach(BREACH_LABELS.denied, "denied")
    const card = cardRef.current
    if (!card || typeof card.animate !== "function") return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    card.animate(
      [
        { transform: "translateX(0)" },
        { transform: "translateX(-7px)" },
        { transform: "translateX(6px)" },
        { transform: "translateX(-4px)" },
        { transform: "translateX(3px)" },
        { transform: "translateX(0)" },
      ],
      { duration: 460, easing: "cubic-bezier(0.36, 0.07, 0.19, 0.97)" }
    )
  }, [state])

  useEffect(() => {
    return () => {
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current)
    }
  }, [])

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType !== "mouse") return
    const card = event.currentTarget
    const rect = card.getBoundingClientRect()
    pointerRef.current = { x: event.clientX - rect.left, y: event.clientY - rect.top }
    if (frameRef.current) return
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = 0
      card.style.setProperty("--mx", `${pointerRef.current.x}px`)
      card.style.setProperty("--my", `${pointerRef.current.y}px`)
    })
  }

  return (
    <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-console px-4 py-8">
      <EliteBackdrop />
      <section
        ref={cardRef}
        aria-labelledby="access-title"
        onPointerMove={handlePointerMove}
        className="auth-card animate-fade-up surface-glass relative w-full max-w-sm rounded-[1.35rem] border border-border/70 p-6 md:p-8"
      >
        <span className="auth-ring" aria-hidden="true" />
        <span className="auth-spot" aria-hidden="true" />
        <span className="auth-scan" aria-hidden="true" />

        <div className="relative z-10">
          <p className="auth-rail">
            <span className="auth-rail-line">
              <span className="alert-dot" aria-hidden="true" />
              Zona restringida <span className="auth-rail-slash">//</span>
            </span>
            <span className="auth-rail-line">Autenticación requerida</span>
          </p>

          <div className="mb-6 flex flex-col items-center gap-5 text-center">
            <HoloLogo />
            <div className="space-y-2">
              <h1 id="access-title" className="auth-title">
                <span className="glitch elite-word" data-text="UPLINK_LICENSES" aria-hidden="true">
                  <ScrambleText text="UPLINK_LICENSES" durationMs={1000} />
                  <span className="elite-rule" />
                </span>
                <span className="sr-only">UPLINK_LICENSES</span>
              </h1>
              <p aria-live="polite" className="min-h-6 text-sm font-medium leading-relaxed text-foreground">
                {greeting ? <GreetingText text={greeting} /> : null}
              </p>
              <p className="auth-prompt">
                <span className="auth-prompt-caret" aria-hidden="true">
                  &gt;
                </span>
                Introduce la clave maestra para descifrar la consola.
              </p>
              <p className="auth-sub">Canal cifrado TLS 1.3 · Nodo 7F · Sesión auditada</p>
            </div>
          </div>

          <form action={formAction} className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="access-password" className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
                  Clave maestra
                </Label>
                <span className="auth-level">Nivel 0 · Root</span>
              </div>
              <div className="auth-input-wrap">
                <Input
                  id="access-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  maxLength={256}
                  placeholder="••••••••••••"
                  aria-invalid={state.error ? true : undefined}
                  aria-describedby={state.error ? "access-error" : undefined}
                  className="pr-11"
                />
                <button
                  type="button"
                  className="auth-eye"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Ocultar la clave maestra" : "Mostrar la clave maestra"}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {state.error ? (
              <p id="access-error" role="alert" className="auth-error">
                <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
                <span>{state.error}</span>
              </p>
            ) : null}

            <Button type="submit" className="auth-submit w-full" disabled={isPending}>
              {isPending ? (
                <span className="auth-submit-pending">
                  Validando clave maestra
                  <span className="auth-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                </span>
              ) : (
                "Descifrar acceso"
              )}
            </Button>
          </form>

          <div className="auth-origin">
            <OriginLine />
          </div>
        </div>
      </section>
    </main>
  )
}
