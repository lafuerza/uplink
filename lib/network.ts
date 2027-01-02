interface NetworkInformationLike {
  saveData?: boolean
  effectiveType?: string
}

function getConnection(): NetworkInformationLike | undefined {
  if (typeof navigator === "undefined") return undefined
  return (navigator as Navigator & { connection?: NetworkInformationLike }).connection
}

/** true cuando el navegador pide ahorro de datos o la conexión es muy lenta (2G/slow-2G). */
export function prefersReducedData(): boolean {
  const connection = getConnection()
  if (!connection) return false
  return Boolean(connection.saveData) || connection.effectiveType === "slow-2g" || connection.effectiveType === "2g"
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}
