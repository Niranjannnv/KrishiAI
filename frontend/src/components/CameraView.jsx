import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { coverCrop } from "../lib/coverCrop";
import FullScreen from "./FullScreen";

const WORDS = {
  en: {
    title: "Camera",
    opening: "Opening the camera...",
    hint: "Fill the screen with one leaf",
    take: "Take photo",
    close: "Close camera",
    missing: "Camera is not supported in this browser.",
    refused: "Camera permission denied or unavailable. Please allow camera access or upload a photo.",
  },
  ml: {
    title: "ക്യാമറ",
    opening: "ക്യാമറ തുറക്കുന്നു...",
    hint: "ഒരു ഇല സ്ക്രീൻ നിറയെ കാണിക്കുക",
    take: "ഫോട്ടോ എടുക്കുക",
    close: "ക്യാമറ അടയ്ക്കുക",
    missing: "ഈ ബ്രൗസറിൽ ക്യാമറ ലഭ്യമല്ല.",
    refused: "ക്യാമറ അനുമതി നൽകുക അല്ലെങ്കിൽ ഫോട്ടോ അപ്‌ലോഡ് ചെയ്യുക.",
  },
};

/** The camera on the whole screen. The photo is exactly what the screen shows. */
export default function CameraView({ lang, onPhoto, onClose, onError }) {
  const words = WORDS[lang] || WORDS.en;
  const video = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let closed = false;
    let stream = null;
    const stop = () => stream?.getTracks().forEach((track) => track.stop());

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return onError(words.missing);
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
      } catch {
        if (!closed) onError(words.refused);
        return;
      }
      if (closed) return stop();
      video.current.srcObject = stream;
    })();

    return () => {
      closed = true;
      stop();
    };
  }, []);

  function takePhoto() {
    const el = video.current;
    const part = coverCrop(el.videoWidth, el.videoHeight, el.clientWidth, el.clientHeight);
    const canvas = document.createElement("canvas");
    canvas.width = part.width;
    canvas.height = part.height;
    canvas.getContext("2d").drawImage(el, part.x, part.y, part.width, part.height, 0, 0, part.width, part.height);
    canvas.toBlob(
      (blob) => blob && onPhoto(new File([blob], `plant_${Date.now()}.jpg`, { type: "image/jpeg" })),
      "image/jpeg",
      0.92
    );
  }

  return (
    <FullScreen label={words.title} onClose={onClose} className="bg-black">
      <video
        ref={video}
        autoPlay
        playsInline
        muted
        onLoadedData={() => setReady(true)}
        className="absolute inset-0 size-full object-cover"
      />
      {!ready && (
        <p role="status" className="absolute inset-0 flex items-center justify-center gap-2 text-label text-ink">
          <span className="spinner" aria-hidden="true" />
          {words.opening}
        </p>
      )}
      <button type="button" onClick={onClose} aria-label={words.close} className="camera-close">
        <X className="size-6" />
      </button>
      <div className="camera-bar">
        {ready && <p className="rounded-full bg-black/60 px-4 py-2 text-label text-white">{words.hint}</p>}
        <button type="button" onClick={takePhoto} disabled={!ready} aria-label={words.take} className="shutter" />
      </div>
    </FullScreen>
  );
}
