import React, { useState, useEffect, useRef } from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sliders,
  Trash2,
  Undo2,
  Redo2,
  Download,
  Eye,
  EyeOff,
  Zap,
  HelpCircle,
  Box,
  Grid,
  Plus,
  Check,
  X,
  Pencil,
  Minus,
  Eraser,
  Rotate3d
} from 'lucide-react';
import { getVideoRenderRect } from '../modules/videoCoords';
import { STUDIO_COLORS } from '../modules/studioConstants';

const CUSTOM_COLORS_STORAGE_KEY = 'airdrawer_custom_colors_v1';

function loadSavedCustomColors() {
  try {
    const raw = localStorage.getItem(CUSTOM_COLORS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c));
  } catch {
    return [];
  }
}

const ControlPanel = ({
  settings,
  onSettingsChange,
  strokeCount = 0,
  onClear,
  onUndo,
  onRedo,
  onSave,
  onExportOBJ,
  onToggleCamera,
  cameraVisible,
  gestureVisible,
  onToggleGestures,
  onHelp,
  gridVisible,
  onToggleGrid,
  pointerTool = 'orbit',
  onPointerToolChange
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const [rawIsLightBg, setRawIsLightBg] = useState(false);
  const [customColors, setCustomColors] = useState(() => loadSavedCustomColors());
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [draftColor, setDraftColor] = useState(settings.color || STUDIO_COLORS[0]);
  const containerRef = useRef(null);
  const offscreenCanvasRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_COLORS_STORAGE_KEY, JSON.stringify(customColors));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [customColors]);

  const handleOpenColorPicker = () => {
    setDraftColor(settings.color || STUDIO_COLORS[0]);
    setIsPickerOpen((prev) => !prev);
  };

  const handleConfirmCustomColor = () => {
    const normalized = draftColor.toLowerCase();
    const existsInPreset = STUDIO_COLORS.some((c) => c.toLowerCase() === normalized);
    const existsInCustom = customColors.some((c) => c.toLowerCase() === normalized);
    if (!existsInPreset && !existsInCustom) {
      setCustomColors((prev) => [...prev, normalized]);
    }
    onSettingsChange({ color: normalized, isEraser: false });
    setIsPickerOpen(false);
  };

  const handleDeleteCustomColor = (colorToDelete) => {
    const normalized = colorToDelete.toLowerCase();
    setCustomColors((prev) => prev.filter((c) => c.toLowerCase() !== normalized));
    if (settings.color.toLowerCase() === normalized) {
      onSettingsChange({ color: STUDIO_COLORS[0], isEraser: false });
    }
  };

  const isLightBg = cameraVisible && rawIsLightBg;

  useEffect(() => {
    if (!cameraVisible) {
      return;
    }

    const checkBrightness = () => {
      const video = document.querySelector('video');
      const container = containerRef.current;
      if (!video || !container || video.paused || video.ended) return;

      if (video.videoWidth === 0 || video.videoHeight === 0) return;

      const rect = container.getBoundingClientRect();
      const videoWidth = video.videoWidth;
      const videoHeight = video.videoHeight;
      const { offsetX, offsetY, renderWidth, renderHeight } = getVideoRenderRect(
        window.innerWidth,
        window.innerHeight,
        videoWidth,
        videoHeight
      );

      if (renderWidth <= 0 || renderHeight <= 0) return;

      const intersectLeft = Math.max(rect.left, offsetX);
      const intersectRight = Math.min(rect.right, offsetX + renderWidth);
      const intersectTop = Math.max(rect.top, offsetY);
      const intersectBottom = Math.min(rect.bottom, offsetY + renderHeight);

      if (intersectRight <= intersectLeft || intersectBottom <= intersectTop) {
        setRawIsLightBg(false);
        return;
      }

      const videoXStart = Math.max(0, (1 - (intersectRight - offsetX) / renderWidth) * videoWidth);
      const videoXEnd = Math.min(videoWidth, (1 - (intersectLeft - offsetX) / renderWidth) * videoWidth);
      const videoYStart = Math.max(0, ((intersectTop - offsetY) / renderHeight) * videoHeight);
      const videoYEnd = Math.min(videoHeight, ((intersectBottom - offsetY) / renderHeight) * videoHeight);

      const width = videoXEnd - videoXStart;
      const height = videoYEnd - videoYStart;

      if (width <= 0 || height <= 0) return;

      if (!offscreenCanvasRef.current) {
        offscreenCanvasRef.current = document.createElement('canvas');
      }
      const canvas = offscreenCanvasRef.current;
      canvas.width = 30;
      canvas.height = 30;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      try {
        ctx.drawImage(video, videoXStart, videoYStart, width, height, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;

        let totalLuminance = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
          totalLuminance += luminance;
          count++;
        }

        const avgLuminance = count > 0 ? totalLuminance / count : 0;
        const thresholdLight = 145;
        const thresholdDark = 125;

        setRawIsLightBg(prev => (prev ? avgLuminance > thresholdDark : avgLuminance > thresholdLight));
      } catch (err) {
        console.warn('Unable to sample video frame brightness:', err);
      }
    };

    const interval = setInterval(checkBrightness, 500);
    checkBrightness();
    return () => clearInterval(interval);
  }, [cameraVisible]);

  const textPrimary = isLightBg ? '#141417' : '#EDE7F3';
  const textMuted = isLightBg ? 'rgba(20, 20, 23, 0.65)' : '#A894B5';
  const hairline = isLightBg ? 'rgba(20, 20, 23, 0.14)' : 'rgba(212, 198, 224, 0.12)';

  const thicknessPct = ((settings.lineWidth - 1) / 49) * 100;
  const glowPct = (settings.glowIntensity / 50) * 100;
  const previewDotSize = Math.max(4, Math.min(22, settings.lineWidth * 0.44 + 2));
  const strokeSummary = strokeCount === 0
    ? 'Canvas empty'
    : (strokeCount === 1 ? '1 line drawn' : `${strokeCount} lines drawn`);

  return (
    <div
      ref={containerRef}
      data-ui-panel="true"
      className={isLightBg ? 'light-theme' : ''}
      style={{
        position: 'fixed',
        right: '20px',
        top: '20px',
        zIndex: 100,
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        alignItems: 'flex-end',
      }}
    >
      <motion.button
        className="glass-meta"
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => setIsOpen(!isOpen)}
        title={isOpen ? 'Collapse Studio Panel' : 'Expand Studio Panel'}
        style={{
          width: '40px',
          height: '40px',
          borderRadius: '6px',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          cursor: 'pointer',
          color: textPrimary,
        }}
      >
        <Sliders size={18} />
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="glass-meta custom-scrollbar"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.16 }}
            style={{
              borderRadius: '6px',
              padding: '18px',
              width: '284px',
              color: textPrimary,
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
              maxHeight: 'calc(100vh - 88px)',
              overflowY: 'auto',
            }}
          >
            {/* Studio Header + Live Brush Preview Dot */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: '12px',
                borderBottom: `1px solid ${hairline}`,
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span
                  className="font-mono-premium"
                  style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.14em', color: textMuted }}
                >
                  PEN & COLOR
                </span>
                <span
                  className="font-mono-premium"
                  style={{ fontSize: '11px', fontWeight: 600, color: textPrimary }}
                >
                  {strokeSummary}
                </span>
              </div>

              <div
                title={`Live Brush Preview (${settings.lineWidth}px)`}
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '6px',
                  border: `1px solid ${hairline}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: isLightBg ? 'rgba(20, 20, 23, 0.05)' : 'rgba(20, 20, 23, 0.55)',
                }}
              >
                <span
                  style={{
                    width: `${previewDotSize}px`,
                    height: `${previewDotSize}px`,
                    borderRadius: '50%',
                    backgroundColor: settings.color,
                    transition: 'width 0.12s ease, height 0.12s ease, background-color 0.15s ease',
                  }}
                />
              </div>
            </div>

            {/* Color Swatches (Flush edges aligned with sliders below) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span
                  className="font-mono-premium"
                  style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.12em', color: textMuted }}
                >
                  COLOR PALETTE
                </span>
                <span
                  className="font-mono-premium"
                  style={{ fontSize: '10px', color: textMuted, textTransform: 'uppercase' }}
                >
                  {settings.color}
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  width: '100%',
                  padding: 0,
                }}
              >
                {STUDIO_COLORS.map((c) => {
                  const selected = settings.color.toLowerCase() === c.toLowerCase();
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => onSettingsChange({ color: c, isEraser: false })}
                      title={`Select color ${c}`}
                      style={{
                        width: '22px',
                        height: '22px',
                        padding: 0,
                        borderRadius: '4px',
                        backgroundColor: c,
                        cursor: 'pointer',
                        border: selected
                          ? `2px solid ${isLightBg ? '#141417' : '#EDE7F3'}`
                          : `1px solid ${hairline}`,
                        outline: selected ? '2px solid #D4AF37' : 'none',
                        outlineOffset: '1px',
                        transition: 'transform 0.12s ease',
                      }}
                    />
                  );
                })}

                {/* Add Custom Color Toggle */}
                <button
                  type="button"
                  onClick={handleOpenColorPicker}
                  title={isPickerOpen ? 'Close Custom Color Picker' : 'Pick & Save Custom Color'}
                  aria-label="Add custom color"
                  style={{
                    width: '22px',
                    height: '22px',
                    padding: 0,
                    borderRadius: '4px',
                    backgroundColor: isPickerOpen
                      ? 'rgba(212, 175, 55, 0.20)'
                      : (isLightBg ? 'rgba(20,20,23,0.06)' : 'rgba(237,231,243,0.06)'),
                    border: isPickerOpen
                      ? '1px solid #D4AF37'
                      : `1px dashed ${isLightBg ? 'rgba(20,20,23,0.35)' : 'rgba(212,198,224,0.32)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: isPickerOpen ? '#D4AF37' : textPrimary,
                  }}
                >
                  {isPickerOpen ? <X size={12} /> : <Plus size={12} />}
                </button>
              </div>

              {/* Saved Custom Colors (Select or Delete anytime) */}
              {customColors.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <span
                    className="font-mono-premium"
                    style={{ fontSize: '9px', letterSpacing: '0.1em', color: textMuted }}
                  >
                    SAVED CUSTOM COLORS
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                    {customColors.map((c) => {
                      const selected = settings.color.toLowerCase() === c.toLowerCase();
                      return (
                        <div
                          key={c}
                          style={{
                            position: 'relative',
                            width: '22px',
                            height: '22px',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => onSettingsChange({ color: c, isEraser: false })}
                            title={`Select saved color ${c.toUpperCase()}`}
                            aria-label={`Select saved color ${c.toUpperCase()}`}
                            style={{
                              width: '22px',
                              height: '22px',
                              padding: 0,
                              borderRadius: '4px',
                              backgroundColor: c,
                              cursor: 'pointer',
                              border: selected
                                ? `2px solid ${isLightBg ? '#141417' : '#EDE7F3'}`
                                : `1px solid ${hairline}`,
                              outline: selected ? '2px solid #D4AF37' : 'none',
                              outlineOffset: '1px',
                            }}
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteCustomColor(c);
                            }}
                            title={`Delete saved color ${c.toUpperCase()}`}
                            aria-label={`Delete saved color ${c.toUpperCase()}`}
                            style={{
                              position: 'absolute',
                              top: '-5px',
                              right: '-5px',
                              width: '13px',
                              height: '13px',
                              padding: 0,
                              borderRadius: '50%',
                              border: `1px solid ${isLightBg ? '#EDE7F3' : '#141417'}`,
                              backgroundColor: isLightBg ? '#141417' : '#26232f',
                              color: '#EDE7F3',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              lineHeight: 1,
                            }}
                          >
                            <X size={8} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Custom Color Picker Confirmation Bar */}
              {isPickerOpen && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '8px',
                    borderRadius: '6px',
                    border: `1px solid ${hairline}`,
                    backgroundColor: isLightBg ? 'rgba(20, 20, 23, 0.05)' : 'rgba(20, 20, 23, 0.55)',
                  }}
                >
                  <label
                    title="Choose custom color"
                    style={{
                      position: 'relative',
                      width: '24px',
                      height: '24px',
                      flexShrink: 0,
                      borderRadius: '4px',
                      backgroundColor: draftColor,
                      border: `1px solid ${isLightBg ? '#141417' : '#EDE7F3'}`,
                      cursor: 'pointer',
                    }}
                  >
                    <input
                      type="color"
                      value={draftColor}
                      onChange={(e) => setDraftColor(e.target.value)}
                      aria-label="Pick custom color"
                      style={{
                        position: 'absolute',
                        inset: 0,
                        opacity: 0,
                        width: '100%',
                        height: '100%',
                        cursor: 'pointer',
                        padding: 0,
                        border: 'none',
                      }}
                    />
                  </label>

                  <span
                    className="font-mono-premium"
                    style={{ fontSize: '10.5px', fontWeight: 600, color: textPrimary, flex: 1 }}
                  >
                    {draftColor.toUpperCase()}
                  </span>

                  <button
                    type="button"
                    onClick={handleConfirmCustomColor}
                    title="Confirm and save custom color"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      padding: '4px 8px',
                      borderRadius: '4px',
                      border: 'none',
                      backgroundColor: '#D4AF37',
                      color: '#141417',
                      fontSize: '10px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Check size={11} />
                    Confirm
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsPickerOpen(false)}
                    title="Cancel"
                    aria-label="Cancel custom color"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '22px',
                      height: '22px',
                      padding: 0,
                      borderRadius: '4px',
                      border: `1px solid ${hairline}`,
                      backgroundColor: 'transparent',
                      color: textMuted,
                      cursor: 'pointer',
                    }}
                  >
                    <X size={11} />
                  </button>
                </div>
              )}
            </div>

            {/* Sliders */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label
                    className="font-mono-premium"
                    style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.12em', color: textMuted }}
                  >
                    THICKNESS
                  </label>
                  <span
                    className="font-mono-premium"
                    style={{ fontSize: '11px', fontWeight: 600, color: textPrimary }}
                  >
                    {String(settings.lineWidth).padStart(2, '0')} PX
                  </span>
                </div>
                <input
                  type="range"
                  className="studio-slider"
                  min="1"
                  max="50"
                  value={settings.lineWidth}
                  onChange={(e) => onSettingsChange({ lineWidth: parseInt(e.target.value, 10) })}
                  style={{
                    '--slider-pct': `${thicknessPct}%`,
                    '--slider-fill': '#D4AF37',
                    '--thumb-color': '#D4AF37',
                  }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label
                    className="font-mono-premium"
                    style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.12em', color: textMuted }}
                  >
                    GLOW
                  </label>
                  <span
                    className="font-mono-premium"
                    style={{ fontSize: '11px', fontWeight: 600, color: textPrimary }}
                  >
                    {Math.round(glowPct)}%
                  </span>
                </div>
                <input
                  type="range"
                  className="studio-slider"
                  min="0"
                  max="50"
                  value={settings.glowIntensity}
                  onChange={(e) => onSettingsChange({ glowIntensity: parseInt(e.target.value, 10) })}
                  style={{
                    '--slider-pct': `${glowPct}%`,
                    '--slider-fill': '#D4AF37',
                    '--thumb-color': '#D4AF37',
                  }}
                />
              </div>
            </div>

            {/* Manual Draw / Pointer Tool */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span
                  className="font-mono-premium"
                  style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.12em', color: textMuted }}
                >
                  POINTER TOOL
                </span>
                <span
                  className="font-mono-premium"
                  style={{ fontSize: '9.5px', color: textMuted }}
                >
                  {cameraVisible ? 'MOUSE / TOUCH' : 'MANUAL CANVAS'}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                <ActionButton
                  icon={<Pencil size={15} />}
                  onClick={() => onPointerToolChange?.('draw')}
                  active={pointerTool === 'draw'}
                  isLightBg={isLightBg}
                  title="Draw with Mouse/Touch (1)"
                  label="Draw"
                />
                <ActionButton
                  icon={<Minus size={15} />}
                  onClick={() => onPointerToolChange?.('line')}
                  active={pointerTool === 'line'}
                  isLightBg={isLightBg}
                  title="Straight Line Tool (2)"
                  label="Line"
                />
                <ActionButton
                  icon={<Eraser size={15} />}
                  onClick={() => onPointerToolChange?.('erase')}
                  active={pointerTool === 'erase'}
                  isLightBg={isLightBg}
                  title="Erase with Mouse/Touch (3)"
                  label="Erase"
                />
                <ActionButton
                  icon={<Rotate3d size={15} />}
                  onClick={() => onPointerToolChange?.('orbit')}
                  active={pointerTool === 'orbit'}
                  isLightBg={isLightBg}
                  title="Orbit 3D Scene (4 or Shift+Drag)"
                  label="Orbit"
                />
              </div>
            </div>

            {/* Canvas Controls */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                className="font-mono-premium"
                style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.12em', color: textMuted }}
              >
                CANVAS
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                <ActionButton icon={<Undo2 size={16} />} onClick={onUndo} isLightBg={isLightBg} title="Undo (Z)" label="Undo" />
                <ActionButton icon={<Redo2 size={16} />} onClick={onRedo} isLightBg={isLightBg} title="Redo (Shift+Z)" label="Redo" />
                <ActionButton icon={<Trash2 size={16} />} onClick={onClear} isLightBg={isLightBg} title="Clear All Strokes" label="Clear" />
              </div>
            </div>

            {/* Export */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                className="font-mono-premium"
                style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.12em', color: textMuted }}
              >
                EXPORT
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
                <ActionButton icon={<Download size={15} />} onClick={onSave} isLightBg={isLightBg} title="Export Flat PNG Image" label="PNG" inlineLabel />
                <ActionButton icon={<Box size={15} />} onClick={onExportOBJ} isLightBg={isLightBg} title="Export 3D Spatial OBJ Mesh" label="OBJ" inlineLabel />
              </div>
            </div>

            {/* System Toggles */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                className="font-mono-premium"
                style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.12em', color: textMuted }}
              >
                SYSTEM
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                <ActionButton
                  icon={cameraVisible ? <Eye size={15} /> : <EyeOff size={15} />}
                  onClick={onToggleCamera}
                  active={cameraVisible}
                  isLightBg={isLightBg}
                  title="Toggle Camera (C)"
                  label="Cam"
                />
                <ActionButton
                  icon={<Zap size={15} />}
                  onClick={onToggleGestures}
                  active={gestureVisible}
                  isLightBg={isLightBg}
                  title="Toggle Gestures (Space)"
                  label="Track"
                />
                <ActionButton
                  icon={<Grid size={15} />}
                  onClick={onToggleGrid}
                  active={gridVisible}
                  isLightBg={isLightBg}
                  title="Toggle 3D Grid (G)"
                  label="Grid"
                />
                <ActionButton
                  icon={<HelpCircle size={15} />}
                  onClick={onHelp}
                  isLightBg={isLightBg}
                  title="Gesture Guide (?)"
                  label="Guide"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const ActionButton = ({
  icon,
  onClick,
  active = false,
  isLightBg = false,
  title,
  label,
  inlineLabel = false,
}) => {
  const defaultBg = isLightBg ? 'rgba(20, 20, 23, 0.05)' : 'rgba(20, 20, 23, 0.45)';
  const activeBg = 'rgba(212, 175, 55, 0.16)';
  const borderColor = active
    ? 'rgba(212, 175, 55, 0.50)'
    : (isLightBg ? 'rgba(20, 20, 23, 0.14)' : 'rgba(212, 198, 224, 0.12)');
  const textColor = active ? '#D4AF37' : (isLightBg ? '#141417' : '#A894B5');

  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      title={title}
      style={{
        borderRadius: '6px',
        width: '100%',
        height: inlineLabel ? '34px' : '44px',
        padding: '4px',
        color: textColor,
        display: 'flex',
        flexDirection: inlineLabel ? 'row' : 'column',
        justifyContent: 'center',
        alignItems: 'center',
        gap: inlineLabel ? '6px' : '3px',
        cursor: 'pointer',
        border: `1px solid ${borderColor}`,
        background: active ? activeBg : defaultBg,
        transition: 'background-color 0.15s, border-color 0.15s, color 0.15s',
      }}
    >
      {icon}
      {label && (
        <span
          className="font-mono-premium"
          style={{
            fontSize: inlineLabel ? '10.5px' : '9px',
            fontWeight: 600,
            letterSpacing: '0.06em',
            color: active ? '#D4AF37' : (isLightBg ? '#141417' : '#EDE7F3'),
            opacity: active ? 1 : 0.78,
            textTransform: 'uppercase',
            lineHeight: 1,
          }}
        >
          {label}
        </span>
      )}
    </motion.button>
  );
};

export default ControlPanel;
