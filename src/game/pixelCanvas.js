// Draw in layout coordinates on a low-resolution buffer. CSS scales the
// finished frame with nearest-neighbor sampling, regardless of display DPI.
export function resizePixelCanvas(canvas, context, width, height) {
  const scale = Math.max(2, Math.ceil(width / 480), Math.ceil(height / 270))
  canvas.width = Math.max(1, Math.round(width / scale))
  canvas.height = Math.max(1, Math.round(height / scale))
  context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
  context.imageSmoothingEnabled = false
}
