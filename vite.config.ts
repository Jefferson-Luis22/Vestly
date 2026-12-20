import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  base: "./",
  plugins: [tailwindcss()],
  build: { assetsInlineLimit: 500000, cssCodeSplit: false },
});
