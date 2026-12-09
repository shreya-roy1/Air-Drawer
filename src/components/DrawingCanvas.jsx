import React, { useRef, useEffect, useLayoutEffect, forwardRef, useImperativeHandle } from 'react';
import { DrawingEngine } from '../modules/drawingEngine';
import { StrokeManager } from '../modules/strokeManager';
import { TransformEngine } from '../modules/transformEngine';
import { mapLandmarkToScreen } from '../modules/videoCoords';

const DrawingCanvas = forwardRef(({
  settings,
  canvasSync,
  gridVisible,
  videoDimensions,
  gesturesEnabled = true,
}, ref) => {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const managerRef = useRef(null);
  const transformRef = useRef(null);

  // Low-frequency synced refs
  const settingsRef = useRef(settings);
  const canvasSyncRef = useRef(canvasSync);
  const strokesRef = useRef([]);
  const gridVisibleRef = useRef(gridVisible);
  const videoDimensionsRef = useRef(videoDimensions);
  const gesturesEnabledRef = useRef(gesturesEnabled);

  // High-frequency refs updated directly from tracking & pointer fallback (no React re-renders per frame)
  const controlGestureRef = useRef('CTRL_IDLE');
  const trackingResultsRef = useRef(null);
  const primaryHandRef = useRef(null);
  const secondaryHandRef = useRef(null);
  const lastSecondaryLandmarkRef = useRef(null);
  const hasActiveHandRef = useRef(false);

  // Smoothly interpolated 3D viewport / grid state
  const targetRotationRef = useRef({ x: 0, y: 0 });
  const currentRotationRef = useRef({ x: 0, y: 0 });
  const targetEstimatedZRef = useRef(5.0);
  const currentEstimatedZRef = useRef(5.0);
  const targetHandXRef = useRef(typeof window !== 'undefined' ? window.innerWidth / 2 : 640);
  const targetHandYRef = useRef(typeof window !== 'undefined' ? window.innerHeight / 2 : 360);
  const currentHandXRef = useRef(typeof window !== 'undefined' ? window.innerWidth / 2 : 640);
  const currentHandYRef = useRef(typeof window !== 'undefined' ? window.innerHeight / 2 : 360);

  // Pointer fallback state when no hand is tracked
  const isPointerDraggingRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });

  // Active stroke dropout grace-period & stabilized depth state
  const drawDropoutFramesRef = useRef(0);
  const lastActiveDrawTimeRef = useRef(0);
  const isCurrentlyDrawingRef = useRef(false);
  const strokeBaseZCamRef = useRef(0);
  const primaryUsingTransformRef = useRef(false);

  useEffect(() => { settingsRef.current = settings; }, [settings]);
  useEffect(() => { canvasSyncRef.current = canvasSync; }, [canvasSync]);
  useLayoutEffect(() => {
    strokesRef.current = canvasSync.strokes;
    if (managerRef.current) {
      managerRef.current.strokes = canvasSync.strokes;
    }
  }, [canvasSync.strokes]);
  const resetTrackingRefs = (results = null) => {
    trackingResultsRef.current = results;
    primaryHandRef.current = null;
    secondaryHandRef.current = null;
    controlGestureRef.current = 'CTRL_IDLE';
    lastSecondaryLandmarkRef.current = null;
    hasActiveHandRef.current = false;
    isCurrentlyDrawingRef.current = false;
    primaryUsingTransformRef.current = false;
    drawDropoutFramesRef.current = 0;
    canvasSyncRef.current.endStroke();
    transformRef.current?.releaseAll();
  };

  useEffect(() => { gridVisibleRef.current = gridVisible; }, [gridVisible]);
  useEffect(() => { videoDimensionsRef.current = videoDimensions; }, [videoDimensions]);
  useEffect(() => {
    gesturesEnabledRef.current = gesturesEnabled;
    if (!gesturesEnabled) {
      resetTrackingRefs(null);
    }
  }, [gesturesEnabled]);

  useImperativeHandle(ref, () => ({
    clear: () => canvasSyncRef.current.clear(),
    undo: () => canvasSyncRef.current.undo(),
    redo: () => canvasSyncRef.current.redo(),
    isStrokeActive: () => Boolean(canvasSyncRef.current.getCurrentPath()),
    save: () => engineRef.current?.saveAsImage(),
    exportOBJ: () => {
      const strokes = canvasSyncRef.current.strokes;
      if (!strokes || strokes.length === 0) return '';

      let objText = "# AirDrawer 3D Export\n";
      objText += "# Coordinates in pixels, Y-axis inverted for 3D viewers\n\n";

      let vertexOffset = 1;

      strokes.forEach((stroke) => {
        const points = stroke.transform
          ? TransformEngine.getTransformedPoints(stroke)
          : stroke.points;

        if (!points || points.length === 0) return;

        objText += `# Stroke ${stroke.id}\n`;

        points.forEach((pt) => {
          const xVal = pt.x;
          const yVal = window.innerHeight - pt.y;
          const zVal = pt.z !== undefined ? -pt.z : 0;
          objText += `v ${xVal.toFixed(3)} ${yVal.toFixed(3)} ${zVal.toFixed(3)}\n`;
        });

        if (points.length === 1) {
          objText += `p ${vertexOffset}\n\n`;
        } else {
          objText += "l";
          for (let i = 0; i < points.length; i++) {
            objText += ` ${vertexOffset + i}`;
          }
          objText += "\n\n";
        }

        vertexOffset += points.length;
      });

      return objText;
    },
    clearTracking: (results = null) => {
      resetTrackingRefs(results);
    },
    processFrame: ({ results, primary, secondary }) => {
      if (!gesturesEnabledRef.current) {
        resetTrackingRefs(null);
        return;
      }

      trackingResultsRef.current = results;
      primaryHandRef.current = primary;
      secondaryHandRef.current = secondary;

      const canvas = canvasRef.current;
      const viewW = canvas?.width || window.innerWidth;
      const viewH = canvas?.height || window.innerHeight;
      const vidDims = videoDimensionsRef.current;

      const anyHandActive = Boolean(primary?.landmark || secondary?.landmark);
      hasActiveHandRef.current = anyHandActive;

      // Drive 3D grid vanishing point & depth from mapped video-space coordinates
      if (primary?.landmark) {
        const mapped = mapLandmarkToScreen(primary.landmark, viewW, viewH, vidDims);
        targetHandXRef.current = mapped.x;
        targetHandYRef.current = mapped.y;
        targetEstimatedZRef.current = primary.estimatedZ ?? 5.0;
      } else if (secondary?.landmark) {
        const mapped = mapLandmarkToScreen(secondary.landmark, viewW, viewH, vidDims);
        targetHandXRef.current = mapped.x;
        targetHandYRef.current = mapped.y;
        targetEstimatedZRef.current = 5.0;
      }

      // Bimanual 3D scene rotation using stable palm anchor (landmark 9) instead of curled fingertip
      const fistPoint = secondary?.anchor || secondary?.landmark;
      if (secondary?.gesture === 'CTRL_CLOSED_FIST' && fistPoint) {
        if (lastSecondaryLandmarkRef.current) {
          const dx = fistPoint.x - lastSecondaryLandmarkRef.current.x;
          const dy = fistPoint.y - lastSecondaryLandmarkRef.current.y;
          targetRotationRef.current = {
            x: Math.max(-Math.PI / 2.5, Math.min(Math.PI / 2.5, targetRotationRef.current.x + dy * 3.5)),
            y: targetRotationRef.current.y - dx * 3.5,
          };
        }
        lastSecondaryLandmarkRef.current = fistPoint;
      } else {
        lastSecondaryLandmarkRef.current = null;
      }

      const projectFn = engineRef.current
        ? (pt) => engineRef.current.projectPoint(
            pt,
            viewW,
            viewH,
            currentRotationRef.current.x,
            currentRotationRef.current.y
          )
        : null;

      // === PRIMARY HAND: Drawing & single-hand MOVE gestures ===
      const now = performance.now();
      const hasOpenStroke = Boolean(canvasSyncRef.current.getCurrentPath());
      const secondaryTransformActive = Boolean(
        secondary?.landmark &&
        secondary?.gesture &&
        secondary.gesture !== 'CTRL_IDLE' &&
        secondary.gesture !== 'CTRL_CLOSED_FIST'
      );

      if (secondary?.gesture === 'CTRL_CLOSED_FIST') {
        isCurrentlyDrawingRef.current = false;
        primaryUsingTransformRef.current = false;
        drawDropoutFramesRef.current = 0;
        canvasSyncRef.current.endStroke();
      } else if (!primary?.landmark || !managerRef.current) {
        isCurrentlyDrawingRef.current = false;
        if (primaryUsingTransformRef.current) {
          primaryUsingTransformRef.current = false;
          if (!secondaryTransformActive) {
            transformRef.current?.releaseAll();
          }
        }
        if (hasOpenStroke) {
          drawDropoutFramesRef.current += 1;
          if (drawDropoutFramesRef.current > 4 || now - lastActiveDrawTimeRef.current >= 150) {
            drawDropoutFramesRef.current = 0;
            canvasSyncRef.current.endStroke();
          }
        }
      } else {
        const { x, y } = mapLandmarkToScreen(primary.landmark, viewW, viewH, vidDims);

        switch (primary.gesture) {
          case 'DRAW': {
            isCurrentlyDrawingRef.current = true;
            if (primaryUsingTransformRef.current) {
              primaryUsingTransformRef.current = false;
              if (!secondaryTransformActive) {
                transformRef.current?.releaseAll();
              }
            }
            drawDropoutFramesRef.current = 0;
            lastActiveDrawTimeRef.current = now;

            // Stabilize camera-space Z depth relative to stroke start so finger tilt doesn't warp depth
            const rawCamZ = Math.max(-180, Math.min(180, ((primary.estimatedZ ?? 5.0) - 5.0) * 35));
            if (!hasOpenStroke) {
              strokeBaseZCamRef.current = rawCamZ;
              const { color, lineWidth, glowIntensity } = settingsRef.current;
              canvasSyncRef.current.startStroke(color, lineWidth, glowIntensity);
            }

            const boundedCamZ = Math.max(
              strokeBaseZCamRef.current - 45,
              Math.min(strokeBaseZCamRef.current + 45, rawCamZ)
            );

            // Unproject screen (x, y) through current globalRotation so ink always sits under the fingertip
            const worldPt = engineRef.current
              ? engineRef.current.unprojectPoint(
                  x,
                  y,
                  boundedCamZ,
                  viewW,
                  viewH,
                  currentRotationRef.current.x,
                  currentRotationRef.current.y
                )
              : { x, y, z: boundedCamZ };

            canvasSyncRef.current.addPoint(worldPt);
            break;
          }

          case 'MOVE': {
            isCurrentlyDrawingRef.current = false;
            drawDropoutFramesRef.current = 0;
            canvasSyncRef.current.endStroke();

            if (!secondaryTransformActive && transformRef.current) {
              primaryUsingTransformRef.current = true;
              controlGestureRef.current = 'CTRL_MOVE';
              transformRef.current.handleMove(x, y, projectFn, currentRotationRef.current, { fallbackNearest: true });
            }
            break;
          }

          case 'ERASE': {
            isCurrentlyDrawingRef.current = false;
            if (primaryUsingTransformRef.current) {
              primaryUsingTransformRef.current = false;
              if (!secondaryTransformActive) {
                transformRef.current?.releaseAll();
              }
            }
            drawDropoutFramesRef.current = 0;
            canvasSyncRef.current.endStroke();
            const hits = managerRef.current.findIntersectingStrokes(x, y, 30, projectFn);
            hits.forEach((id) => canvasSyncRef.current.removeStroke(id));
            break;
          }

          case 'CLEAR':
            isCurrentlyDrawingRef.current = false;
            primaryUsingTransformRef.current = false;
            drawDropoutFramesRef.current = 0;
            canvasSyncRef.current.endStroke();
            canvasSyncRef.current.clear();
            break;

          default:
            isCurrentlyDrawingRef.current = false;
            if (primaryUsingTransformRef.current) {
              primaryUsingTransformRef.current = false;
              if (!secondaryTransformActive) {
                transformRef.current?.releaseAll();
              }
            }
            if (hasOpenStroke) {
              drawDropoutFramesRef.current += 1;
              if (drawDropoutFramesRef.current > 4 || now - lastActiveDrawTimeRef.current >= 150) {
                drawDropoutFramesRef.current = 0;
                canvasSyncRef.current.endStroke();
              }
            }
            break;
        }
      }

      // === SECONDARY HAND: Control gestures (move/scale/rotate) ===
      if (!transformRef.current) return;
      const ctrlGesture = secondary?.gesture || 'CTRL_IDLE';
      if (!primaryUsingTransformRef.current) {
        controlGestureRef.current = ctrlGesture;
      }

      if (!secondary?.landmark || ctrlGesture === 'CTRL_CLOSED_FIST') {
        if (!primaryUsingTransformRef.current) {
          transformRef.current.releaseAll();
        }
        return;
      }

      const { x: cx, y: cy } = mapLandmarkToScreen(secondary.landmark, viewW, viewH, vidDims);

      switch (ctrlGesture) {
        case 'CTRL_MOVE':
          transformRef.current.handleMove(cx, cy, projectFn, currentRotationRef.current, { fallbackNearest: true });
          break;

        case 'CTRL_SCALE':
          transformRef.current.selectNearest(cx, cy, projectFn, { fallbackNearest: true });
          transformRef.current.handleScale(secondary.pinchDelta || 0);
          break;

        case 'CTRL_ROTATE':
          transformRef.current.selectNearest(cx, cy, projectFn, { fallbackNearest: true });
          transformRef.current.handleRotate(secondary.angleDelta || 0);
          break;

        default:
          if (!primaryUsingTransformRef.current) {
            transformRef.current.releaseAll();
          }
          break;
      }
    },
  }));

  useEffect(() => {
    const canvas = canvasRef.current;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    managerRef.current = new StrokeManager();
    transformRef.current = new TransformEngine(managerRef.current, (id, newTransform) => {
      canvasSyncRef.current.updateStrokeTransform(id, newTransform);
    });
    engineRef.current = new DrawingEngine(canvas);

    let animationFrameId;
    const renderLoop = () => {
      if (
        !isCurrentlyDrawingRef.current &&
        canvasSyncRef.current.getCurrentPath() &&
        performance.now() - lastActiveDrawTimeRef.current >= 150
      ) {
        drawDropoutFramesRef.current = 0;
        canvasSyncRef.current.endStroke();
      }

      if (engineRef.current) {
        // Smooth 60fps interpolation for grid parallax, depth, and 3D scene rotation
        const lerp = 0.18;
        currentHandXRef.current += (targetHandXRef.current - currentHandXRef.current) * lerp;
        currentHandYRef.current += (targetHandYRef.current - currentHandYRef.current) * lerp;
        currentEstimatedZRef.current += (targetEstimatedZRef.current - currentEstimatedZRef.current) * lerp;
        currentRotationRef.current = {
          x: currentRotationRef.current.x + (targetRotationRef.current.x - currentRotationRef.current.x) * 0.22,
          y: currentRotationRef.current.y + (targetRotationRef.current.y - currentRotationRef.current.y) * 0.22,
        };

        const selectedId = transformRef.current?.getSelectedStrokeId() ?? null;
        engineRef.current.draw(
          strokesRef.current,
          canvasSyncRef.current.getCurrentPath(),
          selectedId,
          controlGestureRef.current,
          currentRotationRef.current,
          gridVisibleRef.current,
          currentEstimatedZRef.current,
          currentHandXRef.current,
          currentHandYRef.current,
          trackingResultsRef.current,
          primaryHandRef.current,
          secondaryHandRef.current,
          settingsRef.current,
          videoDimensionsRef.current,
          gesturesEnabledRef.current
        );
      }
      animationFrameId = requestAnimationFrame(renderLoop);
    };
    renderLoop();

    const isInsideUiPanel = (target) => {
      return target instanceof Element && Boolean(target.closest('[data-ui-panel="true"], button, input, a'));
    };

    const isHandBusy = () => (
      isCurrentlyDrawingRef.current ||
      primaryUsingTransformRef.current ||
      (controlGestureRef.current && controlGestureRef.current !== 'CTRL_IDLE')
    );

    const handlePointerDown = (e) => {
      if (isHandBusy() || isInsideUiPanel(e.target)) return;
      isPointerDraggingRef.current = true;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e) => {
      if (!hasActiveHandRef.current && !isInsideUiPanel(e.target)) {
        targetHandXRef.current = e.clientX;
        targetHandYRef.current = e.clientY;
      }

      if (isPointerDraggingRef.current && !isHandBusy()) {
        const dx = (e.clientX - lastPointerRef.current.x) / Math.max(1, window.innerWidth);
        const dy = (e.clientY - lastPointerRef.current.y) / Math.max(1, window.innerHeight);
        targetRotationRef.current = {
          x: Math.max(-Math.PI / 2.5, Math.min(Math.PI / 2.5, targetRotationRef.current.x + dy * 2.4)),
          y: targetRotationRef.current.y - dx * 2.4,
        };
        lastPointerRef.current = { x: e.clientX, y: e.clientY };
      }
    };

    const handlePointerUp = () => {
      isPointerDraggingRef.current = false;
    };

    const handleWheel = (e) => {
      if (isHandBusy() || !gridVisibleRef.current || isInsideUiPanel(e.target)) return;
      targetEstimatedZRef.current = Math.max(
        2.5,
        Math.min(8.5, targetEstimatedZRef.current + e.deltaY * 0.003)
      );
    };

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      if (!hasActiveHandRef.current) {
        targetHandXRef.current = window.innerWidth / 2;
        targetHandYRef.current = window.innerHeight / 2;
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        zIndex: 10,
        pointerEvents: 'none',
      }}
    />
  );
});

export default DrawingCanvas;
