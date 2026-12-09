export const ratingScales = {
  ten: { label: "10-point", max: 10, step: 0.1, example: "8.5" },
  hundred: { label: "100-point", max: 100, step: 1, example: "85" },
  five: { label: "5-point", max: 5, step: 0.05, example: "4.25" },
} as const

export type RatingScale = keyof typeof ratingScales

export function isRatingScale(value: string | null): value is RatingScale {
  return value === "ten" || value === "hundred" || value === "five"
}

export function formatRatingInput(
  score: number | null | undefined,
  scale: RatingScale
) {
  return score == null ? "" : String(score / (100 / ratingScales[scale].max))
}

/** null is unrated; undefined is invalid. Each scale can express all 101 scores. */
export function parseRatingInput(
  input: string,
  scale: RatingScale
): number | null | undefined {
  const value = input.trim()
  if (!value) return null
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) return undefined
  const raw = Number(value)
  const max = ratingScales[scale].max
  if (raw > max) return undefined
  const canonical = raw * (100 / max)
  const score = Math.round(canonical)
  return Math.abs(score - canonical) < 1e-9 ? score : undefined
}
