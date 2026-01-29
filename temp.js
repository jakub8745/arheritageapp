class FadingObject3D extends THREE.Object3D {
    constructor(material) {
        super();
        this.material = material || new THREE.MeshStandardMaterial({
            transparent: true, opacity: 0
        });
        this._isVisible = false;
        this.fadeDuration = 5000; // Duration of fade out in milliseconds
        this.delayBeforeFade = 3000; // Delay before starting fade out
        this.fadeTimeout = null;
        this._makeFadeOut = false;
        this.fadingInProgress = false;
        this.rafId = null; // Store the ID of the requestAnimationFrame to cancel it properly
    }

    set makeFadeOut(value) {
        if (value === this._makeFadeOut) return; // No change, do nothing
        this._makeFadeOut = value;
        if (value) {
            if (!this.fadingInProgress) {
                this.prepareFadeOut();
            }
        } else {
            this.stopFading();
        }
    }

    get makeFadeOut() {
        return this._makeFadeOut;
    }

    prepareFadeOut() {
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
        this.rafId = requestAnimationFrame(fadeOutStep);
    }

    completeFadeOut() {
        if (this.rafId) {
            cancelAnimationFrame(this.rafId); // Cancel the ongoing animation frame request
            this.rafId = null;
        }
        this.material.opacity = 0;
        this._isVisible = false;
        super.visible = false;
        this._makeFadeOut = false;
        this.fadingInProgress = false;
    }

    stopFading() {
        if (this.fadeTimeout) {
            clearTimeout(this.fadeTimeout);
            this.fadeTimeout = null;
        }
        if (this.rafId) {
            cancelAnimationFrame(this.rafId); // Ensure no animation frame requests are left hanging
            this.rafId = null;
        }
        this.material.opacity = 1;
        this._isVisible = true;
        super.visible = true;
        this.fadingInProgress = false;
    }
}
