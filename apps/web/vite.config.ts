import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const SKY = "#bfe0ea";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Grow",
        short_name: "Grow",
        description: "A tree that grows with your workouts and meals",
        display: "standalone",
        background_color: SKY,
        theme_color: SKY,
        icons: [
          { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Includes the tree art, so the last state can be drawn offline.
        globPatterns: ["**/*.{js,css,html,png}"],
        // The API is never answered from the app shell.
        navigateFallbackDenylist: [/^\/v1\//],
      },
    }),
  ],
  server: { port: 5183, strictPort: true, proxy: { "/v1": "http://localhost:8797" } },
});
