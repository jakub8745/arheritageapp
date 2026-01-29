import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";

export function createKtx2Loader(renderer) {
  const loader = new KTX2Loader().setTranscoderPath(
    `${import.meta.env.BASE_URL}basis/`
  );
  loader.detectSupport(renderer);
  return loader;
}

export async function loadModel(modelPath, ktx2Loader) {
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath("/draco/");

  const loader = new GLTFLoader();
  loader.setDRACOLoader(dracoLoader);
  if (ktx2Loader) {
    loader.setKTX2Loader(ktx2Loader);
  }

  const models = [];
  const gltf = await loader.loadAsync(modelPath);
  gltf.scene.traverse((c) => {
    if (c.isMesh) {
      models.push(c);
    }
  });

  return models;
}
