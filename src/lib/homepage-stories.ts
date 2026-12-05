export const MAX_STORY_SECONDS = 10;

export function validateStory(discount: number, duration: number | null, isVideo: boolean) {
  if (!Number.isInteger(discount) || discount < 0 || discount > 100) {
    throw new Error("Informe um desconto entre 0 e 100%.");
  }
  if (isVideo && (duration === null || !Number.isFinite(duration) || duration <= 0 || duration > MAX_STORY_SECONDS)) {
    throw new Error("Escolha um vídeo de até 10 segundos.");
  }
}

export function readVideoDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    const cleanup = () => { clearTimeout(timer); video.removeAttribute("src"); video.load(); URL.revokeObjectURL(url); };
    const timer = setTimeout(() => { cleanup(); reject(new Error("Não foi possível ler o vídeo.")); }, 15000);
    video.preload = "metadata";
    video.onloadedmetadata = () => { const duration = video.duration; cleanup(); resolve(duration); };
    video.onerror = () => { cleanup(); reject(new Error("Vídeo inválido. Escolha um arquivo MP4.")); };
    video.src = url;
  });
}