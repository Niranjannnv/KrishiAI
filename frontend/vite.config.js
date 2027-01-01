import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        // By path, so that code shared by all pages cannot end up inside the animation chunk
        manualChunks(id) {
          if (/commonjsHelpers|preload-helper|node_modules\/(react|react-dom|scheduler)\//.test(id)) return "react";
          if (/node_modules\/(framer-motion|motion-dom|motion-utils|gsap)\//.test(id)) return "motion";
          if (/node_modules\/@?firebase\//.test(id)) return "firebase";
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:8000",
      "/uploads": "http://localhost:8000"
    }
  }
});
