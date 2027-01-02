"use client"

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import useSWR from "swr"
import {
  DEVICE_LABELS,
  refineOsWithHints,
  resolveDeviceClass,
  type ClientIntelPayload,
  type ClientIntelView,
  type DeviceClass,
} from "@/lib/client-intel"

interface IntelResponse {
  intel: ClientIntelPayload
}

interface HighEntropyValues {
  platform?: string
  platformVersion?: string
}

interface NavigatorUAData {
  platform?: string
  mobile?: boolean
  getHighEntropyValues?: (hints: string[]) => Promise<HighEntropyValues>
}

type NavigatorWithUAData = Navigator & { userAgentData?: NavigatorUAData }

const DEFAULT_INTEL: ClientIntelView = {
  ip: null,
  ipVersion: null,
  countryCode: null,
  countryName: null,
  region: null,
  city: null,
  source: "none",
  os: "Desconocido",
  browser: "Navegador",
  formFactor: "unknown",
  deviceClass: "unknown",
  deviceLabel: DEVICE_LABELS.unknown,
}

const ClientIntelContext = createContext<ClientIntelView>(DEFAULT_INTEL)

export function useClientIntel(): ClientIntelView {
  return useContext(ClientIntelContext)
}

async function fetchIntel(url: string): Promise<IntelResponse> {
  const response = await fetch(url, { headers: { accept: "application/json" } })
  if (!response.ok) throw new Error("No se pudo leer la telemetría de origen")
  return (await response.json()) as IntelResponse
}

function serverDeviceClass(payload: ClientIntelPayload): DeviceClass {
  if (payload.formFactor === "mobile") return "mobile"
  if (payload.formFactor === "tablet") return "tablet"
  return "unknown"
}

interface ClientOverrides {
  os: string
  deviceClass: DeviceClass
}

/**
 * Comparte en toda la aplicación el país, la IP, el tipo de dispositivo y el
 * sistema operativo del visitante. Parte de la detección del servidor (cabeceras
 * del borde) y la afina en el cliente con las pistas del navegador; SWR refresca
 * la señal al recuperar el foco y cada pocos minutos.
 */
export function ClientIntelProvider({
  serverIntel,
  children,
}: {
  serverIntel: ClientIntelPayload
  children: ReactNode
}) {
  const { data } = useSWR<IntelResponse>("/api/client-intel", fetchIntel, {
    fallbackData: { intel: serverIntel },
    revalidateOnMount: false,
    revalidateOnFocus: true,
    revalidateOnReconnect: true,
    refreshInterval: 300_000,
    dedupingInterval: 60_000,
    errorRetryCount: 2,
  })

  const [overrides, setOverrides] = useState<ClientOverrides | null>(null)

  useEffect(() => {
    let cancelled = false

    const apply = (hints?: HighEntropyValues) => {
      if (cancelled) return

      const uaData = (navigator as NavigatorWithUAData).userAgentData
      const platform = hints?.platform ?? uaData?.platform
      // iPadOS en modo escritorio se presenta como Mac con pantalla táctil.
      const isIpadDesktop = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1
      const baseOs = isIpadDesktop ? "iPadOS" : serverIntel.os
      const os = refineOsWithHints(baseOs, {
        platform: platform ?? (isIpadDesktop ? "iOS" : undefined),
        platformVersion: hints?.platformVersion,
      })

      const deviceClass = resolveDeviceClass({
        formFactor: isIpadDesktop ? "tablet" : serverIntel.formFactor,
        os,
        mobileHint: Boolean(uaData?.mobile),
        maxTouchPoints: navigator.maxTouchPoints || 0,
        screenWidth: window.screen?.width ?? window.innerWidth,
        screenHeight: window.screen?.height ?? window.innerHeight,
      })

      setOverrides({ os, deviceClass })
    }

    apply()

    const uaData = (navigator as NavigatorWithUAData).userAgentData
    uaData?.getHighEntropyValues?.(["platformVersion"])
      .then((values) => apply({ platform: values.platform ?? uaData.platform, platformVersion: values.platformVersion }))
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [serverIntel.os, serverIntel.formFactor])

  const value = useMemo<ClientIntelView>(() => {
    const payload = data?.intel ?? serverIntel
    const deviceClass = overrides?.deviceClass ?? serverDeviceClass(payload)
    return {
      ...payload,
      os: overrides?.os ?? payload.os,
      deviceClass,
      deviceLabel: DEVICE_LABELS[deviceClass],
    }
  }, [data, serverIntel, overrides])

  return <ClientIntelContext.Provider value={value}>{children}</ClientIntelContext.Provider>
}
