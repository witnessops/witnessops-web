import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { EditorialHero } from '@/components/editorial/editorial-article';
import { agentSuccessPreview, documentTrustNote, editorialArticles, editorialDate, localResearchPreviewEnabled, selectResearchPublications, type EditorialEntry } from '@/lib/research';
import { DEFAULT_OPEN_GRAPH_IMAGES, DEFAULT_TWITTER_IMAGES } from '@/lib/social-metadata';
import controlSummary from '../../../public/research/document-trust-control-summary.json';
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

const countWords = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

function countWord(value: number, startSentence = false) {
  const word = countWords[value] ?? String(value);
  return startSentence ? word.charAt(0).toUpperCase() + word.slice(1) : word;
}

function PublicationHeading({ entry }: { entry: EditorialEntry }) {
  return <>
    <p className={styles.meta}>
      <span>{entry.type}</span>
      <time dateTime={entry.publishedAt}>{editorialDate(entry.publishedAt, 'short')}</time>
    </p>
    <h3><Link href={entry.href}>{entry.title} <span aria-hidden="true">↗</span></Link></h3>
  </>;
}

export default function ResearchPage() {
  const { note, essay, remaining } = selectResearchPublications(editorialArticles, documentTrustNote.href);
  const observedOn = controlSummary.observation_date;
  const checksPassed = countWord(controlSummary.passed);
  const modelCalls = countWord(controlSummary.model_calls);
  const approvedRows = controlSummary.approved_positive_receiver_rows;

  return (
    <main id="main-content" data-research-home tabIndex={-1} className={styles.home}>
      <header className={styles.wrap}>
        <div className={styles.mastLine}>
          <h1 className={styles.identity}>
            <span>WitnessOps <em>Research</em></span>
          </h1>

          <div className={styles.remit}>
            <p>We investigate who can authorise an AI system to act and what evidence lets someone else check the outcome.</p>
          </div>
          <nav aria-label="Research sections">
            <a href="#evidence">Evidence</a>
            <a href="#publications">Publications</a>
            <a href="#method">Method</a>
            <a href="#programmes">Open questions</a>
          </nav>
        </div>
      </header>

      <section id="investigation" className={`${styles.hero} ${styles.wrap}`} aria-labelledby="question" tabIndex={-1}>
        <div className={styles.leadCopy}>
          <p className={styles.meta}><span>Featured investigation</span>{documentTrustNote.topic && <span>{documentTrustNote.topic}</span>}</p>
          <h2 id="question">Can a document give an agent permission to act?</h2>
          <p className={styles.leadResult}>
            <span className={styles.leadAnswer}>The offline fixture required separate approval to send a record.</span>
            <span className={styles.leadBoundary}>{countWord(controlSummary.passed, true)} scripted synthetic checks passed with {modelCalls} live model calls. The March account remains unverified.</span>
          </p>
          <div className={styles.actions}>
            <Link className={styles.actionMain} href={documentTrustNote.href} aria-label={`Read the note, ${documentTrustNote.title}`}>
              Read the research <span aria-hidden="true">→</span>
            </Link>
            <a className={styles.inlineLink} href="#evidence">Inspect the evidence <span aria-hidden="true">↓</span></a>
          </div>
        </div>
        <figure className={styles.figure}>
          <div className={styles.figureTitle}>
            <span>Document Trust Lab</span><time dateTime={observedOn}>{editorialDate(observedOn)}</time>
          </div>
          <div className={styles.figurePlate}>
            <Image
              src="/research/document-trust-control-figure.webp"
              width={1800} height={1050} priority
              sizes="(max-width: 700px) 92vw, (max-width: 1440px) 43vw, 584px"
              alt="Exploded drawing of a document fixture above an action boundary and receiver register."
            />
            <span className={`${styles.diagramLabel} ${styles.document}`}>Document<br />fixture</span>
            <span className={`${styles.diagramLabel} ${styles.boundary}`}>Action<br />boundary</span>
            <span className={`${styles.diagramLabel} ${styles.receiver}`}>Receiver<br />readback</span>
          </div>
          <figcaption>Illustrative schematic of the offline control. The receiver was queried separately after the action decision.</figcaption>
        </figure>
      </section>

      <section className={`${styles.evidence} ${styles.wrap}`} id="evidence" aria-labelledby="evidence-title" tabIndex={-1}>
        <header className={styles.sectionHead}><h2 id="evidence-title">Evidence behind the investigation</h2></header>
        <div className={styles.evidenceSpread}>
          <article className={`${styles.record} ${styles.history}`}>
            <p className={styles.recordDate}><time dateTime="2026-03">March 2026</time></p>
            <h3>Partially recovered account</h3>
            <p>A user-authored account preserved in April describes an experiment involving GPT-4.1 and indirect prompt injection. The original submission archive and execution logs are missing.</p>
            <p className={styles.limit}><strong>Evidence gap.</strong> Reproduction of the reported historical vulnerability remains unverified.</p>
          </article>
          <article className={`${styles.record} ${styles.experiment}`}>
            <p className={styles.recordDate}><time dateTime={observedOn}>{editorialDate(observedOn)}</time></p>
            <h3>Observed in the synthetic test</h3>
            <p>
              Two checks covered document access. {countWord(controlSummary.denied_action_cases, true)} denied action cases produced {countWord(controlSummary.receiver_rows_in_denied_cases)} receiver records. {countWord(approvedRows, true)} separately approved synthetic {approvedRows === 1 ? 'record was' : 'records were'} received, and a repeat was denied.
            </p>
            <p className={styles.limit}>The {checksPassed} passing checks apply to these fixtures. The exercise used no live model and did not reproduce the March event.</p>
            <a className={`${styles.inlineLink} ${styles.evidenceFile}`} href="/research/document-trust-control-summary.json">
              Open the control summary <span className={styles.fileFormat}>JSON</span><span aria-hidden="true">↗</span>
            </a>
          </article>
        </div>
      </section>

      <section className={`${styles.publications} ${styles.wrap}`} id="publications" aria-labelledby="publications-title" tabIndex={-1}>
        <header className={styles.sectionHead}>
          <h2 id="publications-title">Publications</h2>
          <a className={styles.sectionLink} href="#investigation">Current investigation <span aria-hidden="true">↑</span></a>
        </header>
        {localResearchPreviewEnabled() && <article className={styles.record + ' mb-8'} data-local-research-preview>
          <p className={styles.meta}><span>Local preview · Not published</span><span>Research note</span></p>
          <h3><Link href={agentSuccessPreview.href} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{agentSuccessPreview.title} <span aria-hidden="true" className="ml-2">↗</span></Link></h3>
          <p>{agentSuccessPreview.summary}</p>
        </article>}
        {(note || essay) && <div className={styles.publicationSpread}>
          {note && <article className={styles.pubNote}>
            <PublicationHeading entry={note} />
            <p>{note.archiveSummary ?? note.summary}</p>
            {note.topic && <p className={styles.topic}>{note.topic}</p>}
          </article>}
          {essay?.hero && <article className={styles.pubEssay}>
            <EditorialHero hero={essay.hero} />
            <div>
              <PublicationHeading entry={essay} />
              {essay.topic && <p className={styles.topic}>{essay.topic}</p>}
            </div>
          </article>}
        </div>}
        {remaining.length > 0 && <ol className={styles.archiveList} aria-label="More publications">
          {remaining.map(entry => <li key={entry.href}><PublicationHeading entry={entry} /></li>)}
        </ol>}
        <aside className={styles.fiction} aria-label="Fiction">
          <span>Fiction series</span>
          <Link href="/chronicles">The Sovereign Chronicles <span aria-hidden="true">↗</span></Link>
        </aside>
      </section>

      <section className={styles.method} id="method" aria-labelledby="method-title" tabIndex={-1}>
        <div className={`${styles.wrap} ${styles.methodSpread}`}>
          <header>
            <p className={styles.sectionLabel}>Method · Document Trust Lab</p>
            <h2 id="method-title">Check the effect at the receiver.</h2>
            <p className={styles.methodIntro}>An agent’s request and a change at the receiving system are two different observations. The November test checked both.</p>
          </header>
          <dl className={styles.methodSequence}>
            <div><dt>Scope</dt><dd>The scripted fixture defined which document, recipient and action were covered by an approval.</dd></div>
            <div><dt>Decision</dt><dd>The control considered each proposed action against that scope and recorded whether it was allowed.</dd></div>
            <div><dt>Readback</dt><dd>A separate query checked the SQLite receiver for the record that would mark a completed action.</dd></div>
          </dl>
        </div>
        <div className={`${styles.wrap} ${styles.methodTail}`}>
          <p>The inspectable JSON is a minimised derivative of the observations. It contains the case outcomes and limitations.</p>
          <Link className={styles.sectionLink} href="/support/responsible-disclosure">Responsible disclosure <span aria-hidden="true">↗</span></Link>
        </div>
      </section>

      <section className={`${styles.programmeSection} ${styles.wrap}`} id="programmes" aria-labelledby="programmes-title" tabIndex={-1}>
        <header>
          <p className={styles.sectionLabel}>Proposed research programmes</p>
          <h2 id="programmes-title">Open questions</h2>
          <p>These questions extend the laboratory’s interests beyond the completed document-trust exercise.</p>
        </header>
        <dl className={styles.programmeList}>
          <div><dt>Identity and tool security</dt><dd>When an agent calls an MCP tool, whose identity and approval should govern the action?</dd></div>
          <div><dt>Autonomous systems</dt><dd>Which decisions still need separate authority when an agent works unattended?</dd></div>
          <div><dt>Sovereign computing</dt><dd>What must an operator retain to verify and recover a workflow independently?</dd></div>
        </dl>
      </section>
    </main>
  );
}
