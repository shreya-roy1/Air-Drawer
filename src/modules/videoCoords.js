/**
 * Shared coordinate mapping for a horizontally mirrored (`scaleX(-1)`) video
 * rendered with `object-fit: contain` inside a viewport.
 */

export function getVideoRenderRect(viewportWidth, viewportHeight, videoWidth, videoHeight) {
  if (!viewportWidth || !viewportHeight) {
    return { offsetX: 0, offsetY: 0, renderWidth: 0, renderHeight: 0, scale: 1 };
  }

  if (!videoWidth || !videoHeight) {
    return {
      offsetX: 0,
      offsetY: 0,
      renderWidth: viewportWidth,
      renderHeight: viewportHeight,
      scale: 1,
    };
  }

  const scale = Math.min(viewportWidth / videoWidth, viewportHeight / videoHeight);
  const renderWidth = videoWidth * scale;
  const renderHeight = videoHeight * scale;
  const offsetX = (viewportWidth - renderWidth) / 2;
  const offsetY = (viewportHeight - renderHeight) / 2;

  return { offsetX, offsetY, renderWidth, renderHeight, scale };
}

export function mapLandmarkToScreen(landmark, viewportWidth, viewportHeight, videoDimensions) {
  const rect = getVideoRenderRect(
    viewportWidth,
    viewportHeight,
    videoDimensions?.width,
    videoDimensions?.height
  );

  return {
    x: rect.offsetX + (1 - landmark.x) * rect.renderWidth,
    y: rect.offsetY + landmark.y * rect.renderHeight,
  };
}
