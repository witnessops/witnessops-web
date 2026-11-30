import type { Metadata } from "next";

import { ServiceCatalogue } from "@/components/marketing/service-catalogue";
import { languageAlternates } from "@/lib/public-seo";

export const metadata: Metadata = {
  title: "Usługi dla agentów AI | Wdrożenia i testy bezpieczeństwa",
  description:
    "Przeglądy architektury agentów AI, sprinty wdrożeniowe, infrastruktura i red teaming. Poznaj zakres, terminy i ceny usług.",
  alternates: languageAlternates("/pl/catalog", {
    en: "/catalog",
    pl: "/pl/catalog",
  }),
};

export default function PolishCatalogPage() {
  return <ServiceCatalogue locale="pl" />;
}
