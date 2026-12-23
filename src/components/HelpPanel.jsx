import React from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';

const GizmoMark = () => (
  <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    {/* Isometric wireframe cube */}
    <polygon points="14,3 24,8.5 24,19.5 14,25 4,19.5 4,8.5" stroke="rgba(212, 198, 224, 0.35)" />
    <path d="M4 8.5L14 14l10-5.5M14 14v11" stroke="rgba(212, 198, 224, 0.35)" />
    {/* XYZ Axis Gizmo from center */}
    <path d="M14 14V6" stroke="#D4AF37" strokeWidth="1.9" />
    <path d="M14 14l7 4" stroke="#EDE7F3" strokeWidth="1.7" />
    <path d="M14 14l-7 4" stroke="#9D84B7" strokeWidth="1.7" />
    <circle cx="14" cy="14" r="1.8" fill="#D4AF37" stroke="none" />
  </svg>
);

const IndexFingerIcon = () => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto' }}>
    <path d="M13 17V6.5a2.25 2.25 0 0 1 4.5 0V17" />
    <path d="M17.5 16.5a2.25 2.25 0 0 1 4.5 0v2.5" />
    <path d="M22 18a2.1 2.1 0 0 1 4.2 0v3" />
    <path d="M26.2 19.5a2 2 0 0 1 4 0V24c0 5.2-3.8 9-9 9h-3.8c-3.9 0-6.9-2.2-8.4-5.7l-1.9-4.5a2.1 2.1 0 0 1 3.7-2l2.2 3.2V17" />
    <circle cx="15.25" cy="6.5" r="1.6" fill="#D4AF37" stroke="none" />
  </svg>
);

const StraightLineIcon = () => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto' }}>
    <path d="M13.5 18V7.2a2 2 0 0 1 4 0V18" />
    <path d="M17.5 18V6.2a2 2 0 0 1 4 0V18" />
    <path d="M21.5 18.5a2 2 0 0 1 3.9.4v2.6" />
    <path d="M25.4 20a1.9 1.9 0 0 1 3.6.7v3.8c0 4.6-3.5 8.5-8.4 8.5h-3.6c-4 0-6.8-2.3-8.1-6l-1.3-3.8a1.95 1.95 0 0 1 3.6-1.4l1.5 2.6V18" />
    <path d="M5.5 7.5h5.5" stroke="#D4AF37" strokeWidth="1.5" strokeDasharray="2 2" />
    <circle cx="5.5" cy="7.5" r="1.4" fill="#D4AF37" stroke="none" />
  </svg>
);

const TwoFingersIcon = () => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto' }}>
    <path d="M14.5 18L11.5 6.8a2.1 2.1 0 0 1 4.1-1.1L18.3 17" />
    <path d="M18.3 17L21 5.7a2.1 2.1 0 0 1 4.1 1.1L22.2 18" />
    <path d="M22.2 18a2 2 0 0 1 3.9.6v2.2" />
    <path d="M26.1 19.8a1.9 1.9 0 0 1 3.6.7v3.8c0 4.8-3.6 8.7-8.6 8.7h-4c-4.1 0-7.1-2.5-8.4-6.3l-1.4-4a2 2 0 0 1 3.7-1.5l1.6 2.8v-6" />
    <path d="M12.5 21.5h6.5" />
  </svg>
);

const PinchIcon = ({ scaleHint = false }) => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto' }}>
    <path d="M25.5 28.5V16c0-4.2-3-7.5-7.2-7.5-3 0-5.4 1.6-6.8 4.1" />
    <path d="M13.5 29c-2.5-2-4-5-4-8.2 0-2.5.9-4.6 2.5-6.1" />
    <path d="M16.5 20.5c0-2.1 1.6-3.7 3.6-3.7 1.8 0 3.2 1.3 3.4 3.1" />
    <path d="M25.5 18.5a2 2 0 0 1 3.8 1v4.5c0 3.2-1.8 5.2-4.8 5.2H15" />
    <circle cx="11.5" cy="13.5" r="2.8" stroke="#D4AF37" strokeWidth="1.5" />
    <circle cx="11.5" cy="13.5" r="1.2" fill="#D4AF37" stroke="none" />
    {scaleHint && (
      <>
        <path d="M6.5 11.5L4.5 9.5M4.5 9.5h2.5M4.5 9.5V12" stroke="#D4AF37" strokeWidth="1.4" />
        <path d="M6.5 16.5L4.5 18.5M4.5 18.5h2.5M4.5 18.5V16" stroke="#D4AF37" strokeWidth="1.4" />
      </>
    )}
  </svg>
);

const FistIcon = () => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto' }}>
    <path d="M8.5 18v-4.2a2.4 2.4 0 0 1 4.8 0V18" />
    <path d="M13.3 18v-5a2.4 2.4 0 0 1 4.8 0v5" />
    <path d="M18.1 18v-4.6a2.4 2.4 0 0 1 4.8 0V18" />
    <path d="M22.9 18.5v-3.5a2.3 2.3 0 0 1 4.6 0v7.5c0 4.8-3.6 8.5-8.5 8.5h-3.5c-4.4 0-7-3-7-7.2V18" />
    <path d="M8.5 19.5h11a2.3 2.3 0 0 1 0 4.6h-7" />
  </svg>
);

const OpenPalmIcon = ({ rotateHint = false }) => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto' }}>
    <path d="M11 24.5L7.3 19a1.9 1.9 0 0 1 3.2-2.1l2.8 3.6v-9.5a1.9 1.9 0 0 1 3.8 0v8.5" />
    <path d="M17.1 19.5V8.5a1.9 1.9 0 0 1 3.8 0v11" />
    <path d="M20.9 19.5V10a1.9 1.9 0 0 1 3.8 0v10.5" />
    <path d="M24.7 20.5v-6.8a1.85 1.85 0 0 1 3.7 0v10.5c0 4.7-3.4 8.3-8.1 8.3h-3.6c-3 0-4.9-1.4-6.2-3.9L9.8 26" />
    {rotateHint && (
      <>
        <path d="M12 5.2A9.5 9.5 0 0 1 26.5 5.2" stroke="#D4AF37" strokeWidth="1.5" />
        <path d="M24.3 5.5l2.4-.2-.4-2.3" stroke="#D4AF37" strokeWidth="1.5" />
      </>
    )}
  </svg>
);

const ThreeFingersIcon = () => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto' }}>
    <path d="M11.5 18.5V7.5a2 2 0 0 1 4 0v11" />
    <path d="M15.5 18.5V6a2 2 0 0 1 4 0v12.5" />
    <path d="M19.5 18.5V8a2 2 0 0 1 4 0v11" />
    <path d="M23.5 19a2 2 0 0 1 4 .6v4.6c0 4.8-3.4 8.3-8.2 8.3h-3.8c-3.9 0-6.8-2.4-8.1-6l-1.2-3.3a2 2 0 0 1 3.7-1.4l1.6 2.6V18.5" />
    <path d="M8.5 3.5h18" stroke="#D4AF37" strokeWidth="1.4" strokeDasharray="2 2" />
  </svg>
);

const ThumbsUpIcon = () => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto' }}>
    <path d="M14 14.5l2.4-7.2a2.2 2.2 0 0 1 4.2.9v6.3h5.7a2.4 2.4 0 0 1 2.3 2.9l-1.5 8.5A2.8 2.8 0 0 1 24.3 28H14V14.5z" />
    <path d="M7.5 15h4.5v13H7.5z" />
    <circle cx="18.5" cy="7" r="1.4" fill="#D4AF37" stroke="none" />
  </svg>
);

const ThumbsDownIcon = () => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto' }}>
    <path d="M14 21.5l2.4 7.2a2.2 2.2 0 0 0 4.2-.9v-6.3h5.7a2.4 2.4 0 0 0 2.3-2.9l-1.5-8.5A2.8 2.8 0 0 0 24.3 8H14v13.5z" />
    <path d="M7.5 8h4.5v13H7.5z" />
    <circle cx="18.5" cy="29" r="1.4" fill="#D4AF37" stroke="none" />
  </svg>
);

const ShakaIcon = () => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto' }}>
    <path d="M12.5 20L6.8 14a2 2 0 0 1 2.9-2.8l4.5 4.2" />
    <path d="M14.2 15.4a2 2 0 0 1 3.8.6v3" />
    <path d="M18 16a2 2 0 0 1 3.8.6v3" />
    <path d="M21.8 16.6a2 2 0 0 1 3.6.8v2.2" />
    <path d="M25.4 18.5l4-5.2a1.9 1.9 0 0 1 3 2.3l-4.5 6.4c-1.8 4.4-4.7 6.8-9.2 6.8h-2.4c-3.4 0-5.8-2.2-6.8-5.5L8.7 20" />
    <circle cx="7.5" cy="12" r="1.3" fill="#D4AF37" stroke="none" />
    <circle cx="31.2" cy="14" r="1.3" fill="#D4AF37" stroke="none" />
  </svg>
);

const rightHandGestures = [
  { icon: <IndexFingerIcon />, gesture: 'Index Finger Up', action: 'Draw freehand 3D strokes' },
  { icon: <StraightLineIcon />, gesture: 'Index + Middle Closed', action: 'Straight vector line (release to commit)' },
  { icon: <TwoFingersIcon />, gesture: 'Index + Middle Spread (V)', action: 'Select & move nearest stroke' },
  { icon: <PinchIcon />, gesture: 'Pinch (Thumb + Index)', action: 'Erase nearby strokes' },
  { icon: <OpenPalmIcon />, gesture: 'Open Palm (4–5 Fingers)', action: 'Hover / pause safely without drawing' },
  { icon: <FistIcon />, gesture: 'Closed Fist', action: 'Clear all strokes' },
];

const leftHandGestures = [
  { icon: <TwoFingersIcon />, gesture: 'Two Fingers Spread (V)', action: 'Select & move nearest stroke' },
  { icon: <PinchIcon scaleHint />, gesture: 'Pinch + Spread / Close', action: 'Scale stroke smoothly' },
  { icon: <OpenPalmIcon rotateHint />, gesture: 'Open Palm + Twist', action: 'Rotate stroke (keeps angle)' },
  { icon: <FistIcon />, gesture: 'Closed Fist (Hold & Drag)', action: 'Orbit 3D scene' },
  { icon: <ThreeFingersIcon />, gesture: '3 Fingers Up (Hold 0.5s)', action: 'Toggle Z-Plane depth lock' },
  { icon: <ThumbsUpIcon />, gesture: 'Thumbs-Up (Hold 0.5s)', action: 'Cycle ink color palette' },
  { icon: <ThumbsDownIcon />, gesture: 'Thumbs-Down (Hold 0.5s)', action: 'Quick Undo last stroke' },
  { icon: <ShakaIcon />, gesture: 'Shaka (Thumb + Pinky, 0.5s)', action: 'Reset 3D view & zoom' },
];

const shortcuts = [
  { key: '1-4', label: 'Tools' },
  { key: 'Z', label: 'Undo' },
  { key: 'SHIFT+Z', label: 'Redo' },
  { key: 'G', label: 'Grid' },
  { key: 'C', label: 'Camera' },
  { key: 'SPACE', label: 'Gestures' },
  { key: 'R', label: 'Reset View' },
  { key: '?', label: 'Guide' },
];

const welcomeBasics = [
  {
    icon: <IndexFingerIcon />,
    gesture: 'Index Finger Up',
    action: 'Draw continuous lines in 3D space',
  },
  {
    icon: <PinchIcon />,
    gesture: 'Thumb + Index Pinch',
    action: 'Erase strokes under your cursor',
  },
  {
    icon: <FistIcon />,
    gesture: 'Closed Fist',
    action: 'Clear the canvas or orbit with off-hand',
  },
];

export default function HelpPanel({ isOpen, onClose, onStartWithoutCamera = null, isWelcome = false }) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          data-ui-panel="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={isWelcome ? undefined : onClose}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 150,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: isWelcome ? '16px 24px' : '24px',
            boxSizing: 'border-box',
            overflowY: isWelcome ? 'hidden' : 'auto',
            backgroundColor: isWelcome ? '#141417' : 'rgba(20, 20, 23, 0.72)',
            backdropFilter: isWelcome ? 'none' : 'blur(10px)',
            WebkitBackdropFilter: isWelcome ? 'none' : 'blur(10px)',
          }}
        >
          {isWelcome ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '760px',
                maxHeight: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '20px',
                color: '#EDE7F3',
                boxSizing: 'border-box',
              }}
            >
              {/* Compact Inline Gizmo + Wordmark Header */}
              <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', color: '#EDE7F3' }}>
                  <GizmoMark />
                  <span
                    className="font-mono-premium"
                    style={{
                      fontSize: '20px',
                      fontWeight: 700,
                      letterSpacing: '0.2em',
                      color: '#EDE7F3',
                    }}
                  >
                    AIRDRAWER
                  </span>
                  <span
                    className="font-mono-premium"
                    style={{
                      fontSize: '10px',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      border: '1px solid rgba(212, 175, 55, 0.45)',
                      color: '#D4AF37',
                      letterSpacing: '0.1em',
                    }}
                  >
                    3D STUDIO
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '13.5px', color: '#A894B5', fontWeight: 400 }}>
                  Spatial 3D drawing & bimanual gesture studio directly in your browser.
                </p>
              </div>

              {/* Horizontal 3-Column Drawing Basics Grid */}
              <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div
                  className="font-mono-premium"
                  style={{
                    fontSize: '10px',
                    fontWeight: 600,
                    letterSpacing: '0.14em',
                    color: '#A894B5',
                    textTransform: 'uppercase',
                  }}
                >
                  Drawing Basics
                </div>
                <div className="welcome-basics-grid">
                  {welcomeBasics.map((item) => (
                    <div
                      key={item.gesture}
                      style={{
                        backgroundColor: 'rgba(28, 27, 34, 0.88)',
                        border: '1px solid rgba(212, 198, 224, 0.12)',
                        boxShadow: '0 8px 24px rgba(8, 7, 12, 0.42)',
                        borderRadius: '6px',
                        padding: '16px 14px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        textAlign: 'center',
                        gap: '10px',
                      }}
                    >
                      <div style={{ color: '#EDE7F3', height: '36px', display: 'flex', alignItems: 'center' }}>
                        {item.icon}
                      </div>
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: '#EDE7F3', marginBottom: '4px' }}>
                          {item.gesture}
                        </div>
                        <div style={{ fontSize: '11.5px', color: '#A894B5', lineHeight: 1.4 }}>
                          {item.action}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Gold Primary CTA + Optional No-Camera CTA + Single-Line Privacy Note */}
              <div style={{ width: '100%', maxWidth: '480px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '100%', display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                  <motion.button
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={onClose}
                    className="font-mono-premium"
                    style={{
                      flex: '1 1 200px',
                      padding: '12px 18px',
                      borderRadius: '6px',
                      border: 'none',
                      background: '#D4AF37',
                      color: '#141417',
                      fontWeight: 700,
                      fontSize: '12px',
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      cursor: 'pointer',
                    }}
                  >
                    Start With Camera
                  </motion.button>
                  {onStartWithoutCamera && (
                    <motion.button
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={onStartWithoutCamera}
                      className="font-mono-premium"
                      style={{
                        flex: '1 1 200px',
                        padding: '12px 18px',
                        borderRadius: '6px',
                        border: '1px solid rgba(212, 175, 55, 0.45)',
                        background: 'rgba(28, 27, 34, 0.88)',
                        color: '#EDE7F3',
                        fontWeight: 600,
                        fontSize: '12px',
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                        cursor: 'pointer',
                      }}
                    >
                      Draw Without Camera
                    </motion.button>
                  )}
                </div>
                <div
                  className="font-mono-premium"
                  style={{
                    fontSize: '11px',
                    color: '#A894B5',
                    textAlign: 'center',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Local processing only — no video ever leaves your browser.
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-meta custom-scrollbar"
              style={{
                width: '100%',
                maxWidth: '620px',
                maxHeight: '85vh',
                margin: 'auto',
                overflowY: 'auto',
                borderRadius: '6px',
                padding: '24px',
                color: '#EDE7F3',
                boxSizing: 'border-box',
              }}
            >
              {/* Modal Header */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingBottom: '14px',
                  marginBottom: '16px',
                  borderBottom: '1px solid rgba(212, 198, 224, 0.12)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#EDE7F3' }}>
                  <GizmoMark />
                  <span
                    className="font-mono-premium"
                    style={{ fontSize: '14px', fontWeight: 700, letterSpacing: '0.14em', color: '#EDE7F3' }}
                  >
                    BIMANUAL GESTURE GUIDE
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  title="Close Gesture Guide"
                  style={{
                    background: 'rgba(20, 20, 23, 0.55)',
                    border: '1px solid rgba(212, 198, 224, 0.12)',
                    borderRadius: '6px',
                    color: '#A894B5',
                    cursor: 'pointer',
                    padding: '5px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                <GestureGroup title="Right Hand // Draw & Edit" items={rightHandGestures} />
                <GestureGroup title="Left Hand // Transform & Studio Controls" items={leftHandGestures} />

                {/* Keyboard Shortcuts Strip */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div
                    className="font-mono-premium"
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      color: '#A894B5',
                      letterSpacing: '0.14em',
                      textTransform: 'uppercase',
                    }}
                  >
                    Keyboard Shortcuts
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {shortcuts.map((sc) => (
                      <div
                        key={sc.key}
                        className="font-mono-premium"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '5px 8px',
                          borderRadius: '6px',
                          background: 'rgba(20, 20, 23, 0.55)',
                          border: '1px solid rgba(212, 198, 224, 0.12)',
                          fontSize: '10.5px',
                        }}
                      >
                        <span style={{ color: '#D4AF37', fontWeight: 700 }}>{sc.key}</span>
                        <span style={{ color: '#EDE7F3' }}>{sc.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function GestureGroup({ title, items }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div
        className="font-mono-premium"
        style={{
          fontSize: '10px',
          fontWeight: 700,
          color: '#A894B5',
          textTransform: 'uppercase',
          letterSpacing: '0.14em',
        }}
      >
        {title}
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '8px',
        }}
      >
        {items.map((item) => (
          <div
            key={item.gesture}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '10px 12px',
              borderRadius: '6px',
              backgroundColor: 'rgba(20, 20, 23, 0.55)',
              border: '1px solid rgba(212, 198, 224, 0.12)',
            }}
          >
            <span style={{ width: '36px', display: 'flex', justifyContent: 'center', flexShrink: 0, color: '#EDE7F3' }}>
              {item.icon}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#EDE7F3' }}>{item.gesture}</div>
              <div style={{ fontSize: '11px', color: '#A894B5', lineHeight: 1.35 }}>{item.action}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
