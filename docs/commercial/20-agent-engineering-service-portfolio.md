# WitnessOps Agent Engineering — service portfolio

## Founder decision of 30 November 2026

**Approved for catalog source implementation and a scoped PR.** In the
30 November 2026 portfolio and catalog conversation, the Founder approved the
original three-service Agent Engineering portfolio and requested its addition
to the website catalog. This record preserves that approved presentation.

AI Agent Red Teaming remains the primary security offer under its
[existing contract](./19-agent-action-adversarial-testing-offer.md). The three
engineering services are **distinct offers**, not price variants, renamed
contracts or new scopes of the Agent Action Security Review. Existing
agreements, historical offers and the security-review intake retain their
identities and terms.

The approval covers source preparation and the scoped PR. It does not authorize
merge or production deployment. It establishes no completed delivery, customer
acceptance, demonstrated demand or delivery-readiness claim.

As of 9 December 2026 each public catalog card offers a service-specific quote by email. Operators use the proposed prices below when preparing that quote.

## Approved service descriptions

| Service | Description | Price | Timing and scope qualifier |
| --- | --- | --- | --- |
| **AI Agent Architecture Review** | Assess an existing agent or planned automation. Deliver architecture, security boundaries and an implementation roadmap. | **€750** | **1–2 working days** |
| **AI Agent Implementation Sprint** | Build one working business automation with integrations, approval controls, execution evidence and documentation. | **€1,500** | **5 working days · proposed scope** |
| **AI Agent Infrastructure** | Implement bounded agent execution infrastructure, MCP integrations, identity, permissions and operational monitoring. | **€5,000+** | **Individually scoped** |

**All prices are proposed, excluding VAT.** Approval of this portfolio retains
that public qualifier; it does not turn the displayed amounts into a confirmed
customer quotation. Confirm the customer's scope, fee, capacity and timing
before accepting an engagement. Do not add continuing operations or support
terms to these descriptions without a separate commercial decision.

Where WitnessOps builds a system, its assessment of that system must not be
marketed as independent.

## Catalog presentation and locale

Use the existing catalog indexes at `/catalog` and `/pl/catalog`, with an
Agent Engineering section alongside the separate AI Agent Red Teaming offer.
The approved English service names are intentionally retained on both language
versions. Polish descriptions, timing qualifiers and contact labels must
faithfully preserve the same meaning. Keep the EUR amounts and the proposed,
excluding-VAT qualification; this decision establishes no PLN conversion.

| Service | Catalog anchor |
| --- | --- |
| AI Agent Architecture Review | `ai-agent-architecture-review` |
| AI Agent Implementation Sprint | `ai-agent-implementation-sprint` |
| AI Agent Infrastructure | `ai-agent-infrastructure` |

The anchors identify presentation sections on both catalog pages. They are
**not** billing, SKU, `offerId`, `productId`, API or intake identities. Preserve
the existing AASR detail and request URLs and all historical route dispositions.

## Service-specific email enquiry

Each engineering card opens an email enquiry to **engage@mail.witnessops.com**,
with the selected service name in the subject:

`WitnessOps request — <approved service name>`

Reuse `publicContactMailto(productContactSubject(serviceName))` from the existing
public contact helpers. The English visible CTA is **Email about this service**;
its accessible name includes the selected service, and Polish copy preserves
the same action. Start with a short, non-secret description of the intended
workflow or system. Credentials and private customer evidence do not belong in
this initial enquiry.

This catalog change does not add the engineering services to the AASR request
form, API allowlist, verification or confirmation flow, or provider billing
configuration. An email enquiry is a request to discuss scope; it does not
reserve delivery capacity or authorize customer-system changes.

## Source acceptance and release boundary

Check both catalog pages for the three exact approved names, descriptions,
amounts, VAT note and timing qualifiers; their service-specific anchors and
email subjects; accessible, usable navigation; and the preserved AASR offer and
request path. Record actual source and test results in the scoped PR using the
repository's required checks.

A source commit, passing checks or an approved PR does not establish production
publication or correct runtime behavior. Merge and deployment retain their
separate decisions and evidence. This record does not rewrite issued customer
terms or reopen parked services.
