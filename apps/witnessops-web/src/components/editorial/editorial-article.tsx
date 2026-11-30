import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { editorialArticles, editorialDate, editorialJsonLd, type EditorialEntry, type EditorialHeroImage, type EditorialPreviewEntry } from '@/lib/research';

export const editorialBodyClass = 'mt-5 text-[1.04rem] leading-8 text-text-secondary';
export const editorialHeadingClass = 'mt-16 text-2xl font-semibold tracking-tight text-text-primary sm:text-3xl';
export const editorialQuoteClass = 'my-10 border-l-2 border-brand-accent pl-5 text-xl font-medium leading-8 text-text-primary sm:text-2xl';

/** Optional local artwork. The frame reserves its crop before image loading. */
export function EditorialHero({ hero, priority = false }: { hero: EditorialHeroImage; priority?: boolean }) {
  if (!hero.src.startsWith('/') || hero.src.startsWith('//') || !Number.isInteger(hero.width) || !Number.isInteger(hero.height) || hero.width <= 0 || hero.height <= 0) {
    throw new Error('Editorial hero requires a local asset and positive intrinsic dimensions.');
  }
  return <div className="mx-auto aspect-video w-full max-w-[1200px] overflow-hidden sm:aspect-[16/5]" data-editorial-hero>
    <Image src={hero.src} alt={hero.alt} width={hero.width} height={hero.height}
      sizes="(max-width: 1248px) calc(100vw - 48px), 1200px" priority={priority}
      className="h-full w-full object-cover" style={{ objectPosition: hero.position ?? '50% 50%' }} />
  </div>;
}

/** The original Civilization reading shell; bodies remain ordinary page content. */
export function EditorialArticle({ entry, children }: { entry: EditorialEntry | EditorialPreviewEntry; children: ReactNode }) {
  const published = 'publishedAt' in entry ? entry : undefined;
  const preview = 'provenanceLine' in entry ? entry : undefined;
  const hero = published?.hero;
  return <main id="main-content" tabIndex={-1} className={hero ? "px-6 pb-16 pt-4 sm:pb-20 sm:pt-6" : "px-6 py-16 sm:py-20"}>
    {published && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(editorialJsonLd(published)).replaceAll('<', '\\u003c') }} />}
    {hero && <div className="mb-8 sm:mb-10"><EditorialHero hero={hero} priority /></div>}
    {preview && <div className="mx-auto mb-6 max-w-[760px] border-b border-surface-border pb-4 text-sm text-text-secondary" data-research-preview-notice>
      <Link href="/research#publications" className="underline underline-offset-4">Back to research</Link>
      <p className="mt-2 font-medium text-brand-accent">Local preview · Owner accepted · Not published</p>
    </div>}
    <article className="mx-auto max-w-[760px]" data-editorial-article>
      <header className="border-b border-surface-border pb-10">
        {published && <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-accent" style={{ fontFamily: 'var(--font-mono)' }}>
          {published.type} · <time dateTime={published.publishedAt}>{editorialDate(published.publishedAt)}</time>
        </p>}
        <h1 className="mt-4 text-4xl font-light leading-[1.04] tracking-tight text-text-primary sm:text-5xl lg:text-6xl" style={{ fontFamily: "var(--font-sans)", fontWeight: 300 }}>{entry.title}</h1>
        <p className="mt-6 text-lg leading-8 text-text-secondary sm:text-xl">{preview ? <strong className="font-semibold">{entry.deck}</strong> : entry.deck}</p>
        {preview ? <p className="mt-6 text-sm font-medium text-text-muted">{preview.provenanceLine}</p> : published?.author ? <p className="mt-6 text-sm text-text-muted">By <span className="font-medium text-text-primary">{published.author.name}</span>, {published.author.role}</p> : <p className="mt-6 text-sm font-medium text-text-primary">WitnessOps</p>}
      </header>
      {children}
      {published && <EditorialNeighbors href={published.href} />}
    </article>
  </main>;
}

function EditorialNeighbors({ href }: { href: string }) {
  const ordered = [...editorialArticles].sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));
  const index = ordered.findIndex((entry) => entry.href === href);
  const next = index >= 0 ? ordered[index + 1] : undefined;
  if (!next) return null;
  return <p className="mt-16 border-t border-surface-border pt-6 text-sm text-text-secondary">Next · <Link href={next.href} className="underline-offset-4 hover:underline">{next.title}</Link></p>;
}
