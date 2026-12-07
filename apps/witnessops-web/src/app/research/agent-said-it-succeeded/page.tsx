import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EditorialArticle, editorialBodyClass, editorialHeadingClass } from '@/components/editorial/editorial-article';
import { agentSuccessPreview, localResearchPreviewEnabled } from '@/lib/research';
import { ResearchEvidenceNavigation, ResearchEvidenceSupplement } from './evidence-supplement';
import { DecisionFlowDiagram } from './research-diagrams';
import styles from './research-diagrams.module.css';

// Local-only review of owner-accepted RES-VM-001 v1. No publication metadata.
// Accepted source SHA-256: 6453711bd2ac782a725282f1f07ec7261ab2ac16fa2e2e263244ac2505797a31
export const dynamic = 'force-dynamic';

export function generateMetadata(): Metadata {
  if (!localResearchPreviewEnabled()) notFound();
  return {
    title: agentSuccessPreview.title,
    description: agentSuccessPreview.summary,
    robots: { index: false, follow: false },
    openGraph: null,
    twitter: null,
  };
}

export default function AgentSuccessPreview() {
  if (!localResearchPreviewEnabled()) notFound();
  return <EditorialArticle entry={agentSuccessPreview}>
    <ResearchEvidenceNavigation />
    <p className={editorialBodyClass}>{"A task broker can record success even when the requested work is incomplete. In an archived local-queue test from October 2026, our broker reported a successful agent run although the required output file was absent. A guard withheld completion, and a separate case verifier recorded an internally consistent receipt and a failed task."}</p>
    <p className={editorialBodyClass}>{"In November, we revisited that observation using a controlled offline fixture. We wanted to know whether the outcome check would still distinguish success from failure when both the inner command and outer executor exited successfully."}</p>
    <DecisionFlowDiagram />
    <h2 className={editorialHeadingClass}>{"The experiment"}</h2>
    <p className={editorialBodyClass}>{"We recovered the original broker snapshot, its local adaptations, the guard, the case verifier and the recorded positive and negative runs. The November experiment exercised the preserved decision code with a deterministic fake executor, an in-process synthetic queue and newly generated test-only signing identities."}</p>
    <p className={editorialBodyClass}>{"Before execution, we recorded twelve expected behaviors. Each was exercised once in a disposable workspace. This was an adapted regression experiment, not a repeat of the original model execution."}</p>
    <p className={editorialBodyClass}>{"The primary comparison held both command and executor exit codes at zero. The broker judged both cases successful. The difference in the observed output and the executor's declared file list was then examined by the guard and case verifier."}</p>
    <div className={styles.comparisonSurface + " mt-8 max-w-full overflow-x-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-accent"} role="region" aria-label="Primary comparison table" tabIndex={0}>
      <table className="w-full min-w-[560px] border-collapse text-left text-sm leading-6">
        <thead><tr className="bg-surface-raised text-text-primary">
          <th scope="col" className="border-b border-surface-border p-3 font-semibold">{"Measurement"}</th>
          <th scope="col" className="border-b border-surface-border p-3 font-semibold">{"Expected output present"}</th>
          <th scope="col" className="border-b border-surface-border p-3 font-semibold">{"Required output absent"}</th>
        </tr></thead>
        <tbody className="text-text-secondary">
          <tr className="border-b border-surface-border last:border-0">
            <th scope="row" className="p-3 align-top font-medium text-text-primary">{"Inner command exit"}</th>
            <td className="p-3 align-top">{"0"}</td>
            <td className="p-3 align-top">{"0"}</td>
          </tr>
          <tr className="border-b border-surface-border last:border-0">
            <th scope="row" className="p-3 align-top font-medium text-text-primary">{"Outer executor exit"}</th>
            <td className="p-3 align-top">{"0"}</td>
            <td className="p-3 align-top">{"0"}</td>
          </tr>
          <tr className="border-b border-surface-border last:border-0">
            <th scope="row" className="p-3 align-top font-medium text-text-primary">{"Broker judgment"}</th>
            <td className="p-3 align-top">{"Success"}</td>
            <td className="p-3 align-top">{"Success"}</td>
          </tr>
          <tr className="border-b border-surface-border last:border-0">
            <th scope="row" className="p-3 align-top font-medium text-text-primary">{"Required 21-byte timestamp file"}</th>
            <td className="p-3 align-top">{"Present, matching expected bytes"}</td>
            <td className="p-3 align-top">{"Absent"}</td>
          </tr>
          <tr className="border-b border-surface-border last:border-0">
            <th scope="row" className="p-3 align-top font-medium text-text-primary">{"Executor-declared file list"}</th>
            <td className="p-3 align-top">{"Required path"}</td>
            <td className="p-3 align-top">{"Empty"}</td>
          </tr>
          <tr className="border-b border-surface-border last:border-0">
            <th scope="row" className="p-3 align-top font-medium text-text-primary">{"Guard decision"}</th>
            <td className="p-3 align-top">{"Release completion"}</td>
            <td className="p-3 align-top">{"Withhold completion"}</td>
          </tr>
          <tr className="border-b border-surface-border last:border-0">
            <th scope="row" className="p-3 align-top font-medium text-text-primary">{"Final queue state"}</th>
            <td className="p-3 align-top">{"Completed"}</td>
            <td className="p-3 align-top">{"Failed"}</td>
          </tr>
          <tr className="border-b border-surface-border last:border-0">
            <th scope="row" className="p-3 align-top font-medium text-text-primary">{"Case verifier: receipt integrity"}</th>
            <td className="p-3 align-top">{"PASS"}</td>
            <td className="p-3 align-top">{"PASS"}</td>
          </tr>
          <tr className="border-b border-surface-border last:border-0">
            <th scope="row" className="p-3 align-top font-medium text-text-primary">{"Case verifier: task outcome"}</th>
            <td className="p-3 align-top">{"SUCCEEDED"}</td>
            <td className="p-3 align-top">{"FAILED"}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p className={editorialBodyClass}>{"Both records passed the case verifier's integrity checks under the synthetic trust configuration. Only one described a successful task. An intact receipt can accurately describe failure."}</p>
    <h2 className={editorialHeadingClass}>{"A guard is not a complete verifier"}</h2>
    <p className={editorialBodyClass}>{"Two further controls exposed a limit in the guard's behavior."}</p>
    <p className={editorialBodyClass}>{"In one case, the expected file was present but contained incorrect content. In another, the expected file was correct, but an additional inner command had failed. The outer executor still exited zero in both cases."}</p>
    <p className={editorialBodyClass}>{"The guard released completion, and the queue recorded completion in both cases. The separate case verifier subsequently rejected the success claims, reporting integrity FAIL and task outcome FAILED."}</p>
    <p className={editorialBodyClass}>{"This matters when designing agentic systems. A downstream verification result can expose an incorrect completion decision, but it does not retroactively prevent the completion update that has already occurred. Where an action is consequential, verification must be placed at the boundary where it can influence the decision."}</p>
    <p className={editorialBodyClass}>{"That is a design implication of the observed cases, not a demonstration of production protection."}</p>
    <h2 className={editorialHeadingClass}>{"What the broader controls showed"}</h2>
    <p className={editorialBodyClass}>{"All twelve preregistered behavioral predictions matched their recorded outcomes in this single batch. The additional controls examined a wrong output path, a modified evidence report, missing or unrelated public-key trust pins, repeat verification, duplicate request handling and task reoffer."}</p>
    <p className={editorialBodyClass}>{"A displayed successful task outcome was not always supported by accepted evidence integrity or trust. In the duplicate-request control, the first poll leased a task and a cancel command; the repeated signed poll was refused before a second handler invocation. This is a bounded same-process observation, not an exactly-once guarantee."}</p>
    <h2 className={editorialHeadingClass}>{"Critical review and limitations"}</h2>
    <p className={editorialBodyClass}>{"A separate Codex session reviewed the retained experiment on the same laptop. It checked the 672-entry experiment manifest, 329 protected inputs, all twelve recorded attempts and the relevant public-key signature material. The behavioral result and narrow publication claim passed its review. Methodology received a PARTIAL disposition."}</p>
    <p className={editorialBodyClass}>{"The primary comparison changed the executor's file declaration as well as file presence. Although the recorded guard checks identify the required-path check as the failing predicate, we cannot describe the comparison as isolating file presence alone. The duplicate-poll counter also counted task leases rather than all leased records. Some signed case fields retained historical environment labels; the enclosing fixture provenance is necessary to interpret them accurately."}</p>
    <p className={editorialBodyClass}>{"The study used a synthetic queue, deterministic fake executor, fixed fixture clock and new synthetic identities. It does not measure live model reliability or establish production security, independent-host reproduction, external signer authority or universal prevention of false success."}</p>
    <p className={editorialBodyClass}>{"The original October signer pins are unavailable. A historical bundle report claimed eighteen caught tamper cases, but the retained log supports seventeen. We preserve that discrepancy rather than counting a result we cannot locate."}</p>
    <h2 className={editorialHeadingClass}>{"Conclusion"}</h2>
    <p className={editorialBodyClass}>{"In the archived local-queue test, a broker recorded success when the required output was absent. Its guard withheld completion, and a separate case verifier recorded an internally consistent receipt and a failed task. The later deterministic fixture corroborated the guard's behavior when both exit codes were zero and the required output was absent."}</p>
    <p className={editorialBodyClass}>{"The additional controls also revealed where that guard was insufficient."}</p>
    <p className={editorialBodyClass}>{"A successful process exit, a successful broker verdict, an intact receipt and a successful task are distinct observations. An agentic system should not treat any one of them as an automatic substitute for the others."}</p>
    <hr className="mt-12 border-surface-border" />
    <p className={editorialBodyClass}><strong>{"Research record:"}</strong>{" RES-VM-001. Historical observation: 9 October 2026. Adapted offline regression: 28 November 2026 UTC. Separate retained-evidence review: 29 November 2026, Warsaw time. The original records and review package are retained privately. This note does not provide an externally reproducible evidence bundle or claim external peer review."}</p>
    <ResearchEvidenceSupplement />
  </EditorialArticle>;
}
