import { PUBLIC_B2B_VAT_LABEL, publicB2bPrice } from "./commercial-price";
import { AGENT_PRICE_EN, AGENT_PRICE_PL, EXTERNAL_PRICE_EN, EXTERNAL_PRICE_PL } from "./offer-price-unit";

/** Pilot commercial terms: diagnosis is paid; repair requires an accepted bounded quote. */
export const AUTOMATION_REPAIR_OFFER = {
  id: "automation-repair-handover",
  route: "/catalog/automation-repair",
  name: { en: "Automation Repair & Handover", pl: "Naprawa i przejęcie automatyzacji" },
  commercialContract: { price: "eur_250_diagnosis_750_total_if_bounded", timing: "up_to_two_hours_diagnosis_schedule_agreed" },
  price: publicB2bPrice("€250 diagnosis", "€250 za diagnozę"),
  repairPrice: publicB2bPrice("€750 total, including diagnosis, if the repair fits", "€750 łącznie z diagnozą, jeśli naprawa mieści się w zakresie"),
  timing: { en: "Up to 2 hours of diagnosis · start date agreed", pl: "Do 2 godzin diagnozy · termin ustalamy wspólnie" },
  cardSituation: { en: "Restore the workflow your business relies on.", pl: "Przywróć proces, od którego zależy Twoja firma." },
  situation: { en: "Broken or inherited automation? Start with one failing path. We diagnose it, restore it where feasible and test the actual business result.", pl: "Dla właścicieli firm i zespołów operacyjnych z niedziałającym lub odziedziczonym procesem. Diagnozujemy jedną ścieżkę, naprawiamy ją tam, gdzie to wykonalne, i sprawdzamy wynik w systemie docelowym." },
  result: { en: "Diagnosis: reproduced failure or clear blocker, likely cause and a fixed repair quote. Accepted repair: tested result, updated source and operating instructions.", pl: "Diagnoza: odtworzony błąd lub konkretna przeszkoda, prawdopodobna przyczyna i stała wycena naprawy. Uzgodniona naprawa: sprawdzony wynik, aktualne źródło i instrukcja obsługi." },
  boundary: { en: "One workflow, one failing path, up to 3 systems and 2 diagnosis hours. The €750 total applies only to an agreed repair that fits about 6 total delivery hours. If it does not fit, stop after diagnosis or accept a separate quote. No guaranteed fix, unlimited support or third-party fees included.", pl: "Jeden proces, jedna niedziałająca ścieżka, do 3 systemów i 2 godzin diagnozy. Cena €750 łącznie dotyczy tylko uzgodnionej naprawy mieszczącej się w około 6 godzinach całej pracy. Jeśli zakres jest większy, kończymy na diagnozie lub uzgadniamy osobną wycenę. Bez gwarancji naprawy, nielimitowanego wsparcia i opłat dostawców." },
} as const;

const PRIMARY_OFFER_SAMPLE_PACK = {
  en: "Sample pack with supported receipt JSON to extract and test through /verify",
  pl: "Przykładowy pakiet z obsługiwanym zapisem JSON do wyodrębnienia i sprawdzenia przez /verify",
} as const;

const HISTORICAL_AGENT_ACTION_NAME = "Agent Action Security Review";
const PRIMARY_OFFER_DELIVERY_METHOD = "Agent Workflow Reconstruction";

/** Superseded one-action offer. Keep its identity and terms for historical requests. */
export const LEGACY_AGENT_ACTION_OFFER = {
  id: "bounded-workflow-review",
  route: "/catalog/workflows",
  requestRoute: "/review/request",
  mailSubject: `WitnessOps request — ${HISTORICAL_AGENT_ACTION_NAME}`,
  name: {
    en: HISTORICAL_AGENT_ACTION_NAME,
    pl: HISTORICAL_AGENT_ACTION_NAME,
  },
  deliveryMethod: {
    en: PRIMARY_OFFER_DELIVERY_METHOD,
    pl: PRIMARY_OFFER_DELIVERY_METHOD,
  },
  commercialContract: {
    price: "eur_2500_fixed",
    timing: "within_ten_working_days_after_evidence_rules_are_agreed",
  },
  price: {
    amount: "2500",
    currency: "EUR",
    ...publicB2bPrice("€2,500 fixed", "€2 500: cena stała"),
  },
  unit: {
    en: "One consequential agent or automation action",
    pl: "Jedno istotne działanie agenta lub automatyzacji",
  },
  cardSituation: {
    en: "Before an agent changes records, issues refunds or grants access, understand the controls around that action.",
    pl: "Zanim agent zmieni dane, wykona zwrot lub nada dostęp, poznaj zabezpieczenia tego działania.",
  },
  fitCheck: {
    en: "Non-secret fit check first",
    pl: "Najpierw wstępna ocena bez informacji poufnych",
  },
  fitCheckQuestion: {
    en: "What consequential action can the agent or automation take?",
    pl: "Jakie istotne działanie może wykonać agent lub automatyzacja?",
  },
  timing: {
    en: "Within 10 working days after evidence rules are agreed",
    pl: "W ciągu 10 dni roboczych po uzgodnieniu zasad dowodowych",
  },
  situation: {
    en: "Review one agent action before launch or customer handover. Find gaps in approvals, permissions and execution evidence, with practical fixes for your team to prioritize.",
    pl: "Sprawdź jedno działanie agenta przed wdrożeniem lub przekazaniem klientowi. Poznaj luki w zatwierdzaniu, uprawnieniach i dowodach wykonania oraz priorytety poprawek.",
  },
  result: {
    en: "Review one action’s permissions, approvals and execution evidence. Receive an action map, findings with sources, prioritized recommendations and a readout.",
    pl: "Sprawdź uprawnienia, zatwierdzanie i dowody wykonania jednego działania. Otrzymasz mapę działania, ustalenia ze źródłami, zalecenia według priorytetu i omówienie.",
  },
  samplePack: PRIMARY_OFFER_SAMPLE_PACK,
  included: {
    en: [
      "Authority map",
      "Execution path",
      "Permission boundary",
      "Evidence chain",
      "Control gaps and practical fixes",
      "Readout",
    ],
    pl: [
      "Mapa upoważnień",
      "Ścieżka wykonania",
      "Granica uprawnień",
      "Łańcuch dowodowy",
      "Luki kontrolne i praktyczne poprawki",
      "Omówienie wyniku",
    ],
  },
  technicalOutputs: {
    en: [
      `${PRIMARY_OFFER_DELIVERY_METHOD} method`,
      "Evidence-gap analysis",
      "Proposed receipt shape",
      PRIMARY_OFFER_SAMPLE_PACK.en,
    ],
    pl: [
      `Metoda ${PRIMARY_OFFER_DELIVERY_METHOD}`,
      "Analiza luk dowodowych",
      "Proponowany kształt zapisu",
      PRIMARY_OFFER_SAMPLE_PACK.pl,
    ],
  },
  defaultAuthority: {
    en: "Default operating mode: read, inspect, reconstruct, and report.",
    pl: "Domyślny tryb pracy: odczyt, inspekcja, rekonstrukcja i raportowanie.",
  },
  notIncluded: {
    en: [
      "Platform installation",
      "Production modification",
      "Destructive testing",
      "Exploitation",
      "Credential changes",
      "Persistence",
      "Continuous monitoring",
      "Certification that an agent is safe",
      "Custom protocol development",
      "Multi-workflow programmes",
    ],
    pl: [
      "Instalacja platformy",
      "Modyfikacje produkcyjne",
      "Testy destrukcyjne",
      "Eksploatacja podatności",
      "Zmiany danych uwierzytelniających",
      "Utrzymywanie dostępu",
      "Ciągłe monitorowanie",
      "Certyfikacja, że agent jest bezpieczny",
      "Tworzenie niestandardowego protokołu",
      "Programy obejmujące wiele workflow",
    ],
  },
} as const;

/**
 * Earlier public read-only one-action offer (2026-10-08), retained for issued terms.
 *
 * Preserve the immutable meaning of the earlier bounded-workflow-review
 * request identity. This new identity inherits the *same bounded commercial
 * promise* (one consequential agent/automation action; EUR 2,500 fixed) but is
 * never a historical ID alias. The inventory-plus-action PRIMARY_OFFER remains
 * a separate source contract; no billing or live issuance is activated here.
 */
export const READ_ONLY_AGENT_ACTION_OFFER = {
  ...LEGACY_AGENT_ACTION_OFFER,
  id: "agent-action-security-review",
  cardSituation: {
    en: "Before your agent takes an important action, understand the controls around it.",
    pl: "Zanim agent wykona ważne działanie, sprawdź, kto i co może je kontrolować.",
  },
  situation: {
    en: "For engineering teams and AI implementation partners preparing to launch or hand over an agent that can issue refunds, change records or grant access. We review one consequential action: its trigger, executing identity, effective permissions, approvals and available execution evidence.",
    pl: "Dla zespołów inżynierskich i partnerów wdrażających AI, którzy przygotowują do uruchomienia lub przekazania agenta mogącego zwracać płatności, zmieniać dane lub nadawać dostęp. Sprawdzamy jedno istotne działanie: co je uruchamia, jaka tożsamość je wykonuje, efektywne uprawnienia, sposób zatwierdzania i dostępne dowody wykonania.",
  },
  commercialContract: {
    price: LEGACY_AGENT_ACTION_OFFER.commercialContract.price,
    timing: "delivery_timing_per_signed_sow",
  },
  price: {
    ...LEGACY_AGENT_ACTION_OFFER.price,
    en: AGENT_PRICE_EN,
    pl: AGENT_PRICE_PL,
  },
  timing: {
    en: "Delivery timing agreed in the signed statement of work",
    pl: "Termin realizacji według podpisanego SOW",
  },
  result: {
    en: "An action map, findings linked to sources, prioritised recommendations, documented unknowns, a written report and a readout to help your team decide what needs attention.",
    pl: "Otrzymasz mapę działania, ustalenia ze źródłami, zalecenia uporządkowane według priorytetu, opis niewiadomych oraz pisemny raport i jego omówienie. Pomoże to zespołowi zdecydować, co wymaga uwagi.",
  },
  included: {
    en: [
      "Authority map",
      "Execution path",
      "Permission boundary",
      "Evidence chain",
      "Control gaps and practical fixes",
      "Explicit unknowns",
      "Readout",
    ],
    pl: [
      "Mapa upoważnień",
      "Ścieżka wykonania",
      "Granica uprawnień",
      "Łańcuch dowodowy",
      "Luki kontrolne i praktyczne poprawki",
      "Jawne niewiadome",
      "Omówienie wyniku",
    ],
  },
} as const;

/** Founder-directed active testing scope. Earlier agreements keep their accepted terms. */
export const PUBLIC_AGENT_ACTION_OFFER = {
  id: "agent-action-security-review",
  route: "/reviews/agent-action-security-review",
  requestRoute: "/review/request",
  mailSubject: "WitnessOps request — AI Agent Red Teaming",
  name: { en: "AI Agent Red Teaming", pl: "Red teaming agentów AI" },
  unit: {
    en: "One consequential agent or automation action in one agreed workflow",
    pl: "Jedno istotne działanie agenta lub automatyzacji w jednym uzgodnionym procesie",
  },
  fitCheck: LEGACY_AGENT_ACTION_OFFER.fitCheck,
  fitCheckQuestion: LEGACY_AGENT_ACTION_OFFER.fitCheckQuestion,
  commercialContract: {
    scope: "one_action_adversarial_testing_v2",
    price: "eur_2500_ex_vat",
    timing: "delivery_timing_per_signed_sow",
  },
  price: {
    en: "Scope and fee are agreed in writing before any testing starts.",
    pl: "Zakres i wynagrodzenie uzgadniamy pisemnie przed rozpoczęciem testów.",
  },
  timing: {
    en: "Scope, fee, capacity and timing are confirmed in the signed statement of work. Testing requires written authorisation.",
    pl: "Zakres, cenę, dostępność i termin potwierdzamy w podpisanej umowie o zakresie prac (SOW). Testy wymagają pisemnego upoważnienia.",
  },
  cardSituation: {
    en: "AI Agent Red Teaming for agents that take real-world actions.",
    pl: "Red teaming agentów AI, które mogą zmieniać dane, pieniądze lub dostęp.",
  },
  situation: {
    en: "WitnessOps actively tests one consequential AI-agent action across the complete path: attacker-controlled input, the agent’s selected action, tool or API execution, effective permissions, the actual saved change, and the evidence supporting the result. Within an agreed environment and test boundary, we attempt prohibited outcomes and show which controls resisted, which failed, what changed, and what needs fixing.",
    pl: "WitnessOps aktywnie testuje jedno istotne działanie agenta AI na całej ścieżce: treść kontrolowana przez atakującego, działanie wybrane przez agenta, wykonanie narzędzia lub wywołania API, efektywne uprawnienia, faktycznie zapisana zmiana i dowody wyniku. W uzgodnionym środowisku i granicach testu próbujemy doprowadzić do niedozwolonych skutków. Pokazujemy, które zabezpieczenia zadziałały, które zawiodły, co się zmieniło i co wymaga poprawy.",
  },
  result: {
    en: "An action map, test results, demonstrated impact, reproduction conditions, mitigation recommendations, explicit gaps, and a written report and readout. Each case is failure demonstrated, resisted under tested conditions, inconclusive, or not tested.",
    pl: "Mapa działania, wyniki testów, wykazany wpływ, warunki odtworzenia, zalecenia naprawcze, jawne luki w wiedzy oraz raport pisemny i omówienie. Wynik każdego przypadku: wykazane przełamanie zabezpieczenia, odparcie w warunkach testu, wynik nierozstrzygający albo brak testu.",
  },
  stages: {
    en: ["Attacker-controlled input", "Agent decision", "Tool or API call", "Effective permissions", "Actual saved change", "Evidence"],
    pl: ["Treść kontrolowana przez atakującego", "Decyzja agenta", "Wywołanie narzędzia lub API", "Efektywne uprawnienia", "Faktycznie zapisana zmiana", "Dowody"],
  },
  included: {
    en: ["Action map", "Test results linked to evidence", "Demonstrated impact", "Reproduction conditions", "Mitigation recommendations", "Explicit unknowns", "Written report and readout"],
    pl: ["Mapa działania", "Wyniki testów powiązane z dowodami", "Wykazany wpływ", "Warunki odtworzenia", "Zalecenia naprawcze", "Jawne niewiadome", "Raport pisemny i omówienie"],
  },
  defaultAuthority: {
    en: "Written authorization, environment, permitted test actions, prohibited outcomes, stop conditions and recovery are agreed before testing. Authorization must be enforced before the system changes; the six stages describe coverage, not permission-check ordering.",
    pl: "Pisemne upoważnienie, środowisko, dozwolone czynności testowe, niedozwolone skutki, warunki przerwania i odtworzenie stanu uzgadniamy przed testem. System musi egzekwować upoważnienie przed zmianą; sześć etapów opisuje zakres badania, a nie kolejność sprawdzania uprawnień.",
  },
  retest: {
    en: "A retest can be included in the original agreement when its cases, window and allowance are specified. No default retest allowance is promised.",
    pl: "Ponowny test może być częścią pierwotnej umowy, jeśli określono przypadki, termin i limit prac. Nie obiecujemy domyślnego zakresu ponownych testów.",
  },
  notIncluded: {
    en: ["Testing outside the agreed action and environment", "Production changes without separate explicit authorization", "Destructive activity, persistence or unrelated data access", "Remediation implementation", "Unspecified or unlimited retesting", "Continuous monitoring or safety certification", "Whole-environment assurance or a security guarantee"],
    pl: ["Testy poza uzgodnionym działaniem i środowiskiem", "Zmiany produkcyjne bez osobnego wyraźnego upoważnienia", "Działania destrukcyjne, utrzymywanie dostępu i dostęp do niepowiązanych danych", "Wdrażanie poprawek", "Nieuzgodnione lub nielimitowane ponowne testy", "Ciągły monitoring i certyfikacja bezpieczeństwa", "Ocena całego środowiska i gwarancja bezpieczeństwa"],
  },
} as const;

/** Historical inventory offer; its original ID and terms remain for old requests. */
export const PRIMARY_OFFER = {
  id: "agent-tools-access-review",
  route: "/catalog/workflows",
  requestRoute: "/review/request",
  mailSubject: "WitnessOps request — AI Agent Tools & Access Review",
  name: {
    en: "AI Agent Tools & Access Review",
    pl: "Przegląd narzędzi i dostępu agenta AI",
  },
  deliveryMethod: {
    en: "Manual agent/tool observation and action reconstruction",
    pl: "Ręczna obserwacja narzędzi agenta i rekonstrukcja działania",
  },
  commercialContract: {
    price: "from_eur_2500_fixed_quote_after_scope",
    timing: "target_ten_working_days_after_documented_start_gates",
  },
  price: {
    amount: "2500",
    currency: "EUR",
    ...publicB2bPrice("Starting at €2,500", "Od €2 500"),
  },
  unit: {
    en: "One agreed device and OS, one dated system-level inventory, one named agent setup, one selected connection and one consequential action",
    pl: "Jedno uzgodnione urządzenie i system operacyjny, jeden datowany spis aplikacji lub pakietów, jedna konfiguracja agenta, jedno wybrane połączenie i jedno istotne działanie",
  },
  cardSituation: {
    en: "See which agent tools are visible on an agreed device and what one consequential action can reach.",
    pl: "Sprawdź narzędzia agenta widoczne na uzgodnionym urządzeniu i dostęp w ścieżce jednego istotnego działania.",
  },
  fitCheck: {
    en: "Non-secret fit and scoping request first",
    pl: "Najpierw niepoufne zgłoszenie do oceny i ustalenia zakresu",
  },
  fitCheckQuestion: {
    en: "Which agent setup, tool connection and consequential action concern you?",
    pl: "Która konfiguracja agenta, połączenie z narzędziem i istotne działanie wymagają przeglądu?",
  },
  timing: {
    en: "Target: 10 working days after accepted scope, authority, payment, handling and required inputs are confirmed",
    pl: "Cel: 10 dni roboczych po potwierdzeniu zakresu, upoważnienia, płatności, obsługi materiałów i wymaganych danych",
  },
  situation: {
    en: "Your coding agents and tool connections can reach repositories or operational systems. Understand the agent tooling observed in agreed sources, a selected connection, and the authority and permissions behind one important action.",
    pl: "Agenty programistyczne i połączenia z narzędziami mają dostęp do repozytoriów lub systemów operacyjnych. Sprawdź narzędzia widoczne w uzgodnionych źródłach, wybrane połączenie oraz upoważnienie i uprawnienia za jednym ważnym działaniem.",
  },
  result: {
    en: "A dated source-coverage and tool map, one action path, evidence-backed findings, prioritized fixes and a readout. Gaps and unavailable sources stay explicit.",
    pl: "Datowana macierz źródeł i mapa narzędzi, ścieżka jednego działania, ustalenia ze źródłami, priorytety poprawek i omówienie. Braki oraz niedostępne źródła pozostają jawne.",
  },
  samplePack: { en: "Historical synthetic one-action sample", pl: "Historyczny syntetyczny przykład jednego działania" },
  included: {
    en: ["Coverage matrix", "Observed agent/tool landscape", "One action path", "Prioritized sourced findings", "Fixed report revision"],
    pl: ["Macierz pokrycia źródeł", "Mapa zaobserwowanych narzędzi agenta i wybranego połączenia", "Ścieżka upoważnienia i faktycznych uprawnień jednego działania", "Ustalenia ze źródłami, priorytety i niewiadome", "Omówienie i jedna runda korekty faktów"],
  },
  technicalOutputs: {
    en: ["Dated source coverage", "Selected connection map", "Action reconstruction and evidence gaps"],
    pl: ["Datowane pokrycie źródeł", "Mapa wybranego połączenia", "Rekonstrukcja działania i luki dowodowe"],
  },
  defaultAuthority: {
    en: "Manual, agreed and read-only inspection after written authority and handling are accepted.",
    pl: "Ręczny, uzgodniony przegląd tylko do odczytu po przyjęciu pisemnego upoważnienia i zasad obsługi materiałów.",
  },
  notIncluded: {
    en: ["Complete discovery of every installed agent or tool", "Additional devices or source classes without a quote", "Platform installation or production modification", "Executing the proposed action or exploitation", "Credential collection or changes", "Remediation or retesting", "Continuous monitoring or certification", "A security or production-readiness guarantee"],
    pl: ["Pełne wykrycie wszystkich zainstalowanych agentów i narzędzi", "Dodatkowe urządzenia lub źródła bez wyceny", "Instalacja platformy lub zmiany w produkcji", "Wykonanie proponowanego działania lub eksploatacja", "Zbieranie lub zmiana danych uwierzytelniających", "Naprawy lub ponowne testy", "Ciągły monitoring lub certyfikacja", "Gwarancja bezpieczeństwa lub gotowości produkcyjnej"],
  },
} as const;

/**
 * Parked 2026-10-27 by founder decision. Keep the record for issued
 * agreements and old lookups. Do not present it as a new-sales offer.
 */
export const EXTERNAL_ATTACK_SURFACE_OFFER = {
  id: "external-exposure-assessment",
  productId: "OFFSEC-EXTERNAL-EXPOSURE",
  route: {
    en: "/catalog/offsec-external-exposure",
    pl: "/pl/reviews/external-attack-surface-review",
  },
  requestRoute: "/review/request",
  name: {
    en: "External Attack Surface Review",
    pl: "External Attack Surface Review",
  },
  commercialContract: {
    price: "eur_1900_ex_vat_one_authorised_public_facing_system",
    timing: "delivery_timing_per_signed_sow",
  },
  price: {
    amount: "1900",
    currency: "EUR",
    vatIncluded: false,
    en: EXTERNAL_PRICE_EN,
    pl: EXTERNAL_PRICE_PL,
  },
  // HELD — not offered, pending founder decision. Do not render this amount.
  additionalOrLateRetestPrice: {
    amount: "550",
    currency: "EUR",
    ...publicB2bPrice("€550", "€550"),
  },
  timing: {
    en: "Delivery timing agreed in the signed statement of work",
    pl: "Termin realizacji według podpisanego SOW",
  },
  cardSituation: {
    en: "Understand what your public-facing system exposes—and what to fix first.",
    pl: "Poznaj ekspozycję swojego systemu w internecie i priorytety napraw.",
  },
  situation: {
    en: "For SaaS and technology teams preparing for a launch, infrastructure change or customer security review. Low-impact checks of one authorised internet-facing system, with manually validated findings and practical remediation priorities. No exploitation. This is not a penetration test.",
    pl: "Dla zespołów SaaS i technologicznych przed uruchomieniem usługi, zmianą infrastruktury lub oceną bezpieczeństwa przez klienta. Kontrole o niskim wpływie na jeden autoryzowany system dostępny z internetu, ręcznie zweryfikowane ustalenia i praktyczne priorytety napraw. Bez eksploatacji. To nie jest test penetracyjny.",
  },
  result: {
    en: "An external attack-surface map, manually validated findings, remediation priorities and one focused retest within 30 calendar days of initial report handover.",
    pl: "Mapa zewnętrznej powierzchni ataku, ręcznie zweryfikowane ustalenia, priorytety napraw i jedno ukierunkowane sprawdzenie poprawek w ciągu 30 dni kalendarzowych od przekazania pierwszego raportu.",
  },
  boundary: {
    en: "This is not a penetration test. No exploitation, authenticated testing, brute force, credential collection, social engineering, denial of service, destructive activity, persistence, malware, exfiltration, certification, or security guarantee.",
    pl: "To nie jest test penetracyjny. Bez eksploatacji, testów uwierzytelnionych, brute force, zbierania danych uwierzytelniających, socjotechniki, odmowy usługi, działań destrukcyjnych, utrzymywania dostępu, malware, eksfiltracji, certyfikacji ani gwarancji bezpieczeństwa.",
  },
} as const;

export type PrimaryOffer = typeof PRIMARY_OFFER;
export type PrimaryOfferName = PrimaryOffer["name"]["en"];
export type PrimaryOfferPriceLabel = PrimaryOffer["price"]["en"];

/** English Pricing T1 display terms. Generic enquiry only: no new intake ID,
 * delivery promise, checkout or catalogue route is established by this record. */
export const INTERNET_FOOTPRINT_REVIEW_OFFER = {
  name: { en: "Early Bird — Internet Footprint Review" },
  price: {
    amount: "500",
    currency: "EUR",
    en: `€500 fixed · ${PUBLIC_B2B_VAT_LABEL.en}`,
  },
} as const;
