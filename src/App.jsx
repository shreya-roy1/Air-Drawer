import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import CameraView from './components/CameraView';
import DrawingCanvas from './components/DrawingCanvas';
import HelpPanel from './components/HelpPanel';
import ControlPanel from './components/ControlPanel';
import { STUDIO_COLORS } from './modules/studioConstants';
import { GestureInterpreter, CONTROL_GESTURES } from './modules/gestureInterpreter';
import { useCanvasSync } from './hooks/useCanvasSync';
import { GESTURES } from './modules/gestureController';
import { HandTracker } from './modules/handTracking';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import './App.css';

const ACTION_LABELS = {
  [CONTROL_GESTURES.Z_LOCK]: 'Z-PLANE',
  [CONTROL_GESTURES.COLOR_CYCLE]: 'COLOR',
  [CONTROL_GESTURES.UNDO]: 'UNDO',
  [CONTROL_GESTURES.RESET_VIEW]: 'RESET VIEW',
};

function App() {
  const [settings, setSettings] = useState({
    color: STUDIO_COLORS[0],
    lineWidth: 8,
    glowIntensity: 20,
  });

  const [cameraVisible, setCameraVisible] = useState(true);
  const [gesturesEnabled, setGesturesEnabled] = useState(true);
  const [pointerTool, setPointerTool] = useState('orbit');
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [hasAcceptedOnboarding, setHasAcceptedOnboarding] = useState(false);
  const [gridVisible, setGridVisible] = useState(true);
  const [zLocked, setZLocked] = useState(false);
  const [isSceneOrbited, setIsSceneOrbited] = useState(false);

  // Low-frequency HUD state (only updates on mode/presence changes, never per frame)
  const [activeMode, setActiveMode] = useState('IDLE');
  const [hasActiveHand, setHasActiveHand] = useState(false);
  const [cameraStatus, setCameraStatus] = useState({ state: 'idle', message: '' });
  const [videoDimensions, setVideoDimensions] = useState(null);
  const [actionFlash, setActionFlash] = useState(null);
  const [trackingDiag, setTrackingDiag] = useState({
    handCount: 0,
    primaryGesture: GESTURES.IDLE,
    secondaryGesture: CONTROL_GESTURES.IDLE,
  });

  const canvasSync = useCanvasSync();
  const canvasRef = useRef(null);
  const interpreter = useMemo(() => new GestureInterpreter(), []);

  // Direct DOM refs for 10Hz Spatial HUD updates (zero React re-renders)
  const hudRefs = useRef({
    fpsEl: null,
    modeEl: null,
    zLockEl: null,
    coordsEl: null,
  });

  const gesturesEnabledRef = useRef(gesturesEnabled);
  const activeModeRef = useRef(activeMode);
  const hasActiveHandRef = useRef(hasActiveHand);
  const videoDimensionsRef = useRef(videoDimensions);
  const trackingDiagRef = useRef(trackingDiag);
  const actionTimeoutRef = useRef(null);

  useEffect(() => {
    videoDimensionsRef.current = videoDimensions;
  }, [videoDimensions]);

  // Non-blocking background MediaPipe warmup while user is on the opening screen
  useEffect(() => {
    let idleId = null;
    let timerId = null;

    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(() => {
        HandTracker.warmup();
      }, { timeout: 600 });
    } else {
      timerId = window.setTimeout(() => {
        HandTracker.warmup();
      }, 150);
    }

    return () => {
      if (idleId !== null && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (timerId !== null) {
        clearTimeout(timerId);
      }
    };
  }, []);

  useEffect(() => {
    gesturesEnabledRef.current = gesturesEnabled;
    if (!gesturesEnabled) {
      canvasRef.current?.clearTracking(null);
      activeModeRef.current = 'IDLE';
      hasActiveHandRef.current = false;
    }
  }, [gesturesEnabled]);

  useEffect(() => {
    if (!cameraVisible) {
      canvasRef.current?.clearTracking(null);
      activeModeRef.current = 'IDLE';
      hasActiveHandRef.current = false;
    }
  }, [cameraVisible]);

  useEffect(() => {
    return () => {
      if (actionTimeoutRef.current) {
        clearTimeout(actionTimeoutRef.current);
      }
    };
  }, []);

  const showActionFeedback = useCallback((label) => {
    setActionFlash(label);
    if (actionTimeoutRef.current) {
      clearTimeout(actionTimeoutRef.current);
    }
    actionTimeoutRef.current = setTimeout(() => {
      setActionFlash(null);
    }, 1300);
  }, []);

  const handleResetView = useCallback(() => {
    canvasRef.current?.resetView();
    showActionFeedback('VIEW RESET');
  }, [showActionFeedback]);

  const handleToggleCamera = useCallback(() => {
    setCameraVisible((prev) => {
      const next = !prev;
      if (!next) {
        activeModeRef.current = 'IDLE';
        hasActiveHandRef.current = false;
        trackingDiagRef.current = {
          handCount: 0,
          primaryGesture: GESTURES.IDLE,
          secondaryGesture: CONTROL_GESTURES.IDLE,
        };
        setGesturesEnabled(false);
        setPointerTool((tool) => (tool === 'orbit' ? 'draw' : tool));
        setActiveMode('IDLE');
        setHasActiveHand(false);
        setCameraStatus({ state: 'idle', message: '' });
        setVideoDimensions(null);
        setTrackingDiag(trackingDiagRef.current);
      } else {
        setGesturesEnabled(true);
      }
      return next;
    });
  }, []);

  const handleStartWithoutCamera = useCallback(() => {
    setCameraVisible(false);
    setGesturesEnabled(false);
    setPointerTool('draw');
    setCameraStatus({ state: 'idle', message: '' });
    setVideoDimensions(null);
    setHasAcceptedOnboarding(true);
    showActionFeedback('MANUAL DRAW MODE');
  }, [showActionFeedback]);

  const handleToggleGestures = useCallback(() => {
    setGesturesEnabled((prev) => {
      const next = !prev;
      if (!next) {
        activeModeRef.current = 'IDLE';
        hasActiveHandRef.current = false;
        trackingDiagRef.current = {
          handCount: 0,
          primaryGesture: GESTURES.IDLE,
          secondaryGesture: CONTROL_GESTURES.IDLE,
        };
        setActiveMode('IDLE');
        setHasActiveHand(false);
        setTrackingDiag(trackingDiagRef.current);
      }
      return next;
    });
  }, []);

  // Keyboard studio shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!hasAcceptedOnboarding) return;
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          (target.tagName === 'INPUT' && target.type !== 'range'))
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'z' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (e.shiftKey) {
          canvasSync.redo();
        } else {
          canvasSync.undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          canvasSync.redo();
        } else {
          canvasSync.undo();
        }
      } else if (key === 'g' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setGridVisible((prev) => !prev);
      } else if (key === 'c' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleToggleCamera();
      } else if (e.code === 'Space' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleToggleGestures();
      } else if (key === 'r' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        handleResetView();
      } else if (key === '1' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setPointerTool('draw');
      } else if (key === '2' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setPointerTool('line');
      } else if (key === '3' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setPointerTool('erase');
      } else if (key === '4' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setPointerTool('orbit');
      } else if (e.key === '?') {
        e.preventDefault();
        setIsHelpOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasAcceptedOnboarding, canvasSync, handleToggleCamera, handleToggleGestures, handleResetView]);

  const handleCameraStatusChange = useCallback((nextStatus) => {
    setCameraStatus(nextStatus);
    if (nextStatus?.state === 'error') {
      canvasRef.current?.clearTracking(null);
      if (activeModeRef.current !== 'IDLE') {
        activeModeRef.current = 'IDLE';
        setActiveMode('IDLE');
      }
      if (hasActiveHandRef.current) {
        hasActiveHandRef.current = false;
        setHasActiveHand(false);
      }
      trackingDiagRef.current = {
        handCount: 0,
        primaryGesture: GESTURES.IDLE,
        secondaryGesture: CONTROL_GESTURES.IDLE,
      };
      setTrackingDiag(trackingDiagRef.current);
    }
  }, []);

  const triggerSecondaryStudioAction = useCallback((action) => {
    switch (action) {
      case CONTROL_GESTURES.Z_LOCK:
        setZLocked((prev) => {
          const next = !prev;
          showActionFeedback(next ? 'Z-PLANE LOCKED' : 'Z-PLANE FREE');
          return next;
        });
        break;

      case CONTROL_GESTURES.COLOR_CYCLE:
        setSettings((prev) => {
          const idx = STUDIO_COLORS.findIndex((c) => c.toLowerCase() === prev.color.toLowerCase());
          const nextColor = STUDIO_COLORS[(idx + 1) % STUDIO_COLORS.length];
          return { ...prev, color: nextColor, isEraser: false };
        });
        showActionFeedback('COLOR CYCLED');
        break;

      case CONTROL_GESTURES.UNDO:
        canvasSync.undo();
        showActionFeedback('QUICK UNDO');
        break;

      case CONTROL_GESTURES.RESET_VIEW:
        canvasRef.current?.resetView();
        showActionFeedback('VIEW RESET');
        break;

      default:
        break;
    }
  }, [canvasSync, showActionFeedback]);

  const onResults = useCallback((results) => {
    const handCount = results?.multiHandLandmarks?.length || 0;

    if (!gesturesEnabledRef.current) {
      canvasRef.current?.clearTracking(null);
      if (activeModeRef.current !== 'IDLE') {
        activeModeRef.current = 'IDLE';
        setActiveMode('IDLE');
      }
      if (hasActiveHandRef.current) {
        hasActiveHandRef.current = false;
        setHasActiveHand(false);
      }
      const prevDiag = trackingDiagRef.current;
      if (
        prevDiag.handCount !== 0 ||
        prevDiag.primaryGesture !== GESTURES.IDLE ||
        prevDiag.secondaryGesture !== CONTROL_GESTURES.IDLE
      ) {
        const nextDiag = {
          handCount: 0,
          primaryGesture: GESTURES.IDLE,
          secondaryGesture: CONTROL_GESTURES.IDLE,
        };
        trackingDiagRef.current = nextDiag;
        setTrackingDiag(nextDiag);
      }
      return;
    }

    const lockPrimary = canvasRef.current?.isStrokeActive?.() ?? false;
    const dims = videoDimensionsRef.current;
    const aspectRatio = dims?.width && dims?.height ? dims.width / dims.height : 1;
    const { primary, secondary } = interpreter.interpret(results, {
      lockPrimary,
      aspectRatio,
      now: performance.now(),
    });
    canvasRef.current?.processFrame({ results, primary, secondary });

    if (secondary.triggeredAction) {
      triggerSecondaryStudioAction(secondary.triggeredAction);
    }

    const nextMode = secondary.gesture === CONTROL_GESTURES.CLOSED_FIST
      ? 'ORBIT'
      : (secondary.gesture !== CONTROL_GESTURES.IDLE
        ? (ACTION_LABELS[secondary.gesture] || secondary.gesture.replace('CTRL_', ''))
        : primary.gesture);

    if (nextMode !== activeModeRef.current) {
      activeModeRef.current = nextMode;
      setActiveMode(nextMode);
    }

    const nextHasHand = Boolean(primary.landmark || secondary.landmark);
    if (nextHasHand !== hasActiveHandRef.current) {
      hasActiveHandRef.current = nextHasHand;
      setHasActiveHand(nextHasHand);
    }

    const prevDiag = trackingDiagRef.current;
    if (
      prevDiag.handCount !== handCount ||
      prevDiag.primaryGesture !== primary.gesture ||
      prevDiag.secondaryGesture !== secondary.gesture
    ) {
      const nextDiag = {
        handCount,
        primaryGesture: primary.gesture,
        secondaryGesture: secondary.gesture,
      };
      trackingDiagRef.current = nextDiag;
      setTrackingDiag(nextDiag);
    }
  }, [interpreter, triggerSecondaryStudioAction]);

  const handleSave = () => {
    const dataUrl = canvasRef.current?.save();
    if (dataUrl) {
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `air-drawing-${Date.now()}.png`;
      link.click();
    }
  };

  const handleExportOBJ = () => {
    const objContent = canvasRef.current?.exportOBJ();
    if (objContent) {
      const blob = new Blob([objContent], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `air-drawing-${Date.now()}.obj`;
      link.click();
      URL.revokeObjectURL(url);
    }
  };

  const showCameraFeed = hasAcceptedOnboarding && cameraVisible;
  const showHintBar = hasAcceptedOnboarding && !hasActiveHand && canvasSync.strokes.length === 0 && cameraStatus.state !== 'error';
  const canvasCursor = !hasAcceptedOnboarding
    ? 'default'
    : (pointerTool === 'orbit' ? 'grab' : 'crosshair');

  return (
    <div
      className="app-container"
      style={{
        background: showCameraFeed ? 'transparent' : '#141417',
        cursor: canvasCursor,
      }}
    >
      {showCameraFeed && (
        <CameraView
          onResults={onResults}
          onStatusChange={handleCameraStatusChange}
          onVideoDimensionsChange={setVideoDimensions}
          onUseWithoutCamera={handleStartWithoutCamera}
        />
      )}

      <DrawingCanvas
        ref={canvasRef}
        settings={settings}
        canvasSync={canvasSync}
        gridVisible={gridVisible}
        videoDimensions={videoDimensions}
        gesturesEnabled={gesturesEnabled}
        cameraVisible={cameraVisible}
        pointerTool={pointerTool}
        zLocked={zLocked}
        hudRefs={hudRefs}
        onOrbitStateChange={setIsSceneOrbited}
      />

      <ControlPanel
        settings={settings}
        onSettingsChange={(newSettings) => setSettings(prev => ({ ...prev, ...newSettings }))}
        strokeCount={canvasSync.strokes.length}
        onClear={() => canvasSync.clear()}
        onUndo={() => canvasSync.undo()}
        onRedo={() => canvasSync.redo()}
        onSave={handleSave}
        onExportOBJ={handleExportOBJ}
        onToggleCamera={handleToggleCamera}
        cameraVisible={cameraVisible}
        gestureVisible={gesturesEnabled}
        onToggleGestures={handleToggleGestures}
        onHelp={() => setIsHelpOpen(true)}
        gridVisible={gridVisible}
        onToggleGrid={() => setGridVisible(prev => !prev)}
        pointerTool={pointerTool}
        onPointerToolChange={setPointerTool}
      />

      <HelpPanel isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} isWelcome={false} />
      <HelpPanel
        isOpen={!hasAcceptedOnboarding}
        onClose={() => setHasAcceptedOnboarding(true)}
        onStartWithoutCamera={handleStartWithoutCamera}
        isWelcome={true}
      />

      {/* Top-Left Studio Status & Reset View Strip */}
      {hasAcceptedOnboarding && (
        <div
          style={{
            position: 'fixed',
            top: '20px',
            left: '20px',
            zIndex: 45,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            pointerEvents: 'none',
          }}
        >
          {!showCameraFeed && (
            <div
              className="glass-meta font-mono-premium"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '7px 12px',
                borderRadius: '6px',
                fontSize: '11px',
                letterSpacing: '0.06em',
                color: '#EDE7F3',
              }}
            >
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '2px',
                  backgroundColor: '#D4AF37',
                }}
              />
              <span>{`MANUAL // ${pointerTool.toUpperCase()}`}</span>
            </div>
          )}

          {showCameraFeed && cameraStatus.state === 'ready' && (
            <div
              className="glass-meta font-mono-premium"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '7px 12px',
                borderRadius: '6px',
                fontSize: '11px',
                letterSpacing: '0.06em',
                color: '#EDE7F3',
              }}
            >
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '2px',
                  backgroundColor: trackingDiag.handCount > 0 ? '#D4AF37' : '#A894B5',
                }}
              />
              <span>
                {!gesturesEnabled
                  ? 'TRACKING PAUSED'
                  : trackingDiag.handCount === 0
                    ? 'TRACKING // 0 HANDS'
                    : trackingDiag.handCount === 1
                      ? `1 HAND // ${trackingDiag.primaryGesture}`
                      : `2 HANDS // ${trackingDiag.primaryGesture} · ${trackingDiag.secondaryGesture.replace('CTRL_', '')}`}
              </span>
            </div>
          )}

          {zLocked && (
            <div
              className="glass-meta font-mono-premium"
              style={{
                padding: '7px 10px',
                borderRadius: '6px',
                fontSize: '10.5px',
                fontWeight: 700,
                letterSpacing: '0.1em',
                color: '#D4AF37',
                borderColor: 'rgba(212, 175, 55, 0.50)',
              }}
            >
              Z-LOCKED
            </div>
          )}

          {isSceneOrbited && (
            <button
              type="button"
              data-ui-panel="true"
              onClick={handleResetView}
              title="Reset View (R)"
              className="glass-meta font-mono-premium"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 10px',
                borderRadius: '6px',
                fontSize: '10.5px',
                fontWeight: 600,
                letterSpacing: '0.08em',
                color: '#EDE7F3',
                cursor: 'pointer',
                pointerEvents: 'auto',
              }}
            >
              <RotateCcw size={12} style={{ color: '#D4AF37' }} />
              RESET VIEW (R)
            </button>
          )}
        </div>
      )}

      {/* Bottom-Left Live Spatial HUD (Direct Ref Updates, 0 Re-renders) */}
      {hasAcceptedOnboarding && (
        <div
          className="glass-meta font-mono-premium"
          style={{
            position: 'fixed',
            bottom: '20px',
            left: '20px',
            zIndex: 45,
            padding: '8px 12px',
            borderRadius: '6px',
            display: 'flex',
            flexDirection: 'column',
            gap: '3px',
            fontSize: '10.5px',
            letterSpacing: '0.08em',
            color: '#EDE7F3',
            pointerEvents: 'none',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span ref={(el) => { hudRefs.current.fpsEl = el; }} style={{ color: '#D4AF37', fontWeight: 700 }}>
              60 FPS
            </span>
            <span style={{ opacity: 0.25 }}>|</span>
            <span ref={(el) => { hudRefs.current.modeEl = el; }}>Ready</span>
            <span style={{ opacity: 0.25 }}>|</span>
            <span ref={(el) => { hudRefs.current.zLockEl = el; }}>
              {zLocked ? 'Depth Locked' : 'Depth Free'}
            </span>
          </div>
          <div
            ref={(el) => { hudRefs.current.coordsEl = el; }}
            style={{ color: '#A894B5', fontSize: '10px', letterSpacing: '0.03em' }}
          >
            No hand in view
          </div>
        </div>
      )}

      {/* Floating Active Mode / Studio Action Pill */}
      <AnimatePresence>
        {(actionFlash || (activeMode !== 'IDLE' && activeMode !== CONTROL_GESTURES.IDLE)) && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="gesture-status"
            style={actionFlash ? { borderColor: 'rgba(212, 175, 55, 0.65)', color: '#D4AF37' } : undefined}
          >
            {actionFlash || `${activeMode} MODE`}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Unobtrusive Bottom-Center Hint Bar (Fades once strokes exist) */}
      <AnimatePresence>
        {showHintBar && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="glass-meta font-mono-premium"
            style={{
              position: 'fixed',
              bottom: '20px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 40,
              padding: '7px 14px',
              borderRadius: '6px',
              fontSize: '11px',
              letterSpacing: '0.06em',
              color: '#A894B5',
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            {!cameraVisible
              ? `MANUAL MODE (${pointerTool.toUpperCase()}) // DRAG TO ${pointerTool === 'orbit' ? 'ORBIT' : pointerTool.toUpperCase()} · SHIFT+DRAG TO ORBIT · PRESS C FOR CAMERA`
              : (!gesturesEnabled
                ? `GESTURES PAUSED (${pointerTool.toUpperCase()}) // PRESS SPACE TO RESUME · SHIFT+DRAG TO ORBIT`
                : 'INDEX UP TO DRAW · 2 FINGERS CLOSED FOR LINE · OR SELECT POINTER TOOL')}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
