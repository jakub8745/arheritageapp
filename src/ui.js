import { XRButton } from "three/examples/jsm/webxr/XRButton.js";

export function createUi(renderer) {
  const progressBarEl = document.getElementById("progressBar");
  const statusEl = document.getElementById("status");
  let xrButtonAppended = false;

  function showStatus(message, type = "info") {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.className = type;
  }

  function hideStatus() {
    if (!statusEl) return;
    statusEl.textContent = "";
    statusEl.className = "";
  }

  function ensureXRButton() {
    if (xrButtonAppended) return;
    const xrButton = XRButton.createButton(renderer, {
      optionalFeatures: ["light-estimation"],
      requiredFeatures: ["hit-test"],
    });
    document.body.appendChild(xrButton);
    xrButtonAppended = true;
  }

  function updateLoader(progress) {
    if (!progressBarEl) return;
    const clampedProgress = Math.min(100, Math.max(0, Number(progress) || 0));
    progressBarEl.style.width = clampedProgress + "%";
  }

  function completeLoading({ hideMessage = true } = {}) {
    document.getElementById("progressContainer")?.classList.add("is-complete");
    ensureXRButton();
    if (hideMessage) hideStatus();
  }

  return {
    ensureXRButton,
    hideStatus,
    showStatus,
    updateLoader,
    completeLoading,
  };
}
