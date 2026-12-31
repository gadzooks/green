import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const NIGHT = "#0d1f17";

/**
 * While a deploy spreads, the server can answer with an old page, or with the home page for a missing
 * script. Saved offline, either one leaves the app blank for good. With a fingerprint, the browser
 * refuses the wrong file, keeps the version it has, and tries again later.
 */
const fingerprint = <T extends { url: string }>(entry: T) =>
  ({ ...entry, integrity: `sha384-${createHash("sha384").update(readFileSync(new URL(`dist/${entry.url}`, import.meta.url))).digest("base64")}` });

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      // Registered in src/update.ts. That also turns off the plugin's own takeover options,
      // so they are set below.
      injectRegister: false,
      manifest: {
        name: "FitGrove",
        short_name: "FitGrove",
        description: "A tree that grows with your workouts and meals",
        display: "standalone",
        background_color: NIGHT,
        theme_color: NIGHT,
        icons: [
          { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // A new name makes every device fetch everything again. The first one could hold wrong files.
        cacheId: "fitgrove-2",
        cleanupOutdatedCaches: true,
        manifestTransforms: [(entries) => ({ manifest: entries.map(fingerprint), warnings: [] })],
        skipWaiting: true,
        clientsClaim: true,
        // The app draws its own trees, so the ready-made pictures in /art are left out.
        globPatterns: ["**/*.{js,css,html,png,woff2}"],
        globIgnores: ["art/**"],
        // The API is never answered from the app shell.
        navigateFallbackDenylist: [/^\/v1\//, /^\/privacy/],
      },
    }),
  ],
  server: { port: 5183, strictPort: true, proxy: { "/v1": "http://localhost:8797" } },
});
