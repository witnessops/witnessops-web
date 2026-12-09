# Public commercial route disposition — 2026-08-13

> **Historical / superseded.** The table below is the 2026-08-13 disposition. AI Agent Red Teaming at €2,500 excluding VAT is the only new-sales review. External Attack Surface Review is parked. Delivery timing is agreed in the signed statement of work.

## Amendment — 2026-10-09

Founder decision: the following historical records stay reachable by URL, keep their historical-record banners, and are removed from the sitemap, the English header, the Polish footer, and internal search. Each page sets `robots: { index: false, follow: true }`. `robots.txt` does not Disallow them.

| Route | 2026-10-09 outcome |
| --- | --- |
| `/catalog/workflows` | noindex, follow; not in sitemap or English header; service offer JSON-LD removed |
| `/catalog/professional-public-footprint-audit` and `/pl/catalog/professional-public-footprint-audit` | noindex, follow; not in sitemap |
| `/customer-security-review` and `/pl/customer-security-review` | noindex, follow; not in sitemap; sample and Polish library links point at the catalogue |
| `/access-change-proof-run` | permanent redirect to `/catalog` |

## Amendment — 2026-10-31

In this repository source revision, `/catalog/professional-public-footprint-audit`
and `/pl/catalog/professional-public-footprint-audit` serve the shared 410
withdrawal notice. This supersedes the 2026-10-09 reachable-page disposition
and the 2026-08-13 current-secondary row for new enquiries. The historical
identity and issued terms remain records, not current offers. Source state does
not establish deployment.

This record separates confirmed route behavior from unresolved commercial decisions. It does not retire an offer merely because its current name or catalog record looks old.

| Route or family | Classification | Implemented outcome | Evidence |
| --- | --- | --- | --- |
| `/` and `/pl` | current | Keep public, indexable, canonical, and paired EN/PL; lead with Agent Action Security Review | Founder commercial decision dated 2026-09-02 and the canonical offer contract in `16-agent-workflow-reconstruction-offer.md`. |
| `/catalog/workflows` | current primary offer | Keep public, indexable, and canonical | Agent Action Security Review: one consequential agent or automation action, €2,500 excl. VAT, beginning with a non-secret fit check and delivered within 10 working days after evidence rules are agreed. Agent Workflow Reconstruction is the delivery method. |
| `/catalog/offsec-external-exposure` and `/pl/catalog/offsec-external-exposure` | current | Keep public, indexable, canonical, and paired EN/PL | Authoritative External Attack Surface Review contract: €1,900 excl. VAT; one authorised internet-facing system; scope, caps, start gates, and retest unchanged. |
| `/catalog/professional-public-footprint-audit` and `/pl/catalog/professional-public-footprint-audit` | current secondary service | Keep public, indexable, canonical, paired EN/PL, and available only by request | Consent-based review of one professional and one primary firm using public professional sources only; €4,900 · excluding VAT; general request route; no direct payment or Stripe link. |
| `/catalog`, `/pricing`, `/contact` (`/review/request` 308-redirects here) and their genuine Polish equivalents | current | Keep public and indexable | Current buyer path and offer-correction contract. |
| `/catalog/offsec-local-audit` and `/pl/catalog/offsec-local-audit` | unresolved current offer | Keep public and indexable | The remediation brief explicitly prohibits retirement by inference. |
| `/catalog/offsec` | replacement available | Direct permanent redirect to `/catalog` | It is an aggregate of the same public security-review cards; `/catalog` is the complete current buyer catalogue. |
| `/access-change-proof-run` | replacement available | Direct permanent redirect to `/catalog/workflows` | The stale page itself says the active public request lane is the Proof-Backed Security Workflow. |
| `/catalog/workflow-s`, `/catalog/workflow-m`, `/catalog/workflow-l`, `/catalog/workflow-rerun` | replacement available | Direct permanent redirect to `/catalog/workflows` | These size-tier records describe the same bounded workflow family now represented by the situation-led workflow page. |
| `/catalog/operator-platform` | private preview | Keep accessible only by an unlisted direct URL; `noindex,nofollow`; exclude from sitemap and navigation | Page and catalog call the workspace private preview and state there is no public signup. |
| `/catalog/saas-demo`, `/catalog/saas-operator`, `/catalog/saas-team`, `/catalog/saas-fleet`, `/catalog/addon-seats-10`, `/catalog/addon-goal0-reader` | private preview | Return 404 through the dynamic catalog route; exclude from sitemap and navigation | Private-preview and demo-only catalog records are not current public commercial offers. |
| `/catalog/offsec-pilot` and `/pl/catalog/offsec-pilot` | unresolved | Return 404 through the dynamic catalog routes; exclude from sitemap and navigation; retain internal copy pending a decision | The pilot is omitted from the approved public buyer catalogue but has no defensible replacement or explicit retirement decision. |
| `/catalog/offsec-retainer`, `/catalog/offsec-proof-infra`, `/catalog/offsec-training-*`, `/catalog/sbom-min-elements` | unresolved future or adjacent offer | Return 404 through the dynamic catalog route; exclude from sitemap and navigation; retain catalog records pending a decision | Records advertise future or adjacent delivery models, but the available evidence does not authorize retirement or a misleading homepage redirect. |

The synthetic sample route `/review/sample-cases/external-exposure-assessment` retains its stable legacy slug. Its current introduction uses External Attack Surface Review; immutable package files retain the former Public Exposure Review title as historical artifact identity.
