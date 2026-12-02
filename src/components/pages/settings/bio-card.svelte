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
      Share your favorite genres, anime milestones, or a short markdown
      biography.
    </CardDescription>
  </CardHeader>

  <CardContent>
    <MarkdownEditor
      bind:value={form.bio}
      placeholder="Write your anime bio in Markdown... (e.g. **Favorite Series**: Steins;Gate)"
      minHeight="140px"
      maxLength={2000}
    />
  </CardContent>
</Card>
