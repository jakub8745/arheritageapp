const baseUrl = import.meta.env.BASE_URL || "/";

export const CONFIG = {
  modelPath:
    import.meta.env.VITE_MODEL_PATH ||
    `${baseUrl}models/modelsARtour.glb?v=exact-uv-20260927`,
  envMapPath:
    import.meta.env.VITE_ENV_MAP_PATH ||
    `${baseUrl}textures/equirectangular/royal_esplanade_1k.hdr`,
  wsUrl: import.meta.env.VITE_WS_URL || "wss://jvmh62-3000.csb.app",
  enableWs: (import.meta.env.VITE_ENABLE_WS || "false").toLowerCase() === "true",
  videoExtension: import.meta.env.VITE_VIDEO_EXTENSION || ".mp4",
};
