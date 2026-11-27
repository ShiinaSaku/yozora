import { type VariantProps, tv } from "tailwind-variants"

export const badgeVariants = tv({
  base: "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-4xl border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-all focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  variants: {
    variant: {
      default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
      secondary:
        "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
      destructive:
        "bg-destructive/10 text-destructive focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:focus-visible:ring-destructive/40 [a]:hover:bg-destructive/20",
      outline:
        "border-border text-foreground [a]:hover:bg-muted [a]:hover:text-muted-foreground",
      ghost:
        "hover:bg-muted hover:text-muted-foreground dark:hover:bg-muted/50",
      link: "text-primary underline-offset-4 hover:underline",
      bold: "bg-secondary font-bold text-secondary-foreground [a]:hover:bg-secondary/80",
      rose: "bg-secondary font-bold text-rose-500 [a]:hover:bg-secondary/80",
      overlay:
        "border-white/10 bg-black/80 px-1.5 py-0 font-mono text-xs font-bold text-white",
      subtle:
        "border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary",
      tag: "px-1.5 py-0 font-mono text-xs font-bold text-primary shadow-xs",
      success:
        "border-emerald-500/20 bg-emerald-500/10 font-mono text-emerald-500",
      hero: "font-bold tracking-wider uppercase shadow-2xs",
    },
  },
  defaultVariants: {
    variant: "default",
  },
})

export type BadgeVariant = VariantProps<typeof badgeVariants>["variant"]
