'use client'

import dynamic from 'next/dynamic'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { CheckCircle2, Crown, Database, Key, Loader2, Lock, type LucideIcon } from 'lucide-react'
import { GenerateLicenseForm } from '@/components/license/generate-license-form'

const sectionLoader = () => (
  <div
    role="status"
    className="flex items-center gap-3 rounded-xl border border-border/70 bg-card/60 px-4 py-6 text-sm text-muted-foreground"
  >
    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
    Cargando sección...
  </div>
)

const GenerateVipLicenseForm = dynamic(
  () => import('@/components/license/generate-vip-license-form').then((module) => module.GenerateVipLicenseForm),
  { loading: sectionLoader }
)
const ValidateLicenseForm = dynamic(
  () => import('@/components/license/validate-license-form').then((module) => module.ValidateLicenseForm),
  { loading: sectionLoader }
)
const ValidateExistingLicenseForm = dynamic(
  () =>
    import('@/components/license/validate-existing-license-form').then(
      (module) => module.ValidateExistingLicenseForm
    ),
  { loading: sectionLoader }
)
const MasterPasswordHashForm = dynamic(
  () => import('@/components/license/master-password-form').then((module) => module.MasterPasswordHashForm),
  { loading: sectionLoader }
)

type SectionId = 'generate' | 'vip' | 'validate' | 'existing' | 'master'

interface Section {
  id: SectionId
  label: string
  hint: string
  icon: LucideIcon
  vip: boolean
}

const SECTIONS: readonly Section[] = [
  {
    id: 'generate',
    label: 'Generar licencia existente',
    hint: 'Clave estándar',
    icon: Key,
    vip: false,
  },
  {
    id: 'vip',
    label: 'Generar licencia VIP',
    hint: 'Acceso total',
    icon: Crown,
    vip: true,
  },
  {
    id: 'validate',
    label: 'Validar licencia',
    hint: 'Verificar clave',
    icon: CheckCircle2,
    vip: false,
  },
  {
    id: 'existing',
    label: 'Validar existente',
    hint: 'Datos lic_info',
    icon: Database,
    vip: false,
  },
  {
    id: 'master',
    label: 'MASTER_PASSWORD_HASH',
    hint: 'Hash bcrypt',
    icon: Lock,
    vip: false,
  },
]

const SECTION_PANELS: Record<SectionId, () => ReactNode> = {
  generate: () => <GenerateLicenseForm />,
  vip: () => <GenerateVipLicenseForm />,
  validate: () => <ValidateLicenseForm />,
  existing: () => <ValidateExistingLicenseForm />,
  master: () => <MasterPasswordHashForm />,
}

const SECTION_PREFETCH: Partial<Record<SectionId, () => void>> = {
  vip: () => void import('@/components/license/generate-vip-license-form'),
  validate: () => void import('@/components/license/validate-license-form'),
  existing: () => void import('@/components/license/validate-existing-license-form'),
  master: () => void import('@/components/license/master-password-form'),
}

const SECTION_IDS: readonly string[] = SECTIONS.map((section) => section.id)
const DEFAULT_SECTION_ID: SectionId = 'generate'
const STORAGE_KEY = 'uplink.license.section'
const SECTION_COOKIE_NAME = 'uplink_section'
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
const TAB_ID_PREFIX = 'license-tab'
const PANEL_ID_PREFIX = 'license-panel'

function isSectionId(value: string): value is SectionId {
  return SECTION_IDS.includes(value)
}

function readHashSection(): SectionId | null {
  const hash = window.location.hash.replace(/^#\/?/, '')
  return isSectionId(hash) ? hash : null
}

function readStoredSection(): SectionId | null {
  try {
    const stored = window.sessionStorage.getItem(STORAGE_KEY)
    return stored && isSectionId(stored) ? stored : null
  } catch {
    return null
  }
}

interface LicenseSectionTabsProps {
  initialSection?: string
}

export function LicenseSectionTabs({ initialSection }: LicenseSectionTabsProps) {
  const resolvedInitial: SectionId =
    initialSection && isSectionId(initialSection) ? initialSection : DEFAULT_SECTION_ID
  const [activeId, setActiveId] = useState<SectionId>(resolvedInitial)
  const [mountedIds, setMountedIds] = useState<SectionId[]>([resolvedInitial])
  const [hasOverflow, setHasOverflow] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<Partial<Record<SectionId, HTMLButtonElement | null>>>({})

  const scrollTabIntoView = useCallback(
    (id: SectionId, options: { onlyIfHidden: boolean; smooth: boolean }) => {
      const list = listRef.current
      const tab = tabRefs.current[id]
      if (!list || !tab) return

      const maxScroll = list.scrollHeight - list.clientHeight
      if (maxScroll <= 1) return

      const top = tab.offsetTop
      const bottom = top + tab.offsetHeight
      if (options.onlyIfHidden) {
        const visibleTop = list.scrollTop
        if (top >= visibleTop - 4 && bottom <= visibleTop + list.clientHeight + 4) return
      }

      const centered = top - (list.clientHeight - tab.offsetHeight) / 2
      const target = Math.min(Math.max(centered, 0), maxScroll)
      if (Math.abs(list.scrollTop - target) < 2) return

      const smooth = options.smooth && !window.matchMedia(REDUCED_MOTION_QUERY).matches
      list.scrollTo({ top: target, behavior: smooth ? 'smooth' : 'auto' })
    },
    []
  )

  const syncLayout = useCallback(() => {
    const list = listRef.current
    const tab = tabRefs.current[activeId]
    if (!list || !tab) return

    list.style.setProperty('--tab-x', `${tab.offsetLeft}px`)
    list.style.setProperty('--tab-y', `${tab.offsetTop}px`)
    list.style.setProperty('--tab-w', `${tab.offsetWidth}px`)
    list.style.setProperty('--tab-h', `${tab.offsetHeight}px`)
    list.dataset.ready = 'true'
    setHasOverflow(list.scrollHeight > list.clientHeight + 1)
    // Al cambiar entre móvil y escritorio la pestaña activa puede quedar fuera de vista.
    scrollTabIntoView(activeId, { onlyIfHidden: true, smooth: false })
  }, [activeId, scrollTabIntoView])

  // Restaura la última sección después de hidratar: el HTML del servidor y el
  // primer render del cliente siempre coinciden, así que no hay desajustes SSR.
  useEffect(() => {
    const fromUrl = readHashSection()
    const restored = fromUrl ?? readStoredSection()
    if (restored && restored !== resolvedInitial) setActiveId(restored)

    const handleHashChange = () => {
      const fromHash = readHashSection()
      if (fromHash) setActiveId(fromHash)
    }

    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
    // Solo debe ejecutarse al montar: la sección inicial ya llegó desde el servidor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    setMountedIds((current) => (current.includes(activeId) ? current : [...current, activeId]))
  }, [activeId])

  const activate = useCallback((id: SectionId) => {
    setActiveId(id)
    try {
      window.sessionStorage.setItem(STORAGE_KEY, id)
    } catch {
      // sessionStorage puede estar bloqueado; la cookie y el hash de la URL siguen recordando la sección.
    }
    const secure = window.location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `${SECTION_COOKIE_NAME}=${id}; path=/; max-age=31536000; SameSite=Lax${secure}`
    const url = new URL(window.location.href)
    if (url.hash !== `#${id}`) {
      url.hash = id
      window.history.replaceState(window.history.state, '', url)
    }
  }, [])

  useEffect(() => {
    syncLayout()

    const list = listRef.current
    if (!list) return

    const observer = new ResizeObserver(syncLayout)
    observer.observe(list)
    Object.values(tabRefs.current).forEach((tab) => {
      if (tab) observer.observe(tab)
    })

    let cancelled = false
    document.fonts?.ready
      .then(() => {
        if (!cancelled) syncLayout()
      })
      .catch(() => {})

    return () => {
      cancelled = true
      observer.disconnect()
    }
  }, [syncLayout])

  useEffect(() => {
    scrollTabIntoView(activeId, { onlyIfHidden: false, smooth: true })
  }, [activeId, scrollTabIntoView])

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const lastIndex = SECTIONS.length - 1
    let nextIndex: number | null = null

    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      nextIndex = index === lastIndex ? 0 : index + 1
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      nextIndex = index === 0 ? lastIndex : index - 1
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = lastIndex
    }

    if (nextIndex !== null) {
      event.preventDefault()
      const nextId = SECTIONS[nextIndex].id
      activate(nextId)
      tabRefs.current[nextId]?.focus()
      return
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      activate(SECTIONS[index].id)
    }
  }

  const activeSection = SECTIONS.find((section) => section.id === activeId) ?? SECTIONS[0]

  return (
    <div className="license-nav">
      <div className="license-nav-head">
        <span className="license-nav-heading">Secciones</span>
        <span className="license-nav-count">
          {SECTIONS.length} opciones{hasOverflow ? ' · desliza para ver todas' : ''}
        </span>
      </div>

      <div
        ref={listRef}
        role="tablist"
        aria-label="Secciones de licencias"
        aria-orientation="vertical"
        className="license-nav-scroll"
        data-overflow={hasOverflow ? 'true' : 'false'}
      >
        <span
          className="license-nav-indicator"
          aria-hidden="true"
          data-tone={activeSection.vip ? 'vip' : 'neon'}
        >
          <span className="license-nav-indicator-vip" />
        </span>

        {SECTIONS.map((section, index) => {
          const isActive = section.id === activeId
          const Icon = section.icon

          return (
            <button
              key={section.id}
              ref={(node) => {
                tabRefs.current[section.id] = node
              }}
              type="button"
              role="tab"
              id={`${TAB_ID_PREFIX}-${section.id}`}
              aria-selected={isActive}
              aria-controls={`${PANEL_ID_PREFIX}-${section.id}`}
              tabIndex={isActive ? 0 : -1}
              data-state={isActive ? 'active' : 'inactive'}
              data-variant={section.vip ? 'vip' : 'default'}
              data-section={section.id}
              className="license-nav-tab"
              onClick={() => activate(section.id)}
              onPointerEnter={() => SECTION_PREFETCH[section.id]?.()}
              onFocus={() => SECTION_PREFETCH[section.id]?.()}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              <span className="license-nav-icon" aria-hidden="true">
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="license-nav-copy">
                <span className="license-nav-label">{section.label}</span>
                <span className="license-nav-meta" aria-hidden="true">
                  <span className="license-nav-hint">{section.hint}</span>
                  {section.vip ? <span className="license-nav-vip-badge">VIP</span> : null}
                </span>
              </span>
              <span className="license-nav-check" aria-hidden="true">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </button>
          )
        })}
      </div>

      {SECTIONS.map((section) => {
        const isActive = section.id === activeId
        const isMounted = mountedIds.includes(section.id)

        return (
          <div
            key={section.id}
            role="tabpanel"
            id={`${PANEL_ID_PREFIX}-${section.id}`}
            aria-labelledby={`${TAB_ID_PREFIX}-${section.id}`}
            hidden={!isActive}
            className={isActive ? 'tab-enter mt-6' : 'mt-6'}
          >
            {isMounted ? SECTION_PANELS[section.id]() : null}
          </div>
        )
      })}
    </div>
  )
}
