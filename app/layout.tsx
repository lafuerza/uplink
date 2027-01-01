import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { Share_Tech_Mono } from 'next/font/google'
import { ThemeProvider } from '@/components/theme-provider'
import { MatrixRain } from '@/components/matrix-rain'
import { BrandSpotlight } from '@/components/brand-spotlight'
import { LazyMusic } from '@/components/hacker/lazy-music'
import { BootSequence } from '@/components/hacker/boot-sequence'
import { BreachFx } from '@/components/hacker/breach-fx'
import { HudFrame } from '@/components/hacker/hud-frame'
import { ClientIntelProvider } from '@/components/intel/client-intel-provider'
import { OriginToast } from '@/components/intel/origin-toast'
import { resolveClientIntel } from '@/lib/client-intel-server'
import './globals.css'

const shareTechMono = Share_Tech_Mono({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-share-tech',
})

export const metadata: Metadata = {
  title: 'Sistema de Licencias UPLINK',
  description: 'Generador y validador de licencias compatible con UPLINK POS',
  generator: 'v0.app',
  applicationName: 'UPLINK Licencias',
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const serverIntel = await resolveClientIntel(await headers())

  return (
    <html lang="es" className={`bg-background ${shareTechMono.variable}`} suppressHydrationWarning>
      <body className="font-sans antialiased">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
          <ClientIntelProvider serverIntel={serverIntel}>
            <MatrixRain />
            <HudFrame />
            <div className="relative z-10">{children}</div>
            <OriginToast />
            <LazyMusic />
            <BrandSpotlight />
            <BreachFx />
            <BootSequence />
          </ClientIntelProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
