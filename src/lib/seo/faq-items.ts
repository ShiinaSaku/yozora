import type {
  Anime,
  AnimeCharacter,
  AnimeTheme,
  CharacterDetail,
} from "@/lib/types/anime"

function cleanFaqText(text?: string): string {
  if (!text) return ""
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * Extracts natural-language FAQ question/answer pairs for anime detail pages.
 * Shared by client accordions and server JSON-LD generators without pulling
 * the full Schema.org builders into client bundles.
 */
export function getAnimeFaqItems(
  anime: Anime,
  themes: AnimeTheme[] = [],
  characters: AnimeCharacter[] = []
): { question: string; answer: string }[] {
  const faqs: { question: string; answer: string }[] = []

  if (anime.nextAiring) {
    const airDate = new Date(anime.nextAiring.airingAt * 1000).toUTCString()
    faqs.push({
      question: `When does ${anime.title} Episode ${anime.nextAiring.episode} air?`,
      answer: `${anime.title} Episode ${anime.nextAiring.episode} is listed for ${airDate}. Streaming release times can differ.`,
    })
  } else if (anime.status) {
    faqs.push({
      question: `Is ${anime.title} currently airing or finished?`,
      answer: `${anime.title} has a broadcast status of ${anime.status}${anime.episodes ? ` with ${anime.episodes} total episodes` : ""}${anime.year ? ` originally released in ${anime.year}` : ""}.`,
    })
  }

  if (anime.description) {
    const cleanDesc = cleanFaqText(anime.description)
    if (cleanDesc)
      faqs.push({
        question: `What is the synopsis of ${anime.title}?`,
        answer:
          cleanDesc.length > 280 ? `${cleanDesc.slice(0, 277)}...` : cleanDesc,
      })
  }

  if (themes.length > 0) {
    const op = themes.find((t) => t.type === "OP")
    const ed = themes.find((t) => t.type === "ED")
    const songs: string[] = []
    if (op)
      songs.push(
        `Opening theme: “${op.title}”${op.artists.length ? ` by ${op.artists.join(", ")}` : ""}`
      )
    if (ed)
      songs.push(
        `Ending theme: “${ed.title}”${ed.artists.length ? ` by ${ed.artists.join(", ")}` : ""}`
      )

    if (songs.length)
      faqs.push({
        question: `What theme songs are listed for ${anime.title}?`,
        answer: `${songs.join(". ")}.`,
      })
  }

  const cast = characters.filter((c) => c.voiceActor?.name).slice(0, 5)
  if (cast.length > 0) {
    const castString = cast
      .map((c) => `${c.name} (${c.voiceActor!.name})`)
      .join(", ")
    faqs.push({
      question: `Who are the Japanese voice actors (seiyuu) for ${anime.title}?`,
      answer: `The voice cast for ${anime.title} includes: ${castString}.`,
    })
  }

  if (anime.studios && anime.studios.length > 0) {
    faqs.push({
      question: `Which studios are listed for ${anime.title}?`,
      answer: `The catalog lists ${anime.studios.join(", ")} for ${anime.title}.`,
    })
  }

  return faqs
}

/**
 * Extracts natural-language FAQ question/answer pairs for character profiles.
 */
export function getCharacterFaqItems(
  char: CharacterDetail
): { question: string; answer: string }[] {
  const faqs: { question: string; answer: string }[] = []

  faqs.push({
    question: `Who is ${char.name.full} in anime?`,
    answer:
      cleanFaqText(char.description) ||
      `${char.name.full} is a featured anime character profiled on Yozora with voice actor and role data.`,
  })

  if (char.name.native) {
    faqs.push({
      question: `What is ${char.name.full}'s name in its original script?`,
      answer: `${char.name.full}'s native name is ${char.name.native}${char.name.alternative?.length ? ` (also known as ${char.name.alternative.join(", ")})` : ""}.`,
    })
  }

  if (char.media.length > 0) {
    const seriesList = char.media
      .slice(0, 5)
      .map((m) => m.title)
      .join(", ")
    faqs.push({
      question: `What anime series does ${char.name.full} appear in?`,
      answer: `${char.name.full} appears in: ${seriesList}.`,
    })
  }

  return faqs
}
