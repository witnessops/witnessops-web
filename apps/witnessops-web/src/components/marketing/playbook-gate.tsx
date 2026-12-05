"use client";

import { useEffect, useState, type FormEvent } from "react";
import { PLAYBOOK_ROUTE } from "@/lib/playbook-route";

export function PlaybookGate({ polish = false }: { polish?: boolean }) {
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
        const failedCode = sent && result.status === 400;
        setError(result.status === 429
          ? (polish ? "Zbyt wiele prób. Spróbuj ponownie później." : "Too many attempts. Please try again later.")
          : failedCode ? (polish ? "Kod jest błędny lub wygasł. Spróbuj ponownie lub poproś o nowy kod." : "Incorrect or expired code. Try again or request a new code.")
          : (polish ? "Nie udało się przetworzyć prośby. Spróbuj ponownie." : "We couldn’t process your request. Please try again."));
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
  if (verified) return <div className="mt-4">
    <p role="status">{polish ? "Adres potwierdzony. PDF jest gotowy do pobrania." : "Email verified. Your draft PDF is ready."}</p>
    <a className="inline-flex min-h-11 items-center underline" href={PLAYBOOK_ROUTE + "/download"}>{polish ? "Pobierz roboczy PDF" : "Download draft PDF"}</a>
  </div>;
  return <form onSubmit={submit} className="mt-4 grid max-w-md gap-3">
    {sent && <p role="status">{delivery === "local"
      ? (polish ? "Odczytaj 8-cyfrowy kod z lokalnej skrzynki testowej." : "Find your eight-digit code in the local development mailbox.")
      : (polish ? `Sprawdź skrzynkę ${email} i wpisz 8-cyfrowy kod.` : `Check ${email} for your eight-digit code.`)} {polish ? "Kod jest ważny 10 minut." : "It expires in 10 minutes."}</p>}
    <label className="grid gap-1">
      {sent ? (polish ? "Kod z wiadomości" : "Email code") : (polish ? "Adres e-mail" : "Email address")}
      {sent ? <input key="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{8}" maxLength={8} required value={code} onChange={event => setCode(event.target.value)} className="min-h-11 rounded border border-stone-500 bg-white px-3 py-2 text-stone-950" />
        : <input key="email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={event => setEmail(event.target.value)} className="min-h-11 rounded border border-stone-500 bg-white px-3 py-2 text-stone-950" />}
    </label>
    {error && <p role="alert">{error}</p>}
    <button disabled={busy} className="min-h-11 rounded border border-current px-4 font-medium disabled:opacity-60">
      {sent ? (polish ? "Potwierdź i pobierz" : "Verify and get the book") : (polish ? "Wyślij mi kod" : "Email me a code")}
    </button>
    {!sent && <p className="text-sm">{polish ? "Adres służy wyłącznie do wysłania kodu. Kod jest ważny 10 minut, a dostęp do PDF przez 24 godziny. Formularz nie zapisuje do newslettera." : "We use your address only to deliver the code. The code expires in 10 minutes and PDF access lasts 24 hours. Newsletter signup is separate."}</p>}
    {sent && <button type="button" disabled={busy} className="underline" onClick={() => { setDelivery(null); setCode(""); setError(""); }}>{polish ? "Poproś o nowy kod" : "Request another code"}</button>}
  </form>;
}
