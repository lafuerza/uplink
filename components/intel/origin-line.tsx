"use client"

import { useClientIntel } from "@/components/intel/client-intel-provider"
import { cn } from "@/lib/utils"

/** Línea compacta de telemetría: país, IP, dispositivo y sistema operativo. */
export function OriginLine({ className }: { className?: string }) {
  const intel = useClientIntel()
  const country = intel.countryName ?? "Origen no verificado"

  return (
    <span className={cn("origin-line", className)}>
      <span className="origin-dot" aria-hidden="true" />
      <span className="origin-code">{intel.countryCode ?? "--"}</span>
      <span className="origin-place">{country}</span>
      <span className="origin-ip">{intel.ip ? `IP ${intel.ip}` : "IP no disponible"}</span>
      <span className="origin-sep" aria-hidden="true">
        /
      </span>
      <span className="origin-device">
        {intel.deviceLabel} · {intel.os}
      </span>
    </span>
  )
}
