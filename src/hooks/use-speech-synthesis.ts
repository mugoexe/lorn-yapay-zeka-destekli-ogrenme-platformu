"use client";

import * as React from "react";

export type SpeechLang = "tr-TR" | "en-US";

export interface UseSpeechSynthesisReturn {
  supported: boolean;
  speaking: boolean;
  speak: (text: string, lang?: SpeechLang) => boolean;
  stop: () => void;
}

function detectLanguage(text: string): SpeechLang {
  // Türkçe karakter varsa veya metin ağırlıklı Türkçe ise tr-TR, aksi halde kısa İngilizce kelimeler için en-US/tr-TR seçimi
  if (/[çğıöşüÇĞİÖŞÜ]/.test(text)) {
    return "tr-TR";
  }
  return "en-US";
}

export function useSpeechSynthesis(): UseSpeechSynthesisReturn {
  const [supported, setSupported] = React.useState(false);
  const [speaking, setSpeaking] = React.useState(false);

  React.useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      setSupported(true);
    }
  }, []);

  const stop = React.useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  }, []);

  const speak = React.useCallback((text: string, explicitLang?: SpeechLang): boolean => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return false;
    }
    const cleaned = text.trim();
    if (!cleaned) return false;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = explicitLang ?? detectLanguage(cleaned);
    utterance.rate = 0.95;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
    return true;
  }, []);

  React.useEffect(() => stop, [stop]);

  return { supported, speaking, speak, stop };
}

