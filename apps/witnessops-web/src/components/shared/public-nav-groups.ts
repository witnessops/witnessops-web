export type PublicNavGroup = {
  id: string;
  label: string;
  description: string;
  links: readonly { label: string; description: string; href: string }[];
};

export const ACADEMY_PUBLIC_HREF = "https://academy.witnessops.com/";

/**
 * The Playbook row points at the home-page Playbook section (`#book-heading`) until the dedicated
 * /books/sovereign-human-playbook page exists on main (witnessops-web #624). Switch these two hrefs then.
 */
export const MOBILE_EDUCATION_LINKS = {
  en: [
    { label: "WitnessOps Academy", href: ACADEMY_PUBLIC_HREF, description: "Explore practical lessons in AI security." },
    { label: "The Playbook", href: "/#book-heading", description: "Explore ideas for working with AI." },
  ],
  pl: [
    { label: "WitnessOps Academy (EN)", href: ACADEMY_PUBLIC_HREF, description: "Poznaj praktyczne lekcje o bezpieczeństwie AI." },
    { label: "The Playbook", href: "/pl#book-heading", description: "Poznaj idee dotyczące pracy z AI." },
  ],
} as const;

/** Controls links to the public entry pages. Each service manages its own admission. */
export const PUBLIC_SERVICE_DISCOVERY_ENABLED = true;

const SERVICE_LINKS = {
  en: [
    { label: "WitnessOps Academy", href: ACADEMY_PUBLIC_HREF, description: "Try a public lesson. Saving work requires an approved pilot place." },
  ],
  pl: [
    { label: "WitnessOps Academy (EN)", href: ACADEMY_PUBLIC_HREF, description: "Wypróbuj publiczną lekcję. Zapisywanie pracy wymaga przyjęcia do pilotażu." },
  ],
} as const;

export function publicServiceLinks(locale: "en" | "pl", enabled: boolean = PUBLIC_SERVICE_DISCOVERY_ENABLED) {
  return enabled ? SERVICE_LINKS[locale] : [];
}

/** Current destinations, grouped for the click-to-expand public navigation. */
export const PUBLIC_NAV_GROUPS: readonly PublicNavGroup[] = [
  {
    id: "review",
    label: "Services",
    description: "Agent engineering and security testing.",
    links: [
      { label: "Service catalogue", href: "/catalog", description: "Architecture, implementation, infrastructure and security testing." },
      { label: "AI Agent Red Teaming", href: "/reviews/agent-action-security-review", description: "What the review covers and delivers." },
      { label: "How it works", href: "/how-it-works", description: "From the first conversation to the findings." },
      { label: "Examples", href: "/review/sample-cases", description: "Published samples and their evidence." },
      { label: "Request a security assessment", href: "/review/request", description: "Tell us about your agent and its action." },
    ],
  },
  {
    id: "explore",
    label: "Explore",
    description: "Lessons, stories, ideas and the people behind them.",
    links: [
      ...publicServiceLinks("en"),
      { label: "The Sovereign Chronicles", href: "/chronicles", description: "Stories from the WitnessOps desk. Read or listen." },
      { label: "Company details", href: "/company", description: "Who we are and how to reach us." },
      { label: "Security", href: "/security", description: "Security practices and disclosure." },
    ],
  },
];

export const PUBLIC_NAV_LINKS = [{ label: "Research", href: "/research" }, { label: "Docs", href: "/docs" }] as const;

/** New Polish group copy retains the existing native-review boundary. */
export const POLISH_NAV_GROUPS: readonly PublicNavGroup[] = [
  {
    id: "review",
    label: "Usługi",
    description: "Wdrożenia agentów i testy bezpieczeństwa.",
    links: [
      { label: "Katalog usług", href: "/pl/catalog", description: "Architektura, wdrożenia, infrastruktura i testy bezpieczeństwa." },
      { label: "Red teaming agentów AI", href: "/pl/reviews/agent-action-security-review", description: "Zakres przeglądu i materiały, które otrzymasz." },
      { label: "Podejście", href: "/pl/why-witnessops", description: "Od pierwszej rozmowy do ustaleń." },
      { label: "Przykłady (EN)", href: "/review/sample-cases", description: "Opublikowane przykłady i materiały do sprawdzenia." },
      { label: "Zapytaj o ocenę bezpieczeństwa", href: "/pl/review/request", description: "Opisz agenta i jego działanie." },
    ],
  },
  {
    id: "explore",
    label: "Odkrywaj",
    description: "Lekcje, historie, artykuły i ludzie stojący za WitnessOps.",
    links: [
      ...publicServiceLinks("pl"),
      { label: "The Sovereign Chronicles (EN)", href: "/chronicles", description: "Historie z biurka WitnessOps. Czytaj lub słuchaj." },
      { label: "Dane firmy", href: "/pl/company", description: "Kim jesteśmy i jak się z nami skontaktować." },
      { label: "Bezpieczeństwo", href: "/pl/security", description: "Zasady bezpieczeństwa i zgłaszanie podatności." },
    ],
  },
];

export const POLISH_NAV_LINKS = [{ label: "Badania (EN)", href: "/research" }, { label: "Dokumentacja", href: "/pl/docs" }] as const;
