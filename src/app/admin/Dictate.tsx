"use client";
/**
 * Microphone button for the admin text fields (pedidos #4 and #5, 24/12/2026: pedidos ao Claude and the reel feedback): the tech lead dictates the request instead of typing.
 * Uses the browser's own speech recognition (Web Speech API, free, nothing goes through our server) in pt-BR and
 * appends what he says to the textarea, so he can still fix it before sending. Hidden where the browser lacks it.
 */
import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";

type Alternative = { transcript: string };
type Result = { isFinal: boolean; 0: Alternative };
type RecognitionEvent = { resultIndex: number; results: { length: number; [i: number]: Result } };
type RecognitionError = { error: string };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: RecognitionError) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Joins dictated text to what is already typed, with one space and a capital letter after a full stop. */
export function appendDictation(current: string, spoken: string): string {
  const text = spoken.trim();
  if (!text) return current;
  const base = current.replace(/\s+$/, "");
  if (!base) return text.charAt(0).toUpperCase() + text.slice(1);
  const sentence = /[.!?]$/.test(base);
  return `${base} ${sentence ? text.charAt(0).toUpperCase() + text.slice(1) : text}`;
}

const ERRORS: Record<string, string> = {
  "not-allowed": "Sem permissão para o microfone. Libere nas configurações do navegador, ou use o microfone do teclado.",
  "service-not-allowed": "O navegador não deixa ditar aqui. Use o microfone do teclado.",
  "no-speech": "Não ouvi nada. Toque de novo e fale.",
  "audio-capture": "Não achei o microfone do aparelho.",
  network: "Sem conexão para reconhecer a voz. Tente de novo.",
};

export function Dictate({ target }: { target: string }) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const rec = useRef<Recognition | null>(null);

  useEffect(() => {
    setSupported(recognitionCtor() !== null);
    return () => rec.current?.stop();
  }, []);

  if (!supported) return null;

  const write = (spoken: string) => {
    const el = document.getElementById(target);
    if (!(el instanceof HTMLTextAreaElement)) return;
    const next = appendDictation(el.value, spoken).slice(0, el.maxLength > 0 ? el.maxLength : undefined);
    el.value = next;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  };

  const start = () => {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = "pt-BR";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let pending = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (!res) continue;
        if (res.isFinal) write(res[0].transcript);
        else pending += res[0].transcript;
      }
      setInterim(pending);
    };
    r.onerror = (e) => {
      if (e.error !== "aborted") setError(ERRORS[e.error] ?? "Não deu para ditar agora. Tente de novo.");
    };
    r.onend = () => {
      setListening(false);
      setInterim("");
      rec.current = null;
      document.getElementById(target)?.focus();
    };
    setError("");
    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      rec.current = null;
      setError("Não deu para ligar o microfone. Tente de novo.");
    }
  };

  return (
    <div className="adm-dictate">
      <button
        type="button"
        className="adm-dictate-btn"
        data-on={listening || undefined}
        aria-pressed={listening}
        aria-controls={target}
        onClick={() => (listening ? rec.current?.stop() : start())}
      >
        <Icon name={listening ? "stop" : "mic"} size={18} />
        {listening ? "Parar de ditar" : "Ditar"}
      </button>
      <span className="adm-meta" aria-live="polite">
        {error || (listening ? interim || "Ouvindo… fale o pedido." : "")}
      </span>
    </div>
  );
}
