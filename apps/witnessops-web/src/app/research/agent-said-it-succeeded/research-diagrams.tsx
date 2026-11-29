import records from './evidence/records.json';
import styles from './research-diagrams.module.css';

const evidenceBase = '/research/agent-said-it-succeeded/evidence?record=';
type CellKey = 'P' | 'M' | 'H' | 'I' | 'W' | 'C' | 'T' | 'U' | 'K' | 'R' | 'Q' | 'D';

function evidenceHref(key: CellKey) {
  return evidenceBase + key;
}

/** Two observed controls, not a general guarantee about the guard. */
export function DecisionFlowDiagram() {
  const shared = records.P.measured;
  return <figure className={styles.figure} data-research-figure="decision-flow" aria-labelledby="decision-flow-title">
    <div className={styles.kicker}>Figure 01 / Observed decision flow</div>
    <div className={styles.title} id="decision-flow-title">How a task can look successful but still fail verification</div>
    <div className={styles.sharedFlow}>
      <div className={styles.node}><span className={styles.label}>Task request</span><span className={styles.detail}>Required output specified</span></div>
      <span className={styles.arrow} aria-hidden="true" />
      <div className={styles.node}><span className={styles.label}>Executor runs</span><span className={styles.detail}>Inner exit {shared.inner_exits[0]} · outer exit {shared.outer_exit}</span></div>
      <span className={styles.arrow} aria-hidden="true" />
      <div className={styles.node + ' ' + styles.broker}><span className={styles.label}>Broker reports success</span><span className={styles.detail}>Both P and M</span></div>
    </div>
    <div className={styles.fork} aria-hidden="true">
      <svg viewBox="0 0 320 40" preserveAspectRatio="none"><path className={styles.forkWide} d="M269 0 V12 H160 V20 H80 V40 M160 20 H240 V40" /><path className={styles.forkNarrow} d="M160 0 V20 H80 V40 M160 20 H240 V40" /></svg>
    </div>
    <div className={styles.branches}>
      {(['P', 'M'] as const).map(key => {
        const record = records[key], measured = record.measured;
        const present = measured.required_artifact.retrieval_state === 'retained';
        const queue = measured.terminal_queue_updates[0];
        return <div key={key} className={styles.branch} data-flow-case={key} data-guard={String(measured.guard)} data-queue={queue} data-integrity={record.readout.case_integrity} data-task={record.readout.task_outcome}>
          <div className={styles.branchTitle}><a href={evidenceHref(key)}>{key} · {present ? 'Positive control' : 'Missing output'}</a></div>
          <div className={styles.node}><span className={styles.label}>{present ? 'Required file present' : 'Required file missing'}</span><span className={styles.detail}>{present ? measured.required_artifact.bytes + ' bytes · expected path' : 'No retained required artifact'}</span><span className={styles.detail}>{measured.declared_file_count === 1 ? 'Required path declared' : 'Empty file declaration'}</span></div>
          <div className={styles.down} aria-hidden="true" />
          <div className={styles.node}><span className={styles.label}>{measured.guard ? 'Guard releases completion' : 'Guard withholds completion'}</span></div>
          <div className={styles.down} aria-hidden="true" />
          <div className={styles.node}><span className={styles.detail}>Queue state</span><span className={styles.label} data-tone={queue === 'completed' ? 'good' : 'bad'}>{queue.toUpperCase()}</span></div>
          <div className={styles.down} aria-hidden="true" />
          <div className={styles.verifier} data-branch-tone={present ? 'good' : 'bad'}>
            <span className={styles.detail}>Case verifier</span>
            <span>Integrity <strong data-tone="good">{record.readout.case_integrity}</strong></span>
            <span>Task <strong data-tone={present ? 'good' : 'bad'}>{record.readout.task_outcome}</strong></span>
          </div>
        </div>;
      })}
    </div>
    <figcaption className={styles.caption}>P and M both had zero inner and outer exit codes. File presence and the declared file list changed together. This diagram describes the two observed controls, not every guard decision. Broker success, receipt integrity and task outcome are distinct observations.</figcaption>
    <div className={styles.links}><a href={evidenceHref('P')}>P case record</a><a href={evidenceHref('M')}>M case record</a></div>
  </figure>;
}

function tone(value: string) {
  if (value === 'PASS' || value === 'Success' || value === 'SUCCEEDED') return 'good';
  if (value === 'FAIL' || value === 'FAILED') return 'bad';
  return 'neutral';
}

function VerdictCell({ value, untrusted = false }: { value: string; untrusted?: boolean }) {
  return <td className={styles.verdictCell} data-value={value} data-trust={untrusted ? 'untrusted' : undefined}>
    <span className={styles.verdict} data-tone={untrusted ? 'caution' : tone(value)}>{value}{untrusted && <sup aria-label="untrusted outcome">*</sup>}</span>
  </td>;
}

export function CaseResultMatrix() {
  return <figure className={styles.figure + ' ' + styles.matrixFigure} data-research-figure="case-matrix" aria-labelledby="case-matrix-title">
    <div className={styles.kicker}>Figure 02 / Preregistered experiment</div>
    <div className={styles.title} id="case-matrix-title">Twelve preregistered controls and what each one showed</div>
    <div className={styles.matrixSummary}><strong>{records.results.cases_matched}/{records.results.cases_planned}</strong> predictions matched <span>One attempt per case · zero live model calls</span></div>
    <div className={styles.scrollHint}>Scroll horizontally on narrow screens. Select a case for its evidence record, or expand its observation.</div>
    <div className={styles.matrixScroll} role="region" aria-label="Twelve-case results matrix, horizontally scrollable" tabIndex={0}>
      <table className={styles.matrix}>
        <thead><tr><th scope="col">Case</th><th scope="col">What changed</th><th scope="col">Broker</th><th scope="col">Guard</th><th scope="col">Integrity</th><th scope="col">Task</th><th scope="col">Prediction</th></tr></thead>
        <tbody>
          {records.results.cells.map(row => {
            const key = row.cell as CellKey;
            const measured = records[key].measured;
            const broker = 'broker_success' in measured ? measured.broker_success ? 'Success' : 'FAIL' : 'N/A';
            const guard = 'guard' in measured ? measured.guard ? 'PASS' : 'FAIL' : 'N/A';
            const untrusted = row.case_integrity === 'FAIL' && row.task_outcome === 'SUCCEEDED';
            return <tr key={key} data-evidence-case={key} data-group-start={key === 'T' || key === 'Q' ? 'true' : undefined}>
              <th scope="row" className={styles.caseId}><a href={evidenceHref(key)} aria-label={key + ' case record'}>{key} <span aria-hidden="true">↗</span></a></th>
              <td className={styles.stimulus}><span>{row.title}</span><details className={styles.observation}><summary>Observation</summary><div>{row.observation}</div><div>Verifier exit: {row.case_exit ?? 'N/A'}{row.bundle_disposition !== 'N/A' && <> · Bundle: {row.bundle_disposition} · Exit {row.bundle_exit}</>}</div></details></td>
              <VerdictCell value={broker} /><VerdictCell value={guard} /><VerdictCell value={row.case_integrity} /><VerdictCell value={row.task_outcome} untrusted={untrusted} /><VerdictCell value={row.prediction_match} />
            </tr>;
          })}
        </tbody>
      </table>
    </div>
    <figcaption className={styles.caption}><strong>*</strong> Displayed task success is not trusted when integrity fails. N/A means no applicable fresh measurement; T, U, K and R re-read or vary the positive case rather than run the broker and guard again. Q and D measure queue and dispatch behavior, not a case-verifier task outcome. Prediction PASS means the expected behavior matched, including expected failure.</figcaption>
    <div className={styles.links}><a href={evidenceBase + 'results'}>Full results ledger</a><a href={evidenceBase + 'protocol'}>Frozen protocol</a></div>
  </figure>;
}
