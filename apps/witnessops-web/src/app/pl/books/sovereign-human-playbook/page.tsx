import type { Metadata } from "next";
import { PlaybookPage } from "@/components/marketing/playbook-page";
import { languageAlternates } from "@/lib/public-seo";

const pair = { en: "/books/sovereign-human-playbook", pl: "/pl/books/sovereign-human-playbook" };
export const metadata: Metadata = {
  title: "Sovereign Human Playbook",
  description: "Dowiedz się, jak określać zakres i opisywać wyniki testów bezpieczeństwa. Bezpłatny Playbook po angielsku.",
  alternates: languageAlternates(pair.pl, pair),
};
export default function Page() { return <PlaybookPage polish />; }
