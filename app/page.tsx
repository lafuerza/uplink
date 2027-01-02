import { cookies } from "next/headers"
import { AccessGate } from "@/components/access/access-gate"
import LicenseGenerator from "@/components/license-generator"
import { ACCESS_COOKIE_NAME, hasValidAccessToken } from "@/lib/access"

const SECTION_COOKIE_NAME = "uplink_section"

export default async function Page() {
  const cookieStore = await cookies()
  const isAuthorized = hasValidAccessToken(cookieStore.get(ACCESS_COOKIE_NAME)?.value)

  if (!isAuthorized) return <AccessGate />

  return <LicenseGenerator initialSection={cookieStore.get(SECTION_COOKIE_NAME)?.value} />
}
