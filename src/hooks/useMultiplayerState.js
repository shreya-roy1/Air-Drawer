import { useState, useCallback, useRef } from 'react';

const MIN_POINT_DISTANCE_PX = 2.5;

class OneEuroFilter {
  constructor(minCutoff = 1.6, beta = 0.012, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  reset() {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  _alpha(cutoff, dt) {
    const tau = 1.0 / (2.0 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / dt);
  }

  filter(value, timestampSec) {
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = value;
      this.dxPrev = 0;
      this.tPrev = timestampSec;
      return value;
    }

    const dt = timestampSec - this.tPrev;
    if (dt <= 0) {
      return this.xPrev;
    }
    if (dt > 0.5) {
      this.xPrev = value;
      this.dxPrev = 0;
      this.tPrev = timestampSec;
      return value;
    }

    const dx = (value - this.xPrev) / dt;
    const aD = this._alpha(this.dCutoff, dt);
    const edx = aD * dx + (1.0 - aD) * this.dxPrev;

    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    const a = this._alpha(cutoff, dt);
    const filtered = a * value + (1.0 - a) * this.xPrev;

    this.xPrev = filtered;
    this.dxPrev = edx;
    this.tPrev = timestampSec;
    return filtered;
  }
}

export function useMultiplayerState() {
  const [strokes, setStrokes] = useState([]);
  const [_redoStack, setRedoStack] = useState([]);

  // Synchronous ref for active drawing path so 60fps canvas rendering and multi-point updates never race or re-render App
  const currentPathRef = useRef(null);
  const filtersRef = useRef({
    x: new OneEuroFilter(1.6, 0.012, 1.0),
    y: new OneEuroFilter(1.6, 0.012, 1.0),
    z: new OneEuroFilter(1.4, 0.008, 1.0),
  });
  const nextId = useRef(1);

  const resetFilters = () => {
    filtersRef.current.x.reset();
    filtersRef.current.y.reset();
    filtersRef.current.z.reset();
  };

  const getCurrentPath = useCallback(() => currentPathRef.current, []);

  // Starts a new drawing path synchronously
  const startStroke = useCallback((color, lineWidth, glowIntensity) => {
    resetFilters();
    currentPathRef.current = {
      points: [],
      color,
      lineWidth,
      glowIntensity,
    };
  }, []);

  // Adds a point, applying low-latency adaptive One Euro smoothing and min-distance filtering
  const addPoint = useCallback((rawPoint) => {
    const activePath = currentPathRef.current;
    if (!activePath) return;

    const nowSec = performance.now() / 1000;
    const rawZ = rawPoint.z !== undefined ? rawPoint.z : 0;

    const smoothedPoint = {
      x: filtersRef.current.x.filter(rawPoint.x, nowSec),
      y: filtersRef.current.y.filter(rawPoint.y, nowSec),
      z: filtersRef.current.z.filter(rawZ, nowSec),
    };

    const pts = activePath.points;
    if (pts.length > 0) {
      const prev = pts[pts.length - 1];
      const dist = Math.hypot(
        smoothedPoint.x - prev.x,
        smoothedPoint.y - prev.y,
        smoothedPoint.z - prev.z
      );
      if (dist < MIN_POINT_DISTANCE_PX) {
        return;
      }
    }

    pts.push(smoothedPoint);
  }, []);

  // Commits the active stroke to the final array of strokes
  const endStroke = useCallback(() => {
    const finished = currentPathRef.current;
    currentPathRef.current = null;
    resetFilters();

    if (finished && finished.points.length > 0) {
      const strokeId = nextId.current++;
      const newStroke = {
        id: strokeId,
        points: [...finished.points],
        color: finished.color,
        lineWidth: finished.lineWidth,
        glowIntensity: finished.glowIntensity,
        transform: { tx: 0, ty: 0, tz: 0, scale: 1, rotation: 0 },
      };

      setStrokes(prevStrokes => [...prevStrokes, newStroke]);
      setRedoStack([]); // Clear redo stack on new stroke
    }
  }, []);

  // Commits an explicit array of points (used for straight vector lines)
  const commitStrokePoints = useCallback((points, color, lineWidth, glowIntensity) => {
    if (!points || points.length === 0) return;
    const strokeId = nextId.current++;
    const newStroke = {
      id: strokeId,
      points: points.map((p) => ({ x: p.x, y: p.y, z: p.z ?? 0 })),
      color,
      lineWidth,
      glowIntensity,
      transform: { tx: 0, ty: 0, tz: 0, scale: 1, rotation: 0 },
    };

    setStrokes(prevStrokes => [...prevStrokes, newStroke]);
    setRedoStack([]);
  }, []);

  const removeStroke = useCallback((id) => {
    setStrokes(prev => prev.filter(s => s.id !== id));
  }, []);

  const updateStrokeTransform = useCallback((id, transformUpdate) => {
    setStrokes(prev => prev.map(s => {
      if (s.id === id) {
        return {
          ...s,
          transform: {
            ...s.transform,
            ...transformUpdate,
          },
        };
      }
      return s;
    }));
  }, []);

  const undo = useCallback(() => {
    setStrokes(prev => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack(redo => [...redo, last]);
      return prev.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setRedoStack(prev => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setStrokes(strokes => [...strokes, last]);
      return prev.slice(0, -1);
    });
  }, []);

  const clear = useCallback(() => {
    currentPathRef.current = null;
    resetFilters();
    setStrokes([]);
    setRedoStack([]);
  }, []);

  const handleIncomingStroke = useCallback((remoteStroke) => {
    const strokeWithId = {
      ...remoteStroke,
      id: remoteStroke.id || `remote-${Date.now()}-${Math.random()}`,
      transform: remoteStroke.transform || { tx: 0, ty: 0, scale: 1, rotation: 0 }
    };
    setStrokes(prev => {
      if (prev.some(s => s.id === strokeWithId.id)) return prev;
      return [...prev, strokeWithId];
    });
  }, []);

  return {
    strokes,
    getCurrentPath,
    startStroke,
    addPoint,
    endStroke,
    commitStrokePoints,
    removeStroke,
    updateStrokeTransform,
    undo,
    redo,
    clear,
    handleIncomingStroke,
  };
}
