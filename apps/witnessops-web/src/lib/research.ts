import type { Metadata } from 'next';
import { canonicalUrl } from './public-seo';
import { DEFAULT_OPEN_GRAPH_IMAGES, DEFAULT_TWITTER_IMAGES } from "@/lib/social-metadata";

export type EditorialType = 'Essay' | 'Research note' | 'Evidence reconstruction' | 'Field note';
/** Repository-owned illustrative artwork, not evidence. Dimensions are intrinsic pixels. */
export type EditorialHeroImage = { src: string; alt: string; width: number; height: number; position?: string };
export type EditorialEntry = {
  hero?: EditorialHeroImage;
  slug: string; href: string; type: EditorialType; title: string;
  publishedAt: string; modifiedAt?: string; summary: string; deck: string;
  topic?: string; archiveSummary?: string;
  contentReference: string; featured?: boolean; openGraphSummary?: string;
  author?: { name: string; role: string };
};
export const civilizationArticle: EditorialEntry = {
  slug: 'when-civilization-can-no-longer-understand-itself',
  href: '/articles/when-civilization-can-no-longer-understand-itself',
  type: 'Essay', title: 'When Civilization Can No Longer Understand Itself',
  publishedAt: '2026-09-03', featured: true, topic: 'Operational independence',
  // User-supplied editorial artwork; creator/licence not independently established.
  hero: {
    src: '/images/editorial/when-civilization-can-no-longer-understand-itself.png',
    alt: 'Illustration of a lone person overlooking a futuristic city, a fragmented classical statue, server towers and a networked globe.',
    width: 1916, height: 821, position: '30% 50%',
  },
  summary: 'AI does not need to rebel to become dangerous. The deeper risk begins when humans can still operate civilization but can no longer independently understand, challenge, reconstruct, or recover it.',
  deck: 'AI does not need to rebel against humanity to become dangerous. A quieter loss of control begins when machines become indispensable to systems that humans can operate, but can no longer independently understand, challenge, or rebuild.',
  openGraphSummary: 'The real AI control problem may begin when machine intelligence becomes indispensable to systems humans can operate but can no longer independently challenge.',
  contentReference: 'src/app/(marketing)/articles/when-civilization-can-no-longer-understand-itself/page.tsx',
};
export const exposureSnapshotNote: EditorialEntry = {
  slug: 'reading-a-public-exposure-snapshot', href: '/research/reading-a-public-exposure-snapshot',
  type: 'Research note', title: 'How to read a public exposure snapshot', publishedAt: '2026-09-10',
  topic: 'Evidence interpretation',
  archiveSummary: 'What a completed check tells a reader, how a request differs from a collected response, and where the evidence ends.',
  summary: 'Why a completed check is not a security grade, how request attempts differ from collected responses, and where the evidence stops.',
  deck: 'Introductory note based on existing public WitnessOps product boundaries. No new target was checked for this article.',
  contentReference: 'src/app/research/reading-a-public-exposure-snapshot/page.tsx',
};
export const documentTrustNote: EditorialEntry = {
  slug: 'document-trust-boundary', href: '/research/document-trust-boundary',
  type: 'Research note', title: 'When a document asks an agent to act', publishedAt: '2026-11-28', modifiedAt: '2026-11-30',
  topic: 'Document trust',
  summary: 'Eight offline control checks examine document trust, action scope and independent receiver evidence. A historical research lead remains separate from the new synthetic results.',
  deck: 'An offline WitnessOps control exercise tests a simple question: can reading a document become authority to perform an action?',
  contentReference: 'src/app/research/document-trust-boundary/page.tsx',
};
export const editorialArticles: readonly EditorialEntry[] = [civilizationArticle, exposureSnapshotNote, documentTrustNote];

/** Owner-accepted local preview; excluded from the publication registry and sitemap. */
export type EditorialPreviewEntry = Pick<EditorialEntry, 'slug' | 'href' | 'type' | 'title' | 'summary' | 'deck' | 'contentReference'> & {
  provenanceLine: string;
};
export const agentSuccessPreview: EditorialPreviewEntry = {
  slug: 'agent-said-it-succeeded',
  href: '/research/agent-said-it-succeeded',
  type: 'Research note',
  title: "The Agent Said It Succeeded. It Didn't.",
  deck: "When execution status, required output and verified outcome disagree",
  summary: 'A deterministic offline test distinguishes broker success from a verified task outcome. Twelve behavioral predictions matched; methodology remains partial.',
  provenanceLine: "WitnessOps Research · Research note RES-VM-001 · Editorial candidate v1",
  contentReference: 'src/app/research/agent-said-it-succeeded/page.tsx',
};

export function localResearchPreviewEnabled(): boolean {
  return process.env.NODE_ENV === 'development' && process.env.WITNESSOPS_RESEARCH_PREVIEW === '1';
}

export function selectResearchPublications(entries: readonly EditorialEntry[], investigationHref: string) {
  const ordered = entries
    .filter(entry => entry.href !== investigationHref)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const note = ordered.find(entry => entry.type !== 'Essay');
  const illustrated = ordered.filter(entry => entry.type === 'Essay' && entry.hero);
  const essay = illustrated.find(entry => entry.featured) ?? illustrated.at(0);
  const remaining = ordered.filter(entry => entry.href !== note?.href && entry.href !== essay?.href);
  return { note, essay, remaining };
}

export function editorialDate(value: string, month: 'short' | 'long' = 'long') {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month, year: 'numeric', timeZone: 'UTC' }).format(new Date(value + 'T00:00:00Z'));
}
export function editorialMetadata(entry: EditorialEntry): Metadata {
  const url = canonicalUrl(entry.href);
  return {
    title: entry.title, description: entry.summary, alternates: { canonical: url },
    authors: [{ name: entry.author?.name ?? 'WitnessOps' }],
    openGraph: {
      images: DEFAULT_OPEN_GRAPH_IMAGES, type: 'article', url, title: entry.title, description: entry.openGraphSummary ?? entry.summary,
      publishedTime: `${entry.publishedAt}T00:00:00+02:00`, modifiedTime: `${entry.modifiedAt ?? entry.publishedAt}T00:00:00+02:00`,
      authors: [entry.author?.name ?? 'WitnessOps'] },
    twitter: {
  images: DEFAULT_TWITTER_IMAGES, card: 'summary_large_image', title: entry.title, description: entry.openGraphSummary ?? entry.summary },
  };
}
export function editorialJsonLd(entry: EditorialEntry) {
  return {
    '@context': 'https://schema.org', '@type': 'Article', headline: entry.title,
    description: entry.summary, datePublished: entry.publishedAt,
    dateModified: entry.modifiedAt ?? entry.publishedAt, mainEntityOfPage: canonicalUrl(entry.href),
    author: entry.author
      ? { '@type': 'Person', name: entry.author.name }
      : { '@type': 'Organization', name: 'WitnessOps' },
    publisher: { '@type': 'Organization', name: 'WitnessOps', url: canonicalUrl('/') },
  };
}
