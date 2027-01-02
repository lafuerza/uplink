import type { jsPDF } from "jspdf"
import { MANIFESTO_MESSAGE } from "@/lib/manifesto"
import type { GeneratedLicense } from "@/lib/license-types"

type Rgb = [number, number, number]

const PAGE_WIDTH = 210
const PAGE_HEIGHT = 297
const MARGIN = 16
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2

const INK: Rgb = [13, 26, 20]
const PAPER: Rgb = [244, 249, 243]
const WHITE: Rgb = [255, 255, 255]
const GREEN: Rgb = [26, 118, 74]
const MINT: Rgb = [158, 240, 198]
const MUTED: Rgb = [92, 114, 101]
const LINE: Rgb = [205, 223, 211]
const GOLD: Rgb = [201, 162, 39]
const GOLD_INK: Rgb = [38, 28, 6]

// PNG: jsPDF 4.2.1 incrusta mal el JPEG (lo reduce a una fila de píxeles).
const LOGO_URL = "/brand/uplink-logo-pdf.png"

export interface BuildLicensePdfOptions {
  /** Fuerza el logotipo (data URL). Si se omite se carga /brand/uplink-logo.jpg; null lo omite. */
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

export async function buildLicensePdf(
  license: GeneratedLicense,
  options: BuildLicensePdfOptions = {}
): Promise<jsPDF> {
  const { jsPDF: JsPdf } = await import("jspdf")
  const doc = new JsPdf({ unit: "mm", format: "a4", compress: true })

  const isVip = license.kind === "vip"
  const isInfinite = license.isInfinite
  const logoDataUrl = options.logoDataUrl === undefined ? await loadLogoDataUrl() : options.logoDataUrl

  // Fondo de página
  doc.setFillColor(...PAPER)
  doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, "F")

  // Cabecera oscura con logotipo y marca
  doc.setFillColor(...INK)
  doc.rect(0, 0, PAGE_WIDTH, 49, "F")
  doc.setFillColor(...MINT)
  doc.rect(0, 49, PAGE_WIDTH, 1.1, "F")

  const logoSize = 20
  const logoX = MARGIN
  const logoY = 14
  doc.setFillColor(...WHITE)
  doc.roundedRect(logoX - 1.4, logoY - 1.4, logoSize + 2.8, logoSize + 2.8, 2.2, 2.2, "F")
  if (logoDataUrl) {
    const format = logoDataUrl.startsWith("data:image/png") ? "PNG" : "JPEG"
    doc.addImage(logoDataUrl, format, logoX, logoY, logoSize, logoSize)
  } else {
    doc.setFillColor(...GREEN)
    doc.roundedRect(logoX, logoY, logoSize, logoSize, 1.6, 1.6, "F")
    doc.setTextColor(...WHITE)
    doc.setFont("helvetica", "bold")
    doc.setFontSize(24)
    doc.text("U", logoX + logoSize / 2, logoY + 14.4, { align: "center" })
  }

  const brandX = logoX + logoSize + 6
  doc.setTextColor(...WHITE)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(19)
  doc.text("UPLINK_LICENSES", brandX, 23.2, { charSpace: 0.5 })
  doc.setTextColor(...MINT)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(7)
  doc.text("UPLINK_BITSELL POS · CERTIFICADO DE LICENCIA", brandX, 30, { charSpace: 0.6 })
  doc.setTextColor(...PAPER)
  doc.setFontSize(7.2)
  doc.text("Sistema oficial de licencias", brandX, 35.4, { charSpace: 0.2 })

  // Insignia de tipo de licencia
  const badgeW = 46
  const badgeH = 9.5
  const badgeX = PAGE_WIDTH - MARGIN - badgeW
  const badgeY = 19.4
  const badgeText = isVip
    ? isInfinite
      ? "VIP · TIEMPO INFINITO"
      : "LICENCIA VIP"
    : "LICENCIA ESTÁNDAR"
  if (isVip) {
    doc.setFillColor(...GOLD)
    doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 2, 2, "F")
    doc.setTextColor(...GOLD_INK)
  } else {
    doc.setDrawColor(...MINT)
    doc.setLineWidth(0.35)
    doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 2, 2, "S")
    doc.setTextColor(...MINT)
  }
  doc.setFont("helvetica", "bold")
  doc.setFontSize(7.4)
  doc.text(badgeText, badgeX + badgeW / 2, badgeY + 6.2, { align: "center", charSpace: 0.35 })

  // Sección de datos
  const drawSectionLabel = (text: string, y: number) => {
    doc.setFont("helvetica", "bold")
    doc.setFontSize(7.5)
    doc.setTextColor(...GREEN)
    doc.text(text, MARGIN, y, { charSpace: 1 })
  }
  const drawRowLabel = (text: string, x: number, y: number) => {
    doc.setFont("helvetica", "bold")
    doc.setFontSize(6.4)
    doc.setTextColor(...MUTED)
    doc.text(text, x, y, { charSpace: 0.7 })
  }
  const drawDivider = (y: number) => {
    doc.setDrawColor(...LINE)
    doc.setLineWidth(0.25)
    doc.line(MARGIN + 7, y, PAGE_WIDTH - MARGIN - 7, y)
  }

  drawSectionLabel("DATOS DE LA LICENCIA", 60)

  const cardY = 65
  const cardH = 80
  const padX = 7
  const colGap = 8
  const colW = (CONTENT_WIDTH - padX * 2 - colGap) / 2
  const col1 = MARGIN + padX
  const col2 = col1 + colW + colGap

  doc.setFillColor(...WHITE)
  doc.setDrawColor(...LINE)
  doc.setLineWidth(0.3)
  doc.roundedRect(MARGIN, cardY, CONTENT_WIDTH, cardH, 3, 3, "FD")

  // Propietario
  drawRowLabel("PROPIETARIO", col1, 72)
  doc.setFont("helvetica", "bold")
  doc.setTextColor(...INK)
  const ownerMaxW = CONTENT_WIDTH - padX * 2
  let ownerSize = 14
  doc.setFontSize(ownerSize)
  while (ownerSize > 10 && doc.getTextWidth(license.ownerName) > ownerMaxW) {
    ownerSize -= 0.5
    doc.setFontSize(ownerSize)
  }
  if (doc.getTextWidth(license.ownerName) <= ownerMaxW) {
    doc.text(license.ownerName, col1, 79.6)
  } else {
    const ownerLines = doc.splitTextToSize(license.ownerName, ownerMaxW) as string[]
    doc.setFontSize(10.5)
    ownerLines.slice(0, 2).forEach((line, index) => doc.text(line, col1, 78.8 + index * 4.8))
  }
  drawDivider(84.5)

  // ID de licencia
  drawRowLabel("ID DE LICENCIA", col1, 89.5)
  doc.setFont("courier", "bold")
  doc.setFontSize(11.5)
  doc.setTextColor(...INK)
  doc.text(license.licenseId, col1, 96)
  drawDivider(99.5)

  // Fechas
  drawRowLabel("FECHA DE ACTIVACIÓN", col1, 104.5)
  drawRowLabel("VENCIMIENTO", col2, 104.5)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(11.5)
  doc.setTextColor(...INK)
  doc.text(formatDate(license.activationDate), col1, 111.2)
  doc.text(isInfinite ? "Sin vencimiento" : formatDate(license.expirationDate), col2, 111.2)
  drawDivider(114.8)

  // Validez y tipo
  drawRowLabel("DÍAS DE VALIDEZ", col1, 119.8)
  drawRowLabel("TIPO DE LICENCIA", col2, 119.8)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(11.5)
  doc.setTextColor(...INK)
  doc.text(
    isInfinite ? "Tiempo infinito" : `${license.validityDays.toLocaleString("es-ES")} días`,
    col1,
    126.5
  )
  doc.text(isVip ? (isInfinite ? "VIP · tiempo infinito" : "VIP") : "Estándar", col2, 126.5)
  drawDivider(130.2)

  // Estado
  drawRowLabel("ESTADO", col1, 135.2)
  const statusOk = license.verification.isValid && !license.verification.isPending
  doc.setFillColor(...(statusOk ? GREEN : GOLD))
  doc.circle(col1 + 1.4, 139.4, 1.4, "F")
  doc.setFont("helvetica", "bold")
  doc.setFontSize(9.5)
  doc.setTextColor(...INK)
  const statusText = statusOk
    ? "Activa y verificada"
    : license.verification.isPending
      ? `Pendiente de activación · se activa el ${formatDate(license.activationDate)}`
      : "Requiere revisión"
  doc.text(statusText, col1 + 5, 140.4)

  // Clave de licencia
  let cursorY = 151
  drawSectionLabel("CLAVE DE LICENCIA", cursorY)
  cursorY += 4
  doc.setFont("courier", "normal")
  doc.setFontSize(8.2)
  const keyLines = doc.splitTextToSize(license.fullLicenseKey, CONTENT_WIDTH - 12) as string[]
  const keyBoxH = 11 + keyLines.length * 4.6
  doc.setFillColor(...INK)
  doc.roundedRect(MARGIN, cursorY, CONTENT_WIDTH, keyBoxH, 3, 3, "F")
  doc.setTextColor(...MINT)
  keyLines.forEach((line, index) => {
    doc.text(line, MARGIN + 6, cursorY + 7.6 + index * 4.6)
  })
  cursorY += keyBoxH + 5.4
  doc.setFont("helvetica", "normal")
  doc.setFontSize(7)
  doc.setTextColor(...MUTED)
  doc.text("Úsela en la activación manual del instalador UPLINK. Conserve este documento.", MARGIN, cursorY)

  // Manifiesto UPLINK
  cursorY += 6
  const maniY = cursorY
  const maniH = 40
  doc.setFillColor(...GREEN)
  doc.roundedRect(MARGIN, maniY, CONTENT_WIDTH, maniH, 3, 3, "F")
  doc.setFont("helvetica", "bold")
  doc.setFontSize(6.8)
  doc.setTextColor(...MINT)
  doc.text("MANIFIESTO UPLINK", PAGE_WIDTH / 2, maniY + 9.5, { align: "center", charSpace: 1.2 })
  doc.setFont("times", "italic")
  doc.setFontSize(16)
  doc.setTextColor(...WHITE)
  const quoteLines = doc.splitTextToSize(`“${MANIFESTO_MESSAGE}”`, CONTENT_WIDTH - 26) as string[]
  const quoteLineH = 7.6
  const quoteStartY = maniY + 14.5 + (maniH - 19.5 - quoteLines.length * quoteLineH) / 2 + 4.6
  quoteLines.forEach((line, index) => {
    doc.text(line, PAGE_WIDTH / 2, quoteStartY + index * quoteLineH, { align: "center" })
  })

  // Agradecimiento
  const thanksY = maniY + maniH + 12
  doc.setFont("helvetica", "bold")
  doc.setFontSize(6.8)
  doc.setTextColor(...MUTED)
  doc.text("GRACIAS POR USAR", PAGE_WIDTH / 2, thanksY, { align: "center", charSpace: 1.2 })
  doc.setFontSize(15)
  doc.setTextColor(...INK)
  doc.text("UPLINK_BITSELL POS", PAGE_WIDTH / 2, thanksY + 8.6, { align: "center", charSpace: 0.8 })
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8)
  doc.setTextColor(...MUTED)
  doc.text("Servicios de licencias, activación y soporte técnico", PAGE_WIDTH / 2, thanksY + 14.6, {
    align: "center",
  })

  // Pie de página
  doc.setDrawColor(...LINE)
  doc.setLineWidth(0.3)
  doc.line(MARGIN, 278, PAGE_WIDTH - MARGIN, 278)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(6.8)
  doc.setTextColor(...MUTED)
  doc.text(`Emitido el ${formatToday()} · UPLINK_LICENSES`, MARGIN, 283.6)
  doc.text(`ID de licencia: ${license.licenseId}`, PAGE_WIDTH - MARGIN, 283.6, { align: "right" })
  doc.text("Documento generado automáticamente por UPLINK_LICENSES para UPLINK_BITSELL POS.", PAGE_WIDTH / 2, 289, {
    align: "center",
  })

  return doc
}

export async function downloadLicensePdf(license: GeneratedLicense): Promise<void> {
  const doc = await buildLicensePdf(license)
  doc.save(`licencia-uplink-${sanitizeFileName(license.licenseId)}.pdf`)
}
