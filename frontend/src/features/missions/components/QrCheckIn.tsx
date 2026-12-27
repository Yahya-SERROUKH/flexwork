import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "../../../components/Button";
import Card from "../../../components/Card";
import Hero from "../../../components/Hero";
import Icon from "../../../components/Icon";
import { Input } from "../../../components/Input";
import { useQrCamera } from "../hooks/useQrCamera";

/** Coins du viseur. */
const CORNERS = [
  "top-4 left-4 rounded-tl-xl border-t-4 border-l-4",
  "top-4 right-4 rounded-tr-xl border-t-4 border-r-4",
  "bottom-4 left-4 rounded-bl-xl border-b-4 border-l-4",
  "bottom-4 right-4 rounded-br-xl border-r-4 border-b-4",
];

interface QrCheckInProps {
  /** Le code lu ou saisi est envoyé au serveur, seul à pouvoir le vérifier. */
  onCode: (code: string) => void;
  disabled: boolean;
  error: string;
}

export default function QrCheckIn({ onCode, disabled, error }: QrCheckInProps) {
  const [typedCode, setTypedCode] = useState("");
  const camera = useQrCamera(onCode);
  const isCameraOff = camera.status === "off";

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (typedCode.trim()) onCode(typedCode.trim());
  }

  return (
    <div className="grid gap-[18px]">
      <Hero className="grid justify-items-center gap-[18px] py-10 text-center">
        <div className="relative grid size-[240px] place-items-center rounded-3xl bg-ink p-3">
          <Icon name="qr" className="size-[90px] opacity-80" />
          <video
            ref={camera.videoRef}
            muted
            playsInline
            aria-label="Image de la caméra"
            className={`absolute inset-0 size-full rounded-3xl object-cover ${camera.status === "on" ? "" : "invisible"}`}
          />
          {CORNERS.map((corner) => (
            <i key={corner} className={`absolute size-10 border-cream ${corner}`} />
          ))}
        </div>
        <p>Placez le QR code du talent dans le cadre.</p>
        {isCameraOff ? (
          <Button variant="cream" disabled={disabled} onClick={() => void camera.start()}>
            <Icon name="qr" className="size-[17px]" />
            Scanner le QR code
          </Button>
        ) : (
          <Button variant="cream" onClick={camera.stop}>
            Arrêter la caméra
          </Button>
        )}
      </Hero>
      {(error || camera.error) && (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-danger-ink">
          {error || camera.error}
        </p>
      )}
      <Card>
        <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1">
            <Input
              label="Pas de caméra ? Saisissez le code écrit sous le QR code"
              placeholder="XXXX-XXXX-XXXX-XXXX"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={255}
              value={typedCode}
              onChange={(event) => setTypedCode(event.target.value)}
            />
          </div>
          <Button type="submit" variant="outline" disabled={disabled || !typedCode.trim()}>
            Valider le code
          </Button>
        </form>
      </Card>
    </div>
  );
}
