export { cn } from "cn"

// Types used by shadcn-svelte generated components.
export type WithoutChild<T> = T extends { child?: unknown }
  ? Omit<T, "child">
  : T
export type WithoutChildren<T> = T extends { children?: unknown }
  ? Omit<T, "children">
  : T
export type WithoutChildrenOrChild<T> = WithoutChild<WithoutChildren<T>>
export type WithElementRef<
  TShape,
  TElement extends HTMLElement = HTMLElement,
> = TShape & {
  ref?: TElement | null
}
