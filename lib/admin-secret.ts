import { timingSafeEqual } from "node:crypto"
import { LOCAL_ADMIN_PASSWORD } from "@/lib/credentials"

export const ADMIN_SECRET_HEADER = "x-license-admin-secret"

export function getAdminSecret(): string | null {
  const fromEnv = process.env.LICENSE_ADMIN_SECRET
  if (fromEnv) return fromEnv
  return LOCAL_ADMIN_PASSWORD || null
}

export function isAdminSecretConfigured(): boolean {
  return getAdminSecret() !== null
}

export function isAdminSecretValid(provided: string | null): boolean {
  const expected = getAdminSecret()
  if (!expected || !provided) return false

  const expectedBuffer = Buffer.from(expected)
  const providedBuffer = Buffer.from(provided)
  return (
    expectedBuffer.length === providedBuffer.length && timingSafeEqual(expectedBuffer, providedBuffer)
  )
}
