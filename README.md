# Heritage AR app

WebXR augmented-reality heritage tour built with Three.js. It loads a GLB scene, lets visitors place its objects on detected surfaces, and can optionally synchronize placements through a WebSocket server.

## Development

1. Copy `.env.example` to `.env` and set any project-specific values.
2. Install dependencies with `npm install`.
3. Start the development server with `npm run dev`.
4. Create a production build with `npm run build`, then preview it with `npm run preview`.

For a phone on the same Wi-Fi, start the server with `npm run dev -- --host` and open the Network URL printed by Vite. For a private HTTPS preview over Tailscale, run:

```sh
tailscale serve --https=8443 127.0.0.1:5173
```

Open the HTTPS URL it prints on the phone. If Vite reports that the Tailscale hostname is blocked, add it to `DEV_ALLOWED_HOSTS` in `.env` and restart Vite.

## Environment configuration

- `VITE_MODEL_PATH` - GLB path for AR content.
- `VITE_ENV_MAP_PATH` - HDR environment map path.
- `VITE_WS_URL` - WebSocket server URL.
- `VITE_ENABLE_WS` - `true`/`false` toggle for shared space features.
- `VITE_VIDEO_EXTENSION` - video file extension to prefer (e.g. `.mp4`).
- `DEV_ALLOWED_HOSTS` - comma-separated hostnames allowed by the local Vite server, such as a Tailscale Serve hostname.

The `npm install` postinstall hook copies the BASIS transcoder into `public/basis`; run `npm run postinstall` to refresh those files. KTX2-compressed textures are supported through Three.js `KTX2Loader`.
