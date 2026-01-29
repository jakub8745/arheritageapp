import * as THREE from 'three';

export default class FadingObject3D extends THREE.Object3D {
  constructor(Object3D) {
    super();

    this.name = Object3D.name|| "Object3D_UNNKNOWN";
    this.geometry = Object3D.geometry || new THREE.BoxBufferGeometry(1, 1, 1);

    this.material = Object3D.material || new THREE.MeshStandardMaterial({
      transparent: true, opacity: 1, color: 0xff00f0
    });
    this.fadeDuration = Object3D.userData.fadeDuration || 5000;
    this.delayBeforeFade = Object3D.userData.delayBeforeFade || 30000;
    this.fadeTimeout = null;
    this.makeFadeOut = false;
    this.fadingInProgress = false;
    this.rafId = null;
    this.userData = Object3D.userData || {};

  }

  set makeFadeOut(value) {

    if (value === this._makeFadeOut) return;
    //
    this._makeFadeOut = value;
    if (value) {
      if (!this.fadingInProgress) {
        this.visible = true;
        this.material.opacity = 1;

        this.delayFadeOut();
      }
    }
  }

  get makeFadeOut() {
    return this._makeFadeOut;
  }

  delayFadeOut() {
    console.log("Preparing to fade out: ", this.name);

    this.fadingInProgress = true;

    if (this.fadeTimeout) {
      clearTimeout(this.fadeTimeout);
    }
    this.fadeTimeout = setTimeout(() => {
      this.startFadeOut();
    }, this.delayBeforeFade);
  }

  startFadeOut() {
    const startTime = performance.now();
    const fadeOutStep = (currentTime) => {
      const elapsed = currentTime - startTime;
      const opacityDecrease = elapsed / this.fadeDuration;
      this.material.opacity = Math.max(0, 1 - opacityDecrease);

      if (this.material.opacity > 0) {
        this.rafId = requestAnimationFrame(fadeOutStep);
      } else {
        this.completeFadeOut();
      }
    };
    requestAnimationFrame(fadeOutStep);
  }
  completeFadeOut() {
    console.log("Fade out completed: ", this.name);
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.fadeTimeout) {
      clearTimeout(this.fadeTimeout);
      this.fadeTimeout = null;
    }

    this.material.opacity = 0;
    this._isVisible = false;
    super.visible = false;
    this._makeFadeOut = false;
    this.fadingInProgress = false;
  }
}

