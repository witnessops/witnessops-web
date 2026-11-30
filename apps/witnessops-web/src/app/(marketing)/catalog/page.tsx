import type { Metadata } from "next";

import { ServiceCatalogue } from "@/components/marketing/service-catalogue";
import { languageAlternates } from "@/lib/public-seo";

export const metadata: Metadata = {
  title: "AI Agent Services | Engineering and Security Testing",
  description:
    "AI agent architecture reviews, implementation sprints and infrastructure, alongside AI Agent Red Teaming. See the scope, timing and prices.",
  alternates: languageAlternates("/catalog", {
    en: "/catalog",
    pl: "/pl/catalog",
  }),
};

export default function CatalogIndexPage() {
  return (
    <>
      {/* Claim-boundary: non-secret fit check + no compliance certification */}
      <ServiceCatalogue locale="en" />
    </>
  );
}
