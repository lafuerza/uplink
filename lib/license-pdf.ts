import type { jsPDF } from "jspdf"
import { MANIFESTO_PARTS } from "@/lib/manifesto"
import type { GeneratedLicense } from "@/lib/license-types"

type Rgb = [number, number, number]

const PAGE_WIDTH = 210
const PAGE_HEIGHT = 297
const MARGIN = 20
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
const RIGHT = PAGE_WIDTH - MARGIN

// Paleta hacker élite: verde neón sobre obsidiana (misma familia cromática de la app).
const BG: Rgb = [7, 12, 9]
const PANEL: Rgb = [13, 23, 18]
const NEON: Rgb = [92, 255, 150]
const PALE: Rgb = [224, 255, 236]
const MUTED: Rgb = [104, 150, 124]
const GRID: Rgb = [13, 24, 18]
const EDGE: Rgb = [32, 60, 44]
const GLOW: Rgb = [24, 78, 49]
const REDACT: Rgb = [40, 78, 57]
const CHIP: Rgb = [21, 46, 33]

const FONT_FAMILY = "JetBrainsMono"
const FALLBACK_FAMILY = "courier"
const FONT_REGULAR_URL = "/fonts/JetBrainsMono-Regular.ttf"
const FONT_BOLD_URL = "/fonts/JetBrainsMono-Bold.ttf"

// PNG: jsPDF 4.2.1 incrusta mal el JPEG (lo reduce a una fila de píxeles).
const LOGO_URL = "/brand/uplink-logo-pdf.png"

export interface BuildLicensePdfOptions {
  /** Fuerza el logotipo (data URL). Si se omite se carga /brand/uplink-logo-pdf.png; null lo omite. */
  logoDataUrl?: string | null
}

function formatDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : isoDate
}

function formatToday(): string {
  const today = new Date()
  const day = String(today.getDate()).padStart(2, "0")
  const month = String(today.getMonth() + 1).padStart(2, "0")
  return `${day}/${month}/${today.getFullYear()}`
}

export function sanitizeFileName(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "licencia"
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  const chunkSize = 0x8000
  let binary = ""
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize))
  }
  return btoa(binary)
}

async function loadFontBase64(url: string): Promise<string | null> {
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    return arrayBufferToBase64(await response.arrayBuffer())
  } catch {
    return null
  }
}

async function registerMonoFonts(doc: jsPDF): Promise<boolean> {
  const [regular, bold] = await Promise.all([
    loadFontBase64(FONT_REGULAR_URL),
    loadFontBase64(FONT_BOLD_URL),
  ])
  if (!regular || !bold) return false
  doc.addFileToVFS("JetBrainsMono-Regular.ttf", regular)
  doc.addFont("JetBrainsMono-Regular.ttf", FONT_FAMILY, "normal")
  doc.addFileToVFS("JetBrainsMono-Bold.ttf", bold)
  doc.addFont("JetBrainsMono-Bold.ttf", FONT_FAMILY, "bold")
  return true
}

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const response = await fetch(LOGO_URL)
    if (!response.ok) return null
    const blob = await response.blob()
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

interface TextSegment {
  text: string
  color: Rgb
  glow?: boolean
}

export async function buildLicensePdf(
  license: GeneratedLicense,
  options: BuildLicensePdfOptions = {}
): Promise<jsPDF> {
  const { jsPDF: JsPdf } = await import("jspdf")
  const doc = new JsPdf({ unit: "mm", format: "a4", compress: true })

  const [fontsLoaded, logoDataUrl] = await Promise.all([
    registerMonoFonts(doc),
    options.logoDataUrl === undefined ? loadLogoDataUrl() : Promise.resolve(options.logoDataUrl),
  ])
  const mono = fontsLoaded ? FONT_FAMILY : FALLBACK_FAMILY

  const isVip = license.kind === "vip"
  const isInfinite = license.isInfinite
  const statusOk = license.verification.isValid && !license.verification.isPending

  const setType = (style: "normal" | "bold", size: number, color: Rgb) => {
    doc.setFont(mono, style)
    doc.setFontSize(size)
    doc.setTextColor(...color)
  }

  const drawCornerBrackets = (x: number, y: number, w: number, h: number, len: number, color: Rgb, lw: number) => {
    doc.setDrawColor(...color)
    doc.setLineWidth(lw)
    doc.line(x, y, x + len, y)
    doc.line(x, y, x, y + len)
    doc.line(x + w - len, y, x + w, y)
    doc.line(x + w, y, x + w, y + len)
    doc.line(x, y + h - len, x, y + h)
    doc.line(x, y + h, x + len, y + h)
    doc.line(x + w - len, y + h, x + w, y + h)
    doc.line(x + w, y + h - len, x + w, y + h)
  }

  const drawSectionTitle = (index: string, title: string, y: number) => {
    setType("bold", 7.2, NEON)
    doc.text(`[${index}]`, MARGIN, y, { charSpace: 0.4 })
    const indexWidth = doc.getTextWidth(`[${index}]`) + 0.4 * 4 + 2.6
    setType("bold", 7.2, PALE)
    doc.text(title, MARGIN + indexWidth, y, { charSpace: 1 })
    const titleWidth = doc.getTextWidth(title) + 1 * title.length
    const lineStart = MARGIN + indexWidth + titleWidth + 4
    doc.setDrawColor(...EDGE)
    doc.setLineWidth(0.25)
    doc.line(lineStart, y - 2.3, RIGHT, y - 2.3)
  }

  const drawCenteredSegments = (segments: TextSegment[], cx: number, y: number, size: number) => {
    doc.setFont(mono, "bold")
    doc.setFontSize(size)
    const widths = segments.map((segment) => doc.getTextWidth(segment.text))
    const total = widths.reduce((sum, width) => sum + width, 0)
    let x = cx - total / 2

    doc.setTextColor(...GLOW)
    const glowOffsets: [number, number][] = [
      [-0.28, 0],
      [0.28, 0],
      [0, -0.28],
      [0, 0.28],
    ]
    segments.forEach((segment, index) => {
      if (!segment.glow) return
      glowOffsets.forEach(([dx, dy]) => doc.text(segment.text, x + dx, y + dy))
    })

    segments.forEach((segment, index) => {
      doc.setTextColor(...segment.color)
      doc.text(segment.text, x, y)
      x += widths[index]
    })
  }

  // ── Fondo: obsidiana con rejilla técnica tenue ──────────────────────────────
  doc.setFillColor(...BG)
  doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, "F")
  doc.setDrawColor(...GRID)
  doc.setLineWidth(0.12)
  for (let x = 10; x < PAGE_WIDTH; x += 10) doc.line(x, 0, x, PAGE_HEIGHT)
  for (let y = 10; y < PAGE_HEIGHT; y += 10) doc.line(0, y, PAGE_WIDTH, y)

  // Marco HUD exterior
  doc.setDrawColor(...EDGE)
  doc.setLineWidth(0.3)
  doc.rect(8, 8, PAGE_WIDTH - 16, PAGE_HEIGHT - 16)
  drawCornerBrackets(8, 8, PAGE_WIDTH - 16, PAGE_HEIGHT - 16, 6.5, NEON, 0.9)

  // ── Barra superior de estado ────────────────────────────────────────────────
  setType("bold", 5.6, MUTED)
  doc.text("// UPLINK_LICENSES :: NODO SEGURO", MARGIN, 15.8, { charSpace: 0.5 })
  doc.text("CERTIFICADO OFICIAL // A4", RIGHT, 15.8, { align: "right", charSpace: 0.5 })
  doc.setDrawColor(...EDGE)
  doc.setLineWidth(0.25)
  doc.line(MARGIN, 19.3, RIGHT, 19.3)

  // ── Cabecera: logotipo + marca + insignia ───────────────────────────────────
  const logoX = MARGIN
  const logoY = 24
  const logoSize = 23
  doc.setDrawColor(...NEON)
  doc.setLineWidth(0.45)
  doc.rect(logoX - 1.3, logoY - 1.3, logoSize + 2.6, logoSize + 2.6, "S")
  if (logoDataUrl) {
    const format = logoDataUrl.startsWith("data:image/png") ? "PNG" : "JPEG"
    doc.addImage(logoDataUrl, format, logoX, logoY, logoSize, logoSize)
  } else {
    doc.setFillColor(...PANEL)
    doc.rect(logoX, logoY, logoSize, logoSize, "F")
    setType("bold", 26, NEON)
    doc.text("U", logoX + logoSize / 2, logoY + 16.4, { align: "center" })
  }

  const brandX = logoX + logoSize + 7
  setType("bold", 20, NEON)
  doc.text("UPLINK_LICENSES", brandX, 35, { charSpace: 0.4 })
  setType("bold", 6.4, PALE)
  doc.text("UPLINK_BITSELL POS // CERTIFICADO DE LICENCIA", brandX, 42, { charSpace: 0.15 })
  setType("normal", 6, MUTED)
  doc.text("Sistema oficial de licencias · verificación en el equipo", brandX, 47.5, { charSpace: 0.1 })

  const badgeW = 52
  const badgeH = 11
  const badgeX = RIGHT - badgeW
  const badgeY = 24.5
  const badgeText = isVip
    ? isInfinite
      ? "VIP · TIEMPO INFINITO"
      : "LICENCIA VIP"
    : "LICENCIA ESTÁNDAR"
  if (isVip) {
    doc.setFillColor(...NEON)
    doc.rect(badgeX, badgeY, badgeW, badgeH, "F")
    doc.setTextColor(...BG)
  } else {
    doc.setDrawColor(...NEON)
    doc.setLineWidth(0.45)
    doc.rect(badgeX, badgeY, badgeW, badgeH, "S")
    doc.setTextColor(...NEON)
  }
  doc.setFont(mono, "bold")
  doc.setFontSize(7)
  doc.text(badgeText, badgeX + badgeW / 2, badgeY + 6.7, { align: "center", charSpace: 0.3 })

  // Regla de cabecera: tramo neón + tramo tenue
  doc.setDrawColor(...NEON)
  doc.setLineWidth(0.9)
  doc.line(MARGIN, 55, MARGIN + 40, 55)
  doc.setDrawColor(...EDGE)
  doc.setLineWidth(0.3)
  doc.line(MARGIN + 40, 55, RIGHT, 55)

  // ── 01 · Datos de la licencia ───────────────────────────────────────────────
  drawSectionTitle("01", "DATOS DE LA LICENCIA", 65)

  const cardY = 69.5
  const cardH = 76.5
  const padX = 7
  const col1 = MARGIN + padX
  const midX = MARGIN + CONTENT_WIDTH / 2
  const col2 = midX + padX

  doc.setFillColor(...PANEL)
  doc.setDrawColor(...EDGE)
  doc.setLineWidth(0.35)
  doc.rect(MARGIN, cardY, CONTENT_WIDTH, cardH, "FD")
  drawCornerBrackets(MARGIN, cardY, CONTENT_WIDTH, cardH, 3.2, NEON, 0.55)

  // Etiqueta tipo chip: marco neón, filo sólido y texto neón para que cada enunciado destaque.
  const drawRowLabel = (text: string, x: number, y: number) => {
    const size = 7
    const spacing = 0.7
    doc.setFont(mono, "bold")
    doc.setFontSize(size)
    const textWidth = doc.getTextWidth(text) + spacing * (text.length - 1)
    const chipH = 5.2
    const chipY = y - 3.9
    const chipX = x - 2.3
    const chipW = textWidth + 3.4
    doc.setFillColor(...CHIP)
    doc.setDrawColor(...NEON)
    doc.setLineWidth(0.4)
    doc.rect(chipX, chipY, chipW, chipH, "FD")
    doc.setFillColor(...NEON)
    doc.rect(chipX, chipY, 0.9, chipH, "F")
    doc.setTextColor(...NEON)
    doc.text(text, x, y, { charSpace: spacing })
  }
  const drawDivider = (y: number) => {
    doc.setDrawColor(...EDGE)
    doc.setLineWidth(0.25)
    doc.line(col1, y, RIGHT - padX, y)
  }

  // Propietario
  drawRowLabel("PROPIETARIO", col1, 78)
  const ownerMaxW = CONTENT_WIDTH - padX * 2
  let ownerSize = 15
  doc.setFont(mono, "bold")
  doc.setFontSize(ownerSize)
  while (ownerSize > 10 && doc.getTextWidth(license.ownerName) > ownerMaxW) {
    ownerSize -= 0.5
    doc.setFontSize(ownerSize)
  }
  doc.setTextColor(...PALE)
  if (doc.getTextWidth(license.ownerName) <= ownerMaxW) {
    doc.text(license.ownerName, col1, 87)
  } else {
    const ownerLines = doc.splitTextToSize(license.ownerName, ownerMaxW) as string[]
    doc.setFontSize(10.5)
    ownerLines.slice(0, 2).forEach((line, index) => doc.text(line, col1, 85.6 + index * 4.8))
  }
  drawDivider(91.5)
  doc.setDrawColor(...EDGE)
  doc.setLineWidth(0.25)
  doc.line(midX, 95, midX, cardY + cardH - 5)

  // ID de licencia + estado
  drawRowLabel("ID DE LICENCIA", col1, 97.4)
  setType("bold", 11, PALE)
  doc.text(license.licenseId, col1, 104.4)

  drawRowLabel("ESTADO", col2, 97.4)
  const dotY = 103.2
  if (statusOk) {
    doc.setFillColor(...NEON)
    doc.circle(col2 + 1.3, dotY, 1.3, "F")
  } else {
    doc.setDrawColor(...PALE)
    doc.setLineWidth(0.4)
    doc.circle(col2 + 1.3, dotY, 1.2, "S")
  }
  setType("bold", 9, statusOk ? NEON : PALE)
  doc.text(
    statusOk
      ? "Activa y verificada"
      : license.verification.isPending
        ? "Pendiente de activación"
        : "Requiere revisión",
    col2 + 4.8,
    104.4
  )
  if (license.verification.isPending) {
    setType("normal", 6.2, MUTED)
    doc.text(`se activa el ${formatDate(license.activationDate)}`, col2 + 4.8, 108)
  }
  drawDivider(111)

  // Fechas
  drawRowLabel("FECHA DE ACTIVACIÓN", col1, 116.9)
  drawRowLabel("VENCIMIENTO", col2, 116.9)
  setType("bold", 11, PALE)
  doc.text(formatDate(license.activationDate), col1, 124)
  doc.text(isInfinite ? "Sin vencimiento" : formatDate(license.expirationDate), col2, 124)
  drawDivider(128)

  // Validez y tipo
  drawRowLabel("DÍAS DE VALIDEZ", col1, 133.9)
  drawRowLabel("TIPO DE LICENCIA", col2, 133.9)
  setType("bold", 11, PALE)
  doc.text(
    isInfinite ? "Tiempo infinito" : `${license.validityDays.toLocaleString("es-ES")} días`,
    col1,
    141
  )
  doc.text(isVip ? (isInfinite ? "VIP · tiempo infinito" : "VIP") : "Estándar", col2, 141)

  // ── 02 · Clave de licencia (contenido oculto) ───────────────────────────────
  drawSectionTitle("02", "CLAVE DE LICENCIA", 156)

  const vaultY = 160.5
  const vaultH = 18.5
  doc.setFillColor(...PANEL)
  doc.setDrawColor(...EDGE)
  doc.setLineWidth(0.35)
  doc.rect(MARGIN, vaultY, CONTENT_WIDTH, vaultH, "FD")

  // Barra de redacción: bloques que sustituyen los datos de la clave
  const blockW = 4.4
  const blockGap = 1.3
  const blockH = 6
  const blockY = vaultY + (vaultH - blockH) / 2
  doc.setFillColor(...REDACT)
  for (let index = 0; index < 13; index += 1) {
    doc.rect(col1 + index * (blockW + blockGap), blockY, blockW, blockH, "F")
  }

  const vaultTextX = col1 + 13 * (blockW + blockGap) + 4
  setType("bold", 8, NEON)
  doc.text("[ CLAVE OCULTA ]", vaultTextX, vaultY + 8, { charSpace: 0.4 })
  setType("normal", 5.8, MUTED)
  doc.text("datos no impresos en este certificado", vaultTextX, vaultY + 13.6)

  // ── 03 · Manifiesto UPLINK (pieza central) ──────────────────────────────────
  const heroX = MARGIN
  const heroY = 186.5
  const heroW = CONTENT_WIDTH
  const heroH = 64

  doc.setFillColor(...PANEL)
  doc.setDrawColor(...NEON)
  doc.setLineWidth(0.5)
  doc.rect(heroX, heroY, heroW, heroH, "FD")
  drawCornerBrackets(heroX, heroY, heroW, heroH, 5, PALE, 0.9)
  doc.setDrawColor(...EDGE)
  doc.setLineWidth(0.25)
  doc.setLineDashPattern([1.2, 1.2], 0)
  doc.rect(heroX + 2.4, heroY + 2.4, heroW - 4.8, heroH - 4.8, "S")
  doc.setLineDashPattern([], 0)

  setType("bold", 7, NEON)
  doc.text("[ MANIFIESTO UPLINK ]", heroX + 7, heroY + 9.5, { charSpace: 0.9 })
  setType("normal", 5.8, MUTED)
  doc.text("// CÓDIGO DEL OPERADOR", heroX + heroW - 7, heroY + 9.5, {
    align: "right",
    charSpace: 0.5,
  })
  doc.setDrawColor(...EDGE)
  doc.setLineWidth(0.25)
  doc.line(heroX + 7, heroY + 12.5, heroX + heroW - 7, heroY + 12.5)

  const heroCx = PAGE_WIDTH / 2
  // Línea 1: «MÁS IMPORTANTE QUE QUIÉN SOY» (el «ES» abre la línea 2)
  doc.setFont(mono, "bold")
  doc.setFontSize(18)
  const lineOne = MANIFESTO_PARTS.head.trimEnd().replace(/ ES$/, "")
  const lineOneWidth = doc.getTextWidth(lineOne)
  const lineOneX = heroCx - lineOneWidth / 2
  doc.setTextColor(...GLOW)
  doc.text(lineOne, lineOneX - 0.25, heroY + 24.25)
  doc.text(lineOne, lineOneX + 0.25, heroY + 24.25)
  doc.setTextColor(...PALE)
  doc.text(lineOne, lineOneX, heroY + 24)

  // Línea 2: «CÓMO» y «PORQUÉ» en neón con halo
  drawCenteredSegments(
    [
      { text: "ES ", color: PALE },
      { text: MANIFESTO_PARTS.keyOne, color: NEON, glow: true },
      { text: MANIFESTO_PARTS.mid, color: PALE },
      { text: MANIFESTO_PARTS.keyTwo, color: NEON, glow: true },
    ],
    heroCx,
    heroY + 37.5,
    24
  )

  // Línea 3: cierre + subrayado neón
  doc.setFont(mono, "bold")
  doc.setFontSize(24)
  const lineThree = MANIFESTO_PARTS.tail.trim()
  const lineThreeWidth = doc.getTextWidth(lineThree)
  const lineThreeX = heroCx - lineThreeWidth / 2
  doc.setTextColor(...GLOW)
  doc.text(lineThree, lineThreeX - 0.3, heroY + 50.3)
  doc.text(lineThree, lineThreeX + 0.3, heroY + 50.3)
  doc.setTextColor(...PALE)
  doc.text(lineThree, lineThreeX, heroY + 50)
  doc.setFillColor(...NEON)
  doc.rect(heroCx - 13, heroY + 52.6, 26, 0.8, "F")

  // Firma hexadecimal del nombre UPLINK
  setType("normal", 5.4, MUTED)
  doc.text("// 55 50 4C 49 4E 4B", heroCx, heroY + 58.6, {
    align: "center",
    charSpace: 0.9,
  })

  // ── Agradecimiento ──────────────────────────────────────────────────────────
  const thanksY = 258.5
  setType("bold", 6, MUTED)
  doc.text("GRACIAS POR USAR", PAGE_WIDTH / 2, thanksY, { align: "center", charSpace: 1.4 })
  doc.setDrawColor(...EDGE)
  doc.setLineWidth(0.3)
  doc.line(46, thanksY - 2, 84, thanksY - 2)
  doc.line(126, thanksY - 2, 164, thanksY - 2)
  setType("bold", 15, PALE)
  doc.text("UPLINK_BITSELL POS", PAGE_WIDTH / 2, thanksY + 9, { align: "center", charSpace: 0.9 })
  setType("normal", 6.8, MUTED)
  doc.text(
    "Servicios de licencias, activación y soporte técnico",
    PAGE_WIDTH / 2,
    thanksY + 15,
    { align: "center" }
  )

  // ── Pie de página ───────────────────────────────────────────────────────────
  doc.setDrawColor(...NEON)
  doc.setLineWidth(0.8)
  doc.line(MARGIN, 278.3, MARGIN + 22, 278.3)
  doc.setDrawColor(...EDGE)
  doc.setLineWidth(0.3)
  doc.line(MARGIN + 22, 278.3, RIGHT, 278.3)
  setType("normal", 5.8, MUTED)
  doc.text(`Emitido el ${formatToday()} · UPLINK_LICENSES`, MARGIN, 283)
  doc.text(`ID de licencia: ${license.licenseId}`, RIGHT, 283, { align: "right" })
  doc.text(
    "Documento generado automáticamente por UPLINK_LICENSES para UPLINK_BITSELL POS.",
    PAGE_WIDTH / 2,
    287.2,
    { align: "center" }
  )

  return doc
}

export async function downloadLicensePdf(license: GeneratedLicense): Promise<void> {
  const doc = await buildLicensePdf(license)
  doc.save(`licencia-uplink-${sanitizeFileName(license.licenseId)}.pdf`)
}
