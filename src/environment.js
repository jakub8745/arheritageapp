import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

export function setupEnvironment(renderer, scene, envMapPath, onProgress) {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  return new Promise((resolve, reject) => {
    new RGBELoader().load(
      envMapPath,
      (texture) => {
        try {
          texture.mapping = THREE.EquirectangularReflectionMapping;
          const envMap = pmremGenerator.fromEquirectangular(texture).texture;
          texture.dispose();
          scene.environment = envMap;
          resolve(envMap);
        } catch (error) {
          reject(error);
        } finally {
          pmremGenerator.dispose();
        }
      },
      onProgress,
      (error) => {
        pmremGenerator.dispose();
        reject(error);
      }
    );
  });
}
