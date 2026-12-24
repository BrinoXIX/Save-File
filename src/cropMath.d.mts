export function cropRect(
  width: number,
  height: number,
  ratio: number,
  zoom?: number,
  x?: number,
  y?: number,
): { x: number; y: number; width: number; height: number };
export function moveCrop<T extends { zoom: number; x: number; y: number }>(
  art: T,
  width: number,
  height: number,
  frameW: number,
  frameH: number,
  dx: number,
  dy: number,
  zoom?: number,
  fx?: number,
  fy?: number,
): T;
