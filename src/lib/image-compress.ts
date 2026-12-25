export interface CompressedPageResult {
  fileName: string;
  originalSize: number;
  compressedSize: number;
  width: number;
  height: number;
  mimeType: string;
  previewUrl: string;
  blob: Blob;
}

/**
 * Compresses an uploaded image file to WebP directly in the browser using Canvas.
 * Helps reduce Google Drive upload size & Vercel proxy bandwidth dramatically.
 */
export async function compressImageToWebP(
  file: File,
  maxWidth = 1200,
  quality = 0.82
): Promise<CompressedPageResult> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`ไม่สามารถอ่านไฟล์รูป ${file.name} ได้`));
      el.src = objectUrl;
    });

    const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("เบราว์เซอร์ไม่รองรับ Canvas 2D");
    }
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error(`แปลงไฟล์ ${file.name} เป็น WebP ไม่สำเร็จ`));
        },
        "image/webp",
        quality
      );
    });

    const baseName = file.name.replace(/\.[^/.]+$/, "");
    const previewUrl = URL.createObjectURL(blob);

    return {
      fileName: `${baseName}.webp`,
      originalSize: file.size,
      compressedSize: blob.size,
      width,
      height,
      mimeType: "image/webp",
      previewUrl,
      blob,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
