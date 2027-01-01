/** The part of a picture that CSS `object-fit: cover` shows in a box, in the picture's own pixels. */
export function coverCrop(pictureWidth, pictureHeight, boxWidth, boxHeight) {
  const scale = Math.max(boxWidth / pictureWidth, boxHeight / pictureHeight);
  const width = Math.round(boxWidth / scale);
  const height = Math.round(boxHeight / scale);
  return {
    x: Math.round((pictureWidth - width) / 2),
    y: Math.round((pictureHeight - height) / 2),
    width,
    height,
  };
}
