<script lang="ts">
  import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
  } from "@/lib/components/ui/card"
  import ThemeSegmentedToggle from "@/components/layout/theme-segmented-toggle.svelte"
</script>

<Card>
  <CardHeader>
    <CardTitle>Appearance &amp; Theme</CardTitle>
    <CardDescription>
      Select your preferred color theme or sync with system preferences.
    </CardDescription>
  </CardHeader>

  <CardContent>
    <div
      class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
    >
      <span class="text-sm font-medium text-foreground">Theme Mode</span>
      <ThemeSegmentedToggle />
    </div>
  </CardContent>
</Card>
