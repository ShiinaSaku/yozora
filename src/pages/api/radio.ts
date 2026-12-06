import type { APIRoute } from "astro"
import { getUserId } from "@/lib/server/auth"
import { getRadioStationTracks } from "@/lib/server/radio"
import type { RadioStationId } from "@/lib/radio"

export const prerender = false

const VALID_STATIONS = new Set<RadioStationId>([
  "seasonal",
  "trending",
  "top",
  "library",
])

export const GET: APIRoute = async ({ url, locals }) => {
  const raw = url.searchParams.get("station") || "seasonal"
  const station: RadioStationId = VALID_STATIONS.has(raw as RadioStationId)
    ? (raw as RadioStationId)
    : "seasonal"

  if (station === "library") {
    const userId = await getUserId(locals)
    if (!userId) {
      return Response.json(
        { error: "Sign in to stream your personal library radio" },
        { status: 401, headers: { "cache-control": "no-store" } }
      )
    }

    const tracks = await getRadioStationTracks("library", userId)
    return Response.json(
      { station, tracks },
      { headers: { "cache-control": "no-store" } }
    )
  }

  const tracks = await getRadioStationTracks(station)
  return Response.json(
    { station, tracks },
    {
      headers: {
        "cache-control":
          "public, max-age=600, s-maxage=1800, stale-while-revalidate=3600",
      },
    }
  )
}
