/** Recorta a foto em um quadrado e reduz para 256 px. Devolve o JPEG em base64. */
export async function toAvatar(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas indisponível');
  context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 256, 256);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.85).split(',')[1] ?? '';
}
