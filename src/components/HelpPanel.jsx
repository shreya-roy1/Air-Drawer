import React from 'react';
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from 'framer-motion';
import { X, HelpCircle, Sparkles } from 'lucide-react';

// Clear, unmistakable 36x36 hand gesture illustrations
const IndexFingerIcon = () => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto' }}>
    {/* Extended index finger */}
    <path d="M13 17V6.5a2.25 2.25 0 0 1 4.5 0V17" />
    {/* Folded middle, ring, pinky knuckles */}
    <path d="M17.5 16.5a2.25 2.25 0 0 1 4.5 0v2.5" />
    <path d="M22 18a2.1 2.1 0 0 1 4.2 0v3" />
    <path d="M26.2 19.5a2 2 0 0 1 4 0V24c0 5.2-3.8 9-9 9h-3.8c-3.9 0-6.9-2.2-8.4-5.7l-1.9-4.5a2.1 2.1 0 0 1 3.7-2l2.2 3.2V17" />
    {/* Fingertip draw cue */}
    <circle cx="15.25" cy="6.5" r="1.4" fill="#06b6d4" stroke="none" />
  </svg>
);

const PinchIcon = ({ scaleHint = false }) => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto' }}>
    {/* Index finger curving forward from right to pinch point */}
    <path d="M25.5 28.5V16c0-4.2-3-7.5-7.2-7.5-3 0-5.4 1.6-6.8 4.1" />
    {/* Thumb rising from bottom-left to meet index tip */}
    <path d="M13.5 29c-2.5-2-4-5-4-8.2 0-2.5.9-4.6 2.5-6.1" />
    {/* Inner pinch arch */}
    <path d="M16.5 20.5c0-2.1 1.6-3.7 3.6-3.7 1.8 0 3.2 1.3 3.4 3.1" />
    {/* Curled back fingers */}
    <path d="M25.5 18.5a2 2 0 0 1 3.8 1v4.5c0 3.2-1.8 5.2-4.8 5.2H15" />
    {/* Pinch contact indicator */}
    <circle cx="11.5" cy="13.5" r="3" stroke="#06b6d4" strokeWidth="1.6" />
    <circle cx="11.5" cy="13.5" r="1.2" fill="#06b6d4" stroke="none" />
    {scaleHint && (
      <>
        <path d="M6.5 11.5L4.5 9.5M4.5 9.5h2.5M4.5 9.5V12" stroke="#06b6d4" strokeWidth="1.4" />
        <path d="M6.5 16.5L4.5 18.5M4.5 18.5h2.5M4.5 18.5V16" stroke="#06b6d4" strokeWidth="1.4" />
      </>
    )}
  </svg>
);

const FistIcon = () => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto' }}>
    {/* Four curled knuckles along the top */}
    <path d="M8.5 18v-4.2a2.4 2.4 0 0 1 4.8 0V18" />
    <path d="M13.3 18v-5a2.4 2.4 0 0 1 4.8 0v5" />
    <path d="M18.1 18v-4.6a2.4 2.4 0 0 1 4.8 0V18" />
    <path d="M22.9 18.5v-3.5a2.3 2.3 0 0 1 4.6 0v7.5c0 4.8-3.6 8.5-8.5 8.5h-3.5c-4.4 0-7-3-7-7.2V18" />
    {/* Thumb wrapped horizontally across front knuckles */}
    <path d="M8.5 19.5h11a2.3 2.3 0 0 1 0 4.6h-7" />
  </svg>
);

const TwoFingersIcon = () => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto' }}>
    {/* Index finger angled slightly left */}
    <path d="M14.5 18L11.5 6.8a2.1 2.1 0 0 1 4.1-1.1L18.3 17" />
    {/* Middle finger angled slightly right */}
    <path d="M18.3 17L21 5.7a2.1 2.1 0 0 1 4.1 1.1L22.2 18" />
    {/* Curled ring and pinky */}
    <path d="M22.2 18a2 2 0 0 1 3.9.6v2.2" />
    <path d="M26.1 19.8a1.9 1.9 0 0 1 3.6.7v3.8c0 4.8-3.6 8.7-8.6 8.7h-4c-4.1 0-7.1-2.5-8.4-6.3l-1.4-4a2 2 0 0 1 3.7-1.5l1.6 2.8v-6" />
    {/* Thumb folded across palm */}
    <path d="M12.5 21.5h6.5" />
  </svg>
);

const OpenPalmIcon = () => (
  <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto' }}>
    {/* Five spread fingers */}
    <path d="M11 24.5L7.3 19a1.9 1.9 0 0 1 3.2-2.1l2.8 3.6v-9.5a1.9 1.9 0 0 1 3.8 0v8.5" />
    <path d="M17.1 19.5V8.5a1.9 1.9 0 0 1 3.8 0v11" />
    <path d="M20.9 19.5V10a1.9 1.9 0 0 1 3.8 0v10.5" />
    <path d="M24.7 20.5v-6.8a1.85 1.85 0 0 1 3.7 0v10.5c0 4.7-3.4 8.3-8.1 8.3h-3.6c-3 0-4.9-1.4-6.2-3.9L9.8 26" />
    {/* Subtle curved twist indicator above palm */}
    <path d="M12 5.2A9.5 9.5 0 0 1 26.5 5.2" stroke="#06b6d4" strokeWidth="1.5" />
    <path d="M24.3 5.5l2.4-.2-.4-2.3" stroke="#06b6d4" strokeWidth="1.5" />
  </svg>
);

const TipIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto', color: '#eab308' }}>
    <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .3 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
    <path d="M9 18h6" />
    <path d="M10 22h4" />
  </svg>
);

const RulerIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto', color: '#06b6d4' }}>
    <path d="M22 22L2 2v20h20z" />
    <path d="M6 18l4-4" />
    <path d="M10 18l4-4" />
  </svg>
);

const SpiralIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: 'auto', color: '#a855f7' }}>
    <path d="M12 2a10 10 0 1 0 10 10c0-4.4-3.6-8-8-8s-6 3.6-6 8 3.6 4 4 4 2-1.8 2-4-1.8-2-2-2" />
  </svg>
);

const CameraIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px', color: '#00ffff' }}>
    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
    <circle cx="12" cy="13" r="3" />
  </svg>
);

const gestures = [
  {
    section: 'Right Hand (Draw)',
    items: [
      { icon: <IndexFingerIcon />, gesture: 'Index finger up', action: 'Draw lines in the air' },
      { icon: <PinchIcon />, gesture: 'Pinch (thumb + index)', action: 'Erase nearby strokes' },
      { icon: <FistIcon />, gesture: 'Fist', action: 'Clear all strokes' },
    ],
  },
  {
    section: 'Left Hand (Control & Transform)',
    items: [
      { icon: <TwoFingersIcon />, gesture: 'Two fingers up', action: 'Select & Move stroke' },
      { icon: <PinchIcon scaleHint />, gesture: 'Pinch + spread/close', action: 'Scale stroke' },
      { icon: <OpenPalmIcon />, gesture: 'Open palm + twist', action: 'Rotate stroke' },
      { icon: <FistIcon />, gesture: 'Closed Fist (hold & drag)', action: 'Globally rotate 3D canvas' },
    ],
  },
  {
    section: 'System Tips',
    items: [
      { icon: <TipIcon />, gesture: 'One hand only', action: 'Auto-assigned as draw hand' },
      { icon: <RulerIcon />, gesture: 'Release rotate', action: 'Keeps angle (snaps ±4° near 90°)' },
      { icon: <SpiralIcon />, gesture: 'Release move', action: 'Slight inertia drift' },
    ],
  },
];

export default function HelpPanel({ isOpen, onClose, isWelcome = false }) {
  const displayedGestures = isWelcome
    ? [
      {
        section: 'Drawing Basics',
        items: [
          { icon: <IndexFingerIcon />, gesture: 'Index finger up', action: 'Draw lines in the air' },
          { icon: <PinchIcon />, gesture: 'Pinch (thumb + index)', action: 'Hold to erase lines' },
          { icon: <FistIcon />, gesture: 'Fist shape', action: 'Clear the entire canvas' },
        ],
      },
    ]
    : gestures;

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
            backgroundColor: isWelcome ? '#090514' : 'rgba(0, 0, 0, 0.6)',
            backdropFilter: isWelcome ? 'none' : 'blur(8px)',
          }}
        >
          <motion.div
            initial={isWelcome ? { scale: 1, opacity: 0 } : { scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={isWelcome ? { scale: 1, opacity: 0 } : { scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            onClick={(e) => e.stopPropagation()}
            className={isWelcome ? "custom-scrollbar" : "glass-meta custom-scrollbar"}
            style={isWelcome ? {
              width: '100%',
              height: '100%',
              overflowY: 'auto',
              padding: '40px 24px',
              color: '#fff',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'flex-start',
              boxSizing: 'border-box',
              background: 'radial-gradient(circle at center, #111827 0%, #030712 100%)',
            } : {
              width: '380px',
              maxHeight: '80vh',
              overflowY: 'auto',
              borderRadius: '20px',
              padding: '24px',
              color: '#fff',
            }}
          >
            <div style={{
              maxWidth: isWelcome ? '460px' : '500px',
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              gap: isWelcome ? '32px' : '20px',
              marginTop: isWelcome ? 'auto' : undefined,
              marginBottom: isWelcome ? 'auto' : undefined,
            }}>
              {/* Header */}
              {isWelcome ? (
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  marginBottom: '16px',
                  textAlign: 'center'
                }}>
                  <Sparkles size={48} style={{ color: '#00ffff', marginBottom: '16px' }} />
                  <span style={{
                    fontSize: '28px',
                    fontWeight: 800,
                    letterSpacing: '0.05em',
                    color: '#fff',
                  }}>
                    Welcome to AirDrawer
                  </span>
                  <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '14px', marginTop: '12px', fontWeight: 300, lineHeight: '1.6' }}>
                    Draw in 3D space using simple hand gestures right in front of your camera.
                  </p>
                </div>
              ) : (
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '20px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <HelpCircle size={20} style={{ color: '#00ffff' }} />
                    <span style={{ fontSize: '16px', fontWeight: 800, letterSpacing: '0.05em', color: '#fff' }}>
                      Gesture Guide
                    </span>
                  </div>
                  <button
                    onClick={onClose}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'rgba(255,255,255,0.6)',
                      cursor: 'pointer',
                      padding: '4px',
                      display: 'flex',
                    }}
                  >
                    <X size={18} />
                  </button>
                </div>
              )}

              {/* Privacy / Camera Alert Callout */}
              {isWelcome && (
                <div style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                  borderRadius: '16px',
                  padding: '20px',
                  fontSize: '13px',
                  lineHeight: '1.6',
                  color: '#e2e8f0',
                  width: '100%',
                  boxSizing: 'border-box',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: '#00ffff', marginBottom: '8px', fontSize: '14px' }}>
                    <CameraIcon /> Camera Access & Privacy
                  </div>
                  We request camera access solely to interpret hand movements locally.
                  <strong> No images or video feeds are ever recorded, saved, or transmitted to any server.</strong>
                  Your data stays entirely private and local to this tab.
                </div>
              )}

              {/* Gesture Sections */}
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '24px',
                width: '100%',
              }}>
                {displayedGestures.map((section, sIdx) => (
                  <div key={sIdx} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{
                      fontSize: '11px',
                      fontWeight: 800,
                      color: 'rgba(255, 255, 255, 0.75)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.1em',
                      marginBottom: '4px',
                    }}>
                      {section.section}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {section.items.map((item, iIdx) => (
                        <div
                          key={iIdx}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '16px',
                            padding: '12px 18px',
                            borderRadius: '16px',
                            backgroundColor: 'rgba(255, 255, 255, 0.05)',
                            backdropFilter: 'blur(16px)',
                            WebkitBackdropFilter: 'blur(16px)',
                          }}
                        >
                          <span style={{ width: '40px', display: 'flex', justifyContent: 'center', flexShrink: 0, color: '#f8fafc' }}>
                            {item.icon}
                          </span>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: '13.5px', fontWeight: 600 }}>{item.gesture}</div>
                            <div style={{ fontSize: '11.5px', color: 'rgba(255,255,255,0.45)' }}>{item.action}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Understood Action Button */}
              {isWelcome && (
                <div style={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
                  <motion.button
                    whileHover={{ scale: 1.02, backgroundColor: '#00f0ff' }}
                    whileTap={{ scale: 0.98 }}
                    onClick={onClose}
                    style={{
                      width: '100%',
                      padding: '14px 20px',
                      borderRadius: '14px',
                      border: 'none',
                      background: '#00ffff',
                      color: '#000',
                      fontWeight: 800,
                      fontSize: '14px',
                      cursor: 'pointer',
                      marginTop: '20px',
                      boxShadow: '0 4px 14px rgba(0, 255, 255, 0.2)',
                      transition: 'background-color 0.2s, transform 0.1s',
                    }}
                  >
                    Understood & Start Drawing
                  </motion.button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
