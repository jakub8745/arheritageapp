import { defineConfig } from "vite";

export default defineConfig({
  assetsInclude: ["**/*.hdr", "**/*.glb", "**/*.ktx2"],
  server: {
    host: true,
    allowedHosts: ["8ebcd2633e47.ngrok-free.app"]
  }
});
