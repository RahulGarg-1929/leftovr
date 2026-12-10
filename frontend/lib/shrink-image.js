// Phone photos are often 3-10 MB, but uploads to the server are capped at a
// few MB. Shrinks a photo in the browser (longest side 1024px, JPEG) before
// it's sent. The AI models scale photos down to well below that anyway (a
// 1024px and a 1600px photo find the same ingredients), and a ~150 KB upload
// is several seconds faster than ~900 KB on a slow phone connection.
// Returns the original file if it's already small or can't be read.
export async function shrinkImage(file, { maxSide = 1024, quality = 0.8, maxBytes = 300_000 } = {}) {
  if (!file?.type?.startsWith("image/") || typeof createImageBitmap !== "function") {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));

    if (scale === 1 && file.size <= maxBytes) {
      bitmap.close?.();
      return file;
    }

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;

    const name = (file.name || "photo").replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg" });
  } catch {
    return file;
  }
}
