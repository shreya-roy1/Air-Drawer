import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import CameraView from './components/CameraView';
import DrawingCanvas from './components/DrawingCanvas';
import HelpPanel from './components/HelpPanel';
import ControlPanel from './components/ControlPanel';
import { GestureInterpreter, CONTROL_GESTURES } from './modules/gestureInterpreter';
import { useCanvasSync } from './hooks/useCanvasSync';
import { GESTURES } from './modules/gestureController';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import './App.css';

function App() {
  const [settings, setSettings] = useState({
    color: '#00ffff',
    lineWidth: 8,
    glowIntensity: 20,
  });

  const [cameraVisible, setCameraVisible] = useState(true);
  const [gesturesEnabled, setGesturesEnabled] = useState(true);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [hasAcceptedOnboarding, setHasAcceptedOnboarding] = useState(false);
  const [gridVisible, setGridVisible] = useState(true);

  // Low-frequency HUD state (only updates on mode/presence changes, never per frame)
  const [activeMode, setActiveMode] = useState('IDLE');
  const [hasActiveHand, setHasActiveHand] = useState(false);
  const [cameraStatus, setCameraStatus] = useState({ state: 'idle', message: '' });
  const [videoDimensions, setVideoDimensions] = useState(null);
  const [trackingDiag, setTrackingDiag] = useState({
    handCount: 0,
    primaryGesture: GESTURES.IDLE,
    secondaryGesture: CONTROL_GESTURES.IDLE,
  });

  const canvasSync = useCanvasSync();
  const canvasRef = useRef(null);
  const interpreter = useMemo(() => new GestureInterpreter(), []);

  const gesturesEnabledRef = useRef(gesturesEnabled);
  const activeModeRef = useRef(activeMode);
  const hasActiveHandRef = useRef(hasActiveHand);
  const videoDimensionsRef = useRef(videoDimensions);
  const trackingDiagRef = useRef(trackingDiag);

  useEffect(() => {
    videoDimensionsRef.current = videoDimensions;
  }, [videoDimensions]);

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
        setActiveMode('IDLE');
        setHasActiveHand(false);
        setCameraStatus({ state: 'idle', message: '' });
        setVideoDimensions(null);
        setTrackingDiag(trackingDiagRef.current);
      }
      return next;
    });
  }, []);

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
    const { primary, secondary } = interpreter.interpret(results, { lockPrimary, aspectRatio });
    canvasRef.current?.processFrame({ results, primary, secondary });

    const nextMode = secondary.gesture === CONTROL_GESTURES.CLOSED_FIST
      ? 'ROTATE CANVAS'
      : (secondary.gesture !== CONTROL_GESTURES.IDLE
        ? secondary.gesture.replace('CTRL_', '')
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
  }, [interpreter]);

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

  return (
    <div
      className="app-container"
      style={{
        background: showCameraFeed
          ? 'transparent'
          : 'radial-gradient(circle at center, #111827 0%, #030712 100%)',
      }}
    >
      {showCameraFeed && (
        <CameraView
          onResults={onResults}
          onStatusChange={handleCameraStatusChange}
          onVideoDimensionsChange={setVideoDimensions}
        />
      )}

      <DrawingCanvas
        ref={canvasRef}
        settings={settings}
        canvasSync={canvasSync}
        gridVisible={gridVisible}
        videoDimensions={videoDimensions}
        gesturesEnabled={gesturesEnabled}
      />

      <ControlPanel
        settings={settings}
        onSettingsChange={(newSettings) => setSettings(prev => ({ ...prev, ...newSettings }))}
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
      />

      <HelpPanel isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} isWelcome={false} />
      <HelpPanel isOpen={!hasAcceptedOnboarding} onClose={() => setHasAcceptedOnboarding(true)} isWelcome={true} />

      {/* Tracking Diagnostics Badge */}
      {showCameraFeed && cameraStatus.state === 'ready' && (
        <div
          className="glass-meta"
          style={{
            position: 'fixed',
            top: '24px',
            left: '24px',
            zIndex: 45,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 14px',
            borderRadius: '999px',
            fontSize: '12px',
            color: 'rgba(255, 255, 255, 0.85)',
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: trackingDiag.handCount > 0 ? '#06b6d4' : '#f59e0b',
              boxShadow: trackingDiag.handCount > 0 ? '0 0 8px #06b6d4' : '0 0 8px #f59e0b',
            }}
          />
          <span>
            {!gesturesEnabled
              ? `Hands: ${trackingDiag.handCount} · Gestures Paused`
              : trackingDiag.handCount === 0
                ? 'Tracking active · 0 hands'
                : trackingDiag.handCount === 1
                  ? `1 hand · ${trackingDiag.primaryGesture}`
                  : `2 hands · ${trackingDiag.primaryGesture} / ${trackingDiag.secondaryGesture.replace('CTRL_', '')}`}
          </span>
        </div>
      )}

      {/* Floating Gesture Status */}
      <AnimatePresence>
        {activeMode !== 'IDLE' && activeMode !== CONTROL_GESTURES.IDLE && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="gesture-status glass-meta"
          >
            {activeMode} MODE
          </motion.div>
        )}
      </AnimatePresence>

      {hasAcceptedOnboarding && !hasActiveHand && cameraStatus.state !== 'error' && (
        <div className="overlay-message" style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center', pointerEvents: 'none' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <svg
              width="36"
              height="36"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#06b6d4"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                animation: 'wave-pulse 2.2s infinite ease-in-out',
                transformOrigin: '70% 70%',
                filter: 'drop-shadow(0 0 8px rgba(6, 182, 212, 0.6))'
              }}
            >
              <path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v5" />
              <path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v6" />
              <path d="M10 10V5a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v6" />
              <path d="M6 13V9a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v7c0 4.4 3.6 8 8 8h3c4.4 0 8-3.6 8-8v-3a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2" />
              <circle cx="10" cy="5" r="1.2" fill="#fff" />
              <circle cx="14" cy="4" r="1.2" fill="#fff" />
              <circle cx="18" cy="6" r="1.2" fill="#fff" />
              <circle cx="6" cy="9" r="1.2" fill="#fff" />
              <circle cx="22" cy="11" r="1.2" fill="#fff" />
            </svg>
            <span style={{ fontSize: '24px', fontWeight: 600, color: '#fff', textShadow: '0 2px 10px rgba(0,0,0,0.5)' }}>
              {!cameraVisible
                ? 'Camera paused'
                : (!gesturesEnabled ? 'Gestures paused' : 'Position your hand to begin drawing')}
            </span>
          </div>
          <div style={{ fontSize: '13px', color: 'rgba(255, 255, 255, 0.5)', fontWeight: 300 }}>
            {!cameraVisible
              ? 'Toggle Show Cam on the right panel to resume live tracking, or drag to orbit the 3D grid.'
              : (!gesturesEnabled
                ? 'Hand tracking overlays are hidden. Toggle Gestures on the right panel to resume drawing.'
                : 'Full camera view is active. Drag anywhere to orbit the 3D grid or raise a hand to draw.')}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
