import credentials from "@/config/uplink-credentials.json"

/**
 * Contraseñas locales de UPLINK. Viven en `config/uplink-credentials.json` para que la
 * app funcione igual con Internet (Vercel) y sin Internet (desarrollo local), sin depender
 * de variables de entorno. Las variables UPLINK_ACCESS_PASSWORD / LICENSE_ADMIN_SECRET,
 * si existen, tienen prioridad.
 */
export const LOCAL_ACCESS_PASSWORD: string = credentials.accessPassword
export const LOCAL_ADMIN_PASSWORD: string = credentials.adminPassword
