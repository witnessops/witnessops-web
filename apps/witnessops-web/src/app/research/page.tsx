import type { Metadata } from 'next';
import { agentSuccessPreview, documentTrustNote, editorialArticles, editorialDate, localResearchPreviewEnabled, selectResearchPublications, type EditorialEntry } from '@/lib/research';
import { DEFAULT_OPEN_GRAPH_IMAGES, DEFAULT_TWITTER_IMAGES } from '@/lib/social-metadata';
import styles from './research-home.module.css';

const title = 'WitnessOps Research · Independent Security Laboratory';
const description = 'WitnessOps Research investigates how AI systems acquire authority to act and how their effects can be checked.';

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: '/research' },
  ...(localResearchPreviewEnabled() ? { robots: { index: false, follow: false } } : {}),
  openGraph: { title, description, type: 'website', url: '/research', images: DEFAULT_OPEN_GRAPH_IMAGES },
  twitter: { title, description, card: 'summary_large_image', images: DEFAULT_TWITTER_IMAGES },
};

function PublicationHeading({ entry }: { entry: EditorialEntry }) {
  return <>
    <p className={styles.meta}>
      <span>{entry.type}</span>
      <time dateTime={entry.publishedAt}>{editorialDate(entry.publishedAt, 'short')}</time>
    </p>
    <h3><a href={entry.href}>{entry.title}</a></h3>
  </>;
}

export default function ResearchPage() {
  const publications = selectResearchPublications(editorialArticles, documentTrustNote.href);

  return (
    <main id="main-content" data-research-home tabIndex={-1} className={styles.home}>
      <header className={`${styles.masthead} ${styles.wrap}`}>
        <h1 className={styles.identity}>WitnessOps Research</h1>
        <p className={styles.remit}>We investigate who can authorise an AI system to act and what evidence lets someone else check the outcome.</p>
      </header>

      <section id="investigation" className={`${styles.featured} ${styles.wrap}`} aria-labelledby="featured-title" tabIndex={-1}>
        <p className={styles.meta}>
          <span>Latest publication</span>
          <time dateTime={documentTrustNote.publishedAt}>{editorialDate(documentTrustNote.publishedAt)}</time>
        </p>
        <h2 id="featured-title">{documentTrustNote.title}</h2>
        <p className={styles.summary}>{documentTrustNote.summary}</p>
        <a className={styles.actionMain} href={documentTrustNote.href} aria-label={`Read the note, ${documentTrustNote.title}`}>
          Read the research <span aria-hidden="true">→</span>
        </a>
      </section>

      <section className={`${styles.publications} ${styles.wrap}`} id="publications" aria-labelledby="publications-title" tabIndex={-1}>
        <h2 id="publications-title">Publications</h2>
        {localResearchPreviewEnabled() && <article className={styles.preview} data-local-research-preview>
          <p className={styles.meta}><span>Local preview · Not published</span><span>Research note</span></p>
          <h3><a href={agentSuccessPreview.href}>{agentSuccessPreview.title}</a></h3>
          <p>{agentSuccessPreview.summary}</p>
        </article>}
        <ol className={styles.publicationList}>
          {publications.map(entry => <li key={entry.href}><PublicationHeading entry={entry} /></li>)}
        </ol>
      </section>
    </main>
  );
}
