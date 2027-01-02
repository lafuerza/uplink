"use client"

import { useState } from "react"
import { Download, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { downloadLicensePdf } from "@/lib/license-pdf"
import type { GeneratedLicense } from "@/lib/license-types"

interface DownloadLicensePdfButtonProps {
  license: GeneratedLicense
}

export function DownloadLicensePdfButton({ license }: DownloadLicensePdfButtonProps) {
  const [isWorking, setIsWorking] = useState(false)
  const [hasError, setHasError] = useState(false)

  const handleDownload = async () => {
    setHasError(false)
    setIsWorking(true)
    try {
      await downloadLicensePdf(license)
    } catch (error) {
      console.error("[v0] No se pudo generar el PDF de la licencia:", error)
      setHasError(true)
    } finally {
      setIsWorking(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" onClick={handleDownload} disabled={isWorking}>
        {isWorking ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Download className="h-4 w-4" aria-hidden="true" />
        )}
        {isWorking ? "Generando PDF…" : "Descargar PDF"}
      </Button>
      {hasError && (
        <span role="status" className="text-xs text-destructive">
          No se pudo generar el PDF. Inténtalo de nuevo.
        </span>
      )}
    </div>
  )
}
