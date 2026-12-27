/**
 * Turnstile in the browser (src/app/api/negocio/turnstile.ts). The script loads only when the person starts filling the
 * form (no third-party script in the page's first load: LCP and the SEO guardrail), and the token is asked for only at
 * "Enviar": a token lives 5 minutes and filling the form can take longer. Invisible unless Cloudflare wants a click.
 */
import { useCallback, useRef, type RefObject } from "react";

/** Public by design: it is in every page that shows the widget. */
export const TURNSTILE_SITE_KEY = "0x4AAAAAAHDb0xLEaO5MlxKb";
/** Cloudflare's test key that always passes: next dev, LAN and previews (our site key only works on roteirosc.com.br). */
const TEST_SITE_KEY = "1x00000000000000000000AA";
const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type Api = {
  render(el: HTMLElement, o: Record<string, unknown>): string;
  execute(id: string): void;
  reset(id: string): void;
};
const api = () => (window as unknown as { turnstile?: Api }).turnstile;

let loading: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if (api()) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = SCRIPT;
    tag.async = true;
    tag.onload = () => resolve();
    tag.onerror = () => {
      loading = null;
      reject(new Error("turnstile"));
    };
    document.head.appendChild(tag);
  });
  return loading;
}

export function siteKeyFor(hostname: string): string {
  return /(^|\.)roteirosc\.com\.br$/.test(hostname) ? TURNSTILE_SITE_KEY : TEST_SITE_KEY;
}

/**
 * `warm` on the first touch of the form; `token` at "Enviar" (null if it could not get one); `reset` after a send.
 * `onAsk(true)` when Cloudflare shows its box and wants a click, `onAsk(false)` once it is done.
 */
export function useTurnstile(box: RefObject<HTMLDivElement | null>, onAsk: (asking: boolean) => void = () => undefined) {
  const widget = useRef<string | null>(null);
  /** The element the widget lives in: "Cadastrar outro" remounts the form, and the new box needs its own widget. */
  const renderedOn = useRef<HTMLElement | null>(null);
  const pending = useRef<((t: string | null) => void) | null>(null);

  const settle = (t: string | null) => {
    onAsk(false);
    pending.current?.(t);
    pending.current = null;
  };

  const ready = useCallback(async (): Promise<string | null> => {
    await loadScript();
    const t = api();
    if (!t || !box.current) return null;
    if (widget.current === null || renderedOn.current !== box.current) {
      renderedOn.current = box.current;
      widget.current = t.render(box.current, {
        sitekey: siteKeyFor(location.hostname),
        execution: "execute",
        appearance: "interaction-only",
        language: "pt-br",
        action: "negocio",
        callback: (token: string) => settle(token),
        "error-callback": () => settle(null),
        "expired-callback": () => settle(null),
        "timeout-callback": () => settle(null),
        "before-interactive-callback": () => onAsk(true),
        "after-interactive-callback": () => onAsk(false),
      });
    }
    return widget.current;
  }, [box, onAsk]);

  const warm = useCallback(() => {
    ready().catch(() => undefined);
  }, [ready]);

  const token = useCallback(async (): Promise<string | null> => {
    try {
      const id = await ready();
      const t = api();
      if (!id || !t) return null;
      return await new Promise<string | null>((resolve) => {
        pending.current = resolve;
        t.execute(id);
        // A click may be asked for: give the person time, then give up so the button never stays stuck.
        setTimeout(() => settle(null), 120_000);
      });
    } catch {
      return null;
    }
  }, [ready]);

  const reset = useCallback(() => {
    const t = api();
    if (t && widget.current) t.reset(widget.current);
  }, []);

  return { warm, token, reset };
}
