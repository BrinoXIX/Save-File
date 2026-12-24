export function cropRect(width, height, ratio, zoom = 1, x = 50, y = 50) {
  const baseWidth = Math.min(width, height * ratio),
    baseHeight = baseWidth / ratio;
  const w = baseWidth / Math.max(1, zoom),
    h = baseHeight / Math.max(1, zoom);
  return {
    x: ((width - w) * Math.max(0, Math.min(100, x))) / 100,
    y: ((height - h) * Math.max(0, Math.min(100, y))) / 100,
    width: w,
    height: h,
  };
}

// Zoom around a point in the visible frame and translate the image in display pixels.
export function moveCrop(
  art,
  width,
  height,
  frameW,
  frameH,
  dx,
  dy,
  zoom = art.zoom,
  fx = 0.5,
  fy = 0.5,
) {
  if (!(width > 0 && height > 0 && frameW > 0 && frameH > 0)) return art;
  const next = Math.max(100, Math.min(400, zoom));
  const before = cropRect(
    width,
    height,
    frameW / frameH,
    art.zoom / 100,
    art.x,
    art.y,
  );
  const after = cropRect(width, height, frameW / frameH, next / 100);
  const percent = (offset, span) =>
    span < 0.00001 ? 50 : Math.max(0, Math.min(100, (offset / span) * 100));
  return {
    ...art,
    zoom: next,
    x: percent(
      before.x +
        fx * (before.width - after.width) -
        (dx / frameW) * after.width,
      width - after.width,
    ),
    y: percent(
      before.y +
        fy * (before.height - after.height) -
        (dy / frameH) * after.height,
      height - after.height,
    ),
  };
}
