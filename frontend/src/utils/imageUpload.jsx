const BACKEND_ORIGIN = "https://website-builder-122.onrender.com";

export function toSafeImageUrl(url = "") {
  if (typeof url !== "string" || !url) return "";
  if (url.startsWith("data:") || url.startsWith("blob:")) return url;
  if (url.startsWith("/uploads/")) return `${BACKEND_ORIGIN}${url}`;
  return url.replace(/^http:\/\//i, "https://");
}

export function compressImageFile(file, maxWidth = 1200, quality = 0.78) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Please select a valid JPEG, PNG, or WebP image."));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));

        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const compressed = canvas.toDataURL("image/jpeg", quality);
        if (compressed.length > 3_500_000) {
          reject(new Error("Image is still too large after compression."));
          return;
        }
        resolve(compressed);
      };
      img.onerror = () => reject(new Error("Could not decode the selected image."));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Failed to read the selected file."));
    reader.readAsDataURL(file);
  });
}