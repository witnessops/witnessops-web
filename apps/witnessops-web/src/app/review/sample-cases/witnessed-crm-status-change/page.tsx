import type { Metadata } from "next";
import { getCanonicalAlternates } from "@witnessops/config";

import { WitnessedActionReplay } from "./witnessed-action-replay";
import styles from "./witnessed-action.module.css";

export const metadata: Metadata = {
  title: "How Acme’s CRM status changed",
  description:
    "See the approved change to Acme’s status and compare three sample customer records before and after the save.",
  alternates: getCanonicalAlternates(
    "witnessops",
    "/review/sample-cases/witnessed-crm-status-change",
  ),
};

export default function WitnessedCrmStatusChangePage() {
  return (
    <main id="main-content" tabIndex={-1} className={styles.page} data-page="witnessed-crm-status-change">
      <header className={styles.hero}>
        <p className={styles.eyebrow}>CRM replay · Synthetic data</p>
        <h1>Only Acme’s status changed.</h1>
        <p className={styles.lead}>
          The agent had permission to change Acme’s status from NEW to REVIEWED. Compare all three records before and after the save to check that Globex and Initech kept their original status.
        </p>
        <p className={styles.replayBoundary}>
          This demo replays a completed run with fictional customers. Playing it makes no changes to any CRM.
        </p>
      </header>
      <WitnessedActionReplay />
    </main>
  );
}
