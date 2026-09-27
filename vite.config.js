import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const extraAllowedHosts = (env.DEV_ALLOWED_HOSTS || "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);

  return {
    assetsInclude: ["**/*.hdr", "**/*.glb", "**/*.ktx2"],
    server: {
      host: true,
      allowedHosts: [
        "8ebcd2633e47.ngrok-free.app",
        "dystopias-macbook-pro-3.tail6d77eb.ts.net",
        ...extraAllowedHosts,
      ],
    },
  };
});
