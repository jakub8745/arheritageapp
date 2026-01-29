import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

export function setupEnvironment(renderer, scene, envMapPath) {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  const envBasePath = envMapPath.substring(0, envMapPath.lastIndexOf("/") + 1);
  const envFile = envMapPath.substring(envBasePath.length);

  return new Promise((resolve) => {
    new RGBELoader()
      .setPath(envBasePath)
      .load(envFile, (texture) => {
        texture.mapping = THREE.EquirectangularReflectionMapping;

        const envMap = pmremGenerator.fromEquirectangular(texture).texture;
        texture.dispose();
        pmremGenerator.dispose();

        scene.environment = envMap;
        resolve(envMap);
      });
  });
}
