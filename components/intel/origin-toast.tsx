"use client"

import { useCallback, useEffect, useState } from "react"
import { ChevronDown } from "lucide-react"
import { useClientIntel } from "@/components/intel/client-intel-provider"

const SEEN_KEY = "uplink.origin.seen"
const REVEAL_DELAY_MS = 2250
const AUTO_COLLAPSE_MS = 6000
// Solo se despliega solo cuando hay margen lateral suficiente para no tapar la tarjeta.
const AUTO_OPEN_QUERY = "(min-width: 1024px)"

/**
 * Aviso sutil de origen: se despliega una sola vez por sesión con el país y la IP
 * detectados y queda como una ficha mínima que se puede abrir o cerrar. En móvil,
 * tablet y ventanas estrechas solo pulsa la ficha para no tapar el formulario; el
 * detalle se abre al tocarla.
 */
export function OriginToast() {
  const intel = useClientIntel()
  const [open, setOpen] = useState(false)
  const [auto, setAuto] = useState(true)
  const [pulse, setPulse] = useState(false)

  const hasSignal = Boolean(intel.countryCode || intel.ip)
  const country = intel.countryName ?? "Origen no verificado"
  const code = intel.countryCode ?? "--"
  const zone = [intel.city, intel.region].filter(Boolean).join(", ")

  useEffect(() => {
    let seen = false
    try {
      seen = window.sessionStorage.getItem(SEEN_KEY) === "1"
    } catch {
      seen = false
    }
    if (seen) return

    let pulseTimer = 0
    const timer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem(SEEN_KEY, "1")
      } catch {
        // Sin almacenamiento el aviso se muestra igualmente una vez por carga.
      }
      if (window.matchMedia(AUTO_OPEN_QUERY).matches) {
        setOpen(true)
      } else {
        setPulse(true)
        pulseTimer = window.setTimeout(() => setPulse(false), 4200)
      }
    }, REVEAL_DELAY_MS)

    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(pulseTimer)
    }
  }, [])

  useEffect(() => {
    if (!open || !auto) return
    const timer = window.setTimeout(() => setOpen(false), AUTO_COLLAPSE_MS)
    return () => window.clearTimeout(timer)
  }, [open, auto])

  const toggle = useCallback(() => {
    setAuto(false)
    setOpen((current) => !current)
  }, [])

  return (
    <div
      className="origin-toast"
      data-open={open ? "true" : "false"}
      data-signal={hasSignal ? "true" : "false"}
      data-pulse={pulse ? "true" : "false"}
    >
      <p className="sr-only" aria-live="polite">
        {hasSignal
          ? `Conexión detectada desde ${country}${intel.ip ? ` con IP ${intel.ip}` : ""}.`
          : "No se pudo verificar el país de la conexión."}
      </p>

      <div id="origin-panel" className="origin-panel" aria-hidden={!open}>
        <span className="origin-beam" aria-hidden="true" />
        <p className="origin-head">
          <span className="origin-live" aria-hidden="true" />
          Origen detectado · Tiempo real
        </p>
        <dl className="origin-grid">
          <div className="origin-row-wide">
            <dt>País</dt>
            <dd>
              {country}
              {intel.countryCode ? ` (${intel.countryCode})` : ""}
            </dd>
          </div>
          {zone ? (
            <div>
              <dt>Zona</dt>
              <dd>{zone}</dd>
            </div>
          ) : null}
          <div>
            <dt>Dirección IP</dt>
            <dd className="origin-ip-value">{intel.ip ?? "No disponible"}</dd>
          </div>
          <div>
            <dt>Dispositivo</dt>
            <dd>{intel.deviceLabel}</dd>
          </div>
          <div>
            <dt>Sistema</dt>
            <dd>{intel.os}</dd>
          </div>
          <div>
            <dt>Navegador</dt>
            <dd>{intel.browser}</dd>
          </div>
        </dl>
      </div>

      <button
        type="button"
        className="origin-chip"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="origin-panel"
        aria-label={`Origen de la conexión: ${country}${intel.ip ? `, IP ${intel.ip}` : ""}. ${
          open ? "Ocultar detalles" : "Ver detalles"
        }`}
      >
        <span className="origin-chip-dot" aria-hidden="true" />
        <span className="origin-code-badge">{code}</span>
        <span className="origin-chip-ip">{intel.ip ?? "sin IP"}</span>
        <ChevronDown className="origin-chevron" aria-hidden="true" />
      </button>
    </div>
  )
}
