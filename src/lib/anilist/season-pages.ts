/** Read the entire popularity-ordered archive; titles can overlap between pages. */
export async function readSeasonPages<T extends { id: number }>(
  load: (
    page: number
  ) => Promise<{ media: T[]; pageInfo: { hasNextPage: boolean } }>
): Promise<T[]> {
  const titles = new Map<number, T>()
  for (let page = 1; ; page++) {
    const { media, pageInfo } = await load(page)
    const before = titles.size
    for (const title of media) titles.set(title.id, title)
    if (!pageInfo.hasNextPage) return [...titles.values()]
    if (before === titles.size)
      throw new Error("Season archive pagination stalled")
  }
}
