import { access, cp, mkdir } from "node:fs/promises";
import { constants } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = resolve(__dirname, "..");
const source = resolve(projectRoot, "node_modules/three/examples/jsm/libs/basis");
const destination = resolve(projectRoot, "public/basis");
const dracoSource = resolve(projectRoot, "node_modules/three/examples/jsm/libs/draco/gltf");
const dracoDestination = resolve(projectRoot, "public/draco/gltf");

async function main() {
  try {
    await access(source, constants.R_OK);
  } catch (error) {
    console.warn("[copy-basis] Skipping copy; basis assets not found at", source);
    return;
  }

  await mkdir(destination, { recursive: true });
  await cp(source, destination, { recursive: true });
  console.log("[copy-basis] Copied basis transcoder assets to", destination);

  await access(dracoSource, constants.R_OK);
  await mkdir(dracoDestination, { recursive: true });
  for (const file of ["draco_decoder.js", "draco_decoder.wasm", "draco_wasm_wrapper.js"]) {
    await cp(resolve(dracoSource, file), resolve(dracoDestination, file));
  }
  console.log("[copy-basis] Copied Three.js glTF Draco decoder assets to", dracoDestination);
}

main().catch((error) => {
  console.error("[copy-basis] Failed to copy basis assets", error);
  process.exitCode = 1;
});
