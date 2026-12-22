import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

const CONNECTED_STAGING_BRANCH = "codex/vestly-homologacao-online";
const CONNECTED_STAGING_ORIGIN = "https://yypsvqnktrhjejynapae.supabase.co";

export default defineConfig(({ mode }) => {
  // Esta prévia deve funcionar mesmo se o projeto herdar variáveis de outro ambiente.
  const official = mode === "oficial";
  const connectedStaging = mode === "homologacao-online" ||
    (process.env.VERCEL === "1" &&
      process.env.VERCEL_GIT_COMMIT_REF === CONNECTED_STAGING_BRANCH);
  if (connectedStaging && (official || process.env.VERCEL_ENV === "production" ||
    (process.env.VERCEL === "1" && process.env.VERCEL_ENV !== "preview"))) {
    throw new Error("Use apenas Vercel Preview para a homologação online.");
  }
  const stagingUrl = process.env.VITE_SUPABASE_URL;
  const stagingKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (connectedStaging && (stagingUrl !== CONNECTED_STAGING_ORIGIN ||
    !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(stagingKey ?? ""))) {
    throw new Error("Configure exclusivamente a URL e a chave publicável do Supabase de testes.");
  }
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
  const preview = !connectedStaging && (
    mode === "homologacao" ||
    (!official &&
      process.env.VERCEL === "1" &&
      process.env.VERCEL_GIT_COMMIT_REF ===
        "codex/vestly-preparacao-comercial"));
  if (preview && process.env.VERCEL_ENV === "production") {
    throw new Error(
      "Use um deployment de Preview para a homologação do Vestly.",
    );
  }
  return {
    base: "./",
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
    envPrefix: preview || connectedStaging ? [] : "VITE_",
    define: {
      "import.meta.env.VESTLY_PREVIEW": JSON.stringify(preview),
      ...(connectedStaging ? {
        "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(stagingUrl),
        "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(stagingKey),
        "import.meta.env.VITE_VAPID_PUBLIC": JSON.stringify(""),
      } : {}),
    },
    build: { assetsInlineLimit: 500000, cssCodeSplit: false },
  };
});
