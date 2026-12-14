export const GESTURES = {
  IDLE: 'IDLE',
  DRAW: 'DRAW',
  LINE: 'LINE',
  MOVE: 'MOVE',
  HOVER: 'HOVER',
  ERASE: 'ERASE',
  CLEAR: 'CLEAR',
};

export function dist2D(p1, p2, aspectRatio = 1) {
  return Math.hypot((p1.x - p2.x) * aspectRatio, p1.y - p2.y);
}

/**
 * Compute cosine of the PIP joint angle (MCP -> PIP vs PIP -> TIP) in aspect-corrected space.
 */
export function getFingerCosPip(landmarks, fingerIndex, aspectRatio = 1) {
  const mcp = landmarks[fingerIndex * 4 + 1];
  const pip = landmarks[fingerIndex * 4 + 2];
  const tip = landmarks[fingerIndex * 4 + 4];

  const v1x = (pip.x - mcp.x) * aspectRatio;
  const v1y = pip.y - mcp.y;
  const v2x = (tip.x - pip.x) * aspectRatio;
  const v2y = tip.y - pip.y;
  const len1 = Math.hypot(v1x, v1y);
  const len2 = Math.hypot(v2x, v2y);

  if (len1 <= 1e-5 || len2 <= 1e-5) return 0;
  return (v1x * v2x + v1y * v2y) / (len1 * len2);
}

/**
 * Determine whether a non-thumb finger (1: Index, 2: Middle, 3: Ring, 4: Pinky)
 * is genuinely extended in aspect-corrected coordinates.
 */
export function isFingerExtended(landmarks, fingerIndex, { strict = false, aspectRatio = 1 } = {}) {
  const wrist = landmarks[0];
  const mcp = landmarks[fingerIndex * 4 + 1];
  const pip = landmarks[fingerIndex * 4 + 2];
  const tip = landmarks[fingerIndex * 4 + 4];

  const cosPip = getFingerCosPip(landmarks, fingerIndex, aspectRatio);
  const dWristTip = dist2D(wrist, tip, aspectRatio);
  const dWristPip = dist2D(wrist, pip, aspectRatio);
  const dWristMcp = dist2D(wrist, mcp, aspectRatio);

  if (strict) {
    return (
      dWristTip > dWristPip * 1.04 &&
      dWristTip > dWristMcp * 1.10 &&
      cosPip > 0.12
    );
  }

  return (
    dWristTip > dWristPip * 1.02 &&
    dWristTip > dWristMcp * 1.05 &&
    cosPip > -0.05
  );
}

/**
 * Check whether the thumb is clearly sticking out away from the palm/knuckles
 * (thumbs-up, thumbs-down, or shaka) rather than resting across a closed fist.
 */
export function isThumbStickingOut(landmarks, handScale, aspectRatio = 1) {
  const thumbTip = landmarks[4];
  const indexMCP = landmarks[5];
  const middlePIP = landmarks[10];
  const pinkyMCP = landmarks[17];

  const dIndexMcp = dist2D(thumbTip, indexMCP, aspectRatio) / handScale;
  const dMiddlePip = dist2D(thumbTip, middlePIP, aspectRatio) / handScale;
  const dPinkyMcp = dist2D(thumbTip, pinkyMCP, aspectRatio) / handScale;

  return dIndexMcp > 0.56 && dMiddlePip > 0.48 && dPinkyMcp > 0.68;
}

/**
 * Shared 3D-weighted thumb+index pinch detector in aspect-corrected coordinates.
 */
export function isThumbIndexPinch(landmarks, handScale, aspectRatio = 1) {
  const wrist = landmarks[0];
  const indexMCP = landmarks[5];
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];

  // Require the index tip to reach forward past the MCP knuckle (not tucked into a fist)
  if (dist2D(wrist, indexTip, aspectRatio) <= dist2D(wrist, indexMCP, aspectRatio) * 1.10) {
    return { isPinching: false, pinchDist2D: Infinity, relativePinch2D: Infinity };
  }

  const pinchDist2D = dist2D(thumbTip, indexTip, aspectRatio);
  const dz = ((thumbTip.z ?? 0) - (indexTip.z ?? 0)) * aspectRatio;
  const pinchDist3D = Math.hypot(
    (thumbTip.x - indexTip.x) * aspectRatio,
    thumbTip.y - indexTip.y,
    dz * 0.6
  );

  const relativePinch2D = pinchDist2D / handScale;
  const relativePinch3D = pinchDist3D / handScale;
  const indexCosPip = getFingerCosPip(landmarks, 1, aspectRatio);

  const isPinching = (
    relativePinch2D < 0.30 &&
    relativePinch3D < 0.45 &&
    (indexCosPip < 0.90 || relativePinch2D < 0.22)
  );

  return { isPinching, pinchDist2D, relativePinch2D };
}

export class GestureController {
  constructor() {
    this.currentGesture = GESTURES.IDLE;
    this.lastGesture = GESTURES.IDLE;
    this.gestureStartTime = Date.now();

    // Debounce frame count for destructive CLEAR (fist) gesture
    this.clearFrameCount = 0;
    this.clearFramesRequired = 5;

    // Confirmation frames before entering ERASE
    this.eraseFrameCount = 0;
    this.eraseFramesRequired = 2;

    // Confirmation frames before entering LINE / MOVE so brief transitions don't misfire
    this.twoFingerPendingGesture = GESTURES.IDLE;
    this.twoFingerFrameCount = 0;
    this.twoFingerFramesRequired = 2;

    // Grace period for holding DRAW across brief 1-4 frame classification wobbles
    this.drawReleaseCount = 0;
    this.drawReleaseFramesRequired = 4;
  }

  detectGesture(landmarks, aspectRatio = 1) {
    if (!landmarks) return GESTURES.IDLE;

    const wrist = landmarks[0];
    const middleBase = landmarks[9];
    const handScale = dist2D(wrist, middleBase, aspectRatio) || 1.0;

    const indexTip = landmarks[8];
    const middleTip = landmarks[12];

    const thumbOut = isThumbStickingOut(landmarks, handScale, aspectRatio);

    const indexUp = isFingerExtended(landmarks, 1, { strict: false, aspectRatio });
    const middleUp = isFingerExtended(landmarks, 2, { strict: true, aspectRatio });
    const ringUp = isFingerExtended(landmarks, 3, { strict: true, aspectRatio });
    const pinkyUp = isFingerExtended(landmarks, 4, { strict: true, aspectRatio });

    const ringRelaxed = isFingerExtended(landmarks, 3, { strict: false, aspectRatio });
    const pinkyRelaxed = isFingerExtended(landmarks, 4, { strict: false, aspectRatio });

    // 1. Pinch (Thumb + Index reaching forward to touch) -> ERASE
    const { isPinching } = isThumbIndexPinch(landmarks, handScale, aspectRatio);
    if (isPinching) {
      return GESTURES.ERASE;
    }

    // 2. Fist (All 4 fingers curled in and thumb not sticking out) -> CLEAR
    if (!indexUp && !middleUp && !ringUp && !pinkyUp && !thumbOut) {
      return GESTURES.CLEAR;
    }

    // 3. Open Palm (4-5 fingers: Index + Middle + Ring/Pinky extended) -> HOVER (safe cursor pause)
    const openCount = [indexUp, middleUp, ringRelaxed, pinkyRelaxed].filter(Boolean).length;
    if (indexUp && middleUp && openCount >= 3 && (ringUp || pinkyUp || openCount === 4)) {
      return GESTURES.HOVER;
    }

    // 4. Two Fingers (Index + Middle up, Ring & Pinky down) -> split by tip spread:
    //    Pressed together (< threshold) => Straight Vector LINE; Spread apart (V) => MOVE stroke
    if (indexUp && middleUp && !ringUp && !pinkyUp) {
      const tipSpread = dist2D(indexTip, middleTip, aspectRatio) / handScale;
      if (this.currentGesture === GESTURES.LINE) {
        return tipSpread <= 0.38 ? GESTURES.LINE : GESTURES.MOVE;
      }
      if (this.currentGesture === GESTURES.MOVE) {
        return tipSpread >= 0.31 ? GESTURES.MOVE : GESTURES.LINE;
      }
      return tipSpread < 0.34 ? GESTURES.LINE : GESTURES.MOVE;
    }

    // 5. Index finger extended (relaxed middle/ring/pinky ignored) -> DRAW
    if (indexUp) {
      return GESTURES.DRAW;
    }

    return GESTURES.IDLE;
  }

  update(landmarks, aspectRatio = 1) {
    const detected = this.detectGesture(landmarks, aspectRatio);
    let resolvedGesture = detected;

    // Debounce destructive CLEAR (fist)
    if (detected === GESTURES.CLEAR) {
      this.clearFrameCount++;
      this.eraseFrameCount = 0;
      if (this.clearFrameCount < this.clearFramesRequired) {
        resolvedGesture = GESTURES.IDLE;
      }
    } else {
      this.clearFrameCount = 0;
    }

    // Confirm ERASE across consecutive frames (stricter when mid-DRAW)
    if (detected === GESTURES.ERASE) {
      this.eraseFrameCount++;
      const requiredEraseFrames = this.currentGesture === GESTURES.DRAW
        ? this.eraseFramesRequired + 1
        : this.eraseFramesRequired;
      if (this.eraseFrameCount < requiredEraseFrames) {
        resolvedGesture = this.currentGesture === GESTURES.DRAW ? GESTURES.DRAW : GESTURES.IDLE;
      }
    } else {
      this.eraseFrameCount = 0;
    }

    // Confirm LINE / MOVE entry (2 frames) unless already in LINE/MOVE
    if (detected === GESTURES.LINE || detected === GESTURES.MOVE) {
      if (this.currentGesture === detected || this.currentGesture === GESTURES.LINE || this.currentGesture === GESTURES.MOVE) {
        this.twoFingerPendingGesture = detected;
        this.twoFingerFrameCount = this.twoFingerFramesRequired;
      } else {
        if (this.twoFingerPendingGesture === detected) {
          this.twoFingerFrameCount++;
        } else {
          this.twoFingerPendingGesture = detected;
          this.twoFingerFrameCount = 1;
        }
        if (this.twoFingerFrameCount < this.twoFingerFramesRequired) {
          resolvedGesture = this.currentGesture === GESTURES.DRAW ? GESTURES.DRAW : GESTURES.IDLE;
        }
      }
    } else {
      this.twoFingerPendingGesture = GESTURES.IDLE;
      this.twoFingerFrameCount = 0;
    }

    // Hold DRAW across brief 1-4 frame classification wobbles (unless intentionally making a fist, erase, line, move, or hover)
    if (this.currentGesture === GESTURES.DRAW) {
      if (resolvedGesture === GESTURES.DRAW) {
        this.drawReleaseCount = 0;
      } else if (
        resolvedGesture === GESTURES.ERASE ||
        resolvedGesture === GESTURES.CLEAR ||
        resolvedGesture === GESTURES.LINE ||
        resolvedGesture === GESTURES.MOVE ||
        resolvedGesture === GESTURES.HOVER ||
        this.clearFrameCount >= 2
      ) {
        this.drawReleaseCount = 0;
        if (this.clearFrameCount >= 2 && resolvedGesture !== GESTURES.CLEAR) {
          resolvedGesture = GESTURES.IDLE;
        }
      } else {
        this.drawReleaseCount++;
        if (this.drawReleaseCount <= this.drawReleaseFramesRequired) {
          resolvedGesture = GESTURES.DRAW;
        } else {
          this.drawReleaseCount = 0;
        }
      }
    } else {
      this.drawReleaseCount = 0;
    }

    if (resolvedGesture !== this.currentGesture) {
      this.lastGesture = this.currentGesture;
      this.currentGesture = resolvedGesture;
      this.gestureStartTime = Date.now();
    }

    return this.currentGesture;
  }
}
