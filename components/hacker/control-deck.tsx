"use client"

import {
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  FileAudio,
  Moon,
  Music2,
  Palette,
  Pause,
  Play,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
  Volume2,
  X,
  type LucideIcon,
} from "lucide-react"
import { useTheme } from "next-themes"
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type CSSProperties,
  type ReactNode,
} from "react"
import { clearLocalTrack, loadLocalTrack, saveLocalTrack } from "@/lib/audio-store"
import {
  DEFAULT_TRACK_ID,
  SYNTH_TRACKS,
  createHackerMusicEngine,
  isSynthTrackId,
  type HackerMusicEngine,
  type SynthTrackId,
} from "@/lib/hacker-audio"

const PLAY_KEY = "uplink-hacker-music"
const TRACK_KEY = "uplink-hacker-music-track"
const TRACK_MIGRATION_KEY = "uplink-hacker-music-default-v2"
const PREVIOUS_DEFAULT_TRACK: Selection = "protocolo-oscuro"
const VOLUME_KEY = "uplink-hacker-music-volume"
const HIDDEN_KEY = "uplink-deck-hidden"
const LOCAL_ID = "local"
const MAX_AUDIO_BYTES = 40 * 1024 * 1024

type Selection = SynthTrackId | typeof LOCAL_ID
type GroupId = "entorno" | "musica" | "descargas"

interface LocalTrack {
  name: string
  type: string
  url: string
  blob: Blob
}

function isAudioFile(file: File) {
  if (file.type.startsWith("audio/")) return true
  return /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|webm)$/i.test(file.name)
}

const subscribeToNothing = () => () => {}

function Equalizer() {
  return (
    <span className="deck-eq" aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
      <span />
    </span>
  )
}

interface DeckGroupProps {
  id: GroupId
  index: string
  title: string
  summary: string
  icon: LucideIcon
  open: boolean
  onToggle: (id: GroupId) => void
  children: ReactNode
}

function DeckGroup({ id, index, title, summary, icon: Icon, open, onToggle, children }: DeckGroupProps) {
  return (
    <section className="deck-group" data-open={open ? "true" : "false"}>
      <button
        type="button"
        className="deck-group-toggle"
        onClick={() => onToggle(id)}
        aria-expanded={open}
        aria-controls={`deck-group-${id}`}
      >
        <span className="deck-group-index" aria-hidden="true">
          {index}
        </span>
        <span className="deck-group-copy">
          <span className="deck-group-title">
            <Icon className="size-4" aria-hidden="true" />
            {title}
          </span>
          <span className="deck-group-summary">{summary}</span>
        </span>
        <ChevronDown className="deck-group-chevron size-4" aria-hidden="true" />
      </button>
      <div id={`deck-group-${id}`} className="deck-group-body" hidden={!open}>
        {children}
      </div>
    </section>
  )
}

/**
 * Centro de control de la consola: todas las opciones de entorno (fondo blanco/oscuro),
 * música de fondo (pista, volumen y audio local) y descargas en un único panel plegable.
 * Se puede ocultar por completo dejando un asa mínima para volver a mostrarlo.
 * Dos temas originales sintetizados en vivo con Web Audio (bajo, arpegio, percusión y pad)
 * con copia offline en public/audio; el audio local se recuerda en IndexedDB.
 * El navegador bloquea el audio sin un gesto previo, así que la preferencia guardada
 * se reanuda con el primer clic o tecla.
 */
export function ControlDeck() {
  const { resolvedTheme, setTheme } = useTheme()
  const themeMounted = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  )
  const isDark = themeMounted && resolvedTheme === "dark"

  const [hydrated, setHydrated] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [collapsed, setCollapsed] = useState<Partial<Record<GroupId, boolean>>>({})
  const [selection, setSelection] = useState<Selection>(DEFAULT_TRACK_ID)
  const [localTrack, setLocalTrack] = useState<LocalTrack | null>(null)
  const [playing, setPlaying] = useState(false)
  const [volume, setVolume] = useState(0.7)
  const [notice, setNotice] = useState<string | null>(null)
  const [downloadPulse, setDownloadPulse] = useState(false)

  const engineRef = useRef<HackerMusicEngine | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const deckRef = useRef<HTMLElement | null>(null)
  const launcherRef = useRef<HTMLButtonElement | null>(null)
  const revealRef = useRef<HTMLButtonElement | null>(null)
  const downloadTimerRef = useRef<number | null>(null)
  const selectionRef = useRef<Selection>(DEFAULT_TRACK_ID)
  const localRef = useRef<LocalTrack | null>(null)
  const volumeRef = useRef(0.7)
  const playingRef = useRef(false)

  useEffect(() => {
    selectionRef.current = selection
  }, [selection])

  useEffect(() => {
    localRef.current = localTrack
  }, [localTrack])

  useEffect(() => {
    volumeRef.current = volume
  }, [volume])

  const stopAudioElement = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }
  }, [])

  const stopPlayback = useCallback(() => {
    engineRef.current?.stop()
    stopAudioElement()
  }, [stopAudioElement])

  const playCurrent = useCallback(async (): Promise<boolean> => {
    const current = selectionRef.current
    try {
      if (current === LOCAL_ID) {
        const local = localRef.current
        if (!local) {
          setNotice("Carga un archivo de audio local para reproducirlo.")
          return false
        }
        engineRef.current?.stop()
        let audio = audioRef.current
        if (!audio || audio.dataset.track !== `local:${local.url}`) {
          audio?.pause()
          audio = new Audio(local.url)
          audio.loop = true
          audio.volume = volumeRef.current
          audio.dataset.track = `local:${local.url}`
          audioRef.current = audio
        }
        await audio.play()
        return true
      }

      stopAudioElement()
      const track = SYNTH_TRACKS.find((item) => item.id === current)
      if (!track) return false

      const playFile = async (file: string) => {
        engineRef.current?.stop()
        let audio = audioRef.current
        if (!audio || audio.dataset.track !== `file:${file}`) {
          audio?.pause()
          audio = new Audio(file)
          audio.loop = true
          audio.volume = volumeRef.current
          audio.dataset.track = `file:${file}`
          audioRef.current = audio
        }
        await audio.play()
      }

      // Pistas servidas desde su propio MP3 (la banda sonora incluida en public/audio).
      if (track.fileOnly) {
        await playFile(track.file)
        return true
      }

      let engine = engineRef.current
      if (!engine) {
        engine = createHackerMusicEngine(volumeRef.current)
        engineRef.current = engine
      }
      try {
        await engine.start(current)
        return true
      } catch {
        // Sin Web Audio: se usa la copia offline incluida en public/audio.
        await playFile(track.file)
        return true
      }
    } catch {
      setNotice("No se pudo reproducir el audio en este navegador.")
      return false
    }
  }, [stopAudioElement])

  const togglePlayback = useCallback(async () => {
    setNotice(null)
    if (playingRef.current) {
      playingRef.current = false
      setPlaying(false)
      stopPlayback()
      return
    }
    playingRef.current = true
    setPlaying(true)
    const started = await playCurrent()
    if (!started) {
      playingRef.current = false
      setPlaying(false)
    }
  }, [playCurrent, stopPlayback])

  // Preferencias guardadas y audio local persistente.
  useEffect(() => {
    let cancelled = false
    const load = async () => {
      let storedTrack: Selection = DEFAULT_TRACK_ID
      let storedVolume = 0.7
      let storedHidden = false
      try {
        const rawTrack = window.localStorage.getItem(TRACK_KEY)
        if (rawTrack === LOCAL_ID) storedTrack = LOCAL_ID
        else if (isSynthTrackId(rawTrack)) storedTrack = rawTrack
        // Quien conserve la antigua pista predeterminada pasa una sola vez a la nueva.
        const migrated = window.localStorage.getItem(TRACK_MIGRATION_KEY) === "1"
        if (!migrated && (rawTrack === null || rawTrack === PREVIOUS_DEFAULT_TRACK)) {
          storedTrack = DEFAULT_TRACK_ID
          window.localStorage.setItem(TRACK_KEY, DEFAULT_TRACK_ID)
        }
        if (!migrated) window.localStorage.setItem(TRACK_MIGRATION_KEY, "1")
        const rawVolume = window.localStorage.getItem(VOLUME_KEY)
        if (rawVolume !== null) {
          const parsedVolume = Number(rawVolume)
          if (Number.isFinite(parsedVolume)) storedVolume = Math.min(1, Math.max(0, parsedVolume))
        }
        storedHidden = window.localStorage.getItem(HIDDEN_KEY) === "1"
      } catch {
        // Sin almacenamiento disponible: solo aplica a esta visita.
      }
      if (cancelled) return
      setHidden(storedHidden)
      volumeRef.current = storedVolume
      setVolume(storedVolume)
      engineRef.current?.setVolume(storedVolume)
      if (audioRef.current) audioRef.current.volume = storedVolume

      let local: LocalTrack | null = null
      try {
        const saved = await loadLocalTrack()
        if (saved) {
          local = {
            name: saved.name,
            type: saved.type,
            url: URL.createObjectURL(saved.blob),
            blob: saved.blob,
          }
        }
      } catch {
        // IndexedDB no disponible o bloqueado: se sigue sin audio local recordado.
      }
      if (cancelled) {
        if (local) URL.revokeObjectURL(local.url)
        return
      }
      if (local) {
        localRef.current = local
        setLocalTrack(local)
      }
      const nextSelection: Selection =
        storedTrack === LOCAL_ID ? (local ? LOCAL_ID : DEFAULT_TRACK_ID) : storedTrack
      selectionRef.current = nextSelection
      setSelection(nextSelection)
      setHydrated(true)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  // Reanudar música con el primer gesto si estaba activada en una visita anterior.
  useEffect(() => {
    if (!hydrated) return
    let stored = false
    try {
      stored = window.localStorage.getItem(PLAY_KEY) === "1"
    } catch {
      stored = false
    }
    if (!stored) return

    const resume = () => {
      window.removeEventListener("pointerdown", resume)
      window.removeEventListener("keydown", resume)
      if (playingRef.current) return
      playingRef.current = true
      setPlaying(true)
      void playCurrent().then((started) => {
        if (!started) {
          playingRef.current = false
          setPlaying(false)
        }
      })
    }
    window.addEventListener("pointerdown", resume)
    window.addEventListener("keydown", resume)
    return () => {
      window.removeEventListener("pointerdown", resume)
      window.removeEventListener("keydown", resume)
    }
  }, [hydrated, playCurrent])

  // Persistir preferencias de reproducción y visibilidad del panel.
  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(TRACK_KEY, selection)
      window.localStorage.setItem(VOLUME_KEY, String(volume))
      window.localStorage.setItem(PLAY_KEY, playing ? "1" : "0")
      window.localStorage.setItem(HIDDEN_KEY, hidden ? "1" : "0")
    } catch {
      // Sin almacenamiento disponible.
    }
  }, [hydrated, selection, volume, playing, hidden])

  const closeDeck = useCallback(() => {
    setPanelOpen(false)
  }, [])

  const hideDeck = useCallback(() => {
    setPanelOpen(false)
    setHidden(true)
    window.setTimeout(() => revealRef.current?.focus({ preventScroll: true }), 0)
  }, [])

  const showDeck = useCallback(() => {
    setHidden(false)
    window.setTimeout(() => launcherRef.current?.focus({ preventScroll: true }), 0)
  }, [])

  // Panel abierto: foco en el panel, Escape cierra y clic fuera pliega las opciones.
  useEffect(() => {
    if (!panelOpen) return
    deckRef.current?.focus({ preventScroll: true })
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPanelOpen(false)
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (deckRef.current?.contains(target)) return
      if (launcherRef.current?.contains(target)) return
      setPanelOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    document.addEventListener("pointerdown", onPointerDown)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      document.removeEventListener("pointerdown", onPointerDown)
      const launcher = launcherRef.current
      if (launcher?.isConnected) launcher.focus({ preventScroll: true })
    }
  }, [panelOpen])

  useEffect(() => {
    return () => {
      engineRef.current?.stop()
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }
      if (localRef.current) URL.revokeObjectURL(localRef.current.url)
    }
  }, [])

  const toggleGroup = useCallback((id: GroupId) => {
    setCollapsed((current) => ({ ...current, [id]: !current[id] }))
  }, [])

  const handleSelect = useCallback(
    async (value: string) => {
      const next: Selection =
        value === LOCAL_ID ? LOCAL_ID : isSynthTrackId(value) ? value : DEFAULT_TRACK_ID
      if (next === selectionRef.current) return
      selectionRef.current = next
      setSelection(next)
      setNotice(null)
      if (!playingRef.current) return
      stopPlayback()
      const started = await playCurrent()
      if (!started) {
        playingRef.current = false
        setPlaying(false)
      }
    },
    [playCurrent, stopPlayback],
  )

  const handleVolume = useCallback((value: number) => {
    const next = Math.min(1, Math.max(0, value))
    volumeRef.current = next
    setVolume(next)
    engineRef.current?.setVolume(next)
    if (audioRef.current) audioRef.current.volume = next
  }, [])

  const handleFile = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      event.target.value = ""
      if (!file) return
      if (!isAudioFile(file)) {
        setNotice("Elige un archivo de audio válido (mp3, wav, ogg, m4a, flac…).")
        return
      }
      if (file.size > MAX_AUDIO_BYTES) {
        setNotice("El archivo supera 40 MB. Elige un audio más ligero.")
        return
      }

      if (localRef.current) URL.revokeObjectURL(localRef.current.url)
      const next: LocalTrack = {
        name: file.name,
        type: file.type || "audio/*",
        url: URL.createObjectURL(file),
        blob: file,
      }
      localRef.current = next
      selectionRef.current = LOCAL_ID
      setLocalTrack(next)
      setSelection(LOCAL_ID)
      setNotice(null)

      try {
        await saveLocalTrack(file, file.name, next.type)
      } catch {
        setNotice("Se reproduce ahora, pero el navegador no permitió recordarlo para la próxima visita.")
      }

      stopPlayback()
      playingRef.current = true
      setPlaying(true)
      const started = await playCurrent()
      if (!started) {
        playingRef.current = false
        setPlaying(false)
      }
    },
    [playCurrent, stopPlayback],
  )

  const handleRemoveLocal = useCallback(async () => {
    if (!localRef.current) return
    if (selectionRef.current === LOCAL_ID) {
      stopPlayback()
      playingRef.current = false
      setPlaying(false)
      selectionRef.current = DEFAULT_TRACK_ID
      setSelection(DEFAULT_TRACK_ID)
    }
    URL.revokeObjectURL(localRef.current.url)
    localRef.current = null
    setLocalTrack(null)
    setNotice(null)
    try {
      await clearLocalTrack()
    } catch {
      // El audio local se quitó de esta sesión aunque no se haya podido borrar de IndexedDB.
    }
  }, [stopPlayback])

  const handleDownloadPulse = useCallback(() => {
    setDownloadPulse(true)
    if (downloadTimerRef.current) window.clearTimeout(downloadTimerRef.current)
    downloadTimerRef.current = window.setTimeout(() => setDownloadPulse(false), 1500)
  }, [])

  useEffect(() => {
    return () => {
      if (downloadTimerRef.current) window.clearTimeout(downloadTimerRef.current)
    }
  }, [])

  const activeTrack =
    selection === LOCAL_ID ? null : SYNTH_TRACKS.find((item) => item.id === selection) ?? SYNTH_TRACKS[0]
  const activeTitle =
    selection === LOCAL_ID ? (localTrack?.name ?? "Archivo local") : (activeTrack?.title ?? "Sin pista")
  const downloadHref = selection === LOCAL_ID ? localTrack?.url : activeTrack?.file
  const downloadName = selection === LOCAL_ID ? localTrack?.name : activeTrack?.fileName
  const downloadMeta =
    selection === LOCAL_ID
      ? `Archivo local · ${localTrack?.name ?? "audio"}`
      : `${activeTrack?.title ?? "Música de fondo"} · MP3 sin conexión`
  const playLabel = playing ? "Pausar música de fondo" : "Reproducir música de fondo"
  const volumePercent = Math.round(volume * 100)
  const themeSummary = !themeMounted ? "Detectando…" : isDark ? "Fondo oscuro · terminal neón" : "Fondo blanco · alto contraste"
  const musicSummary = playing ? `Sonando · ${activeTitle}` : "En pausa · elige pista y volumen"
  const downloadSummary = selection === LOCAL_ID ? "Archivo local cargado" : `${activeTrack?.title ?? "Pista"} · MP3`

  return (
    <>
      {hidden ? (
        <button
          ref={revealRef}
          type="button"
          className="deck-reveal"
          onClick={showDeck}
          aria-label="Mostrar opciones de la consola"
          title="Mostrar opciones de la consola"
        >
          <span className="deck-reveal-dot" data-live={playing ? "true" : undefined} aria-hidden="true" />
          <Eye className="size-4" aria-hidden="true" />
          <span className="deck-reveal-label">Mostrar opciones</span>
        </button>
      ) : (
        <>
          {panelOpen && (
            <section
              id="control-deck"
              ref={deckRef}
              className="control-deck"
              role="dialog"
              aria-label="Centro de control: fondo, música y descargas"
              tabIndex={-1}
            >
              <span className="deck-frame" aria-hidden="true" />

              <header className="deck-head">
                <div className="deck-head-copy">
                  <p className="deck-kicker">// Consola de operador</p>
                  <h2 className="deck-heading">Centro de control</h2>
                </div>
                <div className="deck-head-actions">
                  <span className="deck-status" data-live={playing ? "true" : undefined}>
                    <span className="deck-status-dot" aria-hidden="true" />
                    {playing ? "Sonando" : "En espera"}
                  </span>
                  <button
                    type="button"
                    className="deck-icon-btn"
                    onClick={hideDeck}
                    aria-label="Ocultar todas las opciones de la consola"
                    title="Ocultar todas las opciones"
                  >
                    <EyeOff className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="deck-icon-btn"
                    onClick={closeDeck}
                    aria-label="Cerrar centro de control"
                    title="Cerrar"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </header>

              <div className="deck-body">
                <DeckGroup
                  id="entorno"
                  index="01"
                  title="Entorno"
                  summary={themeSummary}
                  icon={Palette}
                  open={!collapsed.entorno}
                  onToggle={toggleGroup}
                >
                  <div className="deck-choice-row" role="group" aria-label="Cambiar el fondo de la consola">
                    <button
                      type="button"
                      className="deck-choice"
                      data-active={themeMounted && isDark ? "true" : undefined}
                      aria-pressed={themeMounted ? isDark : undefined}
                      onClick={() => setTheme("dark")}
                    >
                      <span className="deck-choice-swatch deck-choice-swatch-dark" aria-hidden="true">
                        <Moon className="size-4" />
                      </span>
                      <span className="deck-choice-copy">
                        <span className="deck-choice-title">Fondo oscuro</span>
                        <span className="deck-choice-hint">Terminal neón</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="deck-choice"
                      data-active={themeMounted && !isDark ? "true" : undefined}
                      aria-pressed={themeMounted ? !isDark : undefined}
                      onClick={() => setTheme("light")}
                    >
                      <span className="deck-choice-swatch deck-choice-swatch-light" aria-hidden="true">
                        <Sun className="size-4" />
                      </span>
                      <span className="deck-choice-copy">
                        <span className="deck-choice-title">Fondo blanco</span>
                        <span className="deck-choice-hint">Alto contraste</span>
                      </span>
                    </button>
                  </div>
                </DeckGroup>

                <DeckGroup
                  id="musica"
                  index="02"
                  title="Música de fondo"
                  summary={musicSummary}
                  icon={Music2}
                  open={!collapsed.musica}
                  onToggle={toggleGroup}
                >
                  <div className="deck-play-row">
                    <button
                      type="button"
                      className="deck-play"
                      onClick={() => void togglePlayback()}
                      aria-pressed={playing}
                      aria-label={playLabel}
                    >
                      <span className="deck-play-icon" aria-hidden="true">
                        {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
                      </span>
                      {playing ? "Pausar música" : "Reproducir música"}
                    </button>
                    <span className="deck-play-eq" data-live={playing ? "true" : undefined} aria-hidden="true">
                      <Equalizer />
                    </span>
                  </div>

                  <div className="deck-track-list" role="group" aria-label="Elegir pista de música de fondo">
                    {SYNTH_TRACKS.map((track) => {
                      const active = selection === track.id
                      return (
                        <div key={track.id} className="deck-track" data-active={active ? "true" : undefined}>
                          <button
                            type="button"
                            className="deck-track-select"
                            aria-pressed={active}
                            onClick={() => void handleSelect(track.id)}
                          >
                            <span className="deck-track-glyph" aria-hidden="true">
                              {active && playing ? <Equalizer /> : <Music2 className="size-4" />}
                            </span>
                            <span className="deck-track-copy">
                              <span className="deck-track-title">{track.title}</span>
                              <span className="deck-track-meta">{track.description}</span>
                            </span>
                          </button>
                          <a
                            className="deck-track-download"
                            href={track.file}
                            download={track.fileName}
                            aria-label={`Descargar audio: ${track.title} (MP3)`}
                            title={`Descargar audio: ${track.title} (MP3)`}
                            onClick={handleDownloadPulse}
                          >
                            <Download className="size-4" aria-hidden="true" />
                          </a>
                        </div>
                      )
                    })}

                    {localTrack && (
                      <div
                        className="deck-track deck-track-local"
                        data-active={selection === LOCAL_ID ? "true" : undefined}
                      >
                        <button
                          type="button"
                          className="deck-track-select"
                          aria-pressed={selection === LOCAL_ID}
                          onClick={() => void handleSelect(LOCAL_ID)}
                        >
                          <span className="deck-track-glyph" aria-hidden="true">
                            {selection === LOCAL_ID && playing ? (
                              <Equalizer />
                            ) : (
                              <FileAudio className="size-4" />
                            )}
                          </span>
                          <span className="deck-track-copy">
                            <span className="deck-track-title">{localTrack.name}</span>
                            <span className="deck-track-meta">Archivo local · sin conexión</span>
                          </span>
                        </button>
                        <a
                          className="deck-track-download"
                          href={localTrack.url}
                          download={localTrack.name}
                          aria-label={`Descargar audio local: ${localTrack.name}`}
                          title={`Descargar audio local: ${localTrack.name}`}
                          onClick={handleDownloadPulse}
                        >
                          <Download className="size-4" aria-hidden="true" />
                        </a>
                      </div>
                    )}
                  </div>

                  {localTrack && (
                    <button
                      type="button"
                      className="deck-link-btn"
                      onClick={() => void handleRemoveLocal()}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      Quitar audio local
                    </button>
                  )}

                  <div className="deck-field">
                    <div className="deck-label-row">
                      <label htmlFor="deck-volume" className="deck-label">
                        <Volume2 className="size-3.5" aria-hidden="true" />
                        Volumen
                      </label>
                      <span className="deck-value tabular-nums">{volumePercent}%</span>
                    </div>
                    <input
                      id="deck-volume"
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={volumePercent}
                      onChange={(event) => handleVolume(Number(event.target.value) / 100)}
                      className="deck-range"
                      style={{ "--deck-fill": `${volumePercent}%` } as CSSProperties}
                      aria-valuetext={`${volumePercent} por ciento`}
                    />
                  </div>

                  <label htmlFor="deck-upload" className="deck-upload">
                    <span className="deck-upload-icon" aria-hidden="true">
                      <Upload className="size-4" />
                    </span>
                    <span className="deck-upload-copy">
                      <span className="deck-upload-title">Cargar audio local</span>
                      <span className="deck-upload-hint">MP3, WAV, OGG, M4A o FLAC · hasta 40 MB</span>
                    </span>
                  </label>
                  <input
                    id="deck-upload"
                    type="file"
                    accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.opus"
                    className="sr-only"
                    onChange={(event) => void handleFile(event)}
                  />
                </DeckGroup>

                <DeckGroup
                  id="descargas"
                  index="03"
                  title="Descargas"
                  summary={downloadSummary}
                  icon={Download}
                  open={!collapsed.descargas}
                  onToggle={toggleGroup}
                >
                  {downloadHref && downloadName ? (
                    <a
                      href={downloadHref}
                      download={downloadName}
                      className="deck-download"
                      data-active={downloadPulse ? "true" : undefined}
                      onClick={handleDownloadPulse}
                      aria-label={`Descargar pista activa: ${downloadName}`}
                    >
                      <span className="deck-download-icon" aria-hidden="true">
                        <Download className="size-4" />
                      </span>
                      <span className="deck-download-copy">
                        <span className="deck-download-title">Descargar pista activa</span>
                        <span className="deck-download-meta">{downloadMeta}</span>
                      </span>
                      <span className="deck-download-ext" aria-hidden="true">
                        {downloadName.split(".").pop()?.toUpperCase() ?? "AUDIO"}
                      </span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="deck-download"
                      onClick={() => setNotice("Carga un archivo de audio local para descargarlo.")}
                    >
                      <span className="deck-download-icon" aria-hidden="true">
                        <Download className="size-4" />
                      </span>
                      <span className="deck-download-copy">
                        <span className="deck-download-title">Descargar pista activa</span>
                        <span className="deck-download-meta">Carga un audio local para descargarlo</span>
                      </span>
                    </button>
                  )}

                  <p className="deck-hint">
                    Cada pista incluida tiene su propio botón de descarga en la lista de música. Las pistas se
                    guardan como MP3 y funcionan sin conexión.
                  </p>
                </DeckGroup>

                {notice && (
                  <p role="status" className="deck-notice">
                    {notice}
                  </p>
                )}
              </div>

              <footer className="deck-foot">
                <span className="deck-foot-dot" data-live={playing ? "true" : undefined} aria-hidden="true" />
                <span className="deck-foot-active">Pista activa: {activeTitle}</span>
                <span className="deck-foot-sep" aria-hidden="true">
                  /
                </span>
                <span>100% offline</span>
              </footer>
            </section>
          )}

          <button
            ref={launcherRef}
            type="button"
            className="deck-launcher"
            data-playing={playing ? "true" : undefined}
            data-open={panelOpen ? "true" : undefined}
            onClick={() => setPanelOpen((open) => !open)}
            aria-expanded={panelOpen}
            aria-controls={panelOpen ? "control-deck" : undefined}
            aria-label={panelOpen ? "Cerrar centro de control" : "Abrir opciones: fondo, música y audio"}
            title={panelOpen ? "Cerrar opciones" : "Abrir opciones"}
          >
            <span className="deck-launcher-ring" aria-hidden="true" />
            <span className="deck-launcher-icon" aria-hidden="true">
              {playing ? <Equalizer /> : <SlidersHorizontal className="size-5" />}
            </span>
            <span className="deck-launcher-copy">
              <span className="deck-launcher-title">Opciones</span>
              <span className="deck-launcher-meta">
                {panelOpen ? "Cerrar panel" : playing ? activeTitle : "fondo · música · audio"}
              </span>
            </span>
          </button>
        </>
      )}
    </>
  )
}
