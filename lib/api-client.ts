export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; message: string }

interface PostJsonOptions {
  headers?: Record<string, string>
  timeoutMs?: number
  fallbackError?: string
}

const DEFAULT_TIMEOUT_MS = 25000
const TIMEOUT_MESSAGE = "La conexión está tardando demasiado. Revise su internet e inténtelo de nuevo."
const OFFLINE_MESSAGE = "No se pudo conectar con el servidor de licencias. Revise su conexión e inténtelo de nuevo."

/**
 * POST JSON con límite de tiempo para que una conexión lenta o caída no deje la interfaz
 * esperando indefinidamente. Nunca lanza: devuelve el mensaje listo para mostrar.
 */
export async function postJson<T>(
  url: string,
  body: unknown,
  options: PostJsonOptions = {}
): Promise<ApiResult<T>> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS)

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...options.headers },
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    })
    const payload: unknown = await response.json().catch(() => null)

    if (!response.ok) {
      const record = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null
      const serverMessage =
        record && typeof record.error === "string"
          ? record.error
          : record && typeof record.message === "string"
            ? record.message
            : null
      return {
        ok: false,
        status: response.status,
        message: serverMessage || options.fallbackError || "Error del servidor",
      }
    }

    return { ok: true, data: payload as T }
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "AbortError"
    return { ok: false, status: 0, message: timedOut ? TIMEOUT_MESSAGE : OFFLINE_MESSAGE }
  } finally {
    clearTimeout(timeout)
  }
}
