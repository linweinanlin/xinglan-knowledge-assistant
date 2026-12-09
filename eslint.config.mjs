import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  ...nextVitals,
  globalIgnores([
    ".venv/**",
    "work/**",
    ".superpowers/**",
    ".next/**",
    ".yarn/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);
