import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  // Esta prévia deve funcionar mesmo se o projeto herdar variáveis de outro ambiente.
  const official = mode === "oficial";
  if (
    official &&
    (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(
      process.env.VITE_SUPABASE_URL || "",
    ) ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(
        process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "",
      ))
  )
    throw new Error("Configuração pública do Supabase ausente ou inválida.");
  const pilot = mode === "piloto";
  const preview =
    pilot ||
    mode === "homologacao" ||
    (!official &&
      process.env.VERCEL === "1" &&
      process.env.VERCEL_GIT_COMMIT_REF ===
        "codex/vestly-preparacao-comercial");
  if (preview && !pilot && process.env.VERCEL_ENV === "production") {
    throw new Error(
      "Use um deployment de Preview para a homologação do Vestly.",
    );
  }
  return {
    base: pilot ? "/piloto/" : "./",
    publicDir: "supabase/public",
    plugins: [
      {
        name: "katex-woff2",
        enforce: "pre",
        transform(css, id) {
          if (!id.endsWith("/katex/dist/katex.min.css")) return;
          // Evitar embutir três formatos da mesma fonte na versão offline.
          return css.replace(
            /,url\(fonts\/KaTeX_[^)]+\.(?:woff|ttf)\) format\("(?:woff|truetype)"\)/g,
            "",
          );
        },
      },
      tailwindcss(),
    ],
    envPrefix: preview ? [] : "VITE_",
    define: { "import.meta.env.VESTLY_PREVIEW": JSON.stringify(preview) },
    build: {
      outDir: pilot ? "dist/piloto" : "dist",
      assetsInlineLimit: 500000,
      cssCodeSplit: false,
    },
  };
});
