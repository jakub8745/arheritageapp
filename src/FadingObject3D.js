import * as THREE from "three";

export default class FadingObject3D extends THREE.Object3D {
  constructor(object) {
    super();

    this.name = object.name || "Object3D_UNKNOWN";
    this.userData = object.userData || {};
    this.fadeDuration = Math.max(1, this.userData.fadeDuration ?? 5000);
    this.delayBeforeFade = Math.max(0, this.userData.delayBeforeFade ?? 30000);
    this.fadeTimeout = null;
    this.rafId = null;
    this.fadingInProgress = false;
    this._makeFadeOut = false;
    this.materials = [];

    object.traverse((child) => {
      if (!child.isMesh || !child.material) return;

      const cloneMaterial = (material) => {
        const materialClone = material.clone();
        this.materials.push({
          material: materialClone,
          opacity: material.opacity,
          transparent: material.transparent,
          depthWrite: material.depthWrite,
        });
        return materialClone;
      };

      child.material = Array.isArray(child.material)
        ? child.material.map(cloneMaterial)
        : cloneMaterial(child.material);
    });

    this.add(object);
  }

  set makeFadeOut(value) {
    if (value === this._makeFadeOut) return;
    this._makeFadeOut = value;

    if (value) {
      this.cancelFade();
      this.visible = true;
      this.setFadingMaterials(true);
      this.fadingInProgress = true;
      this.fadeTimeout = setTimeout(() => this.startFadeOut(), this.delayBeforeFade);
    } else {
      this.cancelFade();
      this.setFadingMaterials(false);
      this.visible = true;
      this.fadingInProgress = false;
    }
  }

  get makeFadeOut() {
    return this._makeFadeOut;
  }

  setFadingMaterials(fading, progress = 1) {
    for (const entry of this.materials) {
      const { material, opacity, transparent, depthWrite } = entry;
      material.opacity = opacity * progress;
      material.transparent = fading || transparent;
      material.depthWrite = fading ? false : depthWrite;
      material.needsUpdate = true;
    }
  }

  startFadeOut() {
    this.fadeTimeout = null;
    const startTime = performance.now();

    const step = (time) => {
      const progress = Math.max(0, 1 - (time - startTime) / this.fadeDuration);
      this.setFadingMaterials(true, progress);

      if (progress > 0) {
        this.rafId = requestAnimationFrame(step);
      } else {
        this.completeFadeOut();
      }
    };

    this.rafId = requestAnimationFrame(step);
  }

  completeFadeOut() {
    this.cancelFade();
    this.setFadingMaterials(false);
    this.visible = false;
    this.traverse((child) => {
      child.userData?.videoElement?.pause();
    });
    this._makeFadeOut = false;
    this.fadingInProgress = false;
  }

  cancelFade() {
    if (this.fadeTimeout !== null) {
      clearTimeout(this.fadeTimeout);
      this.fadeTimeout = null;
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
