import { productContactSubject, publicContactMailto } from "../apps/witnessops-web/src/lib/public-contact";
import { EXTERNAL_ATTACK_SURFACE_OFFER, PUBLIC_AGENT_ACTION_OFFER } from "../apps/witnessops-web/src/lib/commercial-truth";

type FetchLike = (
  input: string,
  init?: {
    headers?: Record<string, string>;
    redirect?: "follow" | "manual";
  },
) => Promise<{
  status: number;
  text: () => Promise<string>;
}>;

export type BuyerPathSmokeRoute = {
  path: string;
  expectedStatus?: 200 | 410;
  mainOnly?: boolean;
  directResponse?: boolean;
  requiredMarkers: string[];
  prohibitedMarkers?: string[];
};

export type BuyerPathSmokeResult = {
  path: string;
  url: string;
  status: number;
  ok: boolean;
  missingMarkers: string[];
  prohibitedMarkersPresent: string[];
};

export function escapeAmpersandsForHtml(value: string): string {
  return value.replaceAll("&", "&amp;");
}

/** Old purchase copy that must not return as a public new-sales choice. */
const WITHDRAWN_PURCHASE_MARKERS = [
  "Private Pilot",
  "OFFSEC-PILOT",
  "€950",
  "Internet Footprint Review",
  "Early Bird",
  "Customer Security Review Sprint",
  "Starting at €2,500 · excluding VAT",
  "Launch Readiness Check",
  "Key, Access and Custody Review",
  "Incident Readiness Review",
  "Professional Public Footprint Audit",
  "€4,900 · excluding VAT",
  "What do you need to check?",
  "Review a system",
  "Shared service principles",
  "Scope this review",
  "Automation Repair &amp; Handover",
  "€250 diagnosis",
  "Available by request",
  "Request a scope and fixed quote",
] as const;

const serviceMarkers = (locale: "en" | "pl") => [
  PUBLIC_AGENT_ACTION_OFFER.name[locale],
  PUBLIC_AGENT_ACTION_OFFER.price[locale],
  PUBLIC_AGENT_ACTION_OFFER.unit[locale],
  PUBLIC_AGENT_ACTION_OFFER.timing[locale],
  locale === "en" ? "AI Agent Security Testing" : "Testy bezpieczeństwa agentów AI",
  locale === "en" ? "Request a security assessment" : "Zapytaj o ocenę bezpieczeństwa",
  'id="example-record"',
  "offerId=agent-action-security-review",
];

const catalogueMarkers = (locale: "en" | "pl") => [
  "WitnessOps Agent Engineering",
  "AI Agent Architecture Review",
  "AI Agent Implementation Sprint",
  "AI Agent Infrastructure",
  'data-engineering-offer="ai-agent-architecture-review"',
  'data-engineering-offer="ai-agent-implementation-sprint"',
  'data-engineering-offer="ai-agent-infrastructure"',
  ...["AI Agent Architecture Review", "AI Agent Implementation Sprint", "AI Agent Infrastructure"].map(
    name => `href="${publicContactMailto(productContactSubject(name))}"`,
  ),
  ...(locale === "en" ? [
    "AI agent services",
    "Architecture, implementation and infrastructure for business automation. Security testing for an agent action.",
    "Assess an existing agent or planned automation. Deliver architecture, security boundaries and an implementation roadmap.",
    "Build one working business automation with integrations, approval controls, execution evidence and documentation.",
    "Implement bounded agent execution infrastructure, MCP integrations, identity, permissions and operational monitoring.",
    "1–2 working days",
    "5 working days · proposed scope",
    "Individually scoped",
    "Scope and fee are agreed in writing before any testing starts.",
    "Request a scoped quote",
    "Test one consequential action before launch or handover.",
    "Request a security assessment",
    'href="/reviews/agent-action-security-review"',
  ] : [
    "Usługi dla agentów AI",
    "Architektura, wdrożenia i infrastruktura automatyzacji biznesowej. Testy bezpieczeństwa działania agenta.",
    "Ocena istniejącego agenta lub planowanej automatyzacji. Otrzymasz architekturę, granice bezpieczeństwa i plan wdrożenia.",
    "Budowa jednej działającej automatyzacji biznesowej z integracjami, kontrolą zatwierdzeń, dowodami wykonania i dokumentacją.",
    "Wdrożenie infrastruktury wykonawczej agentów z określonymi granicami działania, integracji MCP, tożsamości, uprawnień i monitoringu operacyjnego.",
    "1–2 dni robocze",
    "5 dni roboczych · proponowany zakres",
    "Zakres ustalany indywidualnie",
    "Zakres i wynagrodzenie uzgadniamy pisemnie przed rozpoczęciem testów.",
    "Poproś o wycenę zakresu",
    "Sprawdź jedno istotne działanie przed uruchomieniem lub przekazaniem agenta.",
    "Zapytaj o ocenę bezpieczeństwa",
    'href="/pl/reviews/agent-action-security-review"',
  ]),
  'data-buyer-service="agent-action-security-review"',
  PUBLIC_AGENT_ACTION_OFFER.name[locale],
  PUBLIC_AGENT_ACTION_OFFER.price[locale],
  PUBLIC_AGENT_ACTION_OFFER.timing[locale],
  "offerId=agent-action-security-review",
];

export const buyerPathSmokeRoutes: BuyerPathSmokeRoute[] = [
  {
    path: "/",
    requiredMarkers: [
      "AI Agent Red Teaming for agents that take real-world actions.",
      "Request a security assessment", "View an example record",
      "/reviews/agent-action-security-review#example-record",
      PUBLIC_AGENT_ACTION_OFFER.price.en, "offerId=agent-action-security-review",
      "What we test", "Findings with evidence", "Unknowns in writing",
      "What to fix first", "Written report and readout", "engage@mail.witnessops.com",
      "Not a full pentest, certification, fixing or monitoring.",
      "No secrets", "We don't test until you give written authority.",
    ],
    prohibitedMarkers: ["€2,500 fixed", "Read, inspect, reconstruct and report only", "VALID_SYNTHETIC_SPECIMEN", "guaranteed fix", "Agent Risk &amp; Control Review", "€1,500", "€1,900", "Request an external review", "productId=OFFSEC-EXTERNAL-EXPOSURE", "Submit non-secret enquiry", "Which review?", "offerId=agent-tools-access-review", "offerId=automation-repair-handover", "offerId=customer-security-review-sprint", "productId=OFFSEC-PILOT", "10 working days", "3 working days", "€550", "550 €", ...WITHDRAWN_PURCHASE_MARKERS],
  },
  {
    path: "/check",
    // The free check has its own boundary. A paid-service link also exists in the shared navigation.
    mainOnly: true,
    requiredMarkers: [
      "Check your hostname. Know what to do next.",
      "Run free check",
      "No account or email required.",
      "This feature does not store results.",
      "No exploitation or credentials",
    ],
    prohibitedMarkers: ["Private Pilot", "OFFSEC-PILOT", "€950", "offerId=agent-action-security-review"],
  },
  {
    path: "/catalog/automation-repair",
    expectedStatus: 410,
    requiredMarkers: ["This offer has been withdrawn", "WitnessOps no longer offers this review. The current review and contact are below.", "/reviews/agent-action-security-review"],
    prohibitedMarkers: ["Automation Repair &amp; Handover", "€250 diagnosis", "€750 total including diagnosis only if", "Describe the problem", 'name="intent" value="automation-repair-handover"'],
  },
  {
    path: "/pl/catalog/automation-repair",
    expectedStatus: 410,
    requiredMarkers: ["Ta oferta została wycofana", "WitnessOps nie oferuje już tego przeglądu. Aktualny przegląd i kontakt są poniżej.", "/pl/reviews/agent-action-security-review"],
    prohibitedMarkers: ["Naprawa i przejęcie automatyzacji", "€250 za diagnozę", "€750 łącznie z diagnozą tylko wtedy", "Opisz problem", 'name="intent" value="automation-repair-handover"'],
  },
  {
    path: "/review/request?offerId=automation-repair-handover",
    requiredMarkers: [
      "This link does not start a new review",
      "Existing requests and issued agreements keep their original terms.",
      "offerId=agent-action-security-review",
      "No work or target-facing check starts from this page.",
    ],
    prohibitedMarkers: [
      'name="intent" value="automation-repair-handover"',
      "€250 diagnosis",
    ],
  },
  {
    path: "/reviews/agent-action-security-review",
    requiredMarkers: serviceMarkers("en"),
    prohibitedMarkers: WITHDRAWN_PURCHASE_MARKERS.slice(),
  },
  {
    path: "/pl/reviews/agent-action-security-review",
    requiredMarkers: serviceMarkers("pl"),
    prohibitedMarkers: ["productId=OFFSEC-PILOT", "€950", "Od 6 500 zł"],
  },
  {
    path: "/catalog",
    requiredMarkers: catalogueMarkers("en"),
    prohibitedMarkers: ["€2,500 fixed", "Read, inspect, reconstruct and report only",
      "Agent Risk &amp; Control Review",
      "Agent Risk & Control Review",
      "From €1,500",
      "from €1,500",
      'data-buyer-service="agent-tools-access-review"',
      "Pilot (entry)",
      "Access Removal Proof",
      "10-Server Security Pilot",
      "offerId=agent-tools-access-review",
      "offerId=automation-repair-handover",
      "offerId=customer-security-review-sprint",
      "productId=OFFSEC-PILOT",
      "Request a scope and fixed quote",
      "Scope this review",
      ...WITHDRAWN_PURCHASE_MARKERS,
    ],
  },
  {
    path: "/catalog/workflows",
    expectedStatus: 410,
    requiredMarkers: [
      "This offer has been withdrawn",
      "WitnessOps no longer offers this review. The current review and contact are below.",
      "/reviews/agent-action-security-review",
    ],
    prohibitedMarkers: [
      "AI Agent Tools &amp; Access Review",
      "Starting at €2,500 · excluding VAT",
      "Agent Risk &amp; Control Review",
      "Agent Risk & Control Review",
      "From €1,500",
      "from €1,500",
      "€1,500",
      "€1 500",
      "Bounded Workflow Review",
      "certifies that the agent was correct",
      "Request a scope and fixed quote",
      'name="intent" value="agent-tools-access-review"',
      "€2,500 fixed",
    ],
  },
  {
    path: "/docs",
    requiredMarkers: [
      "Documentation",
      "Start with the app",
      "Sign up and verify your email when you want your own workspace; no card is required.",
      "CLI setup and authentication",
      "Try an example",
      "The default example is indeterminate",
      "were not independently checked",
      "Buyer path",
      "Get started",
      "Verify a receipt",
      "Browse by area",
      "do not claim complete runtime truth",
    ],
  },
  {
    path: "/docs/getting-started/proof-run-buyer-path",
    requiredMarkers: [
      "Buyer path for a security or operational review",
      PUBLIC_AGENT_ACTION_OFFER.name.en,
      "External Attack Surface Review",
      "View services",
      "Request a security assessment",
      "receipt-only",
      "non-secret fit check",
      "Mailbox verification is not review start",
      "no customer evidence has been accepted",
      "Stop conditions",
      "broad compliance certification",
      "legal audit opinion",
      "Minimal buyer reading order",
      "Scope, fee, capacity and timing are confirmed in the signed SOW.",
      "no longer available for new engagements",
      "We don't test until you give written authority.",
      "offerId=agent-action-security-review",
    ],
    prohibitedMarkers: [
      "€2,500 excl. VAT",
      "Agent Risk &amp; Control Review",
      "Agent Risk & Control Review",
      "From €1,500",
      "from €1,500",
      "€1,500",
      "six active services",
      "Package one security workflow",
      "Access Removal Proof",
      "10-Server Security Pilot",
      "fixed quote after scope",
      "10 working days",
      "3 working days",
      "three-working-day",
      "three working days",
      "€550",
      "Customer Security Review Sprint",
      "/catalog/workflows",
      "/customer-security-review",
    ],
  },
  {
    path: "/docs/getting-started/review-workflow",
    requiredMarkers: [
      "Review workflow",
      PUBLIC_AGENT_ACTION_OFFER.name.en,
      "Scope, fee, capacity and timing are confirmed in the signed SOW.",
      "External Attack Surface Review is no longer available for new engagements",
      "We don't test until you give written authority.",
      "offerId=agent-action-security-review",
      "It is not a penetration test of the whole environment or a security guarantee.",
    ],
    prohibitedMarkers: [
      "€2,500 excl. VAT",
      "fixed quote after scope",
      "10 working days",
      "3 working days",
      "three-working-day",
      "three working days",
      "€550",
      "/catalog/workflows",
    ],
  },
  {
    path: "/why-witnessops",
    requiredMarkers: ["Understand the finding. Inspect the evidence. Decide what to do.", "Permissions and controls", "Company background", "not evidence of a real provider action", "Request a security assessment"],
    prohibitedMarkers: ["Meet Karol", "Work directly with Karol"],
  },
  {
    path: "/pl/why-witnessops",
    requiredMarkers: ["Zrozum ustalenia. Sprawdź dowody. Zdecyduj, co dalej.", "Uprawnienia i zabezpieczenia", "Informacje o firmie", "Zapytaj o ocenę bezpieczeństwa"],
    prohibitedMarkers: ["Poznaj Karola", "Pracujesz bezpośrednio z Karolem"],
  },
  {
    path: "/library",
    requiredMarkers: [
      "All Skills Library",
      "Every entry is a committed SKILL.md with one exact byte sequence",
      "Open featured skill",
      "Inspect exact bytes",
      "First-party reference contracts, not customer evidence",
      "A readable contract is not a safety certification.",
      "does not establish that a resulting workflow",
      "Request a security assessment",
    ],
    prohibitedMarkers: [
      "The public artifact classes here are sample or intake surfaces",
      "Public verifier",
      "Security workflow buyer path",
      "Package one security workflow",
    ],
  },
  {
    path: "/library/governed-agent-verifier",
    requiredMarkers: [
      "governed-agent-verifier",
      "1.0.1",
      "Contract history",
      "Historical drift receipt",
      "Machine-readable v1.0.1 contract",
      "source and contract agreement only",
    ],
    prohibitedMarkers: [
      "Verified safe",
      "Certified safe",
      "production-deployment proof",
    ],
  },
  {
    path: "/samples/governed-agent-verifier-conformance/v1/RECEIPT.json",
    requiredMarkers: [
      "witnessops.governed-agent-verifier-conformance-receipt.v1",
      "CONTRACT_CONFORMANT_IN_SOURCE",
      "2a0b2309a1785081ecc20c7e325b3d23454b2bfd65d9641ea82164bf9298aad5",
      "ccc325d40dc89823adff2d10f81fb02aa583a4edb5fd19bb1501b8512510bdb0",
      "production deployment of this source revision",
    ],
    prohibitedMarkers: [
      "CONTRACT_CONFORMANT_IN_PRODUCTION",
      "skill is safe",
      "certified safe",
    ],
  },
  {
    path: "/support",
    requiredMarkers: [
      "Get help or start a review",
      "Ready for a bounded review?",
      PUBLIC_AGENT_ACTION_OFFER.name.en,
      "Support is for product help, access issues, and verifier questions.",
      "Choose the right path",
      "Verify a receipt",
    ],
    prohibitedMarkers: [
      "Request an AI Agent Action Proof Run",
      "Request one proof run",
      "Package one security workflow",
    ],
  },
  {
    path: "/verify",
    requiredMarkers: [
      "Verify a WitnessOps receipt",
      "Upload a supported receipt file or paste its JSON",
      "Verify receipt",
      "Try an example",
      "indeterminate receipt-only result",
      "were not independently checked",
      "What this result means",
      "How verification works",
      "Upload receipt",
    ],
    prohibitedMarkers: [
      "verified compliance",
      "certified compliance",
      "audit-ready",
      "audit opinion provided",
      "proves compliance",
      "guarantees compliance",
      "Artifact state matrix",
      "Published first-party proof bundles",
      "Valid PV receipt",
      "Invalid QV receipt",
      "authority binding",
      "artifact-byte revalidation",
    ],
  },
  {
    path: "/pricing",
    requiredMarkers: serviceMarkers("en"),
    prohibitedMarkers: ["€2,500 fixed", "Read, inspect, reconstruct and report only",
      "Agent Risk &amp; Control Review",
      "Agent Risk & Control Review",
      "From €1,500",
      "from €1,500",
      "€1,500",
      "€1 500",
      "Price the package after the workflow is bounded.",
      "Workflow price anchors",
      "verified compliance",
      "certified compliance",
      "audit-ready",
      "audit opinion provided",
      "proves compliance",
      "guarantees compliance",
      "Intended standard price after validation",
      "first three accepted engagements",
      "Within 24 hours after the agreed payment condition",
      "delivery within 24 hours after accepted start conditions",
      "Full payment is recommended",
      "two €950 instalments",
      "Primary fixed-scope offer",
      "offerId=agent-tools-access-review",
      "offerId=automation-repair-handover",
      "offerId=customer-security-review-sprint",
      "productId=OFFSEC-PILOT",
      "Request a scope and fixed quote",
      ...WITHDRAWN_PURCHASE_MARKERS,
    ],
  },
  {
    path: "/review",
    requiredMarkers: [
      "Bounded review",
      "One bounded technical action. One scoped review package.",
      "For",
      "You get",
      "Do not submit",
      "No dashboard subscription. No vague audit promise.",
      "What the review package contains",
      "Request a security assessment",
      "Inspect sample package",
      "Verify a receipt",
    ],
    prohibitedMarkers: [
      "Request an AI Agent Action Proof Run",
      "One security workflow in. Proof package out.",
      "Request one proof run",
      "Package one security workflow",
    ],
  },
  {
    path: "/customer-security-review",
    expectedStatus: 410,
    requiredMarkers: [
      "This offer has been withdrawn",
      "WitnessOps no longer offers this review. The current review and contact are below.",
      "/reviews/agent-action-security-review",
    ],
    prohibitedMarkers: [
      "Customer Security Review Sprint",
      "From €1,600 · excluding VAT",
      "verified compliance",
      "certified compliance",
      "guaranteed approval",
      "security guaranteed",
      "public evidence upload",
      "Scope this review",
      'name="intent" value="customer-security-review-sprint"',
    ],
  },
  {
    path: "/pl",
    requiredMarkers: [
      "Red teaming agentów AI, które mogą zmieniać dane, pieniądze lub dostęp.",
      "Zapytaj o ocenę bezpieczeństwa", "Zobacz przykładową dokumentację",
      "/pl/reviews/agent-action-security-review#example-record",
      PUBLIC_AGENT_ACTION_OFFER.price.pl, "offerId=agent-action-security-review",
      "Co sprawdzamy", "Ustalenia z dowodami", "Niewiadome na piśmie",
      "Nie testujemy bez Twojej pisemnej zgody.",
    ],
    prohibitedMarkers: ["€2,500 fixed", "Read, inspect, reconstruct and report only", "VALID_SYNTHETIC_SPECIMEN", "Agent Risk &amp; Control Review", "€1 500", "offerId=agent-tools-access-review", "offerId=automation-repair-handover", "offerId=customer-security-review-sprint", "productId=OFFSEC-PILOT", "Private Pilot", "€950", "Od €2 500", "Customer Security Review Sprint", "Omów zakres przeglądu", "Scope this review", "10 dni roboczych", "3 dni roboczych", "10 working days", "3 working days", "€550", "550 €"],
  },
  {
    path: "/pl/catalog",
    requiredMarkers: catalogueMarkers("pl"),
    prohibitedMarkers: ["€2,500 fixed", "Read, inspect, reconstruct and report only",
      "Co się wydarzyło?",
      "Agent Risk &amp; Control Review",
      "Agent Risk & Control Review",
      "Od 6 500 zł",
      "Od €1 500",
      "Od €1,500",
      'data-buyer-service="agent-tools-access-review"',
      "engage@witnessops.com",
      "gwarantujemy zatwierdzenie",
      "certyfikujemy zgodność",
      "Pilotaż przeglądu bezpieczeństwa 10 serwerów",
      "Access Removal Proof",
      "offerId=agent-tools-access-review",
      "offerId=automation-repair-handover",
      "offerId=customer-security-review-sprint",
      "productId=OFFSEC-PILOT",
      "Private Pilot",
      "€950",
      "Od €2 500",
      "Customer Security Review Sprint",
      "Omów zakres przeglądu",
      "Scope this review",
    ],
  },
  {
    path: "/pl/customer-security-review",
    expectedStatus: 410,
    requiredMarkers: [
      "Ta oferta została wycofana",
      "WitnessOps nie oferuje już tego przeglądu. Aktualny przegląd i kontakt są poniżej.",
      "/pl/reviews/agent-action-security-review",
    ],
    prohibitedMarkers: [
      "Customer Security Review Sprint",
      "Od 7 000 zł (ok. €1 600) · bez VAT",
      "verified compliance",
      "certified compliance",
      "guaranteed approval",
      "security guaranteed",
      'name="intent" value="customer-security-review-sprint"',
    ],
  },
  {
    path: "/pl/library",
    requiredMarkers: [
      "Biblioteka",
      "Oferta, przykłady i dokumentacja",
      "Zacznij tutaj",
      "Przeglądaj usługi",
      "Zweryfikuj zapis",
      "Zapytaj o ocenę bezpieczeństwa",
    ],
    prohibitedMarkers: [
      "Package one security workflow",
    ],
  },
  {
    path: "/catalog/offsec-external-exposure",
    requiredMarkers: [
      "External Attack Surface Review is no longer available",
      "AI Agent Red Teaming is a separate service.",
      "Issued agreements keep their original terms.",
      "/reviews/agent-action-security-review",
    ],
    prohibitedMarkers: [
      "€1,900",
      "Request an external review",
      "productId=OFFSEC-EXTERNAL-EXPOSURE",
      "No sales call required.",
    ],
  },
  {
    path: "/catalog/professional-public-footprint-audit",
    expectedStatus: 410,
    requiredMarkers: [
      "This offer has been withdrawn",
      "WitnessOps no longer offers this review. The current review and contact are below.",
      "/reviews/agent-action-security-review",
    ],
    prohibitedMarkers: [
      "Professional Public Footprint Audit",
      "Available by request",
      "€4,900 · excluding VAT",
      "7–10 working days",
      "Buy now",
      "Request this audit",
      "Pay now",
      "Stripe",
      'name="intent" value="professional-public-footprint-audit"',
    ],
  },
  {
    path: "/pl/catalog/professional-public-footprint-audit",
    expectedStatus: 410,
    requiredMarkers: [
      "Ta oferta została wycofana",
      "WitnessOps nie oferuje już tego przeglądu. Aktualny przegląd i kontakt są poniżej.",
      "/pl/reviews/agent-action-security-review",
    ],
    prohibitedMarkers: [
      "Audyt publicznego śladu zawodowego",
      "Dostępny na zapytanie",
      "4 900 EUR · bez VAT",
      "7–10 dni roboczych",
      "Kup teraz",
      "Zapytaj o audyt",
      "Zapłać teraz",
      "Stripe",
      'name="intent" value="professional-public-footprint-audit"',
    ],
  },
  {
    path: "/review/request",
    requiredMarkers: [
      "Leave out credentials, logs and customer data.",
      "Work email",
      "The action",
      "Systems involved",
      "When you need to decide",
      "Do not send passwords, private keys, API keys, recovery codes, session tokens",
      "Next, confirm your email with a code.",
      "Request a security assessment",
      'value="agent-action-security-review"',
      'action="/api/review/request"',
      "No work or target-facing check starts from this form.",
      PUBLIC_AGENT_ACTION_OFFER.price.en,
    ],
    prohibitedMarkers: [
      "Four fields.",
      "Request an access-change proof run",
      "What access change should we inspect?",
      "access-change-proof-run",
      "Package one security workflow",
      "Proof-Backed Security Workflow",
      "verified compliance",
      "certified compliance",
      "audit-ready",
      "audit opinion provided",
      "platform for AI governance",
      "proves compliance",
      "guarantees compliance",
      'value="automation-repair-handover"',
      'value="agent-tools-access-review"',
      "Not sure",
      "Internet Footprint Review",
      "Private Pilot",
      "OFFSEC-PILOT",
      "€950",
      "Customer Security Review Sprint",
      "Starting at €2,500 · excluding VAT",
    ],
  },
  {
    path: "/review/request?offerId=agent-action-security-review",
    requiredMarkers: [
      "Leave out credentials, logs and customer data.",
      PUBLIC_AGENT_ACTION_OFFER.price.en,
      "The action",
      "Systems involved",
      "When you need to decide",
      "One consequential agent or automation action",
      PUBLIC_AGENT_ACTION_OFFER.timing.en,
      'name="intent" value="agent-action-security-review"',
      "No work or target-facing check starts from this form.",
    ],
    prohibitedMarkers: [
      "Starting at €2,500",
      "productId=OFFSEC-EXTERNAL-EXPOSURE",
      'name="intent" value="OFFSEC-EXTERNAL-EXPOSURE"',
      "Fixed quote after scope",
      "dated system-level inventory",
      'name="intent" value="agent-tools-access-review"',
      "offerId=agent-tools-access-review",
      "Agent Risk &amp; Control Review",
      "€1,500",
    ],
  },
  {
    path: "/review/request?productId=OFFSEC-EXTERNAL-EXPOSURE",
    requiredMarkers: [
      "External Attack Surface Review is no longer available",
      "AI Agent Red Teaming is a separate service.",
      "Existing requests and issued agreements keep their original terms.",
      "offerId=agent-action-security-review",
      "No work or target-facing check starts from this page.",
    ],
    prohibitedMarkers: [
      "This form authorizes testing",
      'name="intent" value="OFFSEC-EXTERNAL-EXPOSURE"',
      "€1,900",
      "Request an external review",
      "Pay now",
      "Upload evidence",
    ],
  },
  {
    path: "/review/request?offerId=agent-tools-access-review",
    requiredMarkers: [
      "This link does not start a new review",
      "Existing requests and issued agreements keep their original terms.",
      "offerId=agent-action-security-review",
      "No work or target-facing check starts from this page.",
    ],
    prohibitedMarkers: [
      "Agent Risk &amp; Control Review",
      "Agent Risk & Control Review",
      "From €1,500",
      "from €1,500",
      "€1,500",
      "€1 500",
      'name="intent" value="agent-tools-access-review"',
      "Starting at €2,500",
      "Fixed quote after scope",
      "What the External Attack Surface Review delivers",
      "€1,900\u00A0excl.\u00A0VAT",
    ],
  },
  {
    path: "/review/request?productId=OFFSEC-PILOT",
    requiredMarkers: [
      "This link does not start a new review",
      "Existing requests and issued agreements keep their original terms.",
      "No work or target-facing check starts from this page.",
    ],
    prohibitedMarkers: [
      "Selected offer:",
      "10-Server Security Pilot",
      "Pilot (entry)",
    ],
  },
  {
    path: "/pl/review/request",
    requiredMarkers: [
      "Pomiń hasła, logi i dane klientów.",
      "Służbowy adres e-mail",
      "Co ma zrobić agent?",
      "Z jakich systemów korzysta agent?",
      "Do kiedy potrzebujesz decyzji?",
      "Zapytaj o ocenę bezpieczeństwa",
      'name="intent" value="agent-action-security-review"',
      PUBLIC_AGENT_ACTION_OFFER.price.pl,
    ],
    prohibitedMarkers: ["Opowiedz, co się wydarzyło"],
  },
  {
    path: "/pl/review/request?productId=OFFSEC-EXTERNAL-EXPOSURE",
    requiredMarkers: [
      "External Attack Surface Review nie jest już dostępny",
      "Red teaming agentów AI to odrębna usługa.",
      "offerId=agent-action-security-review",
      "Otwarcie tej strony nie rozpoczyna pracy ani sprawdzania wskazanego celu.",
    ],
    prohibitedMarkers: [
      "Opowiedz, co wymaga sprawdzenia",
      "This form authorizes testing",
    ],
  },
  {
    path: "/pl/review/request?offerId=agent-action-security-review",
    requiredMarkers: [
      "Pomiń hasła, logi i dane klientów.",
      PUBLIC_AGENT_ACTION_OFFER.price.pl,
      "Co ma zrobić agent?",
      "Z jakich systemów korzysta agent?",
      "Do kiedy potrzebujesz decyzji?",
      "Jedno istotne działanie agenta lub automatyzacji",
      'name="intent" value="agent-action-security-review"',
      "Samo zgłoszenie nie rozpoczyna przeglądu.",
    ],
    prohibitedMarkers: [
      "Od €2 500 · bez VAT",
      "stała wycena po ustaleniu zakresu",
      "Jedno uzgodnione urządzenie i system operacyjny",
      'name="intent" value="agent-tools-access-review"',
      "Agent Risk &amp; Control Review",
      "€1 500",
    ],
  },
  {
    path: "/pl/review/request?offerId=agent-tools-access-review",
    requiredMarkers: [
      "Ten link nie rozpoczyna nowego przeglądu",
      "Istniejące zgłoszenia i dotychczasowe uzgodnienia zachowują pierwotne warunki.",
      "offerId=agent-action-security-review",
      "Otwarcie tej strony nie rozpoczyna pracy ani sprawdzania wskazanego celu.",
    ],
    prohibitedMarkers: [
      "Agent Risk &amp; Control Review",
      "Agent Risk & Control Review",
      "Od 6 500 zł",
      "€1 500",
      'name="intent" value="agent-tools-access-review"',
      "Od €2 500 · bez VAT",
      "Rozpocznij External Attack Surface Review",
      "€1 900 · bez VAT",
    ],
  },
  {
    path: "/pl/review/request?productId=OFFSEC-PILOT",
    requiredMarkers: [
      "Ten link nie rozpoczyna nowego przeglądu",
      "Istniejące zgłoszenia i dotychczasowe uzgodnienia zachowują pierwotne warunki.",
      "Otwarcie tej strony nie rozpoczyna pracy ani sprawdzania wskazanego celu.",
    ],
    prohibitedMarkers: [
      "Wybrana oferta:",
      "Pilotaż przeglądu bezpieczeństwa 10 serwerów",
    ],
  },
  {
    path: "/review/request/confirmed",
    requiredMarkers: [
      "WitnessOps / request record",
      "Loading the browser-held request record…",
    ],
    prohibitedMarkers: [
      "Request verified",
      "Your mailbox is verified",
      "Security workflow request",
      "access-change proof run request",
      "Access-change offer",
      "Governed Recon",
      "Scope Approval",
      "Governed Recon Results",
      "Explicit scope approval is required before governed recon starts",
      "verified compliance",
      "certified compliance",
      "audit-ready",
      "audit opinion provided",
      "platform for AI governance",
      "proves compliance",
      "guarantees compliance",
    ],
  },
  {
    path: "/pl/review/request/confirmed",
    requiredMarkers: [
      "WitnessOps / zapis zgłoszenia",
      "Wczytywanie zapisu zgłoszenia przechowywanego w przeglądarce…",
    ],
    prohibitedMarkers: [
      "Request verified",
      "Your mailbox is verified",
      "Zweryfikowane zgłoszenie",
      "Twoja skrzynka została zweryfikowana",
    ],
  },
  {
    path: "/review/sample-cases",
    requiredMarkers: [
      "Agent actions, approvals and supporting evidence.",
      "Sample cases",
      PUBLIC_AGENT_ACTION_OFFER.name.en,
      "Compromised API key rotation",
      "Witnessed synthetic CRM action",
      "Privileged access grant",
      "Approval-gated containment",
      "Request a security assessment",
      "Verify a receipt",
      "Not a legal compliance claim",
    ],
    prohibitedMarkers: [
      "External Attack Surface Review",
      "SBOM field checklist",
      "Access removed proof",
      "Historical service sample",
      "Published sample cases and proof bundles",
      "Primary sample",
      "proofpack fixture",
      "Package lane",
      "Request one proof run",
      "Package one security workflow",
    ],
  },
  {
    path: "/review/sample-report",
    requiredMarkers: [
      "Sample report",
      "Illustrative sample report",
      "Not live",
      "not a live customer report",
      "not a claim of completed verification",
      "Artifact manifest",
      "Review boundary",
      "Authority map",
      "Execution path observed",
      "Evidence inspected",
      "Replayability judgment",
      "Boundary note",
      "Request a security assessment",
    ],
    prohibitedMarkers: [
      "Request Proof Run",
      "verified compliance",
      "certified compliance",
      "audit-ready",
      "audit opinion provided",
      "proves compliance",
      "guarantees compliance",
    ],
  },
  {
    path: "/review/sample-cases/approval-gated-containment",
    requiredMarkers: [
      "Approval-gated containment review",
      "Explanatory example only",
      "Not live",
      "not a live customer artifact",
      "Artifact manifest",
      "Review boundary",
      "Authority map",
      "Execution path observed",
      "Evidence inspected",
      "Replayability judgment",
      "Boundary note",
      "Request a security assessment",
    ],
    prohibitedMarkers: [
      "Request Proof Run",
      "verified compliance",
      "certified compliance",
      "audit-ready",
      "audit opinion provided",
      "proves compliance",
      "guarantees compliance",
    ],
  },
  {
    path: "/review/sample-cases/privileged-access-grant",
    requiredMarkers: [
      "Privileged access grant review",
      "Explanatory example only",
      "Not live",
      "not a live customer artifact",
      "Artifact manifest",
      "Review boundary",
      "Authority map",
      "Execution path observed",
      "Evidence inspected",
      "Replayability judgment",
      "Boundary note",
      "Request a security assessment",
    ],
    prohibitedMarkers: [
      "Request Proof Run",
      "verified compliance",
      "certified compliance",
      "audit-ready",
      "audit opinion provided",
      "proves compliance",
      "guarantees compliance",
    ],
  },
  {
    path: "/review/sample-cases/ai-agent-action-proof-run",
    requiredMarkers: [
      "Synthetic demo",
      "No live systems",
      "API key rotation: authority, execution and evidence.",
      "checks the pinned bundle digest,",
      "Published sample, not live customer evidence",
      "No real provider, credential, compromise, customer, or",
      "Browser verification",
      "VERIFYING EXACT PUBLIC BYTES",
      "Synthetic credential rotation",
      "Northstar API (synthetic)",
      "Declared approval",
      "Play example",
      "Playback only. This click authorizes nothing",
      "Inspect the evidence",
      "Bundle SHA-256",
      "bb921133a6d06db471b0a8f5015fd6f7a734c2c1721de4e0007fa34397c11f9c",
      "Verifier SHA-256",
      "7ac872446e384f40d82eaf63e7a0d5ca4604eb06a0fdb8e872a9240400377f41",
      "d4ad234bd8152b1a01b9adc913f383d1838850b3",
      "What if the evidence changes?",
      "Try changing one byte",
      "Download files and verify offline",
      "node verify.mjs BUNDLE.wops.json DEMO_KEY_REGISTRY.json",
      "BUNDLE.wops.json",
      "verify.mjs",
      "DEMO_KEY_REGISTRY.json",
      "What this sample can show",
      "that an AI agent caused or authorized the tool calls",
      PUBLIC_AGENT_ACTION_OFFER.name.en,
      PUBLIC_AGENT_ACTION_OFFER.price.en,
      "This synthetic one-action example is historical",
      "not a complete sample of the current paid review",
      "do not become standard review deliverables",
      PUBLIC_AGENT_ACTION_OFFER.timing.en,
      "Request a security assessment",
    ],
    prohibitedMarkers: [
      "Agent Risk &amp; Control Review",
      "Agent Risk & Control Review",
      "From €1,500",
      "from €1,500",
      "€1,500",
      "€1 500",
      "Receipt shape only",
      "receipt shape only",
      "buyer email, and urgency",
      "The key leaked.",
      "Watch the agent rotate it",
      "Credential material is suppressed at source.",
      "witnessops-sample-cases/tree/main/sample-cases/ai-agent-action-proof-run",
      "witnessops-sample-cases/blob/main/sample-cases/ai-agent-action-proof-run",
    ],
  },
];

// Explicit mode prevents a legacy page, login redirect or partial rollout passing as V7.
// Retain the live contracts for every other URL, including historical intake URLs.
function v7Page(path: "/" | "/pl" | "/automation" | "/pl/automatyzacja"): BuyerPathSmokeRoute {
  const pl = path.startsWith("/pl");
  const review = path === "/" || path === "/pl";
  const home = buyerPathSmokeRoutes.find(route => route.path === (pl ? "/pl" : "/"))!;
  const lang = pl ? "pl" : "en";
  const alternate = review ? (pl ? "/" : "/pl") : (pl ? "/automation" : "/pl/automatyzacja");
  const service = review ? (pl ? "/pl/automatyzacja" : "/automation") : home.path;
  return {
    path,
    directResponse: true,
    requiredMarkers: [
      `<html lang="${lang}" class="${review ? "reviews" : "automation"}">`,
      `rel="canonical" href="https://witnessops.com${path}"`,
      `hreflang="${pl ? "en" : "pl"}" href="https://witnessops.com${alternate}"`,
      `href="${service}"`, `href="${alternate}"`,
      'src="/wo-v7/ui.js"', 'href="/wo-v7/style.css"', 'id="enquiry"', 'data-open>',
      '<dialog id="contact"', 'type="email" name="email"', '<textarea name="need"',
      'hidden data-received', '<span data-ref>', "engage@mail.witnessops.com",
      pl ? "Pomiń hasła, logi i dane klientów." : "Leave out secrets, logs and customer data.",
      ...(pl ? ['href="tel:+48579333582"', 'href="sms:+48579333582"'] : []),
      ...(review ? [
        pl ? "<h1>Czy agent AI zmieni " : "<h1>Can your AI agent ",
        pl ? "Najpierw wycena na piśmie." : "A written quote first.",
        pl ? "Testy tylko za Twoją pisemną zgodą." : "We test only with your written approval.",
        pl ? "Zapytanie nie jest zgodą na testy." : "An enquiry never authorises testing.",
        'data-account="Acme" data-state="allowed"', 'data-account="Initech" data-state="denied"',
        '<form id="verify" hidden', 'name="token" autocomplete="one-time-code"',
        'required type="checkbox" name="consent"',
        pl ? "data-send>Wyślij mi kod" : "data-send>Get email code",
        pl ? "data-verify>Potwierdź e-mail" : "data-verify>Confirm email",
      ] : [
        pl ? "<h1>Znowu papiery " : "<h1>Still copying ",
        pl ? "W pisemnej wycenie oddzielimy koszt wdrożenia od kosztów bieżących."
           : "Our written quote separates setup from running costs",
        '<select name="topic">', 'data-topic="0"', 'data-topic="1"', 'data-topic="2"',
        pl ? "data-send>Wyślij zapytanie" : "data-send>Send enquiry",
      ]),
    ],
    prohibitedMarkers: [
      ...new Set([...(home.prohibitedMarkers ?? []), ...WITHDRAWN_PURCHASE_MARKERS]),
      "data-test-inbox", "data-stage-code", "/api/test-inbox",
      "Private staging", "Wersja testowa", "Private preview", "Prywatny podgląd",
      ...(review ? ['<select name="topic">'] : ['<form id="verify"', "data-verify>"]),
    ],
  };
}

export const v7BuyerPathSmokeRoutes: BuyerPathSmokeRoute[] = [
  v7Page("/"), v7Page("/pl"), v7Page("/automation"), v7Page("/pl/automatyzacja"),
  ...buyerPathSmokeRoutes.filter(route => route.path !== "/" && route.path !== "/pl"),
];

export function normalizeBaseUrl(input: string): string {
  const url = new URL(input);
  url.pathname = url.pathname.replace(/\/+$/, "");
  url.search = "";
  url.hash = "";

  return url.toString().replace(/\/$/, "");
}

export function evaluateBuyerPathRoute(
  route: BuyerPathSmokeRoute,
  baseUrl: string,
  status: number,
  body: string,
): BuyerPathSmokeResult {
  const surface = route.mainOnly ? body.match(/<main\b[^>]*>[\s\S]*?<\/main>/i)?.[0] ?? "" : body;
  const missingMarkers = route.requiredMarkers.filter(
    (marker) => !surface.includes(marker),
  );
  const prohibitedMarkersPresent = (route.prohibitedMarkers ?? []).filter(
    (marker) => surface.includes(marker),
  );

  // Next serializes component references such as "$18" in RSC data scripts.
  // Keep the remaining HTML, including metadata and JSON-LD, under price checks.
  const priceSurface = surface.replace(/<script\b[^>]*>\s*self\.__next_f\.push\([\s\S]*?<\/script>/gi, "");
  if (["/", "/pl", "/catalog", "/pl/catalog", "/automation", "/pl/automatyzacja"].includes(route.path) && /[€$£]\s?\d|\d\s?(?:€|zł|PLN|EUR)|excl\.? VAT|\/mo\b|per month/i.test(priceSurface)) {
    prohibitedMarkersPresent.push("public price");
  }

  return {
    path: route.path,
    url: new URL(route.path, `${baseUrl}/`).toString(),
    status,
    ok:
      status === (route.expectedStatus ?? 200) &&
      missingMarkers.length === 0 &&
      prohibitedMarkersPresent.length === 0,
    missingMarkers,
    prohibitedMarkersPresent,
  };
}

export type BuyerPathIntakeProbe = {
  name: string;
  path: "/api/review/request" | "/api/engage" | "/api/contact";
  body: Record<string, unknown>;
  expectReason?: string;
  expectError?: string;
};

const intakeIdentity = {
  name: "Synthetic Buyer",
  org: "Example",
  scope: "One bounded non-secret summary.",
  locale: "en",
} as const;

function intakeBody(intent: string, extra: Record<string, unknown> = {}, email = "security@witnessops.com") {
  return { ...intakeIdentity, email, intent, ...extra };
}

export const buyerPathIntakeProbes: readonly BuyerPathIntakeProbe[] = [
  { name: "historical inventory", path: "/api/review/request", body: intakeBody("agent-tools-access-review"), expectReason: "historical" },
  { name: "historical automation repair", path: "/api/review/request", body: intakeBody("automation-repair-handover"), expectReason: "historical" },
  { name: "historical customer sprint", path: "/api/review/request", body: intakeBody("customer-security-review-sprint"), expectReason: "historical" },
  { name: "historical bounded workflow", path: "/api/review/request", body: intakeBody("bounded-workflow-review"), expectReason: "historical" },
  { name: "private pilot id", path: "/api/review/request", body: intakeBody("OFFSEC-PILOT"), expectReason: "unsupported" },
  { name: "private pilot label", path: "/api/review/request", body: intakeBody("AI Agent Tools & Access Review — Private Pilot"), expectReason: "unsupported" },
  { name: "current display name only", path: "/api/review/request", body: intakeBody(PUBLIC_AGENT_ACTION_OFFER.name.en), expectReason: "unsupported" },
  { name: "former display name only", path: "/api/review/request", body: intakeBody("Agent Action Security Review"), expectReason: "unsupported" },
  { name: "inventory display name", path: "/api/review/request", body: intakeBody("AI Agent Tools & Access Review"), expectReason: "unsupported" },
  { name: "parked external service id", path: "/api/review/request", body: intakeBody("external-exposure-assessment"), expectReason: "parked" },
  { name: "ambiguous both identities", path: "/api/review/request", body: intakeBody("agent-action-security-review", { productId: "OFFSEC-EXTERNAL-EXPOSURE" }), expectReason: "ambiguous" },
  { name: "conflicting display", path: "/api/review/request", body: intakeBody("agent-action-security-review", { offer: "Buyer-edited title" }), expectReason: "ambiguous" },
  { name: "engage alias historical", path: "/api/engage", body: intakeBody("agent-tools-access-review"), expectReason: "historical" },
  { name: "contact alias pilot", path: "/api/contact", body: intakeBody("OFFSEC-PILOT"), expectReason: "unsupported" },
  { name: "accepted agent action stops at email gate", path: "/api/review/request", body: intakeBody("agent-action-security-review", {}, "buyer@gmail.com"), expectError: "Please use your business email." },
  { name: "parked external product", path: "/api/review/request", body: intakeBody("OFFSEC-EXTERNAL-EXPOSURE", {}, "buyer@gmail.com"), expectReason: "parked" },
];

export type BuyerPathIntakeResult = {
  name: string;
  path: string;
  status: number;
  ok: boolean;
  detail: string;
};

export async function runBuyerPathIntakeProbes(
  baseUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<BuyerPathIntakeResult[]> {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl);
  const results: BuyerPathIntakeResult[] = [];
  for (const [index, probe] of buyerPathIntakeProbes.entries()) {
    const response = await fetchImpl(new URL(probe.path, `${normalizedBaseUrl}/`), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `203.0.113.${10 + index}`,
      },
      body: JSON.stringify(probe.body),
    });
    const payload = (await response.json().catch(() => null)) as {
      ok?: boolean;
      error?: string;
      reason?: string;
      issuanceId?: string;
    } | null;
    const reasonOk = probe.expectReason
      ? response.status === 400 && payload?.ok === false && payload.reason === probe.expectReason && !payload.issuanceId
      : false;
    const emailOk = probe.expectError
      ? response.status === 400 && payload?.error === probe.expectError && payload.reason === undefined && !payload.issuanceId
      : false;
    const ok = reasonOk || emailOk;
    results.push({
      name: probe.name,
      path: probe.path,
      status: response.status,
      ok,
      detail: ok ? probe.expectReason ?? probe.expectError ?? "" : JSON.stringify(payload),
    });
  }
  return results;
}

export async function runBuyerPathSmoke(
  baseUrl: string,
  routes: BuyerPathSmokeRoute[] = buyerPathSmokeRoutes,
  fetchImpl: FetchLike = fetch,
): Promise<BuyerPathSmokeResult[]> {
  const normalizedBaseUrl = normalizeBaseUrl(baseUrl);
  const results: BuyerPathSmokeResult[] = [];

  for (const route of routes) {
    const url = new URL(route.path, `${normalizedBaseUrl}/`).toString();
    const response = await fetchImpl(url, {
      headers: {
        "cache-control": "no-cache",
        pragma: "no-cache",
        "user-agent": "witnessops-buyer-path-smoke/1.0",
      },
      redirect: route.directResponse ? "manual" : "follow",
    });
    const body = await response.text();
    results.push(
      evaluateBuyerPathRoute(route, normalizedBaseUrl, response.status, body),
    );
  }

  return results;
}

function parseArgs(argv: string[]) {
  const args = [...argv];
  let baseUrl = process.env.WITNESSOPS_SMOKE_BASE_URL ?? "https://witnessops.com";
  let json = false;
  let v7 = false;
  let pagesOnly = false;

  while (args.length > 0) {
    const arg = args.shift();

    if (arg === "--") {
      continue;
    }

    if (arg === "--base-url") {
      const value = args.shift();
      if (!value) {
        throw new Error("--base-url requires a value");
      }
      baseUrl = value;
      continue;
    }

    if (arg === "--v7") {
      v7 = true;
      continue;
    }
    if (arg === "--pages-only") {
      pagesOnly = true;
      continue;
    }
    if (arg === "--json") {
      json = true;
      continue;
    }

    throw new Error(`Unknown argument: ${arg}`);
  }

  return { baseUrl, json, v7, pagesOnly };
}

function formatResult(result: BuyerPathSmokeResult): string {
  const details = [
    result.missingMarkers.length > 0
      ? `missing=${result.missingMarkers.join(", ")}`
      : null,
    result.prohibitedMarkersPresent.length > 0
      ? `prohibited=${result.prohibitedMarkersPresent.join(", ")}`
      : null,
  ].filter(Boolean);

  return [
    result.ok ? "PASS" : "FAIL",
    result.path,
    String(result.status),
    details.length > 0 ? details.join("; ") : null,
  ]
    .filter(Boolean)
    .join(" ");
}

async function main() {
  const { baseUrl, json, v7, pagesOnly } = parseArgs(process.argv.slice(2));
  const results = await runBuyerPathSmoke(baseUrl, v7 ? v7BuyerPathSmokeRoutes : buyerPathSmokeRoutes);
  const intake = pagesOnly ? [] : await runBuyerPathIntakeProbes(baseUrl);
  const ok = results.every((result) => result.ok) && intake.every((result) => result.ok);

  if (json) {
    console.log(
      JSON.stringify(
        {
          ok,
          ...(v7 ? { contract: "v7" } : {}),
          ...(pagesOnly ? { intakeSkipped: true } : {}),
          baseUrl: normalizeBaseUrl(baseUrl),
          results,
          intake,
        },
        null,
        2,
      ),
    );
  } else {
    if (pagesOnly) console.log("PAGES ONLY — intake probes skipped");
    for (const result of results) {
      console.log(formatResult(result));
    }
    for (const result of intake) {
      console.log(
        [result.ok ? "PASS" : "FAIL", "INTAKE", result.path, result.name, String(result.status), result.detail]
          .filter(Boolean)
          .join(" "),
      );
    }
  }

  if (!ok) {
    process.exitCode = 1;
  }
}

if (process.argv[1]?.endsWith("smoke-buyer-path.ts")) {
  main().catch((error) => {
    console.error(
      error instanceof Error ? error.message : "Buyer path smoke failed.",
    );
    process.exitCode = 1;
  });
}
