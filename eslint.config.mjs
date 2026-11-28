// ESLint for Next.js 15 (flat config). Run with `npm run lint`.
// eslint-config-next 15 still ships the older config format, so FlatCompat bridges it.
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts", "prisma/migrations/**", "brand-assets/**"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
];

export default config;
