import React, { useRef, useEffect, useState } from 'react';
import { CameraOff, RefreshCw, AlertTriangle } from 'lucide-react';
import { HandTracker } from '../modules/handTracking';

function formatCameraError(err) {
  if (!err) return 'Unable to start camera or hand tracking.';
  switch (err.name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Camera permission was denied. Allow camera access in your browser and click Retry.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No camera device was found. Connect a webcam and click Retry.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'Your camera is busy in another app or tab. Close it and click Retry.';
    case 'OverconstrainedError':
      return 'Camera constraints are not supported by your device.';
    default:
      return err.message || 'Failed to initialize camera or MediaPipe hand tracking.';
  }
}

const FRAME_SEND_TIMEOUT_MS = 5000;

const CameraView = ({ onResults, onStatusChange, onVideoDimensionsChange }) => {
  const videoRef = useRef(null);
  const trackerRef = useRef(null);
  const onResultsRef = useRef(onResults);
  const onStatusChangeRef = useRef(onStatusChange);
  const onVideoDimensionsChangeRef = useRef(onVideoDimensionsChange);

  const [status, setStatus] = useState({
    state: 'requesting_camera',
    message: 'Starting camera...',
  });
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    onResultsRef.current = onResults;
  }, [onResults]);

  useEffect(() => {
    onStatusChangeRef.current = onStatusChange;
  }, [onStatusChange]);

  useEffect(() => {
    onVideoDimensionsChangeRef.current = onVideoDimensionsChange;
  }, [onVideoDimensionsChange]);

  useEffect(() => {
    let cancelled = false;
    let rafId = null;
    let rvfcId = null;
    let activeStream = null;
    let isSendingFrame = false;
    let hasNewFrame = false;
    let lastVideoTime = -1;
    let lastRvfcAt = 0;
    let currentState = 'requesting_camera';

    const video = videoRef.current;

    const publishStatus = (nextStatus) => {
      if (cancelled) return;
      currentState = nextStatus.state;
      setStatus(nextStatus);
      onStatusChangeRef.current?.(nextStatus);
    };

    const publishVideoDimensions = () => {
      if (cancelled || !video) return;
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        onVideoDimensionsChangeRef.current?.({
          width: video.videoWidth,
          height: video.videoHeight,
        });
      }
    };

    const waitForVideoMetadata = (videoEl) => {
      if (videoEl.readyState >= 1 && videoEl.videoWidth > 0) {
        return Promise.resolve();
      }
      return new Promise((resolve, reject) => {
        const handleLoaded = () => {
          cleanupListeners();
          resolve();
        };
        const handleError = () => {
          cleanupListeners();
          reject(new Error('Failed to load webcam video stream metadata.'));
        };
        const cleanupListeners = () => {
          videoEl.removeEventListener('loadedmetadata', handleLoaded);
          videoEl.removeEventListener('error', handleError);
        };
        videoEl.addEventListener('loadedmetadata', handleLoaded, { once: true });
        videoEl.addEventListener('error', handleError, { once: true });
      });
    };

    const sendCurrentFrame = async () => {
      if (
        cancelled ||
        isSendingFrame ||
        !trackerRef.current ||
        !video ||
        video.readyState < 2 ||
        video.videoWidth === 0 ||
        video.videoHeight === 0 ||
        video.paused ||
        video.ended
      ) {
        return;
      }

      isSendingFrame = true;
      let timeoutId = null;
      try {
        await Promise.race([
          trackerRef.current.send(video),
          new Promise((_, reject) => {
            timeoutId = setTimeout(() => {
              reject(new Error('Hand tracking frame inference timed out.'));
            }, FRAME_SEND_TIMEOUT_MS);
          }),
        ]);

        if (!cancelled && currentState === 'frame_error') {
          publishStatus({ state: 'ready', message: '' });
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Hand tracking frame error:', err);
          publishStatus({
            state: 'frame_error',
            message: err?.message || 'Hand tracking frame failed.',
          });
        }
      } finally {
        if (timeoutId !== null) {
          clearTimeout(timeoutId);
        }
        isSendingFrame = false;
      }
    };

    const handleVideoResize = () => {
      publishVideoDimensions();
    };

    const startCameraAndTracking = async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Camera access is unavailable in this browser or requires HTTPS / localhost.');
        }

        publishStatus({
          state: 'requesting_camera',
          message: 'Requesting camera access...',
        });

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            aspectRatio: { ideal: 16 / 9 },
            width: { ideal: 960 },
            height: { ideal: 540 },
            frameRate: { ideal: 30, max: 30 },
            facingMode: 'user',
          },
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        activeStream = stream;

        if (!video) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        video.muted = true;
        video.autoplay = true;
        video.playsInline = true;
        video.srcObject = stream;
        video.addEventListener('resize', handleVideoResize);

        await waitForVideoMetadata(video);
        if (cancelled) return;

        publishVideoDimensions();

        try {
          await video.play();
        } catch (playErr) {
          throw new Error(`Unable to start video playback: ${playErr?.message || 'playback blocked'}`);
        }
        if (cancelled) return;

        publishStatus({
          state: 'loading_model',
          message: 'Loading hand tracking model...',
        });

        const tracker = new HandTracker((results) => {
          if (!cancelled) {
            onResultsRef.current?.(results);
          }
        });
        trackerRef.current = tracker;

        await tracker.initialize();
        if (cancelled) {
          await tracker.close();
          return;
        }

        publishStatus({ state: 'ready', message: '' });

        // Keep rVFC purely as a non-blocking new-frame signal; rAF drives inference with watchdog protection
        if (typeof video.requestVideoFrameCallback === 'function') {
          const onVideoFrame = () => {
            if (cancelled) return;
            hasNewFrame = true;
            lastRvfcAt = performance.now();
            rvfcId = video.requestVideoFrameCallback(onVideoFrame);
          };
          rvfcId = video.requestVideoFrameCallback(onVideoFrame);
        }

        const pumpFrame = () => {
          if (cancelled) return;

          const now = performance.now();
          const rvfcStale = typeof video.requestVideoFrameCallback !== 'function' || (now - lastRvfcAt > 250);
          if (rvfcStale && video.currentTime !== lastVideoTime) {
            lastVideoTime = video.currentTime;
            hasNewFrame = true;
          }

          if (hasNewFrame && !isSendingFrame) {
            hasNewFrame = false;
            sendCurrentFrame();
          }

          if (!cancelled) {
            rafId = requestAnimationFrame(pumpFrame);
          }
        };

        hasNewFrame = true;
        rafId = requestAnimationFrame(pumpFrame);
      } catch (err) {
        console.error('Error initializing camera or hand tracking:', err);
        publishStatus({
          state: 'error',
          message: formatCameraError(err),
        });
      }
    };

    startCameraAndTracking();

    return () => {
      cancelled = true;
      if (rvfcId !== null && video && typeof video.cancelVideoFrameCallback === 'function') {
        video.cancelVideoFrameCallback(rvfcId);
        rvfcId = null;
      }
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (video) {
        video.removeEventListener('resize', handleVideoResize);
        video.pause();
        video.srcObject = null;
      }
      if (activeStream) {
        activeStream.getTracks().forEach((track) => track.stop());
        activeStream = null;
      }
      const tracker = trackerRef.current;
      trackerRef.current = null;
      if (tracker) {
        tracker.close();
      }
      onVideoDimensionsChangeRef.current?.(null);
    };
  }, [retryToken]);

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        zIndex: 0,
        background: 'radial-gradient(circle at center, #111827 0%, #030712 100%)',
      }}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          transform: 'scaleX(-1)',
          border: 'none',
        }}
      />

      {/* Lightweight dark tint overlay instead of expensive full-screen CSS blur filter */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(3, 7, 18, 0.45)',
          pointerEvents: 'none',
        }}
      />

      {(status.state === 'requesting_camera' || status.state === 'loading_model') && (
        <div
          className="glass-meta"
          style={{
            position: 'fixed',
            top: '24px',
            left: '24px',
            zIndex: 45,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '10px 16px',
            borderRadius: '999px',
            fontSize: '13px',
            color: 'rgba(255, 255, 255, 0.85)',
            pointerEvents: 'none',
          }}
        >
          <span
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: '#06b6d4',
              boxShadow: '0 0 8px #06b6d4',
            }}
          />
          <span>{status.message}</span>
        </div>
      )}

      {status.state === 'frame_error' && (
        <div
          className="glass-meta"
          style={{
            position: 'fixed',
            top: '68px',
            left: '24px',
            zIndex: 45,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 14px',
            borderRadius: '999px',
            fontSize: '12px',
            color: '#fbbf24',
            pointerEvents: 'none',
          }}
        >
          <AlertTriangle size={14} />
          <span>{status.message}</span>
        </div>
      )}

      {status.state === 'error' && (
        <div
          className="glass-meta"
          style={{
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            zIndex: 45,
            maxWidth: '420px',
            width: 'calc(100vw - 48px)',
            padding: '24px',
            borderRadius: '20px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: '14px',
            pointerEvents: 'auto',
          }}
        >
          <CameraOff size={28} style={{ color: '#f43f5e' }} />
          <div style={{ fontSize: '16px', fontWeight: 700, color: '#fff' }}>
            Camera / Tracking Unavailable
          </div>
          <div style={{ fontSize: '13px', lineHeight: 1.5, color: 'rgba(255, 255, 255, 0.72)' }}>
            {status.message}
          </div>
          <button
            type="button"
            onClick={() => setRetryToken((count) => count + 1)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: '12px',
              border: 'none',
              background: '#06b6d4',
              color: '#030712',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={15} />
            Retry Camera
          </button>
        </div>
      )}
    </div>
  );
};

export default CameraView;
