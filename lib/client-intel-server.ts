import {
  parseUserAgent,
  refineOsWithHints,
  resolveCountryName,
  type ClientIntelPayload,
  type FormFactor,
  type IntelSource,
} from "@/lib/client-intel"

const IPV4_PATTERN = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/
const IPV6_PATTERN = /^[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,7}$/i
const COUNTRY_PATTERN = /^[A-Za-z]{2}$/

export interface NormalizedIp {
  ip: string
  version: 4 | 6
  isPublic: boolean
}

function isPrivateIpv4(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number)
  if (a === 10 || a === 127 || a === 0) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 169 && b === 254) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  return false
}

function isPrivateIpv6(ip: string): boolean {
  if (ip === "::1" || ip === "::") return true
  if (/^f[cd]/.test(ip)) return true
  if (/^fe[89ab]/.test(ip)) return true
  return false
}

/** Normaliza y valida una IP procedente de cabeceras de proxy o del cliente. */
export function normalizeIp(raw: string | null | undefined): NormalizedIp | null {
  if (!raw) return null
  let value = raw.trim()
  if (!value) return null
  if (value.includes(",")) value = value.split(",")[0].trim()
  value = value.replace(/^for=/i, "").replace(/^"|"$/g, "")

  if (value.startsWith("[")) {
    const end = value.indexOf("]")
    if (end > 0) value = value.slice(1, end)
  } else if (value.includes(":") && value.split(":").length === 2) {
    const [host] = value.split(":")
    if (IPV4_PATTERN.test(host)) value = host
  }

  value = value.replace(/^::ffff:/i, "")
  const zoneIndex = value.indexOf("%")
  if (zoneIndex > 0) value = value.slice(0, zoneIndex)

  if (IPV4_PATTERN.test(value)) return { ip: value, version: 4, isPublic: !isPrivateIpv4(value) }
  if (IPV6_PATTERN.test(value)) {
    const lower = value.toLowerCase()
    return { ip: lower, version: 6, isPublic: !isPrivateIpv6(lower) }
  }
  return null
}

function readIp(headers: Headers): NormalizedIp | null {
  const candidates = [
    headers.get("x-real-ip"),
    headers.get("x-forwarded-for"),
    headers.get("x-vercel-forwarded-for"),
    headers.get("cf-connecting-ip"),
  ]
  for (const candidate of candidates) {
    const parsed = normalizeIp(candidate)
    if (parsed) return parsed
  }
  return null
}

function cleanText(value: string | null | undefined, maxLength = 80): string | null {
  if (!value) return null
  const trimmed = value.trim()
  if (!trimmed) return null
  return trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed
}

function readDecodedText(raw: string | null, maxLength = 80): string | null {
  if (!raw) return null
  try {
    return cleanText(decodeURIComponent(raw), maxLength)
  } catch {
    return cleanText(raw, maxLength)
  }
}

function resolveBrowserFromHints(ua: string | null): string | null {
  if (!ua) return null
  if (/Google Chrome/i.test(ua)) return "Chrome"
  if (/Microsoft Edge/i.test(ua)) return "Edge"
  if (/Opera/i.test(ua)) return "Opera"
  if (/Brave/i.test(ua)) return "Brave"
  if (/Chromium/i.test(ua)) return "Chromium"
  return null
}

interface GeoLookup {
  countryCode: string | null
  countryName: string | null
  region: string | null
  city: string | null
}

async function lookupGeo(ip: string): Promise<GeoLookup | null> {
  try {
    const response = await fetch(
      `https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country,country_code,region,city`,
      {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(2500),
        next: { revalidate: 1800 },
      }
    )
    if (!response.ok) return null

    const data = (await response.json()) as {
      success?: boolean
      country?: string
      country_code?: string
      region?: string
      city?: string
    }
    if (!data || data.success === false) return null

    const code = typeof data.country_code === "string" && COUNTRY_PATTERN.test(data.country_code)
      ? data.country_code.toUpperCase()
      : null
    if (!code) return null

    return {
      countryCode: code,
      countryName: resolveCountryName(code) ?? cleanText(data.country, 80),
      region: cleanText(data.region, 80),
      city: cleanText(data.city, 80),
    }
  } catch {
    return null
  }
}

/**
 * Resuelve país, IP, sistema operativo y tipo de dispositivo a partir de las
 * cabeceras de la petición. Usa los datos de borde de Vercel cuando existen y
 * recurre a una consulta geográfica por IP como respaldo.
 */
export async function resolveClientIntel(headerList: Headers): Promise<ClientIntelPayload> {
  const userAgent = headerList.get("user-agent")
  const parsedUa = parseUserAgent(userAgent)
  const ipInfo = readIp(headerList)
  const platform = cleanText(headerList.get("sec-ch-ua-platform")?.replace(/"/g, ""), 32) ?? undefined
  const mobileHint = headerList.get("sec-ch-ua-mobile") === "?1"
  const browserHint = resolveBrowserFromHints(headerList.get("sec-ch-ua"))

  const rawCountry = cleanText(headerList.get("x-vercel-ip-country"), 2)
  let countryCode =
    rawCountry && COUNTRY_PATTERN.test(rawCountry) && rawCountry.toUpperCase() !== "XX"
      ? rawCountry.toUpperCase()
      : null

  let countryName = resolveCountryName(countryCode)
  let region = cleanText(headerList.get("x-vercel-ip-country-region"), 80)
  let city = readDecodedText(headerList.get("x-vercel-ip-city"), 80)
  let source: IntelSource = countryCode ? "edge" : "none"

  if (!countryCode && ipInfo?.isPublic) {
    const geo = await lookupGeo(ipInfo.ip)
    if (geo) {
      countryCode = geo.countryCode
      countryName = geo.countryName
      region = geo.region
      city = geo.city
      source = "lookup"
    }
  }

  const os = refineOsWithHints(parsedUa.os, { platform })
  const formFactor: FormFactor = mobileHint ? "mobile" : parsedUa.formFactor

  return {
    ip: ipInfo?.ip ?? null,
    ipVersion: ipInfo?.version ?? null,
    countryCode,
    countryName,
    region,
    city,
    source,
    os,
    browser: browserHint ?? parsedUa.browser,
    formFactor,
  }
}
