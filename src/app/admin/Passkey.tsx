"use client";
/**
 * Face ID on the admin (passkeys, src/admin/passkey.ts): the login button and "Cadastrar este aparelho".
 * Admin only: nothing of this reaches the public pages' JS.
 */
import { useEffect, useState } from "react";

const toBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const toText = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function options(tipo: "cadastro" | "entrar"): Promise<Record<string, unknown> | null> {
  const res = await fetch("/admin/acoes/passkey/opcoes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tipo }) });
  return res.ok ? ((await res.json()) as Record<string, unknown>) : null;
}

function useSupported(): boolean {
  const [ok, setOk] = useState(false);
  useEffect(() => setOk(typeof window !== "undefined" && "PublicKeyCredential" in window && !!navigator.credentials), []);
  return ok;
}

/** On the login page, above the password. Reads the "Mantenha-me conectado" box (#manter). `password`: the form is there. */
export function PasskeyLogin({ password }: { password: boolean }) {
  const supported = useSupported();
  const [state, setState] = useState<"idle" | "busy" | "erro" | "bloqueado">("idle");
  if (!supported) return null;
  const go = async () => {
    setState("busy");
    try {
      const o = await options("entrar");
      if (!o) throw new Error("options");
      const cred = (await navigator.credentials.get({
        publicKey: { challenge: toBytes(o.challenge as string), rpId: o.rpId as string, timeout: o.timeout as number, userVerification: "required", allowCredentials: [] },
      })) as PublicKeyCredential | null;
      if (!cred) throw new Error("cancel");
      const r = cred.response as AuthenticatorAssertionResponse;
      const manter = (document.getElementById("manter") as HTMLInputElement | null)?.checked === true;
      const res = await fetch("/admin/acoes/passkey/entrar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: cred.id, authenticatorData: toText(r.authenticatorData), clientDataJSON: toText(r.clientDataJSON), signature: toText(r.signature), manter }),
      });
      if (res.ok) return location.assign("/admin");
      setState(res.status === 429 ? "bloqueado" : "erro");
    } catch {
      setState("erro");
    }
  };
  return (
    <div className="adm-passkey">
      <button className="adm-approve" type="button" onClick={go} disabled={state === "busy"}>
        {state === "busy" ? "Confirmando…" : "Entrar com Face ID"}
      </button>
      {state === "erro" && (
        <p className="adm-msg" data-k="erro" role="alert">
          {password ? "Não deu certo. Tente de novo ou entre com a senha." : "Não deu certo. Tente de novo."}
        </p>
      )}
      {state === "bloqueado" && (
        <p className="adm-msg" data-k="erro" role="alert">
          Muitas tentativas erradas. Tente de novo em 15 minutos.
        </p>
      )}
    </div>
  );
}

/** In /admin/acesso: registers this device's Face ID (needs the session). */
export function PasskeyRegister() {
  const supported = useSupported();
  const [name, setName] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "erro">("idle");
  if (!supported) return <p className="adm-msg" data-k="info">Este navegador não aceita Face ID para sites.</p>;
  const go = async () => {
    setState("busy");
    try {
      const o = await options("cadastro");
      if (!o) throw new Error("options");
      const rp = o.rp as { id: string; name: string };
      const user = o.user as { id: string; name: string; displayName: string };
      const cred = (await navigator.credentials.create({
        publicKey: {
          challenge: toBytes(o.challenge as string),
          rp,
          user: { ...user, id: toBytes(user.id) },
          pubKeyCredParams: [{ type: "public-key", alg: -7 }],
          timeout: o.timeout as number,
          attestation: "none",
          authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "required" },
          excludeCredentials: (o.excludeCredentials as { id: string }[]).map((c) => ({ type: "public-key" as const, id: toBytes(c.id) })),
        },
      })) as PublicKeyCredential | null;
      if (!cred) throw new Error("cancel");
      const r = cred.response as AuthenticatorAttestationResponse;
      const res = await fetch("/admin/acoes/passkey/cadastrar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: cred.id, attestationObject: toText(r.attestationObject), clientDataJSON: toText(r.clientDataJSON), nome: name }),
      });
      if (!res.ok) throw new Error("save");
      location.assign("/admin/acesso?cadastrado=1");
    } catch {
      setState("erro");
    }
  };
  return (
    <div className="adm-passkey">
      <div>
        <label htmlFor="pk-nome">Nome do aparelho</label>
        <input id="pk-nome" value={name} onChange={(e) => setName(e.target.value)} placeholder="iPhone do Kauan" maxLength={60} autoComplete="off" />
      </div>
      <button className="adm-approve" type="button" onClick={go} disabled={state === "busy"}>
        {state === "busy" ? "Confirmando…" : "Cadastrar Face ID deste aparelho"}
      </button>
      {state === "erro" && (
        <p className="adm-msg" data-k="erro" role="alert">
          Não deu certo. Se este aparelho já está cadastrado, ele aparece na lista abaixo.
        </p>
      )}
    </div>
  );
}
