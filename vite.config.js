import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development the API runs inside Vite, backed by PGlite unless DATABASE_URL is set.
const api = () => ({
  name: "eshop-api",
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url.startsWith("/api/")) return next();
      const { nodeHandler } = await server.ssrLoadModule("/server/app.js");
      return nodeHandler(req, res);
    });
  },
});

export default defineConfig({ plugins: [react(), api()], build: { chunkSizeWarningLimit: 900 } });
