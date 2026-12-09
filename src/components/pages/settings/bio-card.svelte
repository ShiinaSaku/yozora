<script lang="ts">
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "@/lib/components/ui/card"
  import MarkdownEditor from "@/components/ui/markdown-editor.svelte"
  import type { ProfileState } from "./types"

  let { form }: { form: ProfileState } = $props()
</script>

<Card>
  <CardHeader>
    <CardTitle>About You (Bio)</CardTitle>
    <CardDescription>
      Share your favorite genres, anime milestones, or links. Add covers and
      banners from the Yozora catalog using Markdown.
    </CardDescription>
  </CardHeader>

  <CardContent>
    <MarkdownEditor
      bind:value={form.bio}
      placeholder="Write your anime bio in Markdown... (e.g. **Currently rewatching:** Steins;Gate)"
      minHeight="160px"
      maxLength={2000}
      catalogArtwork
    />
  </CardContent>
</Card>
