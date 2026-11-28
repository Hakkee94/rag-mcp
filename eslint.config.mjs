import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    ignores: ["build/"],
  },
  {
    // Тесты — обычные node-скрипты без типов: нужны глобальные объекты Node и Web
    files: ["tests/**/*.mjs"],
    languageOptions: {
      globals: {
        URL: "readonly",
        Buffer: "readonly",
        fetch: "readonly",
        Response: "readonly",
        ReadableStream: "readonly",
        globalThis: "readonly",
        console: "readonly",
        process: "readonly",
      },
    },
  },
);
