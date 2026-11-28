// @ts-check
import js from "@eslint/js"
import astro from "eslint-plugin-astro"
import svelte from "eslint-plugin-svelte"
import globals from "globals"
import tseslint from "typescript-eslint"

/**
 * Flat ESLint config: JavaScript + TypeScript recommendations, plus the official
 * Astro and Svelte configs. The TanStack Start preset that used to provide the
 * base was a leftover from the original scaffold (it pulled a Vue parser and
 * three extra plugins the project never used).
 */
export default [
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...astro.configs["flat/recommended"],
  ...svelte.configs["flat/recommended"],
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      // TypeScript (and svelte-check/astro check) already resolve identifiers;
      // core no-undef only produces false positives for types and `astroHTML`.
      "no-undef": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },
  {
    files: ["**/*.svelte"],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
        extraFileExtensions: [".svelte"],
      },
    },
  },
  {
    files: ["**/*.astro"],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
        extraFileExtensions: [".astro"],
      },
    },
    rules: {
      // Frontmatter expressions are frequently short-circuiting JSX-ish
      // expressions, which this core rule misreads.
      "@typescript-eslint/no-unused-expressions": "off",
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
