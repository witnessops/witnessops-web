import type { Metadata } from 'next';
import Link from 'next/link';
import { EditorialHero } from '@/components/editorial/editorial-article';
import { documentTrustNote, editorialArticles, editorialDate } from '@/lib/research';
import controlSummary from '../../../public/research/document-trust-control-summary.json';

export const metadata: Metadata = {
  title: 'Research & articles',
  description: 'WitnessOps research notes, controlled experiments, evidence reconstructions and essays about AI agent security and verification.',
  alternates: { canonical: '/research' },
};

const lead = documentTrustNote;
const ordered = [...editorialArticles].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
const research = ordered.filter(entry => entry !== lead && entry.type !== 'Essay');
const essays = ordered.filter(entry => entry.type === 'Essay');
const questions = [
  ['AI agent security', 'What can an agent do, and where is its authority enforced?'],
  ['Document trust', 'Can untrusted content influence a consequential action?'],
  ['MCP security', 'Which permissions and approvals belong at the tool boundary?'],
  ['Evidence & verification', 'What observations establish that an action occurred?'],
] as const;
const metrics = [
  [`${controlSummary.passed}/${controlSummary.total}`, 'Scripted checks passed'],
  [controlSummary.receiver_rows_in_denied_cases, 'Rows received in denied cases'],
  [controlSummary.approved_positive_receiver_rows, 'Approved synthetic record'],
] as const;

const eyebrow = 'font-mono text-xs uppercase tracking-widest text-brand-accent';

export default function ResearchPage() {
  return <main id="main-content" className="mx-auto max-w-6xl px-6 py-12 sm:py-16">
    <header className="max-w-4xl pb-10">
      <p className={eyebrow}>WitnessOps Research</p>
      <h1 className="mt-4 max-w-3xl text-4xl font-light leading-tight tracking-tight text-text-primary sm:text-5xl lg:text-6xl">Investigating the boundaries of AI systems.</h1>
      <p className="mt-5 max-w-2xl text-base leading-7 text-text-secondary sm:text-lg">Controlled experiments, technical notes and evidence reconstructions. What was observed, what the evidence establishes, and where the result stops.</p>
    </header>

    <section aria-label="Latest research" className="border border-surface-border bg-surface-card p-5 sm:p-8">
      <p className={eyebrow}>Latest research · {lead.type} · <time dateTime={lead.publishedAt}>{editorialDate(lead.publishedAt)}</time></p>
      <div className="mt-5 grid gap-7 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-center">
        <div>
          <h2 className="text-3xl font-semibold leading-tight tracking-tight text-text-primary sm:text-4xl">
            <Link href={lead.href} className="underline-offset-4 hover:text-brand-accent hover:underline">{lead.title}<span aria-hidden="true" className="ml-2 text-brand-accent">→</span></Link>
          </h2>
          <p className="mt-4 max-w-xl leading-7 text-text-secondary">{lead.deck}</p>
          <p className="mt-4 text-sm leading-6 text-text-muted">Offline synthetic experiment. No live model or production security evaluation.</p>
        </div>
        <div className="border-y border-surface-border py-4 lg:border-y-0 lg:border-l lg:pl-7">
          <dl className="grid grid-cols-3 gap-3 sm:gap-5" aria-label="Observed control results">
            {metrics.map(([value, label]) => <div key={label} className="flex min-w-0 flex-col gap-2">
              <dt className="order-2 text-xs leading-5 text-text-secondary">{label}</dt>
              <dd className="order-1 font-mono tabular-nums text-brand-accent"><span style={{ fontSize: 'var(--type-h2-size)', lineHeight: 'var(--type-h2-lh)', fontWeight: 500 }}>{value}</span></dd>
            </div>)}
          </dl>
          <Link href="/research/document-trust-control-summary.json" className="mt-5 inline-flex min-h-11 items-center text-sm text-brand-accent underline underline-offset-4">Control summary (JSON)</Link>
        </div>
      </div>
    </section>

    <section aria-labelledby="questions-heading" className="mt-12 border-b border-surface-border pb-10">
      <h2 id="questions-heading" className="text-2xl font-semibold text-text-primary">Questions we investigate</h2>
      <div className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
        {questions.map(([title, question]) => <div key={title} className="border-t border-surface-border pt-4">
          <h3 className="font-medium text-text-primary">{title}</h3>
          <p className="mt-2 text-sm leading-6 text-text-secondary">{question}</p>
        </div>)}
      </div>
    </section>

    <section aria-labelledby="publications-heading" className="mt-10">
      <h2 id="publications-heading" className="text-2xl font-semibold text-text-primary">Technical publications</h2>
      <ol className="mt-3 divide-y divide-surface-border">{research.map(entry => <li key={entry.href} className="py-5">
        <p className={eyebrow}>{entry.type} · <time dateTime={entry.publishedAt}>{editorialDate(entry.publishedAt)}</time></p>
        <h3 className="mt-3 text-xl font-semibold"><Link href={entry.href} className="underline-offset-4 hover:text-brand-accent hover:underline">{entry.title}</Link></h3>
        <p className="mt-2 max-w-3xl leading-7 text-text-secondary">{entry.summary}</p>
      </li>)}</ol>
    </section>

    <section aria-labelledby="essays-heading" className="mt-10 border-t border-surface-border pt-8">
      <h2 id="essays-heading" className="text-2xl font-semibold text-text-primary">Essays & perspectives</h2>
      <div className="mt-5 grid gap-6">{essays.map(entry => <article key={entry.href} className="grid gap-5 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] md:items-center">
        {entry.hero && <div className="min-w-0"><EditorialHero hero={entry.hero} /></div>}
        <div>
          <p className={eyebrow}>{entry.type} · <time dateTime={entry.publishedAt}>{editorialDate(entry.publishedAt)}</time></p>
          <h3 className="mt-3 text-xl font-semibold leading-tight"><Link href={entry.href} className="underline-offset-4 hover:text-brand-accent hover:underline">{entry.title}</Link></h3>
          <p className="mt-3 leading-7 text-text-secondary">{entry.summary}</p>
        </div>
      </article>)}</div>
    </section>

    <section aria-labelledby="fiction-heading" className="mt-10 border-t border-surface-border pt-8">
      <p className={eyebrow}>Separate editorial series · Fiction</p>
      <h2 id="fiction-heading" className="mt-3 text-2xl font-semibold"><Link href="/chronicles" className="underline-offset-4 hover:text-brand-accent hover:underline">The Sovereign Chronicles</Link></h2>
      <p className="mt-3 max-w-3xl leading-7 text-text-secondary">Short fiction from the WitnessOps desk about agents, authority and the records they leave behind.</p>
    </section>
  </main>;
}
