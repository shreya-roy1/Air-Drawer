import {
  GestureController,
  GESTURES,
  dist2D,
  isFingerExtended,
  isThumbStickingOut,
  isThumbIndexPinch,
} from './gestureController';

/**
 * Control gestures for the secondary (non-dominant) hand.
 */
export const CONTROL_GESTURES = {
  IDLE: 'CTRL_IDLE',
  MOVE: 'CTRL_MOVE',
  SCALE: 'CTRL_SCALE',
  ROTATE: 'CTRL_ROTATE',
  CLOSED_FIST: 'CTRL_CLOSED_FIST',
};

const ENTRY_CONFIRMATION_FRAMES = {
  [CONTROL_GESTURES.MOVE]: 2,
  [CONTROL_GESTURES.SCALE]: 2,
  [CONTROL_GESTURES.ROTATE]: 2,
  [CONTROL_GESTURES.CLOSED_FIST]: 2,
};

/**
 * Interprets gestures from two hands simultaneously.
 * Primary hand (right by default, or single visible hand) -> drawing gestures
 * Secondary hand (left by default) -> control/transform gestures
 */
export class GestureInterpreter {
  constructor() {
    this.primaryController = new GestureController();

    // Scale / rotate deltas
    this.lastPinchDistance = null;
    this.lastHandAngle = null;

    // Temporal anchor tracking (palm center landmark 9) to keep hand roles stable
    this.lastPrimaryAnchor = null;
    this.lastSecondaryAnchor = null;
    this._smoothedHandScale = null;

    // Entry confirmation & exit hysteresis for secondary control gestures
    this._activeControlGesture = CONTROL_GESTURES.IDLE;
    this._pendingControlGesture = CONTROL_GESTURES.IDLE;
    this._pendingControlFrames = 0;
    this._idleFrameCount = 0;
    this._idleFramesRequired = 4;
  }

  _resetSecondaryState() {
    this.lastPinchDistance = null;
    this.lastHandAngle = null;
    this._activeControlGesture = CONTROL_GESTURES.IDLE;
    this._pendingControlGesture = CONTROL_GESTURES.IDLE;
    this._pendingControlFrames = 0;
    this._idleFrameCount = 0;
  }

  /**
   * Process results from MediaPipe Hands.
   * @param {Object} results - MediaPipe results with multiHandLandmarks and multiHandedness
   * @param {{ lockPrimary?: boolean, aspectRatio?: number }} options
   * @returns {{ primary, secondary }} - Gesture data for both hands
   */
  interpret(results, { lockPrimary = false, aspectRatio = 1 } = {}) {
    const safeAspect = aspectRatio > 0 ? aspectRatio : 1;

    const output = {
      primary: {
        gesture: GESTURES.IDLE,
        landmark: null,      // Index fingertip (landmark 8) with smoothed Z
        fingertips: [],
        landmarks: null,     // Full 21-landmark array for skeleton rendering
        estimatedZ: 5.0,
      },
      secondary: {
        gesture: CONTROL_GESTURES.IDLE,
        landmark: null,
        fingertips: [],
        landmarks: null,     // Full 21-landmark array for skeleton rendering
        pinchDelta: 0,
        angleDelta: 0,
      },
    };

    const allLandmarks = results?.multiHandLandmarks;
    if (!allLandmarks || allLandmarks.length === 0) {
      this.lastPrimaryAnchor = null;
      this.lastSecondaryAnchor = null;
      this._smoothedHandScale = null;
      this._resetSecondaryState();
      return output;
    }

    // --- Assign roles stably using temporal continuity + handedness + screen-side fallback ---
    let primaryLandmarks = null;
    let secondaryLandmarks = null;
    const handCount = allLandmarks.length;

    if (handCount === 1) {
      const onlyHand = allLandmarks[0];
      const onlyAnchor = onlyHand[9];

      // If actively drawing and the remaining hand is clearly the secondary hand, do not hijack stroke
      if (
        lockPrimary &&
        this.lastPrimaryAnchor &&
        this.lastSecondaryAnchor &&
        dist2D(onlyAnchor, this.lastSecondaryAnchor) < 0.16 &&
        dist2D(onlyAnchor, this.lastPrimaryAnchor) > 0.24
      ) {
        secondaryLandmarks = onlyHand;
      } else {
        primaryLandmarks = onlyHand;
      }
    } else {
      let primaryIdx = -1;

      // 1. Keep primary anchored to the previously tracked primary hand
      if (this.lastPrimaryAnchor) {
        let bestDist = Infinity;
        let bestIdx = -1;
        for (let i = 0; i < handCount; i++) {
          const d = dist2D(allLandmarks[i][9], this.lastPrimaryAnchor);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        if (bestIdx !== -1 && (lockPrimary || bestDist < 0.35)) {
          primaryIdx = bestIdx;
        }
      }

      // 2. Otherwise assign by MediaPipe handedness ('Left' = user's right = primary) if distinct
      if (primaryIdx === -1 && results.multiHandedness) {
        const leftIndices = [];
        for (let i = 0; i < handCount; i++) {
          if (results.multiHandedness[i]?.label === 'Left') {
            leftIndices.push(i);
          }
        }
        if (leftIndices.length === 1) {
          primaryIdx = leftIndices[0];
        }
      }

      // 3. Fallback: pick the hand on the user's right side of the mirrored feed (smallest x)
      if (primaryIdx === -1) {
        let minX = Infinity;
        for (let i = 0; i < handCount; i++) {
          if (allLandmarks[i][9].x < minX) {
            minX = allLandmarks[i][9].x;
            primaryIdx = i;
          }
        }
      }

      primaryLandmarks = allLandmarks[primaryIdx];

      // Assign secondary to the closest remaining hand to lastSecondaryAnchor (or first non-primary)
      let secondaryIdx = -1;
      if (this.lastSecondaryAnchor) {
        let bestDist = Infinity;
        for (let i = 0; i < handCount; i++) {
          if (i === primaryIdx) continue;
          const d = dist2D(allLandmarks[i][9], this.lastSecondaryAnchor);
          if (d < bestDist) {
            bestDist = d;
            secondaryIdx = i;
          }
        }
      }
      if (secondaryIdx === -1) {
        for (let i = 0; i < handCount; i++) {
          if (i !== primaryIdx) {
            secondaryIdx = i;
            break;
          }
        }
      }
      if (secondaryIdx !== -1) {
        secondaryLandmarks = allLandmarks[secondaryIdx];
      }
    }

    // Update temporal anchors
    this.lastPrimaryAnchor = primaryLandmarks ? { x: primaryLandmarks[9].x, y: primaryLandmarks[9].y } : null;
    this.lastSecondaryAnchor = secondaryLandmarks ? { x: secondaryLandmarks[9].x, y: secondaryLandmarks[9].y } : null;

    // --- Process Primary Hand ---
    if (primaryLandmarks) {
      output.primary.gesture = this.primaryController.update(primaryLandmarks, safeAspect);
      output.primary.landmarks = primaryLandmarks;

      const wrist = primaryLandmarks[0];
      const middleBase = primaryLandmarks[9];
      const rawScale = dist2D(wrist, middleBase, safeAspect);
      if (this._smoothedHandScale === null) {
        this._smoothedHandScale = rawScale;
      } else {
        this._smoothedHandScale = this._smoothedHandScale * 0.85 + rawScale * 0.15;
      }

      const rawEstimatedZ = 1.0 / (this._smoothedHandScale + 0.001);
      const estimatedZ = Math.max(2.5, Math.min(12.5, rawEstimatedZ));
      const normalizedZ = (5.0 - estimatedZ) * 0.15;

      output.primary.estimatedZ = estimatedZ;
      output.primary.landmark = {
        x: primaryLandmarks[8].x,
        y: primaryLandmarks[8].y,
        z: normalizedZ,
      };
      output.primary.fingertips = [4, 8, 12, 16, 20].map((i) => primaryLandmarks[i]);
    } else {
      this._smoothedHandScale = null;
    }

    // --- Process Secondary Hand (with resilient entry confirmation & exit hysteresis) ---
    if (secondaryLandmarks) {
      const detected = this._detectControlGesture(secondaryLandmarks, safeAspect);
      const rawGesture = detected.gesture;
      let resolvedGesture = this._activeControlGesture;

      if (rawGesture === CONTROL_GESTURES.IDLE) {
        this._pendingControlFrames = Math.max(0, this._pendingControlFrames - 1);
        if (this._pendingControlFrames === 0) {
          this._pendingControlGesture = CONTROL_GESTURES.IDLE;
        }

        if (this._activeControlGesture !== CONTROL_GESTURES.IDLE) {
          this._idleFrameCount++;
          if (this._idleFrameCount >= this._idleFramesRequired) {
            this._activeControlGesture = CONTROL_GESTURES.IDLE;
            resolvedGesture = CONTROL_GESTURES.IDLE;
            this.lastPinchDistance = null;
            this.lastHandAngle = null;
          }
        }
      } else if (rawGesture === this._activeControlGesture) {
        this._idleFrameCount = 0;
        this._pendingControlGesture = CONTROL_GESTURES.IDLE;
        this._pendingControlFrames = 0;
        resolvedGesture = rawGesture;
      } else {
        this._idleFrameCount = 0;
        if (this._pendingControlGesture === rawGesture) {
          this._pendingControlFrames++;
        } else {
          this._pendingControlGesture = rawGesture;
          this._pendingControlFrames = 1;
        }

        const required = ENTRY_CONFIRMATION_FRAMES[rawGesture] || 2;
        if (this._pendingControlFrames >= required) {
          this._activeControlGesture = rawGesture;
          this._pendingControlGesture = CONTROL_GESTURES.IDLE;
          this._pendingControlFrames = 0;
          resolvedGesture = rawGesture;
          detected.pinchDelta = 0;
          detected.angleDelta = 0;
        }
      }

      output.secondary.gesture = resolvedGesture;
      output.secondary.landmarks = secondaryLandmarks;
      output.secondary.landmark = secondaryLandmarks[8];
      output.secondary.fingertips = [4, 8, 12, 16, 20].map((i) => secondaryLandmarks[i]);
      output.secondary.pinchDelta = resolvedGesture === rawGesture ? detected.pinchDelta : 0;
      output.secondary.angleDelta = resolvedGesture === rawGesture ? detected.angleDelta : 0;
    } else {
      this._resetSecondaryState();
    }

    return output;
  }

  /**
   * Detect raw control gesture from secondary hand landmarks.
   */
  _detectControlGesture(landmarks, aspectRatio = 1) {
    const result = { gesture: CONTROL_GESTURES.IDLE, pinchDelta: 0, angleDelta: 0 };

    const wrist = landmarks[0];
    const middleBase = landmarks[9];
    const handScale = dist2D(wrist, middleBase, aspectRatio) || 1.0;

    const indexUp = isFingerExtended(landmarks, 1, { strict: true, aspectRatio });
    const middleUp = isFingerExtended(landmarks, 2, { strict: true, aspectRatio });
    const ringUp = isFingerExtended(landmarks, 3, { strict: true, aspectRatio });
    const pinkyUp = isFingerExtended(landmarks, 4, { strict: true, aspectRatio });

    const thumbTip = landmarks[4];
    const indexTip = landmarks[8];

    // Aspect-corrected hand angle (wrist -> middle finger base)
    const handAngle = Math.atan2(
      middleBase.y - wrist.y,
      (middleBase.x - wrist.x) * aspectRatio
    );

    // === SCALE: Pinch to enter, stay active while spreading/closing up to wide threshold ===
    const pinchDist2D = dist2D(thumbTip, indexTip, aspectRatio);
    const relativePinch2D = pinchDist2D / handScale;
    const inScaleMode = (
      this._activeControlGesture === CONTROL_GESTURES.SCALE ||
      this._pendingControlGesture === CONTROL_GESTURES.SCALE
    );
    const isFullOpenPalm = indexUp && middleUp && ringUp && pinkyUp;
    const indexForward = dist2D(wrist, indexTip, aspectRatio) > dist2D(wrist, landmarks[5], aspectRatio) * 1.10;

    const { isPinching } = isThumbIndexPinch(landmarks, handScale, aspectRatio);
    const continueScale = inScaleMode && indexForward && !isFullOpenPalm && relativePinch2D <= 0.85;

    if (isPinching || continueScale) {
      result.gesture = CONTROL_GESTURES.SCALE;
      if (this.lastPinchDistance !== null) {
        result.pinchDelta = relativePinch2D - this.lastPinchDistance;
      }
      this.lastPinchDistance = relativePinch2D;
      this.lastHandAngle = null;
      return result;
    }
    this.lastPinchDistance = null;

    // === CLOSED FIST: All 4 fingers curled in and thumb not sticking straight out ===
    const thumbOut = isThumbStickingOut(landmarks, handScale, aspectRatio);
    if (!indexUp && !middleUp && !ringUp && !pinkyUp && !thumbOut) {
      result.gesture = CONTROL_GESTURES.CLOSED_FIST;
      this.lastPinchDistance = null;
      this.lastHandAngle = null;
      return result;
    }

    // === ROTATE: All 4 fingers extended + wrist twist ===
    if (isFullOpenPalm) {
      result.gesture = CONTROL_GESTURES.ROTATE;
      if (this.lastHandAngle !== null) {
        result.angleDelta = handAngle - this.lastHandAngle;
        if (Math.abs(result.angleDelta) > Math.PI) result.angleDelta = 0;
      }
      this.lastHandAngle = handAngle;
      return result;
    }
    this.lastHandAngle = null;

    // === MOVE: Two fingers up (index + middle) ===
    if (indexUp && middleUp && !ringUp && !pinkyUp) {
      result.gesture = CONTROL_GESTURES.MOVE;
      return result;
    }

    return result;
  }
}
