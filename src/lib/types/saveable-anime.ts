import type { Anime } from "@/lib/types/anime"

export type SaveableAnime = Pick<
  Anime,
  "id" | "title" | "cover" | "coverMedium" | "format" | "year" | "episodes"
>
