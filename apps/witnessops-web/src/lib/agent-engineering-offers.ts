import type { BuyerLocale } from "@/lib/buyer-services";
import { productContactSubject, publicContactMailto } from "@/lib/public-contact";

/**
 * Founder-approved catalogue scope, 30 November 2026.
 * See docs/commercial/20-agent-engineering-service-portfolio.md.
 * These IDs are page anchors, not review-intake or billing identifiers.
 * Approved English offer names are intentionally retained in both locales.
 */
export const AGENT_ENGINEERING_OFFERS = [
  {
    id: "ai-agent-architecture-review",
    name: "AI Agent Architecture Review",
    description: {
      en: "Assess an existing agent or planned automation. Deliver architecture, security boundaries and an implementation roadmap.",
      pl: "Ocena istniejącego agenta lub planowanej automatyzacji. Otrzymasz architekturę, granice bezpieczeństwa i plan wdrożenia.",
    },
    timing: { en: "1–2 working days", pl: "1–2 dni robocze" },
    price: "€750",
  },
  {
    id: "ai-agent-implementation-sprint",
    name: "AI Agent Implementation Sprint",
    description: {
      en: "Build one working business automation with integrations, approval controls, execution evidence and documentation.",
      pl: "Budowa jednej działającej automatyzacji biznesowej z integracjami, kontrolą zatwierdzeń, dowodami wykonania i dokumentacją.",
    },
    timing: {
      en: "5 working days · proposed scope",
      pl: "5 dni roboczych · proponowany zakres",
    },
    price: "€1,500",
  },
  {
    id: "ai-agent-infrastructure",
    name: "AI Agent Infrastructure",
    description: {
      en: "Implement bounded agent execution infrastructure, MCP integrations, identity, permissions and operational monitoring.",
      pl: "Wdrożenie infrastruktury wykonawczej agentów z określonymi granicami działania, integracji MCP, tożsamości, uprawnień i monitoringu operacyjnego.",
    },
    timing: { en: "Individually scoped", pl: "Zakres ustalany indywidualnie" },
    price: "€5,000+",
  },
] as const satisfies readonly {
  id: string;
  name: string;
  description: Record<BuyerLocale, string>;
  timing: Record<BuyerLocale, string>;
  price: string;
}[];

export type AgentEngineeringOffer = (typeof AGENT_ENGINEERING_OFFERS)[number];

/** Opens a customer-authored enquiry; it does not submit the security-review form. */
export function engineeringEnquiryHref(offer: AgentEngineeringOffer): string {
  return publicContactMailto(productContactSubject(offer.name));
}
