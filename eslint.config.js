// ESLint finds likely bugs and risky patterns in the code.
// Formatting (spacing, quotes, line length) is left to Prettier.
import eslint from "@eslint/js";
import { defineConfig } from "eslint/config";
import prettier from "eslint-config-prettier";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  { ignores: ["node_modules/", "data/", "coverage/", "test-results/", "playwright-report/"] },
  eslint.configs.recommended,
  tseslint.configs.recommended,
  {
    // Server code and tests run in Node.js.
    files: ["**/*.{ts,js}"],
    languageOptions: { globals: globals.node },
  },
  // Turns off any ESLint rules that would argue with Prettier. Keep this last.
  prettier,
);
