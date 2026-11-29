import { editorialBodyClass } from '@/components/editorial/editorial-article';
import records from './evidence/records.json';
import { CaseResultMatrix } from './research-diagrams';
import styles from './research-diagrams.module.css';

const evidenceBase = '/research/agent-said-it-succeeded/evidence';
export function EvidenceLink({ record, children }: { record: string; children: React.ReactNode }) {
  return <a className="font-medium text-brand-accent underline underline-offset-4" href={evidenceBase + '?record=' + encodeURIComponent(record)}>{children}</a>;
}

export function ResearchEvidenceNavigation() {
  return <nav aria-label="Research evidence" className="mt-6 flex flex-wrap gap-x-5 gap-y-3 text-sm">
    <a href="#technical-evidence" className="font-medium text-brand-accent underline underline-offset-4">Technical supplement ↓</a>
    <EvidenceLink record="protocol">Frozen protocol (JSON)</EvidenceLink>
    <EvidenceLink record="results">All case results (JSON)</EvidenceLink>
    <EvidenceLink record="index">Evidence index (JSON)</EvidenceLink>
  </nav>;
}

/** New editorial material, separate from the accepted v1 article. */
export function ResearchEvidenceSupplement() {
  return <section id="technical-evidence" data-research-supplement className="mt-16 scroll-mt-24 border-t border-surface-border pt-10" aria-labelledby="technical-evidence-title">
    <p className="text-sm font-semibold text-brand-accent">Proposed technical supplement · Awaiting editorial acceptance</p>
    <h2 id="technical-evidence-title" className="mt-4 text-3xl font-semibold tracking-tight text-text-primary">Evidence, methods and full results</h2>
    <p className={editorialBodyClass}>The twelve predictions were fixed before execution. The record below separates the observed behavior of each control from the outcome the case verifier reported. A passing prediction is not the same thing as a successful task: several controls were deliberately designed to fail a task or reject its evidence.</p>

    <h3 className="mt-10 text-xl font-semibold text-text-primary">01 / From an archived incident to a controlled question</h3>
    <p className={editorialBodyClass}>The October archive recorded a failed inner command, a successful outer process exit, and a broker success judgment. Evidence recovery matched 313 archive members and five catalogue fingerprints, and recovered the pinned upstream source and the local broker variant used in the original positive and negative cases. The historical public keys support mathematical signature checks, but the independent trust pins are missing. The original cause of the failed command is unresolved.</p>
    <div className="mt-4 text-sm"><EvidenceLink record="historical">Inspect historical observations and source fingerprints (JSON)</EvidenceLink></div>

    <h3 className="mt-10 text-xl font-semibold text-text-primary">02 / What was held constant</h3>
    <p className={editorialBodyClass}>The November fixture used one deterministic executor, an in-process queue, a fixed logical clock, and a predeclared required output. An observer outside the executor enumerated and fingerprinted the workspace before the case writer ran. The same frozen authorization and expected path governed the primary positive and missing-output cases. Both inner and outer exit codes were zero. The fake executor changed its final file declaration together with the observed output; this was not a single-variable experiment.</p>
    <p className={editorialBodyClass}>The expected synthetic artifact was a UTC timestamp followed by a line feed. Its bytes and SHA-256 can be inspected in the positive-case record. In the missing-output record the required artifact has no size or digest. Comparing these two records illustrates why a declaration of completion cannot replace a readback of the intended effect.</p>
    <div className={styles.evidenceSurface + " mt-5"}>
      <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">Expected synthetic output · 21 bytes</p>
      <pre className="mt-3 whitespace-pre-wrap text-sm text-text-primary">{records.P.measured.required_artifact.utf8_content}</pre>
      <p className="mt-3 text-xs text-text-muted">SHA-256</p>
      <code className="mt-1 block break-all text-xs leading-6 text-text-secondary">{records.protocol.design.expected_artifact_sha256}</code>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3 text-sm"><EvidenceLink record="P">P · Positive case</EvidenceLink><EvidenceLink record="M">M · Missing output</EvidenceLink><EvidenceLink record="protocol">Predictions and method</EvidenceLink></div>
    </div>

    <h3 className="mt-10 text-xl font-semibold text-text-primary">03 / Where the guard stopped short</h3>
    <p className={editorialBodyClass}>In case I, the correct 21-byte output survived a later failed inner command. In case C, a fresh three-byte file existed at the expected path but did not contain the required timestamp. The guard released completion in both cases. The verifier subsequently rejected the writer&apos;s success claim, finding that the recorded result and completion decision disagreed with its derived outcome. The failed checks are exposed in the two minimized case records.</p>
    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3 text-sm"><EvidenceLink record="I">I · Failed inner command</EvidenceLink><EvidenceLink record="C">C · Incorrect file content</EvidenceLink></div>

    <h3 className="mt-10 text-xl font-semibold text-text-primary">04 / Twelve preregistered controls</h3>
    <p className={editorialBodyClass}>Each row links to its retained prediction, selected measurements, verifier readout, and the fingerprints of its source receipt and critical review. An integrity FAIL means that the displayed task outcome is not trusted. N/A identifies a control without a case-verifier measurement. All twelve predictions matched, one attempt per case.</p>
    <CaseResultMatrix />
    <div className="mt-4 text-sm"><EvidenceLink record="results">Full machine-readable results ledger (JSON)</EvidenceLink></div>

    <h3 className="mt-10 text-xl font-semibold text-text-primary">05 / Evidence integrity and the trust boundary</h3>
    <p className={editorialBodyClass}>The tampered-report control preserved the original signature over its signed payload but broke the report hash. The missing-pin and unrelated-pin controls preserved the positive-case bytes while removing or changing the external trust context. All three could still display a successful task outcome while the case integrity check failed. A displayed outcome needs to be interpreted together with integrity and trust.</p>
    <p className={editorialBodyClass}>The duplicate-poll and task-reoffer controls address different forms of replay. One accepted poll leased both a task and a cancel command; the duplicate did not invoke the handler again. The reoffer control had two offers and two acknowledgement attempts, but only one spawn and one terminal effect. These observations apply to the tested in-process queue, not concurrent or distributed delivery.</p>
    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3 text-sm"><EvidenceLink record="T">Tamper control</EvidenceLink><EvidenceLink record="U">Absent pins</EvidenceLink><EvidenceLink record="K">Unrelated pins</EvidenceLink><EvidenceLink record="Q">Duplicate poll</EvidenceLink><EvidenceLink record="D">Task reoffer</EvidenceLink></div>

    <h3 className="mt-10 text-xl font-semibold text-text-primary">06 / Review, environment and remaining uncertainty</h3>
    <p className={editorialBodyClass}>The retained preflight records show that the attempted nested namespace was refused. The batch instead used Landlock and seccomp, with recorded socket-creation denials and scoped file-access checks. The teardown record reports removal of the disposable tree and preservation of protected inputs. These observations do not establish continuous independent monitoring, separate-kernel isolation, or physical erasure.</p>
    <p className={editorialBodyClass}>The separate-session reviewer matched 41 command transcripts, checked six distinct synthetic receipt signatures and three verifier attestations, and mathematically verified 31 signed request presentations. The review was performed on the same host. Methodology remains PARTIAL because the measurement and provenance qualifications affect the interpretation of the results. In particular, a producer-controlled log and newly generated synthetic pins cannot establish historical authority or independent source authenticity.</p>
    <div className={styles.evidenceSurface + " mt-5 text-sm"}>
      <dl className="space-y-3">
        {Object.entries(records.review.dispositions).map(([name,value]) => <div key={name} className="flex items-baseline justify-between gap-4"><dt className="capitalize text-text-secondary">{name.replaceAll('_',' ')}</dt><dd className="font-semibold text-text-primary">{value}</dd></div>)}
      </dl>
      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3"><EvidenceLink record="review">Critical review and limitations (JSON)</EvidenceLink><EvidenceLink record="environment">Isolation and teardown (JSON)</EvidenceLink></div>
    </div>
    <p className={editorialBodyClass}>The source fingerprints identify privately retained files. The linked JSON records are minimized projections, not the original signed bundles, executable test harness, or an independent reproduction package. They permit inspection of selected predictions and readouts without exposing private operational records. The index includes a digest for each exact JSON response so its bytes can be checked independently of the page presentation.</p>
    <div className="mt-6 border-t border-surface-border pt-5 text-sm"><EvidenceLink record="index">Inspect evidence index and record fingerprints (JSON) ↗</EvidenceLink></div>
  </section>;
}
