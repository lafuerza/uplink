export type FormFactor = "mobile" | "tablet" | "desktop" | "unknown"
export type DeviceClass = "pc" | "laptop" | "mobile" | "tablet" | "unknown"
export type IntelSource = "edge" | "lookup" | "none"

export interface ClientIntelPayload {
  ip: string | null
  ipVersion: 4 | 6 | null
  countryCode: string | null
  countryName: string | null
  region: string | null
  city: string | null
  source: IntelSource
  os: string
  browser: string
  formFactor: FormFactor
}

export interface ClientIntelView extends ClientIntelPayload {
  deviceClass: DeviceClass
  deviceLabel: string
}

export const DEVICE_LABELS: Record<DeviceClass, string> = {
  pc: "PC de escritorio",
  laptop: "Laptop",
  mobile: "Móvil",
  tablet: "Tablet",
  unknown: "Dispositivo",
}

let regionNames: Intl.DisplayNames | null | undefined

/** Nombre del país en español a partir del código ISO 3166-1 alfa-2. */
export function resolveCountryName(code: string | null | undefined): string | null {
  if (!code) return null
  const upper = code.trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(upper) || upper === "XX" || upper === "T1") return null

  try {
    regionNames ??= new Intl.DisplayNames(["es"], { type: "region" })
    const name = regionNames.of(upper)
    return name && name !== upper ? name : upper
  } catch {
    return upper
  }
}

export interface ParsedUserAgent {
  os: string
  browser: string
  formFactor: FormFactor
}

export function parseUserAgent(userAgent: string | null | undefined): ParsedUserAgent {
  const ua = userAgent ?? ""

  let os = "Desconocido"
  let formFactor: FormFactor = "unknown"

  if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && /Mobile/i.test(ua))) {
    const version = /OS (\d+)[_.](\d+)/.exec(ua)
    os = version ? `iPadOS ${version[1]}.${version[2]}` : "iPadOS"
    formFactor = "tablet"
  } else if (/iPhone|iPod/i.test(ua)) {
    const version = /OS (\d+)[_.](\d+)/.exec(ua)
    os = version ? `iOS ${version[1]}.${version[2]}` : "iOS"
    formFactor = "mobile"
  } else if (/Android/i.test(ua)) {
    os = "Android"
    formFactor = /Mobile/i.test(ua) ? "mobile" : "tablet"
  } else if (/CrOS/i.test(ua)) {
    os = "ChromeOS"
    formFactor = "desktop"
  } else if (/Windows NT/i.test(ua)) {
    os = "Windows"
    formFactor = "desktop"
  } else if (/Mac OS X|Macintosh/i.test(ua)) {
    os = "macOS"
    formFactor = "desktop"
  } else if (/Linux/i.test(ua)) {
    os = "Linux"
    formFactor = "desktop"
  }

  let browser = "Navegador"
  if (/Edg\//i.test(ua)) browser = "Edge"
  else if (/OPR\//i.test(ua)) browser = "Opera"
  else if (/SamsungBrowser\//i.test(ua)) browser = "Samsung Internet"
  else if (/Firefox\//i.test(ua)) browser = "Firefox"
  else if (/CriOS\//i.test(ua)) browser = "Chrome"
  else if (/Chrome\//i.test(ua)) browser = "Chrome"
  else if (/Safari\//i.test(ua) && /Version\//i.test(ua)) browser = "Safari"

  return { os, browser, formFactor }
}

export interface OsHints {
  platform?: string
  platformVersion?: string
}

/** Afina la versión del sistema operativo con las pistas del navegador (UA-CH). */
export function refineOsWithHints(baseOs: string, hints: OsHints): string {
  const platform = hints.platform?.trim()
  const version = hints.platformVersion?.trim()
  const major = version ? Number.parseInt(version, 10) : Number.NaN

  if (platform === "Windows") {
    if (Number.isFinite(major)) {
      // Windows 10 informa versiones 1-10; Windows 11 informa 13 o superior.
      if (major >= 13) return "Windows 11"
      if (major >= 1) return "Windows 10"
    }
    return "Windows"
  }
  if (platform === "Android") return Number.isFinite(major) ? `Android ${major}` : "Android"
  if (platform === "macOS") {
    const match = /^(\d+)(?:\.(\d+))?/.exec(version ?? "")
    if (match) return `macOS ${match[1]}${match[2] ? `.${match[2]}` : ""}`
    return "macOS"
  }
  if (platform === "Chrome OS" || platform === "ChromeOS") {
    return Number.isFinite(major) ? `ChromeOS ${major}` : "ChromeOS"
  }
  if (platform === "iOS") return Number.isFinite(major) ? `iOS ${major}` : baseOs
  if (platform === "Linux") return "Linux"

  return baseOs
}

export interface DeviceSignals {
  formFactor: FormFactor
  os: string
  mobileHint?: boolean
  maxTouchPoints: number
  screenWidth: number
  screenHeight: number
}

/**
 * Clasifica el equipo en PC de escritorio, laptop, móvil o tablet combinando el
 * factor de forma del navegador con la pantalla y el soporte táctil.
 */
export function resolveDeviceClass({
  formFactor,
  os,
  mobileHint,
  maxTouchPoints,
  screenWidth,
  screenHeight,
}: DeviceSignals): DeviceClass {
  if (mobileHint || formFactor === "mobile") return "mobile"
  if (formFactor === "tablet" || os === "iPadOS") return "tablet"

  const shortest = Math.min(screenWidth, screenHeight)
  const longest = Math.max(screenWidth, screenHeight)

  if (maxTouchPoints > 0) {
    if (shortest > 0 && shortest <= 600) return "mobile"
    if (shortest > 0 && shortest <= 820) return "tablet"
    return "laptop"
  }

  if (shortest > 0 && shortest < 1000) return "laptop"
  if (longest >= 1920) return "pc"
  return "laptop"
}
