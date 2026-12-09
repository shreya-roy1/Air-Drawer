/**
 * TransformEngine: Applies non-destructive move/scale/rotate transforms to strokes.
 * Strokes retain their original point data; transforms are applied at render time.
 */
export class TransformEngine {
  constructor(strokeManager, onTransformChange = null) {
    this.strokeManager = strokeManager;
    this.onTransformChange = onTransformChange;

    // Selection state
    this.selectedStrokeId = null;
    this.lastX = null;
    this.lastY = null;
    this.moveThreshold = 140; // px distance to grab

    // Track active mode so snapRotation only fires after CTRL_ROTATE
    this.activeMode = null;
    this.hasRotated = false;

    // Inertia (stored in world units)
    this.velocityX = 0;
    this.velocityY = 0;
    this.velocityZ = 0;
    this.inertiaDecay = 0.92;
    this.inertiaActive = false;
    this._inertiaFrame = null;
  }

  // ========================
  // SELECTION
  // ========================

  selectNearest(x, y, projectFn = null, { fallbackNearest = false } = {}) {
    if (this.selectedStrokeId !== null) return;

    let closestWithinThresholdId = null;
    let closestWithinThresholdDist = this.moveThreshold;
    let closestOverallId = null;
    let closestOverallDist = Infinity;

    for (const stroke of this.strokeManager.getAllStrokes()) {
      const tPoints = TransformEngine.getTransformedPoints(stroke);
      const pts = projectFn ? tPoints.map((pt) => projectFn(pt)) : tPoints;

      for (let i = 0; i < pts.length - 1; i++) {
        const dist = this._distToSegment(x, y, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
        if (dist < closestOverallDist) {
          closestOverallDist = dist;
          closestOverallId = stroke.id;
        }
        if (dist < closestWithinThresholdDist) {
          closestWithinThresholdDist = dist;
          closestWithinThresholdId = stroke.id;
        }
      }
      if (pts.length === 1) {
        const dx = x - pts[0].x;
        const dy = y - pts[0].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < closestOverallDist) {
          closestOverallDist = dist;
          closestOverallId = stroke.id;
        }
        if (dist < closestWithinThresholdDist) {
          closestWithinThresholdDist = dist;
          closestWithinThresholdId = stroke.id;
        }
      }
    }

    const chosenId = closestWithinThresholdId !== null
      ? closestWithinThresholdId
      : (fallbackNearest ? closestOverallId : null);

    if (chosenId !== null) {
      this.selectedStrokeId = chosenId;
      this.lastX = x;
      this.lastY = y;
      this._stopInertia();
    }
  }

  _distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    if (dx === 0 && dy === 0) return Math.sqrt((px - x1) ** 2 + (py - y1) ** 2);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
    const nx = x1 + t * dx;
    const ny = y1 + t * dy;
    return Math.sqrt((px - nx) ** 2 + (py - ny) ** 2);
  }

  getSelectedStrokeId() {
    return this.selectedStrokeId;
  }

  // ========================
  // MOVE
  // ========================

  handleMove(x, y, projectFn = null, globalRotation = null, { fallbackNearest = false } = {}) {
    this.activeMode = 'CTRL_MOVE';

    if (this.selectedStrokeId === null) {
      this.selectNearest(x, y, projectFn, { fallbackNearest });
      return;
    }

    const stroke = this.strokeManager.getStroke(this.selectedStrokeId);
    if (!stroke) return;

    if (this.lastX !== null && this.lastY !== null) {
      const dxScreen = x - this.lastX;
      const dyScreen = y - this.lastY;

      // Approximate perspective scale at stroke center so screen delta matches world motion
      let projScale = 1;
      if (projectFn && stroke.points.length > 0) {
        const tPts = TransformEngine.getTransformedPoints(stroke);
        const mid = tPts[Math.floor(tPts.length / 2)];
        const projected = projectFn(mid);
        if (projected?.scale > 0.1) {
          projScale = projected.scale;
        }
      }

      const sx = dxScreen / projScale;
      const sy = dyScreen / projScale;

      // Convert camera-space delta into world-space delta via inverse of globalRotation
      const rotX = globalRotation?.x || 0;
      const rotY = globalRotation?.y || 0;
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);

      const y1 = sy * cosX;
      const z1 = -sy * sinX;
      const dxWorld = sx * cosY - z1 * sinY;
      const dyWorld = y1;
      const dzWorld = sx * sinY + z1 * cosY;

      stroke.transform.tx += dxWorld;
      stroke.transform.ty += dyWorld;
      stroke.transform.tz = (stroke.transform.tz || 0) + dzWorld;
      this.onTransformChange?.(stroke.id, stroke.transform);

      this.velocityX = dxWorld;
      this.velocityY = dyWorld;
      this.velocityZ = dzWorld;
    }

    this.lastX = x;
    this.lastY = y;
  }

  // ========================
  // SCALE
  // ========================

  handleScale(pinchDelta) {
    this.activeMode = 'CTRL_SCALE';
    if (this.selectedStrokeId === null) return;

    const stroke = this.strokeManager.getStroke(this.selectedStrokeId);
    if (!stroke) return;

    const scaleFactor = Math.max(0.82, Math.min(1.22, 1 + (pinchDelta * 5.0)));
    stroke.transform.scale *= scaleFactor;
    stroke.transform.scale = Math.max(0.1, Math.min(5, stroke.transform.scale));
    this.onTransformChange?.(stroke.id, stroke.transform);
  }

  // ========================
  // ROTATE
  // ========================

  handleRotate(angleDelta) {
    this.activeMode = 'CTRL_ROTATE';
    this.hasRotated = true;
    if (this.selectedStrokeId === null) return;

    const stroke = this.strokeManager.getStroke(this.selectedStrokeId);
    if (!stroke) return;

    stroke.transform.rotation += angleDelta;
    this.onTransformChange?.(stroke.id, stroke.transform);
  }

  /**
   * Preserve user's rotated angle on release, snapping only within ±4° of 90° cardinal axes.
   */
  snapRotation() {
    if (this.selectedStrokeId === null) return;
    const stroke = this.strokeManager.getStroke(this.selectedStrokeId);
    if (!stroke) return;

    const cardinal = Math.PI / 2;
    const nearest = Math.round(stroke.transform.rotation / cardinal) * cardinal;
    const tolerance = (4 * Math.PI) / 180;
    if (Math.abs(stroke.transform.rotation - nearest) <= tolerance) {
      stroke.transform.rotation = nearest;
      this.onTransformChange?.(stroke.id, stroke.transform);
    }
  }

  // ========================
  // RELEASE + INERTIA
  // ========================

  releaseAll() {
    if (this.selectedStrokeId !== null) {
      if (this.hasRotated) {
        this.snapRotation();
      }

      if (
        this.activeMode === 'CTRL_MOVE' &&
        (Math.abs(this.velocityX) > 0.5 || Math.abs(this.velocityY) > 0.5 || Math.abs(this.velocityZ) > 0.5)
      ) {
        this._startInertia();
      }
    }

    this.selectedStrokeId = null;
    this.lastX = null;
    this.lastY = null;
    this.activeMode = null;
    this.hasRotated = false;
  }

  _startInertia() {
    const strokeId = this.selectedStrokeId;
    this.inertiaActive = true;

    const tick = () => {
      const stroke = this.strokeManager.getStroke(strokeId);
      if (!stroke || !this.inertiaActive) {
        this.inertiaActive = false;
        return;
      }

      this.velocityX *= this.inertiaDecay;
      this.velocityY *= this.inertiaDecay;
      this.velocityZ *= this.inertiaDecay;

      stroke.transform.tx += this.velocityX;
      stroke.transform.ty += this.velocityY;
      stroke.transform.tz = (stroke.transform.tz || 0) + this.velocityZ;
      this.onTransformChange?.(stroke.id, stroke.transform);

      if (
        Math.abs(this.velocityX) < 0.1 &&
        Math.abs(this.velocityY) < 0.1 &&
        Math.abs(this.velocityZ) < 0.1
      ) {
        this.inertiaActive = false;
        return;
      }

      this._inertiaFrame = requestAnimationFrame(tick);
    };

    this._inertiaFrame = requestAnimationFrame(tick);
  }

  _stopInertia() {
    this.inertiaActive = false;
    if (this._inertiaFrame) {
      cancelAnimationFrame(this._inertiaFrame);
      this._inertiaFrame = null;
    }
    this.velocityX = 0;
    this.velocityY = 0;
    this.velocityZ = 0;
  }

  // ========================
  // STATIC UTILITY: Apply transform to points for rendering
  // ========================

  static getTransformedPoints(stroke) {
    const { tx = 0, ty = 0, tz = 0, scale = 1, rotation = 0 } = stroke.transform;

    let cx = 0;
    let cy = 0;
    for (const p of stroke.points) {
      cx += p.x;
      cy += p.y;
    }
    cx /= stroke.points.length;
    cy /= stroke.points.length;

    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);

    return stroke.points.map((p) => {
      const x = (p.x - cx) * scale;
      const y = (p.y - cy) * scale;

      const rx = x * cos - y * sin;
      const ry = x * sin + y * cos;

      return {
        x: rx + cx + tx,
        y: ry + cy + ty,
        z: (p.z ?? 0) + tz,
      };
    });
  }
}
