# AirDrawer — Spatial 3D Drawing Studio

**AirDrawer** is a browser-based 3D air-drawing studio powered by local `@mediapipe/hands` tracking and an HTML5 3D projection engine. Sketch freehand curves and crisp vector lines in 3D space with your drawing hand while transforming strokes, locking depth, or orbiting the 3D scene with bimanual off-hand gestures or mouse drag.

All hand tracking and rendering run **100% locally in your browser** — no video leaves your device.

---

## Key Capabilities

- **Bimanual Spatial Controls (with Single-Hand Fallback):**
  - **Primary Hand (Right / Single Hand):** Freehand 3D drawing, straight vector line previews, nearest-stroke moving, pinching to erase, safe open-palm hovering, and fist-to-clear. If only one hand is visible, it is automatically assigned as the drawing hand.
  - **Secondary Hand (Left Hand):** Non-destructive stroke translation, scaling, and free-angle rotation, plus closed-fist 3D scene orbit and `0.5s` hold shortcuts (Z-plane depth lock, color palette cycling, quick undo, and view reset).
- **1:1 Uncropped Video-to-Canvas Alignment:**
  - Captures a wide `16:9` (`640×360` ideal @ 30fps) webcam feed rendered with `object-fit: contain` and `scaleX(-1)` mirroring.
  - Shared coordinate projection (`videoCoords.js`) maps MediaPipe landmarks directly onto the visible video rectangle so fingertip reticles, skeletal meshes, and ink strokes align 1:1 without zoom cropping.
- **Smooth Continuous 3D Ink & Projection:**
  - True 3D pitch/yaw viewport rotation (`unprojectPoint` / `projectPoint`) so new strokes always land directly beneath the fingertip even when the scene is orbited.
  - Adaptive **One Euro Filter** point smoothing (`useMultiplayerState.js`), dropout grace periods across brief tracking blips, Z-depth stabilization, and quadratic midpoint curve rendering (`drawingEngine.js`).
  - Toggleable depth-attenuated 3D perspective grid that reacts to hand position and depth (plus mouse/trackpad drag fallback to orbit when hands are idle).
- **Non-Blocking Local MediaPipe Runtime:**
  - Pinned `@mediapipe/hands` WASM/TFLite assets served locally from `public/mediapipe/hands/` with background warmup (`HandTracker.warmup()`), frame synchronization (`requestVideoFrameCallback` + `requestAnimationFrame`), and an in-flight lock + 5s watchdog.
- **Studio UI & Spatial HUD:**
  - **Dusty Purple, Charcoal & Gold** visual system (`#141417` charcoal base, elevated frosted panels, `#EDE7F3` lavender cream, `#9D84B7` dusty purple, `#D4AF37` gold accents) with `Outfit` and `JetBrains Mono`.
  - **10Hz Direct-DOM Spatial HUD:** Zero-re-render bottom-left status readout showing live `FPS`, active mode (`Ready`, `Drawing`, `Line Tool`, `Orbiting`, etc.), `Depth Free` / `Depth Locked`, and cursor position (`Hand X% across · Y% down · Depth: Near|Mid|Far|Locked`).
  - **Pen & Color Panel:** Live scaled brush dot, curated swatches + custom `<input type="color">` picker with explicit **Confirm / Cancel** bar and **deletable saved custom colors** (`localStorage`), thickness & glow sliders, Undo/Redo/Clear, **PNG & 3D `.obj` export**, adaptive video-luminance theme detection, and system toggles (`Cam`, `Track`, `Grid`, `Guide`).

---

## Gesture Reference

### Primary Hand (Right Hand / Single Hand)

| Gesture | Action | Notes |
| :--- | :--- | :--- |
| **Index Finger Up** | **Draw** | Draw smooth continuous 3D strokes |
| **Index + Middle Closed** | **Straight Line** | Preview a rubberband 3D line; release to commit |
| **Index + Middle Spread (V)** | **Move Stroke** | Select and drag the nearest stroke |
| **Thumb + Index Pinch** | **Erase** | Erase strokes intersecting the fingertip cursor |
| **Open Palm (4–5 Fingers)** | **Hover / Pause** | Move cursor without drawing or grabbing |
| **Closed Fist** | **Clear All** | Debounced hold clears all strokes on the canvas |

### Secondary Hand (Left Hand)

| Gesture | Action | Notes |
| :--- | :--- | :--- |
| **Two Fingers Spread (V)** | **Move Stroke** | Translate nearest stroke across screen space |
| **Pinch + Spread / Close** | **Scale Stroke** | Smoothly resize nearest stroke with hysteresis |
| **Open Palm + Twist** | **Rotate Stroke** | Rotate nearest stroke and keep final angle on release |
| **Closed Fist (Hold & Drag)** | **Orbit 3D Scene** | Rotate global viewport pitch & yaw around origin |
| **3 Fingers Up (Hold 0.5s)** | **Depth Lock** | Toggle Z-plane depth lock for flat 2D planes / writing |
| **Thumbs-Up (Hold 0.5s)** | **Cycle Color** | Step through the curated palette swatches |
| **Thumbs-Down (Hold 0.5s)** | **Quick Undo** | Undo the last committed stroke hands-free |
| **Shaka / Thumb + Pinky (Hold 0.5s)** | **Reset View** | Reset 3D rotation to `0°` and zoom to default |

---

## Keyboard & Pointer Shortcuts

| Input | Action |
| :--- | :--- |
| `Z` / `Ctrl+Z` | Undo last stroke |
| `Shift+Z` / `Ctrl+Shift+Z` | Redo undone stroke |
| `G` | Toggle 3D perspective grid |
| `C` | Toggle camera visibility |
| `Space` | Pause / resume hand gesture tracking & overlays |
| `R` | Reset 3D camera orbit & zoom |
| `?` | Open Gesture Guide modal |
| **Click + Drag** (mouse/trackpad) | Orbit the 3D scene when hands are not drawing |

---

## Tech Stack

- **UI & Motion:** React 19, Vite 8, Framer Motion, Lucide React
- **Hand Tracking:** `@mediapipe/hands` (`0.4.x`) local WASM + TFLite inference
- **Rendering & Export:** HTML5 2D Canvas 3D projection engine + PNG / Wavefront `.obj` export

---

## Project Structure

```text
public/
  mediapipe/hands/          # Local pinned MediaPipe Hands WASM, JS, and TFLite assets
src/
  components/
    CameraView.jsx          # 16:9 webcam capture + non-stalling MediaPipe frame loop
    ControlPanel.jsx        # Pen & Color controls, custom color save/delete, export & toggles
    DrawingCanvas.jsx       # Render loop, pointer orbit, 10Hz Spatial HUD updates, gesture dispatch
    HelpPanel.jsx           # Welcome onboarding screen + SVG Gesture Guide modal
  hooks/
    useCanvasSync.js        # Canvas stroke synchronization interface
    useMultiplayerState.js  # Stroke history, undo/redo stacks, One Euro point smoothing
  modules/
    drawingEngine.js        # 3D projection/unprojection, perspective grid, hand mesh & curve rendering
    gestureController.js    # Aspect-corrected single-hand gesture classifier
    gestureInterpreter.js   # Two-hand role stabilization, bimanual controls & 0.5s hold debounces
    handTracking.js         # MediaPipe Hands loader, non-blocking warmup & WASM guard
    interactionEngine.js    # Spatial stroke erase hit-testing
    strokeManager.js        # Stroke storage & screen-space intersection matching
    studioConstants.js      # Curated studio color swatches
    transformEngine.js      # Non-destructive move, scale & rotation transforms
    videoCoords.js          # 1:1 landmark-to-viewport coordinate mapping for object-fit: contain
```

---

## Installation & Scripts

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Start the development server:**
   ```bash
   npm run dev
   ```
3. **Run linting, production build, or local preview:**
   ```bash
   npm run lint
   npm run build
   npm run preview
   ```

Grant webcam permissions when prompted, click **Start Studio**, and raise one or both hands into view to begin drawing.
