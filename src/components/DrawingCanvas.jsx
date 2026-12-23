import React, { useRef, useEffect, useLayoutEffect, useCallback, forwardRef, useImperativeHandle } from 'react';
import { DrawingEngine } from '../modules/drawingEngine';
import { StrokeManager } from '../modules/strokeManager';
import { TransformEngine } from '../modules/transformEngine';
import { mapLandmarkToScreen } from '../modules/videoCoords';

const HUD_MODE_LABELS = {
  IDLE: 'Ready',
  DRAW: 'Drawing',
  LINE: 'Line Tool',
  MOVE: 'Moving',
  HOVER: 'Hovering',
  ERASE: 'Erasing',
  CLEAR: 'Clearing',
  ORBIT: 'Orbiting',
  SCALE: 'Scaling',
  ROTATE: 'Rotating',
  Z_LOCK: 'Depth Lock',
  COLOR_CYCLE: 'Color',
  UNDO: 'Undo',
  RESET_VIEW: 'Reset View',
};

  const POINTER_TOOL_LABELS = {
    draw: 'Draw',
    line: 'Line',
    erase: 'Erase',
    orbit: 'Orbit',
  };

  const DrawingCanvas = forwardRef(({
    settings,
    canvasSync,
    gridVisible,
    videoDimensions,
    gesturesEnabled = true,
    cameraVisible = true,
    pointerTool = 'orbit',
    zLocked = false,
    hudRefs = null,
    onOrbitStateChange = null,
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
  const cameraVisibleRef = useRef(cameraVisible);
  const pointerToolRef = useRef(pointerTool);
  const zLockedRef = useRef(zLocked);
  const hudRefsProp = useRef(hudRefs);
  const onOrbitStateChangeRef = useRef(onOrbitStateChange);

  // High-frequency refs updated directly from tracking & pointer fallback
  const controlGestureRef = useRef('CTRL_IDLE');
  const activeHudModeRef = useRef('IDLE');
  const trackingResultsRef = useRef(null);
  const primaryHandRef = useRef(null);
  const secondaryHandRef = useRef(null);
  const lastSecondaryLandmarkRef = useRef(null);
  const hasActiveHandRef = useRef(false);
  const lastWorldCursorRef = useRef(null);
  const lastScreenCursorRef = useRef(null);

  // Smoothly interpolated 3D viewport / grid state
  const targetRotationRef = useRef({ x: 0, y: 0 });
  const currentRotationRef = useRef({ x: 0, y: 0 });
  const targetEstimatedZRef = useRef(5.0);
  const currentEstimatedZRef = useRef(5.0);
  const targetHandXRef = useRef(typeof window !== 'undefined' ? window.innerWidth / 2 : 640);
  const targetHandYRef = useRef(typeof window !== 'undefined' ? window.innerHeight / 2 : 360);
  const currentHandXRef = useRef(typeof window !== 'undefined' ? window.innerWidth / 2 : 640);
  const currentHandYRef = useRef(typeof window !== 'undefined' ? window.innerHeight / 2 : 360);
  const lastOrbitedRef = useRef(false);

  // Pointer drawing & orbit fallback state
  const isPointerDraggingRef = useRef(false);
  const pointerActionRef = useRef(null);
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const lastPointerCursorRef = useRef(null);

  // Active stroke & line preview dropout grace-period + depth stabilization
  const drawDropoutFramesRef = useRef(0);
  const lastActiveDrawTimeRef = useRef(0);
  const isCurrentlyDrawingRef = useRef(false);
  const strokeBaseZCamRef = useRef(0);
  const lastCamZRef = useRef(0);
  const lockedZCamRef = useRef(0);
  const primaryUsingTransformRef = useRef(false);

  const previewLineRef = useRef(null);
  const lineDropoutFramesRef = useRef(0);
  const lastActiveLineTimeRef = useRef(0);
  const isCurrentlyLiningRef = useRef(false);

  useEffect(() => { settingsRef.current = settings; }, [settings]);
  useEffect(() => { canvasSyncRef.current = canvasSync; }, [canvasSync]);
  useEffect(() => { hudRefsProp.current = hudRefs; }, [hudRefs]);
  useEffect(() => { onOrbitStateChangeRef.current = onOrbitStateChange; }, [onOrbitStateChange]);
  useLayoutEffect(() => {
    strokesRef.current = canvasSync.strokes;
    if (managerRef.current) {
      managerRef.current.strokes = canvasSync.strokes;
    }
  }, [canvasSync.strokes]);

  const commitPreviewLine = useCallback(() => {
    const line = previewLineRef.current;
    previewLineRef.current = null;
    isCurrentlyLiningRef.current = false;
    lineDropoutFramesRef.current = 0;
    if (line && line.start && line.end) {
      const len = Math.hypot(
        line.end.x - line.start.x,
        line.end.y - line.start.y,
        (line.end.z ?? 0) - (line.start.z ?? 0)
      );
      if (len >= 2) {
        canvasSyncRef.current.commitStrokePoints(
          [line.start, line.end],
          line.color,
          line.lineWidth,
          line.glowIntensity
        );
      }
    }
  }, []);

  const resetTrackingRefs = useCallback((results = null) => {
    trackingResultsRef.current = results;
    primaryHandRef.current = null;
    secondaryHandRef.current = null;
    controlGestureRef.current = 'CTRL_IDLE';
    activeHudModeRef.current = 'IDLE';
    lastSecondaryLandmarkRef.current = null;
    hasActiveHandRef.current = false;
    isCurrentlyDrawingRef.current = false;
    primaryUsingTransformRef.current = false;
    drawDropoutFramesRef.current = 0;
    lastWorldCursorRef.current = null;
    lastScreenCursorRef.current = null;
    canvasSyncRef.current.endStroke();
    commitPreviewLine();
    transformRef.current?.releaseAll();
  }, [commitPreviewLine]);

  useEffect(() => { gridVisibleRef.current = gridVisible; }, [gridVisible]);
  useEffect(() => { videoDimensionsRef.current = videoDimensions; }, [videoDimensions]);
  useEffect(() => {
    if (zLocked && !zLockedRef.current) {
      lockedZCamRef.current = lastCamZRef.current;
    }
    zLockedRef.current = zLocked;
  }, [zLocked]);
  useEffect(() => {
    gesturesEnabledRef.current = gesturesEnabled;
    if (!gesturesEnabled && !pointerActionRef.current) {
      resetTrackingRefs(null);
    }
  }, [gesturesEnabled, resetTrackingRefs]);
  useEffect(() => {
    cameraVisibleRef.current = cameraVisible;
  }, [cameraVisible]);
  useEffect(() => {
    pointerToolRef.current = pointerTool;
  }, [pointerTool]);

  useImperativeHandle(ref, () => ({
    clear: () => {
      previewLineRef.current = null;
      canvasSyncRef.current.clear();
    },
    undo: () => canvasSyncRef.current.undo(),
    redo: () => canvasSyncRef.current.redo(),
    resetView: () => {
      targetRotationRef.current = { x: 0, y: 0 };
      targetEstimatedZRef.current = 5.0;
      if (lastOrbitedRef.current) {
        lastOrbitedRef.current = false;
        onOrbitStateChangeRef.current?.(false);
      }
    },
    isStrokeActive: () => Boolean(canvasSyncRef.current.getCurrentPath() || previewLineRef.current),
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

      // Drive 3D grid vanishing point & depth (freeze Z scale when Z-Plane Lock is active)
      if (primary?.landmark) {
        const mapped = mapLandmarkToScreen(primary.landmark, viewW, viewH, vidDims);
        targetHandXRef.current = mapped.x;
        targetHandYRef.current = mapped.y;
        if (!zLockedRef.current) {
          targetEstimatedZRef.current = primary.estimatedZ ?? 5.0;
        }
      } else if (secondary?.landmark) {
        const mapped = mapLandmarkToScreen(secondary.landmark, viewW, viewH, vidDims);
        targetHandXRef.current = mapped.x;
        targetHandYRef.current = mapped.y;
        if (!zLockedRef.current) {
          targetEstimatedZRef.current = 5.0;
        }
      }

      // Bimanual 3D scene rotation using stable palm anchor (landmark 9)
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

      // Compute current active HUD mode label
      const secGest = secondary?.gesture || 'CTRL_IDLE';
      if (secGest === 'CTRL_CLOSED_FIST') {
        activeHudModeRef.current = 'ORBIT';
      } else if (secGest !== 'CTRL_IDLE') {
        activeHudModeRef.current = secGest.replace('CTRL_', '');
      } else {
        activeHudModeRef.current = primary?.gesture || 'IDLE';
      }

      // === PRIMARY HAND: Draw, Line, Move, Hover, Erase, Clear ===
      const now = performance.now();
      const hasOpenStroke = Boolean(canvasSyncRef.current.getCurrentPath());
      const secondaryTransformActive = Boolean(
        secondary?.landmark &&
        (secGest === 'CTRL_MOVE' || secGest === 'CTRL_SCALE' || secGest === 'CTRL_ROTATE')
      );

      const getCameraZ = () => {
        const rawCamZ = Math.max(-180, Math.min(180, ((primary?.estimatedZ ?? 5.0) - 5.0) * 35));
        lastCamZRef.current = rawCamZ;
        return zLockedRef.current ? lockedZCamRef.current : rawCamZ;
      };

      const releasePrimaryTransform = () => {
        if (primaryUsingTransformRef.current) {
          primaryUsingTransformRef.current = false;
          if (!secondaryTransformActive) {
            transformRef.current?.releaseAll();
          }
        }
      };

      if (secGest === 'CTRL_CLOSED_FIST') {
        isCurrentlyDrawingRef.current = false;
        isCurrentlyLiningRef.current = false;
        primaryUsingTransformRef.current = false;
        drawDropoutFramesRef.current = 0;
        lineDropoutFramesRef.current = 0;
        canvasSyncRef.current.endStroke();
        previewLineRef.current = null;
      } else if (!primary?.landmark || !managerRef.current) {
        if (!pointerActionRef.current) {
          isCurrentlyDrawingRef.current = false;
          isCurrentlyLiningRef.current = false;
        }
        lastWorldCursorRef.current = null;
        lastScreenCursorRef.current = null;
        releasePrimaryTransform();

        if (hasOpenStroke && !pointerActionRef.current) {
          drawDropoutFramesRef.current += 1;
          if (drawDropoutFramesRef.current > 4 || now - lastActiveDrawTimeRef.current >= 150) {
            drawDropoutFramesRef.current = 0;
            canvasSyncRef.current.endStroke();
          }
        }

        if (previewLineRef.current && !pointerActionRef.current) {
          lineDropoutFramesRef.current += 1;
          if (lineDropoutFramesRef.current > 3 || now - lastActiveLineTimeRef.current >= 140) {
            commitPreviewLine();
          }
        }
      } else {
        const { x, y } = mapLandmarkToScreen(primary.landmark, viewW, viewH, vidDims);
        const camZ = getCameraZ();
        const cursorWorld = engineRef.current
          ? engineRef.current.unprojectPoint(
              x,
              y,
              camZ,
              viewW,
              viewH,
              currentRotationRef.current.x,
              currentRotationRef.current.y
            )
          : { x, y, z: camZ };

        lastWorldCursorRef.current = cursorWorld;
        lastScreenCursorRef.current = {
          xPct: Math.max(0, Math.min(100, Math.round((x / Math.max(1, viewW)) * 100))),
          yPct: Math.max(0, Math.min(100, Math.round((y / Math.max(1, viewH)) * 100))),
          camZ,
        };

        switch (primary.gesture) {
          case 'DRAW': {
            if (previewLineRef.current) {
              commitPreviewLine();
            }
            isCurrentlyDrawingRef.current = true;
            isCurrentlyLiningRef.current = false;
            releasePrimaryTransform();
            drawDropoutFramesRef.current = 0;
            lastActiveDrawTimeRef.current = now;

            if (!hasOpenStroke) {
              strokeBaseZCamRef.current = camZ;
              const { color, lineWidth, glowIntensity } = settingsRef.current;
              canvasSyncRef.current.startStroke(color, lineWidth, glowIntensity);
            }

            const effectiveCamZ = zLockedRef.current
              ? lockedZCamRef.current
              : Math.max(
                  strokeBaseZCamRef.current - 45,
                  Math.min(strokeBaseZCamRef.current + 45, camZ)
                );

            const worldPt = engineRef.current
              ? engineRef.current.unprojectPoint(
                  x,
                  y,
                  effectiveCamZ,
                  viewW,
                  viewH,
                  currentRotationRef.current.x,
                  currentRotationRef.current.y
                )
              : { x, y, z: effectiveCamZ };

            canvasSyncRef.current.addPoint(worldPt);
            break;
          }

          case 'LINE': {
            isCurrentlyDrawingRef.current = false;
            drawDropoutFramesRef.current = 0;
            canvasSyncRef.current.endStroke();
            releasePrimaryTransform();

            isCurrentlyLiningRef.current = true;
            lineDropoutFramesRef.current = 0;
            lastActiveLineTimeRef.current = now;

            if (!previewLineRef.current) {
              const { color, lineWidth, glowIntensity } = settingsRef.current;
              previewLineRef.current = {
                start: cursorWorld,
                end: cursorWorld,
                color,
                lineWidth,
                glowIntensity,
              };
            } else {
              const prevEnd = previewLineRef.current.end;
              previewLineRef.current.end = {
                x: prevEnd.x * 0.55 + cursorWorld.x * 0.45,
                y: prevEnd.y * 0.55 + cursorWorld.y * 0.45,
                z: prevEnd.z * 0.55 + cursorWorld.z * 0.45,
              };
            }
            break;
          }

          case 'MOVE': {
            if (previewLineRef.current) {
              commitPreviewLine();
            }
            isCurrentlyDrawingRef.current = false;
            isCurrentlyLiningRef.current = false;
            drawDropoutFramesRef.current = 0;
            canvasSyncRef.current.endStroke();

            if (!secondaryTransformActive && transformRef.current) {
              primaryUsingTransformRef.current = true;
              controlGestureRef.current = 'CTRL_MOVE';
              transformRef.current.handleMove(x, y, projectFn, currentRotationRef.current, { fallbackNearest: true });
            }
            break;
          }

          case 'HOVER': {
            if (previewLineRef.current) {
              commitPreviewLine();
            }
            isCurrentlyDrawingRef.current = false;
            isCurrentlyLiningRef.current = false;
            drawDropoutFramesRef.current = 0;
            canvasSyncRef.current.endStroke();
            releasePrimaryTransform();
            break;
          }

          case 'ERASE': {
            if (previewLineRef.current) {
              previewLineRef.current = null;
              isCurrentlyLiningRef.current = false;
            }
            isCurrentlyDrawingRef.current = false;
            releasePrimaryTransform();
            drawDropoutFramesRef.current = 0;
            canvasSyncRef.current.endStroke();
            const hits = managerRef.current.findIntersectingStrokes(x, y, 30, projectFn);
            hits.forEach((id) => canvasSyncRef.current.removeStroke(id));
            break;
          }

          case 'CLEAR':
            previewLineRef.current = null;
            isCurrentlyDrawingRef.current = false;
            isCurrentlyLiningRef.current = false;
            primaryUsingTransformRef.current = false;
            drawDropoutFramesRef.current = 0;
            lineDropoutFramesRef.current = 0;
            canvasSyncRef.current.endStroke();
            canvasSyncRef.current.clear();
            break;

          default:
            if (!pointerActionRef.current) {
              isCurrentlyDrawingRef.current = false;
              isCurrentlyLiningRef.current = false;
              releasePrimaryTransform();
              if (hasOpenStroke) {
                drawDropoutFramesRef.current += 1;
                if (drawDropoutFramesRef.current > 4 || now - lastActiveDrawTimeRef.current >= 150) {
                  drawDropoutFramesRef.current = 0;
                  canvasSyncRef.current.endStroke();
                }
              }
              if (previewLineRef.current) {
                lineDropoutFramesRef.current += 1;
                if (lineDropoutFramesRef.current > 2 || now - lastActiveLineTimeRef.current >= 100) {
                  commitPreviewLine();
                }
              }
            }
            break;
        }
      }

      // === SECONDARY HAND: Control gestures (move/scale/rotate) ===
      if (!transformRef.current) return;
      if (!primaryUsingTransformRef.current) {
        controlGestureRef.current = secGest;
      }

      if (!secondary?.landmark || !secondaryTransformActive) {
        if (!primaryUsingTransformRef.current) {
          transformRef.current.releaseAll();
        }
        return;
      }

      const { x: cx, y: cy } = mapLandmarkToScreen(secondary.landmark, viewW, viewH, vidDims);

      switch (secGest) {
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
    let fpsFrameCount = 0;
    let lastHudUpdate = performance.now();
    let smoothedFps = 60;

    const renderLoop = () => {
      const now = performance.now();
      if (
        !isCurrentlyDrawingRef.current &&
        canvasSyncRef.current.getCurrentPath() &&
        now - lastActiveDrawTimeRef.current >= 150
      ) {
        drawDropoutFramesRef.current = 0;
        canvasSyncRef.current.endStroke();
      }

      if (
        !isCurrentlyLiningRef.current &&
        previewLineRef.current &&
        now - lastActiveLineTimeRef.current >= 140
      ) {
        commitPreviewLine();
      }

      // Notify orbit state changes cleanly (for Reset View pill)
      const isOrbited = (
        Math.abs(targetRotationRef.current.x) > 0.02 ||
        Math.abs(targetRotationRef.current.y) > 0.02 ||
        Math.abs(targetEstimatedZRef.current - 5.0) > 0.15
      );
      if (isOrbited !== lastOrbitedRef.current) {
        lastOrbitedRef.current = isOrbited;
        onOrbitStateChangeRef.current?.(isOrbited);
      }

      if (engineRef.current) {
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
          gesturesEnabledRef.current,
          previewLineRef.current
        );
      }

      // Throttled direct-DOM Spatial HUD updates (~10Hz, zero React re-renders)
      fpsFrameCount++;
      const hudElapsed = now - lastHudUpdate;
      if (hudElapsed >= 100) {
        const instantFps = (fpsFrameCount * 1000) / hudElapsed;
        smoothedFps = Math.round(smoothedFps * 0.5 + instantFps * 0.5);
        fpsFrameCount = 0;
        lastHudUpdate = now;

        const refs = hudRefsProp.current?.current;
        if (refs) {
          if (refs.fpsEl) refs.fpsEl.textContent = `${String(smoothedFps).padStart(2, '0')} FPS`;
          if (refs.modeEl) {
            refs.modeEl.textContent = HUD_MODE_LABELS[activeHudModeRef.current] || activeHudModeRef.current;
          }
          if (refs.zLockEl) refs.zLockEl.textContent = zLockedRef.current ? 'Depth Locked' : 'Depth Free';
          if (refs.coordsEl) {
            const cursor = lastScreenCursorRef.current;
            const manualMode = !cameraVisibleRef.current || !gesturesEnabledRef.current;
            if (cursor && !manualMode) {
              const depthLabel = zLockedRef.current
                ? 'Locked'
                : (cursor.camZ < -20 ? 'Near' : (cursor.camZ > 20 ? 'Far' : 'Mid'));
              refs.coordsEl.textContent = `Hand ${cursor.xPct}% across · ${cursor.yPct}% down · Depth: ${depthLabel}`;
            } else if (!manualMode && secondaryHandRef.current?.landmark) {
              refs.coordsEl.textContent = 'Control hand active';
            } else if (manualMode) {
              const pCursor = lastPointerCursorRef.current;
              const toolLabel = POINTER_TOOL_LABELS[pointerToolRef.current] || 'Draw';
              refs.coordsEl.textContent = pCursor
                ? `Pointer ${pCursor.xPct}% across · ${pCursor.yPct}% down · Tool: ${toolLabel}`
                : `Manual mode · Tool: ${toolLabel}`;
            } else {
              refs.coordsEl.textContent = 'No hand in view';
            }
          }
        }
      }

      animationFrameId = requestAnimationFrame(renderLoop);
    };
    renderLoop();

    const isInsideUiPanel = (target) => {
      return target instanceof Element && Boolean(target.closest('[data-ui-panel="true"], button, input, label, a'));
    };

    const isHandBusy = () => (
      !pointerActionRef.current && (
        isCurrentlyDrawingRef.current ||
        isCurrentlyLiningRef.current ||
        primaryUsingTransformRef.current ||
        (controlGestureRef.current && controlGestureRef.current !== 'CTRL_IDLE')
      )
    );

    const getPointerWorldPoint = (clientX, clientY) => {
      const viewW = canvas.width || window.innerWidth;
      const viewH = canvas.height || window.innerHeight;
      const pointerZ = zLockedRef.current
        ? lockedZCamRef.current
        : Math.max(-180, Math.min(180, (currentEstimatedZRef.current - 5.0) * 35));
      lastCamZRef.current = pointerZ;
      return engineRef.current
        ? engineRef.current.unprojectPoint(
            clientX,
            clientY,
            pointerZ,
            viewW,
            viewH,
            currentRotationRef.current.x,
            currentRotationRef.current.y
          )
        : { x: clientX, y: clientY, z: pointerZ };
    };

    const eraseAtPointer = (clientX, clientY) => {
      if (!managerRef.current || !engineRef.current) return;
      const viewW = canvas.width || window.innerWidth;
      const viewH = canvas.height || window.innerHeight;
      const projectFn = (pt) => engineRef.current.projectPoint(
        pt,
        viewW,
        viewH,
        currentRotationRef.current.x,
        currentRotationRef.current.y
      );
      const eraseRadius = Math.max(18, (settingsRef.current.lineWidth || 8) + 10);
      const hits = managerRef.current.findIntersectingStrokes(clientX, clientY, eraseRadius, projectFn);
      hits.forEach((id) => canvasSyncRef.current.removeStroke(id));
    };

    const handlePointerDown = (e) => {
      if (isHandBusy() || isInsideUiPanel(e.target)) return;
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;

      const viewW = canvas.width || window.innerWidth;
      const viewH = canvas.height || window.innerHeight;
      lastPointerCursorRef.current = {
        xPct: Math.max(0, Math.min(100, Math.round((e.clientX / Math.max(1, viewW)) * 100))),
        yPct: Math.max(0, Math.min(100, Math.round((e.clientY / Math.max(1, viewH)) * 100))),
      };

      const action = (e.shiftKey || e.button === 1) ? 'orbit' : (pointerToolRef.current || 'draw');
      pointerActionRef.current = action;
      isPointerDraggingRef.current = true;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };

      if (action === 'draw') {
        if (previewLineRef.current) commitPreviewLine();
        isCurrentlyDrawingRef.current = true;
        isCurrentlyLiningRef.current = false;
        drawDropoutFramesRef.current = 0;
        lastActiveDrawTimeRef.current = performance.now();
        activeHudModeRef.current = 'DRAW';
        const { color, lineWidth, glowIntensity } = settingsRef.current;
        canvasSyncRef.current.startStroke(color, lineWidth, glowIntensity);
        canvasSyncRef.current.addPoint(getPointerWorldPoint(e.clientX, e.clientY));
      } else if (action === 'line') {
        canvasSyncRef.current.endStroke();
        isCurrentlyDrawingRef.current = false;
        isCurrentlyLiningRef.current = true;
        lineDropoutFramesRef.current = 0;
        lastActiveLineTimeRef.current = performance.now();
        activeHudModeRef.current = 'LINE';
        const worldPt = getPointerWorldPoint(e.clientX, e.clientY);
        const { color, lineWidth, glowIntensity } = settingsRef.current;
        previewLineRef.current = {
          start: worldPt,
          end: worldPt,
          color,
          lineWidth,
          glowIntensity,
        };
      } else if (action === 'erase') {
        canvasSyncRef.current.endStroke();
        isCurrentlyDrawingRef.current = false;
        isCurrentlyLiningRef.current = false;
        activeHudModeRef.current = 'ERASE';
        eraseAtPointer(e.clientX, e.clientY);
      } else {
        activeHudModeRef.current = 'ORBIT';
      }
    };

    const handlePointerMove = (e) => {
      const viewW = canvas.width || window.innerWidth;
      const viewH = canvas.height || window.innerHeight;
      if (!isInsideUiPanel(e.target)) {
        lastPointerCursorRef.current = {
          xPct: Math.max(0, Math.min(100, Math.round((e.clientX / Math.max(1, viewW)) * 100))),
          yPct: Math.max(0, Math.min(100, Math.round((e.clientY / Math.max(1, viewH)) * 100))),
        };
      }

      if (!hasActiveHandRef.current && !isInsideUiPanel(e.target)) {
        targetHandXRef.current = e.clientX;
        targetHandYRef.current = e.clientY;
      }

      if (!isPointerDraggingRef.current || !pointerActionRef.current) return;

      const action = pointerActionRef.current;
      if (action === 'draw') {
        lastActiveDrawTimeRef.current = performance.now();
        canvasSyncRef.current.addPoint(getPointerWorldPoint(e.clientX, e.clientY));
      } else if (action === 'line') {
        lastActiveLineTimeRef.current = performance.now();
        if (previewLineRef.current) {
          previewLineRef.current.end = getPointerWorldPoint(e.clientX, e.clientY);
        }
      } else if (action === 'erase') {
        eraseAtPointer(e.clientX, e.clientY);
      } else if (action === 'orbit') {
        const dx = (e.clientX - lastPointerRef.current.x) / Math.max(1, window.innerWidth);
        const dy = (e.clientY - lastPointerRef.current.y) / Math.max(1, window.innerHeight);
        targetRotationRef.current = {
          x: Math.max(-Math.PI / 2.5, Math.min(Math.PI / 2.5, targetRotationRef.current.x + dy * 2.4)),
          y: targetRotationRef.current.y - dx * 2.4,
        };
      }

      lastPointerRef.current = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = () => {
      const action = pointerActionRef.current;
      isPointerDraggingRef.current = false;
      pointerActionRef.current = null;

      if (action === 'draw') {
        isCurrentlyDrawingRef.current = false;
        drawDropoutFramesRef.current = 0;
        canvasSyncRef.current.endStroke();
      } else if (action === 'line') {
        commitPreviewLine();
      }

      if (action && !hasActiveHandRef.current) {
        activeHudModeRef.current = 'IDLE';
      }
    };

    const handleWheel = (e) => {
      if (isHandBusy() || zLockedRef.current || !gridVisibleRef.current || isInsideUiPanel(e.target)) return;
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
  }, [commitPreviewLine]);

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
