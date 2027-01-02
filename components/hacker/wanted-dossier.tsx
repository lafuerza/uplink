import { Crosshair } from "lucide-react"

/** Cinta de expediente decorativa: sello de alerta, objetivo y estado de búsqueda. */
export function WantedDossier() {
  return (
    <div className="wanted-tape" aria-hidden="true">
      <span className="wanted-tape-seal">Expediente #7F-0xC4E1</span>
      <span className="wanted-tape-rule" />
      <span className="wanted-tape-subject">
        <Crosshair className="size-3.5" aria-hidden="true" />
        Objetivo: UPLINK_LICENSES · División Cibercrimen
      </span>
      <span className="wanted-tape-rule" />
      <span className="wanted-tape-status">
        <span className="wanted-tape-dot" aria-hidden="true" />
        Most wanted · Prioridad máxima
      </span>
    </div>
  )
}
