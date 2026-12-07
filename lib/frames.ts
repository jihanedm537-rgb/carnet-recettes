"use client";

// Extrait des images régulièrement espacées d'une vidéo choisie sur l'appareil,
// directement dans le navigateur (la vidéo n'est jamais envoyée en entier).
export async function extractFrames(file: File, onProgress?: (done: number, total: number) => void): Promise<string[]> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("Ce format de vidéo ne peut pas être lu par ton navigateur. Essaie un fichier .mp4."));
      setTimeout(() => reject(new Error("La vidéo met trop de temps à se charger.")), 20000);
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 30;
    const total = Math.min(16, Math.max(8, Math.ceil(duration / 4)));
    const width = Math.min(640, video.videoWidth || 640);
    const height = Math.round(((video.videoHeight || 360) / (video.videoWidth || 640)) * width);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;

    const frames: string[] = [];
    for (let i = 0; i < total; i++) {
      const t = Math.min(duration - 0.05, (duration * (i + 0.5)) / total);
      await new Promise<void>((resolve) => {
        const done = () => {
          video.removeEventListener("seeked", done);
          resolve();
        };
        video.addEventListener("seeked", done);
        video.currentTime = t;
        setTimeout(done, 3000);
      });
      ctx.drawImage(video, 0, 0, width, height);
      frames.push(canvas.toDataURL("image/jpeg", 0.72));
      onProgress?.(i + 1, total);
    }
    return frames;
  } finally {
    URL.revokeObjectURL(url);
  }
}
