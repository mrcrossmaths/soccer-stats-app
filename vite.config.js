import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

function firebaseInitJsonPlugin(env) {
  return {
    name: "emit-firebase-init-json",
    generateBundle() {
      if (process.env.VERCEL) return;

      const apiKey = env.VITE_FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || "";
      const projectId = env.VITE_FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || "";
      if (!apiKey || !projectId) return;

      const initPayload = {
        apiKey,
        authDomain:
          env.VITE_FIREBASE_AUTH_DOMAIN ||
          process.env.VITE_FIREBASE_AUTH_DOMAIN ||
          `${projectId}.firebaseapp.com`,
        projectId,
        storageBucket:
          env.VITE_FIREBASE_STORAGE_BUCKET ||
          process.env.VITE_FIREBASE_STORAGE_BUCKET ||
          "",
        messagingSenderId:
          env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
          process.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
          "",
        appId: env.VITE_FIREBASE_APP_ID || process.env.VITE_FIREBASE_APP_ID || "",
      };

      this.emitFile({
        type: "asset",
        fileName: "__/firebase/init.json",
        source: JSON.stringify(initPayload, null, 2),
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  return {
    plugins: [
      react(),
      tailwindcss(),
      firebaseInitJsonPlugin(env),
      VitePWA({
        registerType: "autoUpdate",
        includeAssets: ["favicon.svg"],
        manifest: {
          name: "District Soccer Stats & Standings",
          short_name: "Soccer Stats",
          description:
            "Offline-first district soccer stat tracker, live pitch lineup manager, league standings, and records",
          theme_color: "#14532d",
          background_color: "#f8fafc",
          display: "standalone",
          icons: [
            { src: "favicon.svg", sizes: "any", type: "image/svg+xml" },
          ],
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,ico,png,svg}"],
          navigateFallbackDenylist: [/^\/__\/auth/, /^\/__\/firebase/, /^\/api\//],
        },
      }),
    ],
  };
});
