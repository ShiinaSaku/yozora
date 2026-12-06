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
      answer: `${anime.title} Episode ${anime.nextAiring.episode} is scheduled to broadcast on Japanese television on ${airDate}. Track real-time countdowns on Yozora.`,
    })
  } else if (anime.status) {
    faqs.push({
      question: `Is ${anime.title} currently airing or finished?`,
      answer: `${anime.title} has a broadcast status of ${anime.status}${anime.episodes ? ` with ${anime.episodes} total episodes` : ""}${anime.year ? ` originally released in ${anime.year}` : ""}.`,
    })
  }

  if (anime.description) {
    const cleanDesc = cleanFaqText(anime.description)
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
        `Opening Theme (OP): "${op.title}" by ${op.artists.join(", ") || "Various Artists"}`
      )
    if (ed)
      songs.push(
        `Ending Theme (ED): "${ed.title}" by ${ed.artists.join(", ") || "Various Artists"}`
      )

    faqs.push({
      question: `What are the opening and ending theme songs for ${anime.title}?`,
      answer:
        songs.join(". ") ||
        `Creditless OP/ED theme songs for ${anime.title} are available in lossless 1080p on Yozora.`,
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
      question: `Which animation studio produced ${anime.title}?`,
      answer: `${anime.title} was animated and produced by studio ${anime.studios.join(", ")}.`,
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
      question: `What is ${char.name.full}'s Japanese native name?`,
      answer: `${char.name.full}'s native name in Japanese is ${char.name.native}${char.name.alternative?.length ? ` (also known as ${char.name.alternative.join(", ")})` : ""}.`,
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
