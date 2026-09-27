import * as THREE from "three";
import { XREstimatedLight } from "three/examples/jsm/webxr/XREstimatedLight.js";

import "./style.css";

import FadingObject3D from "./FadingObject3D.js";
import { CONFIG } from "./config.js";
import { createUi } from "./ui.js";
import { setupEnvironment } from "./environment.js";
import { createKtx2Loader, loadModel } from "./loaders.js";
import { createWebSocketManager } from "./wsManager.js";

let container;
let camera, scene, renderer;
let controller;
let reticle;
let defaultEnvironment;

let hitTestSource = null;
let hitTestSourceRequested = false;

const modelPath = CONFIG.modelPath;
let hasArObjects = false;
const newExtension = CONFIG.videoExtension;
const POINTER_DOWN_ANGLE = (23 * Math.PI) / 180;

const WS_URL = CONFIG.wsUrl;
const ENABLE_WS = CONFIG.enableWs;

let ktx2Loader;
let ui;
let wsManager;
const videos = [];

init();
animate();

function init() {
  container = document.createElement("div");
  document.body.appendChild(container);

  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(
    70,
    window.innerWidth / window.innerHeight,
    0.01,
    20
  );

  const light = new THREE.HemisphereLight(0xffffff, 0xbbbbff, 3);
  light.position.set(0.5, 1, 0.25);
  scene.add(light);
  const defaultLight = light;

  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (error) {
    console.error("Could not initialize WebGL:", error);
    const statusEl = document.getElementById("status");
    if (statusEl) {
      statusEl.textContent = "This browser could not start WebGL. Try a supported Android browser and check that hardware acceleration is enabled.";
      statusEl.className = "error";
    }
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  ui = createUi(renderer);
  ktx2Loader = createKtx2Loader(renderer);

  //
  const xrLight = new XREstimatedLight(renderer);

  xrLight.addEventListener('estimationstart', () => {

    // Swap the default light out for the estimated one one we start getting some estimated values.
    scene.add(xrLight);
    scene.remove(defaultLight);

    // The estimated lighting also provides an environment cubemap, which we can apply here.
    if (xrLight.environment) {

      console.log("xrLight.environment: ", xrLight.environment);

      scene.environment = xrLight.environment;

    }

  });

  xrLight.addEventListener('estimationend', () => {

    // Swap the lights back when we stop receiving estimated values.
    scene.add(defaultLight);
    scene.remove(xrLight);

    // Revert back to the default environment.
    scene.environment = defaultEnvironment;

  });

  //

  reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.1, 0.13, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xeb008b })
  );
  reticle.matrixAutoUpdate = false;
  reticle.visible = false;
  reticle.name = "reticle";
  scene.add(reticle);



  controller = renderer.xr.getController(0);
  controller.addEventListener("select", onSelect);
  scene.add(controller);

  wsManager = createWebSocketManager({
    url: WS_URL,
    enabled: ENABLE_WS,
    onMessage: handleWsMessage,
    onError: (error) => console.error("WebSocket error: ", error),
    onOpen: () => console.log("Connected to the server. "),
    onClose: () => console.log("WebSocket is closed now."),
  });


  let environmentError = null;
  let appLoaded = false;
  const environmentPromise = Promise.resolve().then(() => setupEnvironment(
    renderer,
    scene,
    CONFIG.envMapPath
  )).catch((error) => {
    console.warn("Environment map failed to load; using default lighting.", error);
    environmentError = error;
    if (appLoaded) {
      ui.showStatus("Environment lighting is unavailable; continuing with default lighting.", "info");
    }
    return null;
  });

  loadModel(modelPath, ktx2Loader, (event) => {
      if (event.lengthComputable && event.total > 0) {
        ui.updateLoader((event.loaded / event.total) * 100);
      }
    }).then((loadedModels) => {
    appLoaded = true;
    hasArObjects = loadedModels.length > 0;

    loadedModels.forEach((c) => {
      if (c.userData.name === "video" && typeof c.userData.path === "string") {
        const video = document.createElement('video');
        const basePath = resolveAssetPath(c.userData.path);
        const userAgent = navigator.userAgent || window.opera;
        const isAppleDevice = /iPhone|iPad|Macintosh/.test(userAgent) && navigator.maxTouchPoints > 0;
        const preferredPath = isAppleDevice
          ? basePath.replace(/\.[^/.]+$/, newExtension)
          : basePath;
        // Android WebM assets carry transparency; MP4 fallback would flatten it.
        const fallbackPath = isAppleDevice ? basePath : null;
        video.src = versionVideoUrl(preferredPath);
        video.addEventListener("error", () => {
          if (!video.dataset.triedFallback && fallbackPath && fallbackPath !== preferredPath) {
            video.dataset.triedFallback = "true";
            console.warn(`Video failed to load (${preferredPath}); trying ${fallbackPath}.`, video.error);
            video.src = versionVideoUrl(fallbackPath);
            video.load();
            if (renderer.xr.isPresenting) {
              video.play().catch((error) => console.warn("Could not start fallback AR video.", error));
            }
          } else {
            console.error(`AR video could not be loaded: ${video.currentSrc || preferredPath}`, video.error);
          }
        });

        video.loop = true;
        video.muted = true; // required to start playing without user interaction
        video.playsInline = true; // iOS specific attribute
        video.preload = "auto";
        video.load();
        videos.push(video);
        c.userData.videoElement = video;

        // Creating the video texture
        const texture = new THREE.VideoTexture(video);
        texture.format = THREE.RGBAFormat; // Important for transparency
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;

        c.material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide });

      }

      const fadingModel = new FadingObject3D(c);
      c.name = "";
      fadingModel.visible = false;
      scene.add(fadingModel);
    });

    ui.updateLoader(100);
    ui.completeLoading();
    if (environmentError) {
      ui.showStatus("Environment lighting is unavailable; continuing with default lighting.", "info");
    } else {
      environmentPromise.then((envMap) => {
        defaultEnvironment = envMap;
      });
    }
    if (loadedModels.length === 0) {
      ui.showStatus("No AR objects were found in the model.", "error");
    }
    wsManager.connect();
  }).catch((error) => {
    console.error("Failed to load models:", error);
    const reason = error instanceof Error && error.message
      ? ` (${error.message})`
      : "";
    ui.showStatus(`AR model failed to load${reason}. Check your connection and reload the page.`, "error");
    ui.updateLoader(100);
    ui.completeLoading({ hideMessage: false });
    wsManager.connect();
  });


  window.addEventListener("resize", onWindowResize);
}

function handleWsMessage(data) {
  if (!data || typeof data !== "object" || typeof data.type !== "string") {
    console.warn("Ignoring invalid WebSocket message.");
    return;
  }

  switch (data.type) {
    case "pong":
      console.log("Pong received");
      break;
    case "objAdded":
      console.log("objAdded data received, attempting to update scene");
      addObjToScene(data);
      break;
    case "requestSceneUpdate":
      handleRequestSceneUpdate();
      break;
    case "updateScene":
      handleUpdateScene(data);
      break;
    default:
      console.log("message unknown: ", data.type);
      break;
  }
}

//
function onSelect() {

  const session = renderer.xr.getSession();
  const referenceSpace = renderer.xr.getReferenceSpace();
  if (!session || !referenceSpace || !hitTestSource) {
    return;
  }

  session.requestAnimationFrame((time, frame) => {
    if (!frame || !hitTestSource) return;

    const hitTestResults = frame.getHitTestResults(hitTestSource);

    if (hitTestResults.length > 0) {

      const hitTestResult = hitTestResults[0];
      const pose = hitTestResult.getPose(referenceSpace);

      if (pose?.transform?.matrix) {
        const obj = getRandomInvisibleObject(scene);

        if (!obj) {

          reticle.visible = false;
          return

        }

        obj.matrix.fromArray(pose.transform.matrix);
        obj.matrix.decompose(obj.position, obj.quaternion, obj.scale);

        // Calculate the direction vector from the mesh to the camera, ignoring the y component
        const direction = new THREE.Vector3().subVectors(camera.position, obj.position);
        direction.y = 0;
        if (direction.lengthSq() > 1e-6) {
          direction.normalize();
          const quaternion = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 0, 1),
            direction
          );
          obj.quaternion.copy(quaternion);
        }

        if (Math.abs(obj.position.y) < 1e-5) {

          obj.position.y = 0; // Adjust position as needed

        }

        if (obj.userData.onTheGround) {

          obj.position.y = 0;

        }

        /*
                if (obj.children) {
                  console.log("obj: ", obj, "children: ", obj.children);
              const fadingObjectChild = obj.children.find(child => {
                    if (child instanceof FadingObject3D) {
                      return true;
                    }
                    // Recursively search through the child's children
                    return child.children.find(grandchild => grandchild instanceof FadingObject3D);
                  });
                  if (fadingObjectChild) {
                    console.log("fadingObjectChild: ", fadingObjectChild.children[0]);
                    fadingObjectChild.children[0].makeFadeOut = true;
                    // Found a child of obj that is an instance of FadingObject3D
                    // You can perform your desired actions with the child here
                  } else {
                    // No child of obj is an instance of FadingObject3D
                    // You can handle this case accordingly
                  }
                }
                const rama = scene.getObjectByName("rama")
                if(rama) {
                console.log("rama: ", rama);
                rama.position.copy(obj.position);
                rama.quaternion.copy(obj.quaternion);
                rama.scale.copy(obj.scale);
                rama.makeFadeOut = true;
                obj.add(rama);
                }
                */
        //obj.scale.setScalar(0.15);



        obj.makeFadeOut = true;
        playVideosInObject(obj);

        const data = {

          position: obj.position.toArray(),
          quaternion: obj.quaternion.toArray(),
          scale: obj.scale.toArray(),

        };

        const sent = wsManager.sendJson({
          type: "objAdded",
          name: obj.name,
          data: data,
        });

        if (!sent && ENABLE_WS) {
          console.log(
            "Failed to send data: WebSocket is not open. Current state:",
            wsManager.getReadyState()
          );
        }


      }
    }
  });
}

function playVideosInObject(object) {
  object.traverse((child) => {
    const video = child.userData?.videoElement;
    if (video && video.paused) {
      video.play().catch((error) => {
        console.warn("Could not start an AR video.", error);
      });
    }
  });
}

function startAllVideos() {
  videos.forEach((video) => {
    if (video.paused) {
      video.play().catch((error) => {
        console.warn("Could not start an AR video.", error);
      });
    }
  });
}

function getRandomInvisibleObject(scene) {

  const invisibleObjects = [];

  scene.traverse(object => {

    if (!object.visible && object instanceof FadingObject3D && !object.makeFadeOut) {
      invisibleObjects.push(object);
    }

  });

  if (invisibleObjects.length === 0) return false;

  const randomIndex = Math.floor(Math.random() * invisibleObjects.length);
  const randomObject = invisibleObjects[randomIndex];

  return randomObject;
}



//

function addObjToScene(data) {
  const transform = data?.data;
  if (typeof data.name !== "string" || !isValidTransform(transform)) {
    console.warn("Ignoring invalid object placement message.");
    return;
  }
  const object = scene.getObjectByName(data.name);
  if (!(object instanceof FadingObject3D)) return;

  applyTransform(object, transform);
  object.makeFadeOut = true;
  playVideosInObject(object);
}
//

function handleRequestSceneUpdate() {
  if (!ENABLE_WS) {
    return;
  }

  // Prepare a list of visible objects with detailed attributes
  const visibleObjects = scene.children.filter(obj => obj instanceof FadingObject3D && obj.visible).map(obj => ({
    name: obj.name,
    data: {
      position: [obj.position.x, obj.position.y, obj.position.z],
      quaternion: [obj.quaternion.x, obj.quaternion.y, obj.quaternion.z, obj.quaternion.w],
      scale: [obj.scale.x, obj.scale.y, obj.scale.z]
    }
  }));

  console.log("scene update on request...", visibleObjects);

  // Send the detailed update of visible objects
  wsManager.sendJson({ type: 'sceneUpdate', objects: visibleObjects });

}

function handleUpdateScene(data) {
  const objects = data?.data?.objects ?? data?.objects;
  if (!Array.isArray(objects)) {
    console.warn("Ignoring invalid scene update message.");
    return;
  }

  objects.forEach((entry) => {
    if (!entry || typeof entry.name !== "string" || !isValidTransform(entry.data)) return;
    const object = scene.getObjectByName(entry.name);
    if (!(object instanceof FadingObject3D)) return;
    applyTransform(object, entry.data);
    object.makeFadeOut = true;
    playVideosInObject(object);
  });
}

function isValidTransform(transform) {
  return Array.isArray(transform?.position)
    && transform.position.length === 3
    && transform.position.every(Number.isFinite)
    && Array.isArray(transform?.quaternion)
    && transform.quaternion.length === 4
    && transform.quaternion.every(Number.isFinite)
    && Array.isArray(transform?.scale)
    && transform.scale.length === 3
    && transform.scale.every(Number.isFinite);
}

function applyTransform(object, transform) {
  object.position.fromArray(transform.position);
  object.quaternion.fromArray(transform.quaternion);
  object.scale.fromArray(transform.scale);
}

function resolveAssetPath(path) {
  const baseUrl = import.meta.env.BASE_URL || "/";
  if (path.startsWith("/") && !path.startsWith(baseUrl)) {
    return `${baseUrl}${path.slice(1)}`;
  }
  return path;
}

function versionVideoUrl(path) {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}v=compressed-20260927`;
}

//


function onWindowResize() {

  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);
}


function animate() {
  if (!renderer) return;

  renderer.setAnimationLoop(render);
  renderer.xr.addEventListener("sessionstart", () => {
    wsManager.setShouldReconnect(true);
    wsManager.connect();
    startAllVideos();
  });
  renderer.xr.addEventListener("sessionend", () => {
    videos.forEach((video) => video.pause());
  });

}

function render(timestamp, frame) {

  if (frame) {

    const referenceSpace = renderer.xr.getReferenceSpace();
    const session = renderer.xr.getSession();
    if (!session || !referenceSpace) return;

    if (hitTestSourceRequested === false) {
      const pointerRay = new XRRay(
        { x: 0, y: 0, z: 0, w: 1 },
        {
          x: 0,
          y: -Math.sin(POINTER_DOWN_ANGLE),
          z: -Math.cos(POINTER_DOWN_ANGLE),
          w: 0,
        }
      );

      session.requestReferenceSpace("viewer")
        .then((viewerSpace) => session.requestHitTestSource({
          space: viewerSpace,
          offsetRay: pointerRay,
        }))
        .then((source) => {
          if (renderer.xr.getSession() === session) {
            hitTestSource = source;
          } else {
            source.cancel();
          }
        })
        .catch((error) => {
          console.error("Could not start AR surface detection:", error);
          ui.showStatus("Surface detection is unavailable. Please exit and restart AR.", "error");
        });

      session.addEventListener("end", () => {
        hitTestSourceRequested = false;
        hitTestSource = null;
        if (ENABLE_WS) {
          wsManager.setShouldReconnect(false);
          wsManager.close();
        }
      });

      hitTestSourceRequested = true;
    }

    if (hitTestSource) {

      const hitTestResults = frame.getHitTestResults(hitTestSource);

      if (hitTestResults.length) {
        const hit = hitTestResults[0];

        reticle.visible = true;

        if (!hasArObjects) {
          reticle.visible = false;
        }
        const pose = hit.getPose(referenceSpace);
        if (pose?.transform?.matrix) {
          reticle.matrix.fromArray(pose.transform.matrix);
        } else {
          reticle.visible = false;
        }
      } else {
        reticle.visible = false;
      }
    }
  }





  renderer.render(scene, camera);
}
