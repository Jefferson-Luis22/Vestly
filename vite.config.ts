import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  // Esta prévia deve funcionar mesmo se o projeto herdar variáveis de outro ambiente.
  const preview =
    mode === "homologacao" ||
    (process.env.VERCEL === "1" &&
      process.env.VERCEL_GIT_COMMIT_REF === "codex/vestly-preparacao-comercial");
  if (preview && process.env.VERCEL_ENV === "production") {
    throw new Error("Use um deployment de Preview para a homologação do Vestly.");
  }
  return {
    base: "./",
    publicDir: "supabase/public",
    plugins: [tailwindcss()],
    envPrefix: preview ? [] : "VITE_",
    define: { "import.meta.env.VESTLY_PREVIEW": JSON.stringify(preview) },
    build: { assetsInlineLimit: 500000, cssCodeSplit: false },
  };
});
