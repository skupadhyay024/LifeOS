export const days =
  "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split(" ");
export async function compress(f: File) {
  const img = new Image(),
    url = URL.createObjectURL(f);
  try {
    img.src = url;
    const gif = /^GIF8[79]a$/.test(await f.slice(0, 6).text());
    if (gif && f.size > 750000) throw Error("Choose a GIF of 750 KB or less.");
    await img.decode();
    if (gif) {
      // Canvas would discard all but the first frame.
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(new Blob([f], { type: "image/gif" }));
      });
    }
    const c = document.createElement("canvas"),
      ratio = Math.min(1, 880 / Math.max(img.width, img.height));
    c.width = img.width * ratio;
    c.height = img.height * ratio;
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    for (const quality of [0.82, 0.65, 0.45, 0.28]) {
      const jpg = c.toDataURL("image/jpeg", quality);
      if (jpg.length < 850000) return jpg;
    }
    throw Error("Image too large");
  } finally {
    URL.revokeObjectURL(url);
  }
}
