<script lang="ts">
  import { Card } from "@/lib/components/ui/card"
</script>

<Card variant="shimmer" size="none">
  <div class="relative aspect-3/4 w-full overflow-hidden bg-muted/60"></div>
  <div class="flex flex-1 flex-col justify-between gap-2.5 p-3">
    <div class="flex flex-col gap-1.5">
      <div class="h-4 w-4/5 rounded-md bg-muted/80"></div>
      <div class="h-3 w-1/2 rounded-md bg-muted/50"></div>
    </div>
    <div class="flex gap-1.5 pt-1">
      <div class="h-3 w-12 rounded-md bg-muted/40"></div>
      <div class="h-3 w-10 rounded-md bg-muted/40"></div>
    </div>
  </div>
</Card>
