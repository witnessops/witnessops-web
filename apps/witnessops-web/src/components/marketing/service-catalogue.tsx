import Link from "next/link";

import { AGENT_ENGINEERING_OFFERS, engineeringEnquiryHref } from "@/lib/agent-engineering-offers";
import { buyerServiceById, buyerServiceRequestHref, type BuyerLocale } from "@/lib/buyer-services";
import { PUBLIC_AGENT_ACTION_REVIEW_ID } from "@/lib/public-paid-reviews";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/public-contact";
import { PriceText } from "@/lib/price-unit";

const copy = {
  en: {
    eyebrow: "WitnessOps services",
    title: "AI agent services",
    intro: "Architecture, implementation and infrastructure for business automation. Security testing for an agent action.",
    engineering: "WitnessOps Agent Engineering",
    engineeringIntro: "Choose the next step for your agent or automation.",
    priceNote: "All prices are proposed, excluding VAT.",
    price: "Price",
    emailCta: "Email about this service",
    enquiry: "Tell us what you want to automate, the systems involved and the result you need. We confirm scope, access requirements and timing before work begins.",
    emailHint: "The buttons open your email app with the service in the subject. You can also write to",
    noSecrets: "Start with a high-level description. Do not send credentials, logs or customer data.",
    security: "AI agent security testing",
    securityIntro: "Test one consequential action before launch or handover.",
    securityCta: "Request a security assessment",
    detailCta: "See scope and deliverables",
  },
  pl: {
    eyebrow: "Usługi WitnessOps",
    title: "Usługi dla agentów AI",
    intro: "Architektura, wdrożenia i infrastruktura automatyzacji biznesowej. Testy bezpieczeństwa działania agenta.",
    engineering: "WitnessOps Agent Engineering",
    engineeringIntro: "Wybierz kolejny krok dla swojego agenta lub automatyzacji.",
    priceNote: "Wszystkie ceny są proponowane, bez VAT.",
    price: "Cena",
    emailCta: "Zapytaj e-mailem",
    enquiry: "Opisz, co chcesz zautomatyzować, jakie systemy są zaangażowane i jaki wynik chcesz uzyskać. Przed rozpoczęciem pracy potwierdzamy zakres, wymagany dostęp i termin.",
    emailHint: "Przyciski otwierają program pocztowy z nazwą usługi w temacie. Możesz też napisać na",
    noSecrets: "Zacznij od ogólnego opisu. Nie przesyłaj danych dostępowych, logów ani danych klientów.",
    security: "Testy bezpieczeństwa agentów AI",
    securityIntro: "Sprawdź jedno istotne działanie przed uruchomieniem lub przekazaniem agenta.",
    securityCta: "Zapytaj o ocenę bezpieczeństwa",
    detailCta: "Zobacz zakres i wyniki",
  },
} as const;

const primaryActionClass = "wo-ui inline-flex min-h-11 items-center justify-center rounded-sm border border-brand-accent bg-brand-accent px-5 py-3 text-center text-text-inverse transition-colors hover:brightness-110";

/** The service catalogue is separate from the historical review/intake registry. */
export function ServiceCatalogue({ locale }: { locale: BuyerLocale }) {
  const text = copy[locale];
  const securityReview = buyerServiceById(PUBLIC_AGENT_ACTION_REVIEW_ID);

  return (
    <main id="main-content" tabIndex={-1} className="buyer-page">
      <div className="mx-auto max-w-6xl px-6 py-10 lg:py-16">
        <header className="max-w-3xl">
          <p className="wo-eyebrow text-brand-accent">{text.eyebrow}</p>
          <h1 className="wo-h1 mt-3 text-text-primary">{text.title}</h1>
          <p className="wo-lead mt-5 text-text-secondary">{text.intro}</p>
        </header>

        <section id="agent-engineering" aria-labelledby="agent-engineering-heading" className="scroll-mt-28 mt-12">
          <h2 id="agent-engineering-heading" className="wo-h2 text-text-primary">{text.engineering}</h2>
          <p className="wo-body mt-3 text-text-secondary">{text.engineeringIntro}</p>
          <p id="engineering-price-note" className="wo-small mt-2 text-text-muted">{text.priceNote}</p>
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            {AGENT_ENGINEERING_OFFERS.map((offer) => (
              <article
                key={offer.id}
                id={offer.id}
                data-engineering-offer={offer.id}
                aria-labelledby={`${offer.id}-heading`}
                aria-describedby="engineering-price-note"
                className="scroll-mt-28 flex min-w-0 flex-col rounded-md border border-surface-border bg-surface-card p-6"
              >
                <h3 id={`${offer.id}-heading`} className="wo-h3 text-text-primary" lang="en">{offer.name}</h3>
                <p className="wo-price mt-5 text-brand-accent"><span className="sr-only">{text.price}: </span><span className="whitespace-nowrap">{offer.price}</span></p>
                <p className="wo-small mt-2 text-text-secondary">{offer.timing[locale]}</p>
                <p className="wo-body mt-5 text-text-secondary">{offer.description[locale]}</p>
                <div className="mt-auto pt-6">
                  <a
                    href={engineeringEnquiryHref(offer)}
                    aria-label={`${text.emailCta}: ${offer.name}`}
                    className={`${primaryActionClass} w-full`}
                  >{text.emailCta}</a>
                </div>
              </article>
            ))}
          </div>
          <div className="mt-6 max-w-3xl space-y-3">
            <p className="wo-body text-text-secondary">{text.enquiry}</p>
            <p className="wo-small text-text-secondary">{text.emailHint}{" "}<a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="inline-flex min-h-11 max-w-full items-center break-all text-text-primary underline underline-offset-4">{PUBLIC_CONTACT_EMAIL}</a>.</p>
            <p className="wo-small text-text-muted">{text.noSecrets}</p>
          </div>
        </section>

        <section id="security-testing" aria-labelledby="security-testing-heading" className="scroll-mt-28 mt-14 border-t border-surface-border pt-10">
          <h2 id="security-testing-heading" className="wo-h2 text-text-primary">{text.security}</h2>
          <p className="wo-body mt-3 text-text-secondary">{text.securityIntro}</p>
          <article
            data-buyer-service={securityReview.id}
            data-price-contract={securityReview.commercialContract.price}
            data-timing-contract={securityReview.commercialContract.timing}
            className="mt-6 rounded-md border border-surface-border bg-surface-card p-6 md:p-8"
          >
            <h3 className="wo-h3 text-text-primary">{securityReview.name[locale]}</h3>
            <p className="wo-price mt-4 text-text-primary"><PriceText text={securityReview.price[locale]} /></p>
            <p className="wo-body mt-4 max-w-3xl text-text-secondary">{securityReview.situation[locale]}</p>
            <p className="wo-small mt-3 max-w-3xl text-text-secondary">{securityReview.timing[locale]}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={buyerServiceRequestHref(locale, securityReview)} className={primaryActionClass}>{text.securityCta}</Link>
              <Link href={securityReview.detailHref[locale]!} className="wo-ui inline-flex min-h-11 items-center rounded-sm border border-surface-border px-5 py-3 text-text-primary hover:bg-surface-inset">{text.detailCta}</Link>
            </div>
          </article>
        </section>
      </div>
    </main>
  );
}
