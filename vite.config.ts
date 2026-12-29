import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      injectRegister: "script",
      workbox: {
        globPatterns: ["**/*.{html,js,css,woff2,jpg,png,wav}"],
        maximumFileSizeToCacheInBytes: 6000000,
        cleanupOutdatedCaches: true,
        skipWaiting: false,
        clientsClaim: false,
      },
      manifest: {
        name: "Apex GP",
        short_name: "Apex GP",
        start_url: "/",
        display: "fullscreen",
        orientation: "landscape",
        theme_color: "#090e16",
        background_color: "#090e16",
        icons: [192, 512].map((n) => ({
          src: "/icon" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
    }),
  ],
});
