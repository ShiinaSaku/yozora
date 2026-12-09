// Re-read wall time at every boundary; suspended tabs never accumulate drift.
export function watchAiringClock(update: (epochSeconds: number) => void) {
  let timer: ReturnType<typeof setTimeout>
  function sync() {
    clearTimeout(timer)
    if (document.hidden) return
    const now = Date.now()
    timer = setTimeout(sync, 1000 - (now % 1000))
    update(Math.floor(now / 1000))
  }
  sync()
  document.addEventListener("visibilitychange", sync)
  return () => {
    clearTimeout(timer)
    document.removeEventListener("visibilitychange", sync)
  }
}

export function countdownParts(seconds: number) {
  const total = Math.max(0, Math.ceil(seconds))
  return [
    { value: Math.floor(total / 86400), unit: "Days" },
    { value: Math.floor((total % 86400) / 3600), unit: "Hours" },
    { value: Math.floor((total % 3600) / 60), unit: "Minutes" },
    { value: total % 60, unit: "Seconds" },
  ]
}
