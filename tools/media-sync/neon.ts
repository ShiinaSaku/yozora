import { neon } from "@neondatabase/serverless"

export interface MediaCandidate {
  id: number
  anilistId: number
  malId: number
  kitsuId: string
  tmdbId: string
  mediaType: string
  title: string
  existingCover: string
  existingBanner: string
  existingCoverKey: string
  existingBannerKey: string
}

export class NeonMediaStore {
  private readonly sql: ReturnType<typeof neon>

  constructor(databaseUrl: string) {
    const trimmed = databaseUrl.trim()
    if (!trimmed) {
      throw new Error("DATABASE_URL is required")
    }
    this.sql = neon(trimmed)
  }

  async loadCandidates(
    scope: string,
    limit: number,
    force: boolean
  ): Promise<MediaCandidate[]> {
    const rows = (
      scope === "entries"
        ? await this.sql`
            WITH refs AS (
              SELECT anilist_id AS id FROM anime_entries
              UNION
              SELECT unnest(pinned_anime_ids) AS id FROM user_profiles WHERE pinned_anime_ids IS NOT NULL
            )
            SELECT
              m.id,
              COALESCE(m.anilist_id, 0) AS anilist_id,
              COALESCE(m.mal_id, 0) AS mal_id,
              COALESCE(m.format, 'TV') AS format,
              COALESCE(m.title_english, m.title_romaji, m.title_default) AS title,
              COALESCE(m.cover_extra_large, m.cover_large, m.cover_medium, m.thumbnail, '') AS cover_url,
              COALESCE(m.banner_image, '') AS banner_url,
              COALESCE(m.cover_asset_key, '') AS cover_asset_key,
              COALESCE(m.banner_asset_key, '') AS banner_asset_key,
              COALESCE(MAX(CASE WHEN x.provider = 'kitsu' THEN x.external_id END), '') AS kitsu_id,
              COALESCE(MAX(CASE WHEN x.provider = 'tmdb' THEN x.external_id END), '') AS tmdb_id
            FROM refs
            JOIN media m ON m.anilist_id = refs.id
            LEFT JOIN media_xref x ON x.media_id = m.id AND x.provider IN ('kitsu', 'tmdb')
            WHERE refs.id > 0 AND (${force} OR m.assets_synced_at IS NULL)
            GROUP BY m.id
            ORDER BY COALESCE(m.popularity, 0) DESC, m.id ASC
            LIMIT ${limit}
          `
        : await this.sql`
            SELECT
              m.id,
              COALESCE(m.anilist_id, 0) AS anilist_id,
              COALESCE(m.mal_id, 0) AS mal_id,
              COALESCE(m.format, 'TV') AS format,
              COALESCE(m.title_english, m.title_romaji, m.title_default) AS title,
              COALESCE(m.cover_extra_large, m.cover_large, m.cover_medium, m.thumbnail, '') AS cover_url,
              COALESCE(m.banner_image, '') AS banner_url,
              COALESCE(m.cover_asset_key, '') AS cover_asset_key,
              COALESCE(m.banner_asset_key, '') AS banner_asset_key,
              COALESCE(MAX(CASE WHEN x.provider = 'kitsu' THEN x.external_id END), '') AS kitsu_id,
              COALESCE(MAX(CASE WHEN x.provider = 'tmdb' THEN x.external_id END), '') AS tmdb_id
            FROM media m
            LEFT JOIN media_xref x ON x.media_id = m.id AND x.provider IN ('kitsu', 'tmdb')
            WHERE (m.anilist_id IS NOT NULL OR m.mal_id IS NOT NULL)
              AND (${force} OR m.assets_synced_at IS NULL)
            GROUP BY m.id
            ORDER BY COALESCE(m.popularity, 0) DESC, COALESCE(m.community_score, 0) DESC, m.id ASC
            LIMIT ${limit}
          `
    ) as Array<Record<string, unknown>>

    return rows.map((row) => ({
      id: Number(row.id ?? 0),
      anilistId: Number(row.anilist_id ?? 0),
      malId: Number(row.mal_id ?? 0),
      mediaType: String(row.format ?? ""),
      title: String(row.title ?? ""),
      existingCover: String(row.cover_url ?? ""),
      existingBanner: String(row.banner_url ?? ""),
      existingCoverKey: String(row.cover_asset_key ?? ""),
      existingBannerKey: String(row.banner_asset_key ?? ""),
      kitsuId: String(row.kitsu_id ?? ""),
      tmdbId: String(row.tmdb_id ?? ""),
    }))
  }

  async markAssetsSynced(
    mediaId: number,
    coverKey: string,
    bannerKey: string,
    clearlogoKey: string,
    assetSource: string
  ): Promise<void> {
    await this.sql`
      UPDATE media
      SET
        cover_asset_key = COALESCE(NULLIF(${coverKey}, ''), cover_asset_key),
        banner_asset_key = COALESCE(NULLIF(${bannerKey}, ''), banner_asset_key),
        clearlogo_asset_key = COALESCE(NULLIF(${clearlogoKey}, ''), clearlogo_asset_key),
        asset_source = COALESCE(NULLIF(${assetSource}, ''), asset_source),
        assets_synced_at = NOW(),
        updated_at = NOW()
      WHERE id = ${mediaId}
    `
  }
}
