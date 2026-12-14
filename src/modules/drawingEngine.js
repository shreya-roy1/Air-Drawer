import { TransformEngine } from './transformEngine';
import { mapLandmarkToScreen } from './videoCoords';

export class DrawingEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  clearCanvas() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /**
   * Project a 3D point (x, y, z) into 2D screen space with perspective and camera rotation.
   */
  projectPoint(pt, width, height, rotX, rotY) {
    const cx = width / 2;
    const cy = height / 2;

    // 1. Translate point to center of canvas
    const px = pt.x - cx;
    const py = pt.y - cy;
    const pz = pt.z !== undefined ? pt.z : 0;

    // 2. Rotate around Y-axis (yaw)
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const x1 = px * cosY + pz * sinY;
    const z1 = -px * sinY + pz * cosY;
    const y1 = py;

    // 3. Rotate around X-axis (pitch)
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);
    const x2 = x1;
    const y2 = y1 * cosX - z1 * sinX;
    const z2 = y1 * sinX + z1 * cosX;

    // 4. Perspective Projection
    const f = width * 0.85; // Focal length
    const scale = f / Math.max(10, f + z2);

    return {
      x: cx + x2 * scale,
      y: cy + y2 * scale,
      z: z2,
      scale: scale
    };
  }

  /**
   * Exact inverse of projectPoint: convert screen (screenX, screenY) at camera-space depth zCam
   * into world (x, y, z) coordinates so newly drawn ink sits directly under the fingertip cursor.
   */
  unprojectPoint(screenX, screenY, zCam, width, height, rotX, rotY) {
    const cx = width / 2;
    const cy = height / 2;
    const f = width * 0.85;
    const scale = f / Math.max(40, f + zCam);

    const x2 = (screenX - cx) / scale;
    const y2 = (screenY - cy) / scale;
    const z2 = zCam;

    // Inverse X-axis rotation (-rotX)
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);
    const x1 = x2;
    const y1 = y2 * cosX + z2 * sinX;
    const z1 = -y2 * sinX + z2 * cosX;

    // Inverse Y-axis rotation (-rotY)
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const px = x1 * cosY - z1 * sinY;
    const py = y1;
    const pz = x1 * sinY + z1 * cosY;

    return {
      x: cx + px,
      y: cy + py,
      z: pz,
    };
  }

  /**
   * Draw a full 3D receding wireframe grid room/tunnel with depth-attenuated lines and origin XYZ ticks.
   */
  drawGrid(width, height, estimatedZ, handX, handY, rotX, rotY, gridVisible) {
    if (!gridVisible) return;
    const ctx = this.ctx;
    ctx.save();

    const estZ = estimatedZ || 5.0;
    const scaleFactor = 5.0 / estZ;

    const hX = handX !== undefined && handX !== null ? handX : width / 2;
    const hY = handY !== undefined && handY !== null ? handY : height / 2;
    const dx = (hX - width / 2) * 0.12;
    const dy = (hY - height / 2) * 0.12;
    const cx = width / 2 + dx;
    const cy = height / 2 + dy;

    ctx.lineWidth = 1;

    const project = (x3d, y3d, z3d) => {
      const px = x3d;
      const py = y3d;
      const pz = z3d;

      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const x1 = px * cosY + pz * sinY;
      const z1 = -px * sinY + pz * cosY;
      const y1 = py;

      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const x2 = x1;
      const y2 = y1 * cosX - z1 * sinX;
      const z2 = y1 * sinX + z1 * cosX;

      const f = width * 0.85;
      const zScale = (z2 + f) * estZ / 5.0;
      const projScale = f / Math.max(40, zScale);

      return {
        x: cx + x2 * scaleFactor * projScale,
        y: cy + y2 * scaleFactor * projScale
      };
    };

    const halfW = width * 0.6;
    const halfH = height * 0.6;
    const zMin = -600;
    const zMax = 600;
    const zStep = 150;

    // 1. Longitudinal grid lines running along Z depth (Dusty Purple hairline)
    ctx.strokeStyle = 'rgba(168, 148, 181, 0.07)';
    const ySegments = [-halfH, -halfH * 0.5, 0, halfH * 0.5, halfH];
    ySegments.forEach(y => {
      ctx.beginPath();
      const pt1 = project(-halfW, y, zMin);
      const pt2 = project(-halfW, y, zMax);
      ctx.moveTo(pt1.x, pt1.y);
      ctx.lineTo(pt2.x, pt2.y);
      ctx.stroke();

      ctx.beginPath();
      const pt3 = project(halfW, y, zMin);
      const pt4 = project(halfW, y, zMax);
      ctx.moveTo(pt3.x, pt3.y);
      ctx.lineTo(pt4.x, pt4.y);
      ctx.stroke();
    });

    const xSegments = [-halfW, -halfW * 0.5, 0, halfW * 0.5, halfW];
    xSegments.forEach(x => {
      ctx.beginPath();
      const pt1 = project(x, -halfH, zMin);
      const pt2 = project(x, -halfH, zMax);
      ctx.moveTo(pt1.x, pt1.y);
      ctx.lineTo(pt2.x, pt2.y);
      ctx.stroke();

      ctx.beginPath();
      const pt3 = project(x, halfH, zMin);
      const pt4 = project(x, halfH, zMax);
      ctx.moveTo(pt3.x, pt3.y);
      ctx.lineTo(pt4.x, pt4.y);
      ctx.stroke();
    });

    // 2. Depth-attenuated transverse rings (0.05 in back to 0.15 in front)
    for (let z = zMin; z <= zMax; z += zStep) {
      const depthNorm = (zMax - z) / (zMax - zMin); // 1 at front, 0 at back
      const alpha = 0.05 + depthNorm * 0.10;
      ctx.strokeStyle = `rgba(168, 148, 181, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      const p1 = project(-halfW, -halfH, z);
      const p2 = project(halfW, -halfH, z);
      const p3 = project(halfW, halfH, z);
      const p4 = project(-halfW, halfH, z);

      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.lineTo(p4.x, p4.y);
      ctx.closePath();
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Draw a subtle, semi-transparent 3D wireframe skeletal mesh of the hand directly
   * on the main canvas aligning 1:1 with the rendered video feed and GestureInterpreter roles.
   */
  drawHandMesh(width, height, trackingResults, primaryHand = null, secondaryHand = null, videoDimensions = null) {
    const handsToDraw = [];

    if (primaryHand?.landmarks) {
      handsToDraw.push({ landmarks: primaryHand.landmarks, isPrimary: true });
    }
    if (secondaryHand?.landmarks) {
      handsToDraw.push({ landmarks: secondaryHand.landmarks, isPrimary: false });
    }

    if (handsToDraw.length === 0 && trackingResults?.multiHandLandmarks) {
      const singleHand = trackingResults.multiHandLandmarks.length === 1;
      trackingResults.multiHandLandmarks.forEach((landmarks, idx) => {
        const handedness = trackingResults.multiHandedness?.[idx];
        const isPrimary = singleHand || handedness?.label === 'Left';
        handsToDraw.push({ landmarks, isPrimary });
      });
    }

    if (handsToDraw.length === 0) return;

    const ctx = this.ctx;
    const meshConnections = [
      // Standard fingers
      [0, 1], [1, 2], [2, 3], [3, 4],
      [0, 5], [5, 6], [6, 7], [7, 8],
      [9, 10], [10, 11], [11, 12],
      [13, 14], [14, 15], [15, 16],
      [0, 17], [17, 18], [18, 19], [19, 20],
      // Palm boundaries & cross webbing
      [5, 9], [9, 13], [13, 17],
      [1, 5], [2, 5],
      // Knuckle PIP cross lines
      [6, 10], [10, 14], [14, 18],
      // Knuckle DIP cross lines
      [7, 11], [11, 15], [15, 19],
      // Fingertip cross lines
      [8, 12], [12, 16], [16, 20]
    ];

    handsToDraw.forEach(({ landmarks, isPrimary }) => {
      ctx.save();

      ctx.beginPath();
      meshConnections.forEach(([i, j]) => {
        const pt1 = mapLandmarkToScreen(landmarks[i], width, height, videoDimensions);
        const pt2 = mapLandmarkToScreen(landmarks[j], width, height, videoDimensions);
        ctx.moveTo(pt1.x, pt1.y);
        ctx.lineTo(pt2.x, pt2.y);
      });
      ctx.strokeStyle = isPrimary ? 'rgba(237, 231, 243, 0.24)' : 'rgba(157, 132, 183, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();

      landmarks.forEach((lm) => {
        const pt = mapLandmarkToScreen(lm, width, height, videoDimensions);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.5, 0, 2 * Math.PI);
        ctx.fillStyle = isPrimary ? '#EDE7F3' : '#9D84B7';
        ctx.fill();
      });

      ctx.restore();
    });
  }

  /**
   * Draw fingertip cursor indicators directly on the 60fps canvas to avoid per-frame DOM re-renders.
   */
  drawFingertipIndicators(width, height, primary, secondary, settings, videoDimensions = null) {
    const ctx = this.ctx;
    const drawColor = settings?.color || '#D4AF37';

    if (primary?.fingertips && primary.fingertips.length > 0) {
      primary.fingertips.forEach((tip, i) => {
        if (!tip) return;
        const { x, y } = mapLandmarkToScreen(tip, width, height, videoDimensions);

        ctx.save();
        ctx.beginPath();

        if (i === 1) {
          if (primary.gesture === 'ERASE') {
            ctx.arc(x, y, 30, 0, 2 * Math.PI);
            ctx.strokeStyle = 'rgba(212, 175, 55, 0.85)';
            ctx.lineWidth = 2;
            ctx.stroke();
          } else if (primary.gesture === 'HOVER' || primary.gesture === 'IDLE') {
            ctx.arc(x, y, 8, 0, 2 * Math.PI);
            ctx.strokeStyle = 'rgba(237, 231, 243, 0.72)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          } else {
            const depthFactor = primary.landmark ? (primary.landmark.z + 1.0) / 1.35 : 0.6;
            const clampedFactor = Math.max(0.4, Math.min(1.4, depthFactor));
            const radius = 7 * clampedFactor;
            ctx.globalAlpha = Math.max(0.5, Math.min(1.0, 0.4 + 0.6 * clampedFactor));
            ctx.arc(x, y, radius, 0, 2 * Math.PI);
            ctx.fillStyle = drawColor;
            ctx.fill();
          }
        } else {
          ctx.globalAlpha = 0.25;
          ctx.arc(x, y, 2.5, 0, 2 * Math.PI);
          ctx.fillStyle = drawColor;
          ctx.fill();
        }

        ctx.restore();
      });
    }

    if (secondary?.fingertips && secondary.fingertips.length > 0) {
      secondary.fingertips.forEach((tip, i) => {
        if (!tip) return;
        const { x, y } = mapLandmarkToScreen(tip, width, height, videoDimensions);

        ctx.save();
        ctx.beginPath();

        if (i === 1) {
          let strokeColor = 'rgba(157, 132, 183, 0.65)';
          if (secondary.gesture === 'CTRL_MOVE') {
            strokeColor = 'rgba(237, 231, 243, 0.9)';
          } else if (secondary.gesture === 'CTRL_SCALE' || secondary.gesture === 'CTRL_ROTATE' || secondary.gesture === 'CTRL_CLOSED_FIST') {
            strokeColor = 'rgba(212, 175, 55, 0.95)';
          }
          ctx.globalAlpha = 0.85;
          ctx.arc(x, y, 7, 0, 2 * Math.PI);
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          ctx.globalAlpha = 0.3;
          ctx.arc(x, y, 2.5, 0, 2 * Math.PI);
          ctx.strokeStyle = 'rgba(157, 132, 183, 0.55)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        ctx.restore();
      });
    }
  }

  /**
   * Draw live straight-line rubberband preview in 3D space before release commit.
   */
  drawPreviewLine(width, height, previewLine, rotX, rotY) {
    if (!previewLine?.start || !previewLine?.end) return;

    const ctx = this.ctx;
    const p1 = this.projectPoint(previewLine.start, width, height, rotX, rotY);
    const p2 = this.projectPoint(previewLine.end, width, height, rotX, rotY);

    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([6, 5]);
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.strokeStyle = previewLine.color || '#EDE7F3';
    ctx.lineWidth = Math.max(1.5, (previewLine.lineWidth || 4) * ((p1.scale + p2.scale) * 0.5));
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.setLineDash([]);

    // Endpoint anchor reticles
    for (const pt of [p1, p2]) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, 2 * Math.PI);
      ctx.fillStyle = '#D4AF37';
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * @param {Array} strokes - All committed strokes
   * @param {Object|null} currentPath - The in-progress drawing path
   * @param {number|null} selectedStrokeId - ID of stroke selected by control hand
   * @param {string} controlGesture - Current control gesture for visual guides
   * @param {Object} globalRotation - Global rotation state { x, y }
   * @param {boolean} gridVisible - Visibility toggle for the 3D perspective grid
   * @param {number} estimatedZ - Depth scale from dominant hand
   * @param {number} handX - X coordinate from dominant hand
   * @param {number} handY - Y coordinate from dominant hand
   * @param {Object} trackingResults - Raw MediaPipe tracking results
   * @param {Object|null} primaryHand - Interpreted primary hand data
   * @param {Object|null} secondaryHand - Interpreted secondary hand data
   * @param {Object|null} settings - Brush settings
   * @param {Object|null} videoDimensions - Active video dimensions { width, height }
   * @param {boolean} gesturesEnabled - Whether hand tracking overlays/cursors should be drawn
   * @param {Object|null} previewLine - Optional active straight-line preview { start, end, color, lineWidth }
   */
  draw(
    strokes,
    currentPath = null,
    selectedStrokeId = null,
    controlGesture = 'CTRL_IDLE',
    globalRotation = { x: 0, y: 0 },
    gridVisible = true,
    estimatedZ = 5.0,
    handX = null,
    handY = null,
    trackingResults = null,
    primaryHand = null,
    secondaryHand = null,
    settings = null,
    videoDimensions = null,
    gesturesEnabled = true,
    previewLine = null
  ) {
    this.clearCanvas();
    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;

    // 1. Draw global 3D perspective wireframe room grid in the background
    this.drawGrid(width, height, estimatedZ, handX, handY, globalRotation.x, globalRotation.y, gridVisible);

    // 2. Render all strokes (and in-progress path)
    const allStrokes = [...strokes];
    if (currentPath) allStrokes.push(currentPath);

    allStrokes.forEach((stroke) => {
      if (!stroke.points || stroke.points.length === 0) return;

      // Get transformed points if stroke has transform, otherwise use raw points
      const basePoints = stroke.transform
        ? TransformEngine.getTransformedPoints(stroke)
        : stroke.points;

      // Apply 3D perspective projection to each point
      const projectedPoints = basePoints.map(p =>
        this.projectPoint(p, width, height, globalRotation.x, globalRotation.y)
      );

      if (projectedPoints.length < 2 && projectedPoints.length !== 1) return;

      const isSelected = selectedStrokeId !== null && stroke.id === selectedStrokeId;

      ctx.save();

      // --- Draw the stroke ---
      ctx.beginPath();

      if (projectedPoints.length === 1) {
        ctx.arc(projectedPoints[0].x, projectedPoints[0].y, (stroke.lineWidth / 2) * projectedPoints[0].scale, 0, 2 * Math.PI);
        ctx.fillStyle = isSelected ? '#ffffff' : stroke.color;
        ctx.fill();
        ctx.restore();
        return;
      }

      ctx.moveTo(projectedPoints[0].x, projectedPoints[0].y);
      if (projectedPoints.length === 2) {
        ctx.lineTo(projectedPoints[1].x, projectedPoints[1].y);
      } else {
        for (let i = 1; i < projectedPoints.length - 1; i++) {
          const midX = (projectedPoints[i].x + projectedPoints[i + 1].x) * 0.5;
          const midY = (projectedPoints[i].y + projectedPoints[i + 1].y) * 0.5;
          ctx.quadraticCurveTo(projectedPoints[i].x, projectedPoints[i].y, midX, midY);
        }
        const last = projectedPoints[projectedPoints.length - 1];
        ctx.lineTo(last.x, last.y);
      }

      ctx.strokeStyle = stroke.color;
      
      // Scale line width by average depth scale of its points to make closer segments look thicker
      const avgScale = projectedPoints.reduce((sum, p) => sum + p.scale, 0) / projectedPoints.length;
      ctx.lineWidth = stroke.lineWidth * (stroke.transform?.scale || 1) * avgScale;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (isSelected) {
        ctx.shadowBlur = (stroke.glowIntensity || 15) * 2.5;
        ctx.shadowColor = '#ffffff';
        ctx.strokeStyle = '#ffffff';
      } else {
        ctx.shadowBlur = stroke.glowIntensity || 0;
        ctx.shadowColor = stroke.color;
      }

      ctx.stroke();
      ctx.shadowBlur = 0;

      // --- Visual Guides for Selected Stroke ---
      if (isSelected) {
        this._drawSelectionGuides(ctx, projectedPoints, stroke, controlGesture);
      }

      ctx.restore();
    });

    // 3. Render straight-line rubberband preview if active
    if (previewLine) {
      this.drawPreviewLine(width, height, previewLine, globalRotation.x, globalRotation.y);
    }

    // 4. Draw hand skeleton mesh & fingertip cursors only while gestures are enabled
    if (gesturesEnabled) {
      this.drawHandMesh(width, height, trackingResults, primaryHand, secondaryHand, videoDimensions);
      this.drawFingertipIndicators(width, height, primaryHand, secondaryHand, settings, videoDimensions);
    }
  }

  /**
   * Draw visual guides around a selected stroke.
   */
  _drawSelectionGuides(ctx, points, stroke, controlGesture) {
    let cx = 0, cy = 0;
    for (const p of points) { cx += p.x; cy += p.y; }
    cx /= points.length;
    cy /= points.length;

    let maxR = 0;
    for (const p of points) {
      const d = Math.sqrt((p.x - cx) ** 2 + (p.y - cy) ** 2);
      if (d > maxR) maxR = d;
    }
    const guideRadius = maxR + 20;

    ctx.save();

    ctx.beginPath();
    ctx.arc(cx, cy, guideRadius, 0, 2 * Math.PI);
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(237, 231, 243, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    if (controlGesture === 'CTRL_ROTATE') {
      const angle = stroke.transform?.rotation || 0;
      ctx.beginPath();
      ctx.arc(cx, cy, guideRadius + 8, -Math.PI / 2, -Math.PI / 2 + angle, angle < 0);
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.85)';
      ctx.lineWidth = 3;
      ctx.stroke();

      const endAngle = -Math.PI / 2 + angle;
      const ax = cx + (guideRadius + 8) * Math.cos(endAngle);
      const ay = cy + (guideRadius + 8) * Math.sin(endAngle);
      ctx.beginPath();
      ctx.arc(ax, ay, 5, 0, 2 * Math.PI);
      ctx.fillStyle = '#D4AF37';
      ctx.fill();
    } else if (controlGesture === 'CTRL_SCALE') {
      const scale = stroke.transform?.scale || 1;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(cx, cy, guideRadius * (0.5 + i * 0.2), 0, 2 * Math.PI);
        ctx.strokeStyle = `rgba(212, 175, 55, ${0.18 * (4 - i)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.fillStyle = '#EDE7F3';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText(`${(scale * 100).toFixed(0)}%`, cx - 15, cy - guideRadius - 12);
    } else if (controlGesture === 'CTRL_MOVE') {
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, 2 * Math.PI);
      ctx.fillStyle = 'rgba(212, 175, 55, 0.78)';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx - 12, cy); ctx.lineTo(cx + 12, cy);
      ctx.moveTo(cx, cy - 12); ctx.lineTo(cx, cy + 12);
      ctx.strokeStyle = 'rgba(237, 231, 243, 0.68)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.restore();
  }

  saveAsImage() {
    return this.canvas.toDataURL('image/png');
  }
}
