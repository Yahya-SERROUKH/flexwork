import { useCallback, useEffect, useRef, useState } from "react";

const SCAN_INTERVAL_MS = 150;
/** Largeur analysée : suffisante pour un QR code et légère pour un téléphone. */
const MAX_FRAME_WIDTH = 640;

type CameraStatus = "off" | "starting" | "on";

function cameraErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") {
    return "L’accès à la caméra est refusé. Autorisez-la dans votre navigateur ou saisissez le code.";
  }
  if (name === "NotFoundError") return "Aucune caméra trouvée. Saisissez le code du talent.";
  return "La caméra ne démarre pas. Saisissez le code du talent.";
}

/** Lit un QR code avec la caméra, puis la coupe dès qu'un code est trouvé. */
export function useQrCamera(onCode: (code: string) => void) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const stopRef = useRef<() => void>(() => {});
  const [status, setStatus] = useState<CameraStatus>("off");
  const [error, setError] = useState("");

  const stop = useCallback(() => {
    stopRef.current();
    stopRef.current = () => {};
    setStatus("off");
  }, []);

  useEffect(() => () => stopRef.current(), []);

  async function start(): Promise<void> {
    let isStopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stream: MediaStream | undefined;
    stopRef.current();
    stopRef.current = () => {
      isStopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
    setError("");
    setStatus("starting");

    try {
      // Absent hors HTTPS (sauf sur localhost).
      if (!navigator.mediaDevices) throw new Error("Caméra non prise en charge");
      const [{ default: jsQR }, media] = await Promise.all([
        import("jsqr"),
        navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }),
      ]);
      stream = media;
      const video = videoRef.current;
      if (isStopped || !video) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      video.srcObject = media;
      await video.play();
      if (isStopped) return;
      setStatus("on");

      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d", { willReadFrequently: true });
      const readFrame = () => {
        if (isStopped) return;
        if (context && video.videoWidth > 0) {
          const scale = Math.min(1, MAX_FRAME_WIDTH / video.videoWidth);
          canvas.width = Math.round(video.videoWidth * scale);
          canvas.height = Math.round(video.videoHeight * scale);
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          const frame = context.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(frame.data, frame.width, frame.height)?.data.trim();
          if (code) {
            stop();
            onCode(code);
            return;
          }
        }
        timer = setTimeout(readFrame, SCAN_INTERVAL_MS);
      };
      readFrame();
    } catch (failure) {
      if (isStopped) return;
      stop();
      setError(cameraErrorMessage(failure));
    }
  }

  return { videoRef, status, error, start, stop };
}
