"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type Ref } from "react";
import { CircleAlert } from "lucide-react";
import { PLAYBOOK_ROUTE } from "@/lib/playbook-route";

const safeMessages: Record<string, string> = {
  "Enter a valid email address.": "Podaj prawidłowy adres e-mail.",
  "The code is incorrect or expired. Try again or request another code.": "Kod jest błędny lub wygasł. Spróbuj ponownie lub poproś o nowy kod.",
  "Playbook temporarily unavailable.": "Playbook jest tymczasowo niedostępny. Spróbuj ponownie później.",
  "We couldn’t send the code. Please try again later.": "Nie udało się wysłać kodu. Spróbuj ponownie później.",
};

export function playbookErrorMessage(status: number, sent: boolean, polish: boolean, serverMessage?: unknown): string {
  const safeForStatus = status === 400
    ? [sent ? "The code is incorrect or expired. Try again or request another code." : "Enter a valid email address."]
    : status === 503 ? ["Playbook temporarily unavailable.", "We couldn’t send the code. Please try again later."] : [];
  if (typeof serverMessage === "string" && safeForStatus.includes(serverMessage)) {
    return polish ? safeMessages[serverMessage] : serverMessage;
  }
  if (status === 400) return sent
    ? (polish ? "Kod jest błędny lub wygasł. Spróbuj ponownie lub poproś o nowy kod." : "Incorrect or expired code. Try again or request a new code.")
    : (polish ? "Podaj prawidłowy adres e-mail." : "Enter a valid email address.");
  if (status === 429) return polish ? "Zbyt wiele prób. Spróbuj ponownie później." : "Too many attempts. Please try again later.";
  if (status === 503) return polish ? "Playbook jest tymczasowo niedostępny. Spróbuj ponownie później." : "Playbook temporarily unavailable. Please try again later.";
  return polish ? "Nie udało się przetworzyć prośby. Spróbuj ponownie." : "We couldn’t process your request. Please try again.";
}

export function PlaybookField({ id, sent, polish, value, onChange, codeRef }: {
  id: string; sent: boolean; polish: boolean; value: string;
  onChange: (value: string) => void; codeRef?: Ref<HTMLInputElement>;
}) {
  return <label htmlFor={id} className="grid gap-1">
    {sent ? (polish ? "Kod z wiadomości" : "Email code") : (polish ? "Adres e-mail" : "Email address")}
    <input key={sent ? "code" : "email"} id={id} name={sent ? "code" : "email"} ref={sent ? codeRef : undefined}
      type={sent ? "text" : "email"} autoComplete={sent ? "one-time-code" : "email"}
      inputMode={sent ? "numeric" : undefined} pattern={sent ? "[0-9]{8}" : undefined}
      maxLength={sent ? 8 : 254} required value={value} onChange={event => onChange(event.target.value)}
      className="min-h-11 w-full rounded border px-3 py-2 text-base"
      style={{ backgroundColor: "#F5F1E8", color: "#0B0C0B", borderColor: "#6B5A38" }} />
  </label>;
}

export function PlaybookGate({ polish = false }: { polish?: boolean }) {
  const fieldId = useId();
  const codeRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [delivery, setDelivery] = useState<"local" | "email" | null>(null);
  const sent = delivery !== null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(PLAYBOOK_ROUTE + "/access", { cache: "no-store", signal: controller.signal })
      .then(response => response.json())
      .then(status => { if (status.verified) setVerified(true); })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  useEffect(() => { if (sent) codeRef.current?.focus(); }, [sent]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await fetch(PLAYBOOK_ROUTE + "/access", {
        method: "POST", headers: { "X-Playbook-Request": "1" },
        body: new URLSearchParams(sent ? { code } : { email }),
      });
      if (!result.ok) {
        const body = await result.json().catch(() => null);
        setError(playbookErrorMessage(result.status, sent, polish, body?.error));
        return;
      }
      if (sent) {
        setVerified(true);
      } else {
        const { localMailbox } = await result.json();
        setDelivery(localMailbox ? "local" : "email");
      }
    } catch {
      setError(polish ? "Sprawdź połączenie i spróbuj ponownie." : "Check your connection and try again.");
    } finally { setBusy(false); }
  }
  if (verified) return <div className="mt-4" style={{ backgroundColor: "#F5F1E8", color: "#0B0C0B" }}>
    <p role="status" style={{ color: "#0B0C0B" }}>{polish ? "Adres potwierdzony. PDF jest gotowy do pobrania." : "Email verified. Your PDF is ready."}</p>
    <a className="inline-flex min-h-11 items-center underline" style={{ color: "#0B0C0B" }} href={PLAYBOOK_ROUTE + "/download"}>{polish ? "Pobierz PDF" : "Download PDF"}</a>
  </div>;
  return <form onSubmit={submit} className="mt-4 grid w-full max-w-md gap-3" style={{ backgroundColor: "#F5F1E8", color: "#0B0C0B" }}>
    {sent && <p role="status" style={{ color: "#0B0C0B" }}>{delivery === "local"
      ? (polish ? "Odczytaj 8-cyfrowy kod z lokalnej skrzynki testowej." : "Find your eight-digit code in the local development mailbox.")
      : (polish ? `Sprawdź skrzynkę ${email} i wpisz 8-cyfrowy kod.` : `Check ${email} for your eight-digit code.`)} {polish ? "Kod jest ważny 10 minut." : "It expires in 10 minutes."}</p>}
    <PlaybookField id={fieldId} sent={sent} polish={polish} value={sent ? code : email}
      onChange={sent ? setCode : setEmail} codeRef={codeRef} />
    {error && <p role="alert" className="flex items-start gap-2 border-l-4 px-3 py-2" style={{ backgroundColor: "#0B0C0B", color: "#F5F1E8", borderColor: "#B89B62" }}><CircleAlert aria-hidden="true" size={18} className="mt-1 shrink-0" />{error}</p>}
    <button disabled={busy} aria-busy={busy} className="min-h-11 rounded border border-current px-4 font-medium" style={{ backgroundColor: "#0B0C0B", color: "#F5F1E8" }}>
      {busy ? (polish ? "Wysyłanie…" : "Sending…") : sent ? (polish ? "Potwierdź i pobierz" : "Verify and get the book") : (polish ? "Wyślij mi kod" : "Email me a code")}
    </button>
    {!sent && <p className="text-sm" style={{ color: "#0B0C0B" }}>{polish ? "E-mail służy tylko do wysłania kodu (10 min). Dostęp do PDF trwa 24 godziny. Bez zapisu do newslettera." : "Email is only for the code (10 minutes). PDF access lasts 24 hours. No newsletter signup."}</p>}
    {sent && <button type="button" disabled={busy} className="min-h-11 underline" style={{ backgroundColor: "#0B0C0B", color: "#F5F1E8" }} onClick={() => { setDelivery(null); setCode(""); setError(""); }}>{polish ? "Poproś o nowy kod" : "Request another code"}</button>}
  </form>;
}
