# heritageARapp

app for bednarczyk walk
It is a boilerplate for AR HERITAGE TOUR APP.

credits for all threejs community + webGL + webXR

full functionality of the app can be riched on android 90+ only, and on XR Browser on iOS, app is not working on XRviewer any more.

## Development

- Install dependencies once with `npm install`.
- Start a dev server with hot reload using `npm run dev`.
- Create a production build with `npm run build` and preview it locally via `npm run preview`.
- During install a postinstall hook copies the BASIS transcoder into `public/basis`; run `npm run postinstall` manually if you ever need to refresh those files.

## Environment Configuration

You can override runtime paths and endpoints via Vite env variables.
Copy `.env.example` to `.env` and adjust as needed:

- `VITE_MODEL_PATH` - GLB path for AR content.
- `VITE_ENV_MAP_PATH` - HDR environment map path.
- `VITE_WS_URL` - WebSocket server URL.
- `VITE_ENABLE_WS` - `true`/`false` toggle for shared space features.
- `VITE_VIDEO_EXTENSION` - video file extension to prefer (e.g. `.mp4`).

## KTX2 Textures

- GlTF assets that reference `.ktx2` textures are supported via Three.js `KTX2Loader`.
- Place the optional BASIS transcoder files in `public/basis/` (handled automatically after `npm install`).
- Ensure your `.gltf/.glb` files are built with KTX2-compressed textures to benefit from the smaller payloads.
