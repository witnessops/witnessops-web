import type { Metadata } from "next";
import { PlaybookPage } from "@/components/marketing/playbook-page";
import { languageAlternates } from "@/lib/public-seo";

const pair = { en: "/books/sovereign-human-playbook", pl: "/pl/books/sovereign-human-playbook" };
export const metadata: Metadata = {
  title: "Sovereign Human Playbook",
  description: "Learn how bounded security tests are scoped and reported in the free Sovereign Human Playbook.",
  alternates: languageAlternates(pair.en, pair),
};
export default function Page() { return <PlaybookPage />; }
