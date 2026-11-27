import { onMount } from "svelte"
import { getUserTimeZone } from "@/lib/utils/date"

/**
 * Hydration-safe user timezone. Server renders `UTC`; the client swaps in the
 * real zone after mount so markup never mismatches during hydration.
 */
export function createUserTimezone() {
  let isClient = $state(false)
  let timeZone = $state("UTC")

  onMount(() => {
    isClient = true
    timeZone = getUserTimeZone()
  })

  return {
    get isClient() {
      return isClient
    },
    get timeZone() {
      return timeZone
    },
  }
}
