import { resolveClientIntel } from "@/lib/client-intel-server"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const intel = await resolveClientIntel(request.headers)

  return Response.json(
    { intel },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    }
  )
}
