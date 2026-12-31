declare global {
  interface Window {
    /** Set by the inline ERROR_SCRIPT (error-script.ts). */
    __erro?: (kind: string, message: string) => void;
  }
}

/** Counts an error screen: React keeps the errors its boundaries catch, so the window listeners never see them. */
export function reportScreenError(error: unknown): void {
  const e = error as { name?: string; message?: string } | null;
  window.__erro?.("tela", `${e?.name ?? "Error"}: ${e?.message ?? "sem mensagem"}`);
}
