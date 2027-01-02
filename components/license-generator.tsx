import { Fingerprint, LogOut, ShieldAlert } from "lucide-react"
import { logoutAction } from "@/lib/access-actions"
import { BrandMark } from "@/components/brand-mark"
import { ConsoleBackdrop } from "@/components/hacker/console-backdrop"
import { HudTicker } from "@/components/hacker/hud-ticker"
import { WantedDossier } from "@/components/hacker/wanted-dossier"
import { Button } from "@/components/ui/button"
import { LicenseFormatCard } from "@/components/license/license-format-card"
import { LicenseSectionTabs } from "@/components/license/license-section-tabs"
import { OriginLine } from "@/components/intel/origin-line"

interface LicenseGeneratorProps {
  initialSection?: string
}

export default function LicenseGenerator({ initialSection }: LicenseGeneratorProps) {
  return (
    <div className="relative isolate min-h-screen bg-console">
      <ConsoleBackdrop />
      <div className="relative z-10">
      <header className="sticky top-0 z-10 border-b border-border/70 surface-glass header-scan">
        <HudTicker />
        <div className="mx-auto max-w-5xl px-4 pb-4 pt-4 md:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <span className="brand-target">
                <BrandMark className="h-12 w-12 md:h-14 md:w-14" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl md:text-2xl">
                    <span className="glitch elite-word" data-text="UPLINK_LICENSES" aria-hidden="true">
                      UPLINK_LICENSES
                      <span className="elite-rule" />
                    </span>
                    <span className="cursor-blink" aria-hidden="true" />
                    <span className="sr-only">UPLINK_LICENSES</span>
                  </h1>
                  <span className="wanted-chip">
                    <ShieldAlert className="size-3.5" aria-hidden="true" />
                    Most wanted
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                  <span className="text-primary">root@uplink</span>:~$ genera y valida licencias UPLINK POS
                </p>
                <div className="mt-1">
                  <OriginLine />
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="clearance-chip">
                <Fingerprint className="size-3.5" aria-hidden="true" />
                Nivel 0 · Root
              </span>
              <form action={logoutAction}>
                <Button type="submit" variant="outline" size="sm">
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Salir
                </Button>
              </form>
            </div>
          </div>
          <WantedDossier />
        </div>
      </header>

      <main className="animate-fade-up mx-auto max-w-5xl space-y-6 px-4 py-6 md:px-8 md:py-8">
        <LicenseSectionTabs initialSection={initialSection} />

        <LicenseFormatCard />
      </main>
      </div>
    </div>
  )
}
