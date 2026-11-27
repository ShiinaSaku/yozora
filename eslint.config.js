// @ts-check
import tsParser from "@typescript-eslint/parser"
import { tanstackConfig } from "@tanstack/eslint-config"
import astro from "eslint-plugin-astro"
import svelte from "eslint-plugin-svelte"
import svelteParser from "svelte-eslint-parser"

export default [
  ...tanstackConfig,
  ...astro.configs["flat/recommended"],
  ...svelte.configs["flat/recommended"],
  {
    rules: {
      "import/no-cycle": "off",
      "import/order": "off",
      "sort-imports": "off",
      "@typescript-eslint/array-type": "off",
      "@typescript-eslint/require-await": "off",
      "pnpm/json-enforce-catalog": "off",
    },
  },
  {
    files: ["**/*.ts"],
    languageOptions: {
      parser: tsParser,
    },
  },
  {
    files: ["**/*.svelte"],
    languageOptions: {
      parser: svelteParser,
      parserOptions: {
        parser: tsParser,
        extraFileExtensions: [".svelte"],
      },
    },
  },
  {
    files: ["**/*.astro"],
    languageOptions: {
      parserOptions: {
        parser: tsParser,
        extraFileExtensions: [".astro"],
      },
    },
    rules: {
      // Astro pages render Svelte islands; the strict TS config already covers
      // the script bodies, and these rules fire on template-only markup.
      "@typescript-eslint/no-unnecessary-condition": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-return": "off",
    },
  },
  {
    ignores: [
      "eslint.config.js",
      "svelte.config.js",
      ".prettierrc",
      "dist",
      "node_modules",
      ".agents",
      ".astro",
      ".wrangler",
      "src/lib/components/ui/**",
    ],
  },
]
