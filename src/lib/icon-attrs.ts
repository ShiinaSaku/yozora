export type IconSvgElement = readonly (readonly [
  string,
  { readonly [key: string]: string | number },
])[]

/**
 * Hugeicons ships icon data with camelCase attribute names (its upstream
 * format). SVG attribute names are case-sensitive, so they need the kebab-case
 * spelling when rendered as markup.
 */
const ATTRIBUTE_NAMES: Record<string, string> = {
  strokeWidth: "stroke-width",
  strokeLinecap: "stroke-linecap",
  strokeLinejoin: "stroke-linejoin",
  strokeDasharray: "stroke-dasharray",
  strokeDashoffset: "stroke-dashoffset",
  strokeMiterlimit: "stroke-miterlimit",
  strokeOpacity: "stroke-opacity",
  fillRule: "fill-rule",
  fillOpacity: "fill-opacity",
  clipRule: "clip-rule",
  clipPath: "clip-path",
  stopColor: "stop-color",
  stopOpacity: "stop-opacity",
  fontWeight: "font-weight",
  textAnchor: "text-anchor",
  dominantBaseline: "dominant-baseline",
  shapeRendering: "shape-rendering",
}

export function toSvgAttributes(
  attributes: { readonly [key: string]: string | number },
  options: { strokeWidth?: number } = {}
): Record<string, string | number> {
  const result: Record<string, string | number> = {}

  for (const [key, value] of Object.entries(attributes)) {
    // `key` is upstream icon-data bookkeeping, not a real SVG attribute.
    if (key === "key") continue

    const name = ATTRIBUTE_NAMES[key] ?? key
    result[name] =
      name === "stroke-width" && options.strokeWidth !== undefined
        ? options.strokeWidth
        : value
  }

  return result
}
