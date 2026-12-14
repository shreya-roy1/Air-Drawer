let handsScriptPromise = null;
let warmupPromise = null;

function getAssetBaseUrl() {
  if (typeof document !== 'undefined' && document.baseURI) {
    return new URL('mediapipe/hands/', document.baseURI).href;
  }
  const base = import.meta.env.BASE_URL || '/';
  return `${base.endsWith('/') ? base : `${base}/`}mediapipe/hands/`;
}

function loadHandsScript(assetBase) {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('MediaPipe Hands requires a browser environment.'));
  }
  if (window.Hands) {
    return Promise.resolve(window.Hands);
  }
  if (handsScriptPromise) {
    return handsScriptPromise;
  }

  handsScriptPromise = new Promise((resolve, reject) => {
    const scriptUrl = `${assetBase}hands.js`;
    const existing = document.querySelector(`script[data-mediapipe-hands="true"]`);

    const onReady = () => {
      if (window.Hands) {
        resolve(window.Hands);
      } else {
        handsScriptPromise = null;
        reject(new Error('MediaPipe Hands script loaded but window.Hands is missing.'));
      }
    };

    const onFail = () => {
      handsScriptPromise = null;
      reject(new Error(`Failed to load MediaPipe Hands runtime from ${scriptUrl}.`));
    };

    if (existing) {
      if (window.Hands) {
        resolve(window.Hands);
        return;
      }
      existing.addEventListener('load', onReady, { once: true });
      existing.addEventListener('error', onFail, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = scriptUrl;
    script.async = true;
    script.dataset.mediapipeHands = 'true';
    script.addEventListener('load', onReady, { once: true });
    script.addEventListener('error', onFail, { once: true });
    document.head.appendChild(script);
  });

  return handsScriptPromise;
}

export class HandTracker {
  constructor(onResults) {
    this.onResultsCallback = onResults;
    this.assetBase = getAssetBaseUrl();
    this.hands = null;
    this.closed = false;
    this.initialized = false;
    this._initPromise = null;
  }

  async initialize() {
    if (this.closed) return;
    if (this.initialized && this.hands) return;
    if (this._initPromise) return this._initPromise;

    this._initPromise = (async () => {
      const HandsConstructor = await loadHandsScript(this.assetBase);
      if (this.closed) return;

      const hands = new HandsConstructor({
        locateFile: (file) => `${this.assetBase}${file}`,
      });

      hands.setOptions({
        maxNumHands: 2,
        modelComplexity: 1,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      hands.onResults((results) => {
        if (!this.closed) {
          this.onResultsCallback?.(results);
        }
      });

      try {
        await hands.initialize();
      } catch (err) {
        const message = err?.message || String(err);
        if (
          typeof window !== 'undefined' &&
          typeof window.createMediapipeSolutionsWasm !== 'function'
        ) {
          throw new Error(
            'MediaPipe Hands WASM runtime failed to load. Check /mediapipe/hands/ assets and reload.'
          );
        }
        throw new Error(`MediaPipe Hands failed to initialize: ${message}`);
      }

      if (
        typeof window !== 'undefined' &&
        typeof window.createMediapipeSolutionsWasm !== 'function'
      ) {
        throw new Error(
          'MediaPipe Hands WASM runtime failed to load. Check /mediapipe/hands/ assets and reload.'
        );
      }

      if (this.closed) {
        try {
          await hands.close();
        } catch {
          // Ignore cleanup errors if already closed
        }
        return;
      }

      this.hands = hands;
      this.initialized = true;
    })();

    try {
      await this._initPromise;
    } finally {
      this._initPromise = null;
    }
  }

  async send(image) {
    if (this.closed) return;
    if (!this.initialized || !this.hands) {
      await this.initialize();
    }
    if (this.closed || !this.hands) return;
    await this.hands.send({ image });
  }

  async close() {
    if (this.closed) return;
    this.closed = true;
    this.initialized = false;
    const hands = this.hands;
    this.hands = null;
    if (hands) {
      try {
        await hands.close();
      } catch (err) {
        console.warn('Error closing MediaPipe Hands:', err);
      }
    }
  }

  static getLandmark(results, index) {
    if (results?.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      return results.multiHandLandmarks[0][index];
    }
    return null;
  }

  static isFingerUp(landmarks, fingerIndex) {
    const tip = landmarks[fingerIndex * 4 + 4];
    const pip = landmarks[fingerIndex * 4 + 2];
    return tip.y < pip.y;
  }

  /**
   * Non-blocking background warmup triggered on the opening screen so WASM/TFLite
   * assets are already fetched and cached before the user enters the studio.
   */
  static warmup() {
    if (typeof window === 'undefined') return Promise.resolve();
    if (warmupPromise) return warmupPromise;

    const assetBase = getAssetBaseUrl();
    warmupPromise = (async () => {
      try {
        await loadHandsScript(assetBase);
        const preloadFiles = [
          'hands_solution_packed_assets_loader.js',
          'hands_solution_simd_wasm_bin.js',
          'hands.binarypb',
          'hand_landmark_full.tflite',
          'hands_solution_packed_assets.data',
          'hands_solution_simd_wasm_bin.wasm',
          'hands_solution_simd_wasm_bin.data',
        ];
        await Promise.allSettled(
          preloadFiles.map((file) => fetch(`${assetBase}${file}`, { credentials: 'same-origin' }))
        );
      } catch {
        // Non-fatal; CameraView handles and surfaces load errors if they occur
      }
    })();

    return warmupPromise;
  }
}
