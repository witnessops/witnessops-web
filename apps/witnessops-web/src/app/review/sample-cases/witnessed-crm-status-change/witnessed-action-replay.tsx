"use client";

import Link from "next/link";
import { InlineArrow } from "@/components/marketing/inline-arrow";
import { buyerPublicOfferRequestHref } from "@/lib/buyer-services";
import { PUBLIC_AGENT_ACTION_OFFER } from "@/lib/commercial-truth";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  createDemoReceipt,
  receiptFilename,
  serializeDemoReceipt,
  sha256Text,
} from "@/lib/witnessed-action/receipt";
import {
  WITNESSED_CRM_SPECIMEN,
  WITNESSED_CRM_SPECIMEN_PATH,
  WITNESSED_CRM_SPECIMEN_SHA256,
} from "@/lib/witnessed-action/specimen";

import styles from "./witnessed-action.module.css";

type Stage = "authority" | "approval" | "execution" | "receipt";

const STAGES: ReadonlyArray<{ id: Stage; label: string }> = [
  { id: "authority", label: "Scope" },
  { id: "approval", label: "Approval" },
  { id: "execution", label: "Replay" },
  { id: "receipt", label: "Receipt" },
];

const STAGE_HEADINGS: Record<Stage, string> = {
  authority: "What was approved?",
  approval: "Approve the specimen replay",
  execution: "Watch the recorded execution",
  receipt: "Inspect what happened",
};

function StateList({ phase }: { phase: "before" | "after" }) {
  const records = phase === "before" ? WITNESSED_CRM_SPECIMEN.beforeState : WITNESSED_CRM_SPECIMEN.afterState;
  return (
    <ul className={styles.stateList} aria-label={`${phase} application state`}>
      {records.map((record) => (
        <li key={record.id}>
          <strong>{record.name}</strong>
          <span data-status={record.status}>{record.status}</span>
        </li>
      ))}
    </ul>
  );
}

export function WitnessedActionReplay() {
  const [stage, setStage] = useState<Stage>("authority");
  const [replayConsentAt, setReplayConsentAt] = useState<string | null>(null);
  const [activeEventCount, setActiveEventCount] = useState(0);
  const [receiptDigest, setReceiptDigest] = useState<string | null>(null);
  const [byteVerification, setByteVerification] = useState<"idle" | "match" | "mismatch">("idle");
  const stageHeadingRef = useRef<HTMLHeadingElement>(null);
  const previousStageRef = useRef<Stage>("authority");

  const receipt = useMemo(
    () =>
      replayConsentAt
        ? createDemoReceipt(
            WITNESSED_CRM_SPECIMEN,
            WITNESSED_CRM_SPECIMEN_SHA256,
            replayConsentAt,
          )
        : null,
    [replayConsentAt],
  );
  const receiptText = receipt ? serializeDemoReceipt(receipt) : "";
  const filename = replayConsentAt && receiptDigest
    ? receiptFilename(replayConsentAt, receiptDigest)
    : "witnessops-demo-receipt.json";

  useEffect(() => {
    if (previousStageRef.current === stage) return;
    previousStageRef.current = stage;

    const heading = stageHeadingRef.current;
    if (!heading) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    heading.focus({ preventScroll: true });
    heading.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "nearest",
    });
  }, [stage]);

  useEffect(() => {
    if (stage !== "execution") return;
    if (activeEventCount < WITNESSED_CRM_SPECIMEN.events.length) {
      const timer = window.setTimeout(() => setActiveEventCount((value) => value + 1), 720);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => setStage("receipt"), 650);
    return () => window.clearTimeout(timer);
  }, [activeEventCount, stage]);

  useEffect(() => {
    if (stage !== "receipt" || !receiptText) return;
    let active = true;
    void sha256Text(receiptText).then((digest) => {
      if (active) setReceiptDigest(digest);
    });
    return () => {
      active = false;
    };
  }, [receiptText, stage]);

  function approveReplay() {
    setReplayConsentAt(new Date().toISOString());
    setActiveEventCount(1);
    setReceiptDigest(null);
    setByteVerification("idle");
    setStage("execution");
  }

  function restartAtApproval() {
    setReplayConsentAt(null);
    setActiveEventCount(0);
    setReceiptDigest(null);
    setByteVerification("idle");
    setStage("approval");
  }

  function downloadReceipt() {
    if (!receiptText || !receiptDigest) return;
    const blob = new Blob([receiptText], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function verifyPreparedBytes() {
    if (!receiptText || !receiptDigest) return;
    const actual = await sha256Text(receiptText);
    setByteVerification(actual === receiptDigest ? "match" : "mismatch");
  }

  const activeStage = STAGES.findIndex((item) => item.id === stage);
  const stageAnnouncement = `Stage ${activeStage + 1} of ${STAGES.length}: ${STAGE_HEADINGS[stage]}`;
  const selectedEvent = WITNESSED_CRM_SPECIMEN.events[Math.max(0, activeEventCount - 1)];
  const saved = activeEventCount >= 4;

  return (
    <div className={styles.replay} data-ui-proof-id="witnessed-action-replay">
      <p
        className={styles.stageAnnouncement}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {stageAnnouncement}
      </p>
      <ol className={styles.stageRail} aria-label="Recorded action stages">
        {STAGES.map((item, index) => (
          <li
            key={item.id}
            data-active={item.id === stage}
            data-complete={index < activeStage}
            aria-current={item.id === stage ? "step" : undefined}
          >
            <span>0{index + 1}</span>
            <strong>{item.label}</strong>
          </li>
        ))}
      </ol>

      {stage === "authority" ? (
        <section className={styles.stagePanel} aria-labelledby="witness-authority-heading">
          <h2 id="witness-authority-heading" ref={stageHeadingRef} tabIndex={-1}>{STAGE_HEADINGS.authority}</h2>
          <p className={styles.intro}>
            The original approval covered one field on one account. Globex and Initech were outside its scope.
          </p>
          <div className={styles.taskCard}>
            <span>Approved instruction</span>
            <strong>{WITNESSED_CRM_SPECIMEN.workflow.instruction}</strong>
          </div>
          <details className={styles.runDetails}>
            <summary>View the original approval and technical details</summary>
            <dl className={styles.factGrid}>
              <div><dt>Application</dt><dd>Synthetic local CRM</dd></div>
              <div><dt>Approved record</dt><dd>{WITNESSED_CRM_SPECIMEN.boundary.permittedRecord}</dd></div>
              <div><dt>Maximum steps</dt><dd>{WITNESSED_CRM_SPECIMEN.originalRun.maxSteps} steps</dd></div>
              <div><dt>Replay source</dt><dd>bounded-computer · 0.3.0</dd></div>
              <div className={styles.wideFact}><dt>Recorded file SHA-256</dt><dd><code>{WITNESSED_CRM_SPECIMEN_SHA256}</code></dd></div>
            </dl>
            <div className={styles.columns}>
              <article>
                <h3>Original run authority</h3>
                <p>
                  Recorded for source run <code>{WITNESSED_CRM_SPECIMEN.originalRun.id}</code> and
                  the change to Acme’s status. Your click starts playback only.
                </p>
              </article>
              <article>
                <h3>Allowed operations</h3>
                <ul>{WITNESSED_CRM_SPECIMEN.boundary.cataloguedActions.map((item) => <li key={item}>{item}</li>)}</ul>
              </article>
              <article>
                <h3>Limits of this run</h3>
                <ul>
                  <li>No arbitrary sites or prompts</li>
                  <li>No credentials or customer data</li>
                  <li>No mutation of Globex or Initech</li>
                  <li>No live execution from this page</li>
                </ul>
              </article>
            </div>
          </details>
          <div className={styles.actions}>
            <button type="button" onClick={() => setStage("approval")}>Continue to approval</button>
            <a href={WITNESSED_CRM_SPECIMEN_PATH}>Open the recorded CRM data (JSON)</a>
          </div>
        </section>
      ) : null}

      {stage === "approval" ? (
        <section className={styles.stagePanel} aria-labelledby="witness-approval-heading">
          <h2 id="witness-approval-heading" ref={stageHeadingRef} tabIndex={-1}>{STAGE_HEADINGS.approval}</h2>
          <p className={styles.intro}>
            The original run had approval to update Acme. Play the recording to see the save and compare the results.
          </p>
          <div className={styles.boundaryNotice}>
            <strong>Recorded specimen: approving starts the replay. No live system or record will be changed.</strong>
            <p>No live CRM record, credential, customer data, or model will be contacted.</p>
          </div>
          <div className={styles.columnsTwo}>
            <article>
              <h3>Original run authority</h3>
              <p>Recorded at {WITNESSED_CRM_SPECIMEN.recordedAt} for the catalogued Acme transition.</p>
            </article>
            <article>
              <h3>Visitor replay consent</h3>
              <p>Starts playback of recorded events. Does not authorize another execution or mutation.</p>
            </article>
          </div>
          <div className={styles.actions}>
            <button type="button" onClick={approveReplay} data-ui-proof-id="approve-scope-and-replay">
              Approve scope and replay
            </button>
            <button type="button" className={styles.secondaryButton} onClick={() => setStage("authority")}>Return to contract</button>
          </div>
        </section>
      ) : null}

      {stage === "execution" ? (
        <section className={styles.stagePanel} aria-labelledby="witness-execution-heading">
          <p className={styles.kicker}>{selectedEvent?.command ?? "RECORDED"} · recorded event</p>
          <h2 id="witness-execution-heading" ref={stageHeadingRef} tabIndex={-1}>{STAGE_HEADINGS.execution}</h2>
          <p className={styles.intro}>
            {saved ? "The CRM displayed a save confirmation. The receipt shows what the CRM returned when checked separately." : "Watch the recorded steps as the agent opens Acme, selects REVIEWED and saves."}
          </p>
          <div className={styles.executionGrid}>
            <section className={styles.crm} aria-label="Synthetic CRM replay">
              <div className={styles.crmBar}>Synthetic CRM · recorded specimen</div>
              <div className={styles.crmBody}>
                <p className={styles.crmLabel}>Local proof of concept</p>
                <h3>Synthetic CRM</h3>
                <p>Fixed demonstration data. State exists only in this replay.</p>
                <StateList phase={saved ? "after" : "before"} />
                <div className={styles.accountDetail}>
                  <span>Account detail</span>
                  <strong>Acme</strong>
                  <p>Current status: <b>{saved ? "REVIEWED" : "NEW"}</b></p>
                  {saved ? <p className={styles.saved}>Saved Acme as REVIEWED.</p> : null}
                </div>
              </div>
            </section>
            <ol className={styles.eventLog} aria-label="Recorded event log">
              {WITNESSED_CRM_SPECIMEN.events.map((event, index) => (
                <li key={event.sequence} data-visible={index < activeEventCount} data-current={index === activeEventCount - 1}>
                  <span>0{event.sequence} · {event.command}</span>
                  <p>{event.observation}</p>
                </li>
              ))}
            </ol>
          </div>
          <button type="button" className={styles.secondaryButton} onClick={() => setStage("receipt")}>Skip to receipt</button>
        </section>
      ) : null}

      {stage === "receipt" && receipt ? (
        <section className={styles.stagePanel} id="receipt" aria-labelledby="witness-receipt-heading">
          <p className={styles.kicker}>PASS · Unsigned demonstration receipt</p>
          <h2 id="witness-receipt-heading" ref={stageHeadingRef} tabIndex={-1}>{STAGE_HEADINGS.receipt}</h2>
          <p className={styles.intro}>
            Compare each customer’s status before and after the save. Acme moved from NEW to REVIEWED. Globex stayed REVIEWED and Initech stayed NEW.
          </p>
          <p className={styles.limitation}>
            A recorded PASS on this synthetic workflow does not prove that a live agent, skill, or customer system is safe.
          </p>

          <div className={styles.evidenceGrid}>
            <article>
              <span>Declared</span><h3>Contract and authority</h3>
              <p>{WITNESSED_CRM_SPECIMEN.workflow.instruction}</p>
              <p>Visitor consent starts replay only; it authorizes no execution or mutation.</p>
            </article>
            <article>
              <span>Observed</span><h3>Customer records before and after</h3>
              <div className={styles.stateColumns}>
                <div><h4>Before the save</h4><StateList phase="before" /></div>
                <div><h4>After the save</h4><StateList phase="after" /></div>
              </div>
            </article>
            <article>
              <span>Verified</span><h3>How the change was checked</h3>
              <p>A separate check read all three records directly from the demo CRM before and after the save. It compared those results with the approved instruction and the recorded save.</p>
              <ul>
                <li>Acme: NEW <InlineArrow /> REVIEWED</li>
                <li>Globex: unchanged</li>
                <li>Initech: unchanged</li>
                <li>Only the approved record changed.</li>
              </ul>
              <a href={WITNESSED_CRM_SPECIMEN_PATH}>Compare beforeState and afterState in the recorded JSON</a>
            </article>
            <article>
              <span>Unresolved</span><h3>What this cannot prove</h3>
              <ul>{WITNESSED_CRM_SPECIMEN.limitations.map((item) => <li key={item}>{item}</li>)}</ul>
            </article>
          </div>

          <section className={styles.receiptCard} aria-labelledby="download-receipt-heading">
            <div>
              <span>Unsigned demonstration receipt</span>
              <h3 id="download-receipt-heading">Download and verify</h3>
            </div>
            <dl>
              <div><dt>Filename</dt><dd><code>{filename}</code></dd></div>
              <div><dt>Format and schema</dt><dd>JSON UTF-8 · witnessops.demo-receipt.v1</dd></div>
              <div><dt>SHA-256 of generated bytes</dt><dd><code>{receiptDigest ?? "Calculating…"}</code></dd></div>
              <div><dt>Signed</dt><dd>false</dd></div>
              <div><dt>No new execution</dt><dd>true</dd></div>
            </dl>
            <p>
              To check your downloaded file, run the command below and compare the result with the SHA-256 shown here. A match means the file contains the same bytes the browser prepared. It does not authenticate the publisher or prove the underlying event independently.
            </p>
            <p>
              The browser verification hashes the exact bytes prepared for download. It does not read the saved disk file.
            </p>
            <pre>sha256sum {filename}</pre>
            <div className={styles.actions}>
              <button type="button" onClick={downloadReceipt} disabled={!receiptDigest}>Download demo receipt</button>
              <button type="button" className={styles.secondaryButton} onClick={() => void verifyPreparedBytes()} disabled={!receiptDigest}>
                Verify generated receipt bytes
              </button>
              <button type="button" className={styles.secondaryButton} onClick={restartAtApproval}>Replay from approval</button>
            </div>
            <p className={styles.byteResult} role="status" data-ui-proof-id="receipt-byte-verification">
              {byteVerification === "match" ? "The exact bytes prepared for download match the displayed digest." : null}
              {byteVerification === "mismatch" ? "The prepared bytes do not match the displayed digest." : null}
            </p>
          </section>

          <aside className={styles.paidCta}>
            <span>{PUBLIC_AGENT_ACTION_OFFER.name.en}</span>
            <div><h3>Have an agent that can change a record?</h3><p>We test one consequential action in one agreed workflow and show what the evidence supports.</p></div>
            <Link href={buyerPublicOfferRequestHref("en", PUBLIC_AGENT_ACTION_OFFER.id)}>Request a security assessment <InlineArrow /></Link>
          </aside>
        </section>
      ) : null}
    </div>
  );
}
