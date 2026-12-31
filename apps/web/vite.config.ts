import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const NIGHT = "#0d1f17";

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
