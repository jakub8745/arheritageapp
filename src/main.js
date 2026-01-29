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
//const device = detectAppleDevice();

let hitTestSource = null;
let hitTestSourceRequested = false;

const modelPath = CONFIG.modelPath;
const models = [];
const newExtension = CONFIG.videoExtension;
const videos = [];

const WS_URL = CONFIG.wsUrl;
const ENABLE_WS = CONFIG.enableWs;

let ktx2Loader;
let ui;
let wsManager;

//

//console.log(detectAppleDevice());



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

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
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

  setupEnvironment(renderer, scene, CONFIG.envMapPath).then((envMap) => {
    defaultEnvironment = envMap;
  });

  //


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


  //
  document.addEventListener("keydown", (event) => {

    if (event.key === "t") {
      // for testing   



    }

  });


  //
  let currentProgress = 0

  function updateLoader(currentProgress) {
    ui.updateLoader(currentProgress);

    if (currentProgress >= 100) {
      wsManager.connect();
      console.log("Initial scene children count: ", scene.children.length);
    }
  }


  loadModel(modelPath, ktx2Loader).then((loadedModels) => {
    models.length = 0;
    models.push(...loadedModels);

    loadedModels.forEach((c) => {


      if (c.userData.name === "video") {

        const video = document.createElement('video');
        let basePath = c.userData.path;
        //
        const userAgent = navigator.userAgent || window.opera;
        const isAppleDevice = /iPhone|iPad|Macintosh/.test(userAgent) && navigator.maxTouchPoints > 0;
        const isAndroidDevice = /Android/.test(userAgent);

        switch (true) {
          case isAppleDevice && !isAndroidDevice:
            video.src = basePath.replace(/.\w+$/, newExtension);
            break;
          case isAndroidDevice:
            video.src = basePath
          default:
            video.src = basePath;
            break;
        }

        video.loop = true;
        video.muted = true; // required to start playing without user interaction
        video.playsInline = true; // iOS specific attribute
        video.load();
        videos.push(video);

        // Creating the video texture
        const texture = new THREE.VideoTexture(video);
        texture.format = THREE.RGBAFormat; // Important for transparency
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;

        c.material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide });

      }

      c.material.depthWrite = true;

      const fadingModel = new FadingObject3D(c);

      fadingModel.scale.setScalar(1);

      c.name = "";

      fadingModel.visible = false
      fadingModel.add(c);

      scene.add(fadingModel);


      console.log("currentProgress: ", currentProgress);
      currentProgress += 100 / models.length;
      updateLoader(currentProgress);


    });

  }).catch(error => {
    console.error("Failed to load models:", error);
    ui.showStatus("Failed to load AR assets. You can still enter AR, but content may be missing.", "error");
    ui.ensureXRButton();
    wsManager.connect();
  });


  window.addEventListener("resize", onWindowResize);
}

function handleWsMessage(data) {
  console.log("message received: ", data);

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
function onSelect(event) {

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

      if (pose && pose.transform && pose.transform.matrix) {
        let objectHandled = false; // Flag to ensure only one object is handled

        // Usage example
        const obj = getRandomInvisibleObject(scene);

        if (!obj) {

          reticle.visible = false;
          return

        }

        obj.matrix.fromArray(pose.transform.matrix);
        obj.matrix.decompose(obj.position, obj.quaternion, obj.scale);

        // Calculate the direction vector from the mesh to the camera, ignoring the y component
        const direction = new THREE.Vector3().subVectors(camera.position, obj.position);
        direction.y = 0;  // Remove vertical component
        direction.normalize();

        // Create a quaternion from the direction vector
        const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction);

        // Apply quaternion to mesh to align with the camera horizontally
        obj.quaternion.copy(quaternion);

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


        // })
        /////

        objectHandled = true;

      }
    }
  });
}

function startAllVideos() {
  videos.forEach((video) => {
    if (video.paused) {
      video.play().catch(() => {
        // Autoplay may be blocked until a user gesture; keep silent.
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

// Assuming 'scene' is your Three.js Scene object and 'data' is the message received from WebSocket
function addObjToScene(data) {

  console.log("data received in addObjToScene: ", data);
  // Find the object in the scene
  const object = scene.getObjectByName(data.name);

  if (object) {
    // Update position
    object.position.set(...data.data.position);

    // Update quaternion
    object.quaternion.set(...data.data.quaternion);

    // Update scale
    object.scale.set(...data.data.scale);

    //
    object.lookAt(camera.position);


    object.makeFadeOut = true;

    console.log(`Object ${data.name} updated`);

  } else {

    console.log(`Object ${data.name} not found in the scene`);

  }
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

  console.log("data received in handleUpdateScene: ", data);

  // Update local scene based on the received data
  data.data.objects.forEach(objData => {

    const obj = scene.getObjectByName(objData.name);

    if (obj) {
      obj.position.set(...objData.data.position);
      obj.quaternion.set(...objData.data.quaternion);
      obj.scale.set(...objData.data.scale);

      obj.makeFadeOut = true;

    } else {

      console.log(`Object ${objData.name} not found in the scene.`);

    }
  });
}

//


function onWindowResize() {

  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);
}


function animate() {

  renderer.setAnimationLoop(render);
  renderer.xr.addEventListener("sessionstart", () => {
    startAllVideos();
  });

}

function render(timestamp, frame) {

  if (frame) {

    const referenceSpace = renderer.xr.getReferenceSpace();
    const session = renderer.xr.getSession();

    if (hitTestSourceRequested === false) {
      session.requestReferenceSpace("viewer").then(function (referenceSpace) {
        session
          .requestHitTestSource({ space: referenceSpace })
          .then(function (source) {
            hitTestSource = source;
          });
      });

      session.addEventListener("end", function () {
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

        if (!models || !models[0]) {
          reticle.visible = false;
        }
        reticle.matrix.fromArray(hit.getPose(referenceSpace).transform.matrix);
      } else {
        reticle.visible = false;
      }
    }
  }





  renderer.render(scene, camera);
}


function detectAppleDevice() {

  const ua = navigator.userAgent;

  if (/iPhone/i.test(ua)) {
    return 'iPhone';
  } else if (/iPad/i.test(ua)) {
    return 'iPhone';
  } else {
    return 'Not an iPhone or iPad';
  }

}
