import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/auth": "http://localhost:3000",
      "/competitions": "http://localhost:3000",
      "/teams": "http://localhost:3000",
      "/judge-assignments": "http://localhost:3000",
      "/scoring-configurations": "http://localhost:3000",
      "/scoring-forms": "http://localhost:3000",
    },
  },
});
