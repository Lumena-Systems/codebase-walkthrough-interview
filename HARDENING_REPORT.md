# Meridian Integrity and Hardening Report

**Status:** DELIVERY REPORT — implemented controls, verification evidence, and prioritized remaining work  
**Implementation status:** Mock-verifiable P0 integrity fixes implemented; 23/23 automated checks pass; manual after-fix acceptance pending  
**Product authority:** [`PRODUCT_CONTRACT.md`](./PRODUCT_CONTRACT.md)  
**Source brief:** [`README.md`](./README.md)

## 1. Purpose

The README requests:

1. High-impact fixes to the reported customer and accounting problems.
2. A prioritized report for issues not fixed.
3. System improvements that are inappropriate or impossible to implement fully in the mock environment.
4. Preventive, detective, and recovery controls that remain effective when engineers make mistakes.

This report is the prioritized issue register, implementation record, verification record, and remaining-work assessment for that deliverable.

No OPEN product decision from `PRODUCT_CONTRACT.md` is resolved merely by appearing here. Proposed fixes that depend on an OPEN decision remain blocked until that decision is approved.

## 2. Executive summary

The baseline application demonstrated the intended order-to-cash workflow but did not provide a trustworthy financial system of record.

The three incidents in the README had direct structural causes:

- **Price mismatches:** pricing was implemented repeatedly and different surfaces read different mutable or snapshotted values.
- **Historical revenue changes:** reports calculated revenue from mutable order-item prices rather than immutable posted invoice facts; posted invoice dates also remained editable.
- **Invoices believed sent but not received:** transmission state was optimistic, and invoices were marked sent before document rendering and attachment; durable retry/reconciliation/alerting remains future work.

This change set implements the mock-verifiable P0 controls:

- Finalized order and invoice immutability
- Stable revenue from finalized invoice facts
- Lifecycle-aware order/draft pricing consistency
- Atomic, conserved payment application
- Finalized-only, render-first transmission
- Isolated automated regression coverage for the reported incidents and related invariants

The system is materially safer, but the report does not claim a complete production guarantee. Exact financial arithmetic, closed-period enforcement, durable delivery workers/retries/reconciliation, audit/access controls, versioned migrations, and production Postgres verification remain prioritized work.

The recommended architecture remains a modular TypeScript monolith backed by Postgres. The expected scale does not justify microservices or a distributed event platform; it justifies strong domain boundaries, exact arithmetic, transactional commands, immutable posted facts, a durable transmission outbox/worker, reconciliation, and auditability.

## 3. Prioritization method

### P0 — Immediate financial/customer integrity

An issue is P0 when it can:

- Change historical financial results
- Mutate finalized customer documents
- Create or lose money
- Falsely claim that an invoice was transmitted
- Produce partial financial state
- Directly reproduce a founding customer escalation

### P1 — Required systemic hardening

An issue is P1 when it materially increases the likelihood, blast radius, or undetectability of a P0 incident, or blocks reliable operation at the stated scale.

### P2 — Engineering maturity and scale

An issue is P2 when it primarily affects maintainability, performance, usability, deployment maturity, or future risk without currently demonstrating direct financial corruption.

### Finding classifications

- **Confirmed violation:** Current behavior contradicts an EXPLICIT or accepted DERIVED requirement.
- **Integrity risk:** Current behavior can produce corruption or inconsistency, but the exact product policy may still need approval.
- **Product gap:** The README does not define the required behavior.
- **Operational gap:** Prevention may exist, but detection or recovery is inadequate.
- **Engineering improvement:** A proposed implementation mechanism rather than a product requirement.

## 4. Prioritized issue register

### Status legend

- **DONE** — implementation and automated regression verification are complete
- **PARTIAL** — a meaningful subset is complete; remaining scope is documented
- **TEST READY** — a verified fail-first regression exists; implementation is pending
- **BLOCKED** — a product decision or production-only dependency is required
- **NOT STARTED** — identified and prioritized, but not yet implemented

Current verification: 23 automated P0 tests passing, no active fail-first regressions, and manual after-fix acceptance pending.

### P0 summary

| ID | Status | Finding | Classification | Primary impact |
| --- | --- | --- | --- | --- |
| FIN-001 | DONE | Reports calculate revenue from mutable order items | Confirmed violation | Closed-period revenue changes |
| FIN-002 | DONE | Posted orders remain editable through the server | Confirmed violation | Finalized pricing and customer data can change |
| FIN-003 | DONE | Adding a permitted comment rerates a posted order | Confirmed violation | Harmless user action changes historical revenue |
| FIN-004 | DONE | Posted invoices can be posted repeatedly and rewritten | Confirmed violation | Final customer document is not immutable |
| FIN-005 | DONE | Posted invoice dates remain editable | Confirmed violation | Revenue can move between accounting periods |
| PRC-001 | PARTIAL | Pricing has multiple implementations and conflicting sources | Integrity risk | Customer-visible mismatches fixed; remaining duplicate write paths documented |
| PAY-001 | DONE | Payment applications can exceed received cash | Confirmed violation | System creates money that was never received |
| PAY-002 | PARTIAL | Payment application is non-atomic and concurrency-unsafe | Integrity risk | Mock transaction/concurrency checks pass; Postgres verification remains |
| ORD-001 | DONE | Order item IDs are not scoped to the order being updated | Integrity risk | One order request can mutate another order's item |
| TX-001 | DONE | Draft invoices can be transmitted | Confirmed violation | Mutable, unfinalized invoice reaches customer |
| TX-002 | DONE | Invoice is marked sent before PDF render/attachment succeeds | Confirmed violation | False transmission success |
| TX-003 | BLOCKED | Delivery has no durable failure, retry, or reconciliation workflow | Operational gap | Missing invoices remain unknown until overdue |
| CTL-001 | PARTIAL | Financial workflows lack encompassing transactions | Integrity risk | Crashes/errors leave partial state |

### P1 summary

| ID | Status | Finding | Classification | Primary impact |
| --- | --- | --- | --- | --- |
| MONEY-001 | BLOCKED | Monetary values use binary floating point and no approved rounding policy | Product gap / risk | Non-deterministic or irreconcilable amounts |
| RPT-001 | DONE | Revenue eligibility was undefined and reports included drafts | Product gap | Reports now include finalized invoices only |
| RPT-002 | BLOCKED | Report date-boundary and timezone semantics are undefined | Product gap / risk | Invoices may appear in the wrong range or period |
| CLOSE-001 | BLOCKED | No closed-period representation or enforcement exists | Product gap | Backdating remains preventable only by user discipline |
| PRC-002 | DONE | Rate edits do not synchronize stored draft invoices | Product gap / risk | Mutable orders and drafts now synchronize atomically |
| PRC-003 | BLOCKED | Rate/tier/combo inputs are not validated | Integrity risk | Negative, malformed, or excessive pricing rules |
| PRC-004 | DONE | Order-list response mixes a live total with stale stored line amounts | Integrity risk | List and detail lines/totals now share one pricing result |
| RATE-001 | BLOCKED | Rates are mutable singletons rather than versioned agreements | Architecture gap | Cannot reconstruct why a historical price was used |
| PAY-003 | PARTIAL | Invoice `amountPaid` duplicates application totals without reconciliation | Integrity risk | Command-level invariant enforced; background reconciliation remains |
| PAY-004 | DONE | Customer ownership, invoice balance, and invoice eligibility are unchecked | Product gap / risk | Cross-customer or invalid applications |
| PAY-005 | BLOCKED | Payment receipt accepts zero or negative amounts | Integrity risk / product gap | Cash ledger can be reduced or polluted |
| STATE-001 | BLOCKED | One invoice status conflates finalization, delivery, and payment | Product-model gap | Material states cannot be represented accurately |
| TX-004 | NOT STARTED | Missing portal/clearinghouse configuration falls back to `"unknown"` | Integrity risk | Invalid destination is treated as a valid submission |
| TX-005 | NOT STARTED | PDF renderer is fixed-size and not a durable document artifact | Integrity/operational risk | Large invoices fail; sent document cannot be proven |
| INV-001 | NOT STARTED | Duplicate invoice generation is unhandled after rerating writes | Integrity risk | Retry can mutate order pricing and then fail opaquely |
| ID-001 | BLOCKED | Order and invoice identifiers use `count + 1` | Integrity risk | Concurrency collisions and possible reuse |
| API-001 | BLOCKED | Write endpoints lack schema/range validation and typed errors | Integrity risk | Invalid data reaches financial workflows |
| IDEMP-001 | PARTIAL | Financial commands have no idempotency contract | Integrity risk | Retries/double-clicks duplicate effects |
| AUTH-001 | BLOCKED | API has no authentication, authorization, or trusted actor identity | Product/security gap | Any reachable client can perform financial actions |
| AUDIT-001 | BLOCKED | Financial changes lack actor, reason, and immutable audit history | Operational gap | Cannot attribute, investigate, or safely correct changes |
| RECON-001 | NOT STARTED | No automated financial or delivery reconciliation exists | Operational gap | Corruption remains undetected |
| TEST-001 | PARTIAL | No automated test suite protects financial invariants | Engineering/control gap | Regressions depend on code review alone |
| DB-001 | BLOCKED | Statuses and financial ranges lack database constraints | Integrity risk | Application mistakes persist invalid state |
| MIG-001 | NOT STARTED | Schema uses `db push` rather than versioned migrations | Engineering/operational gap | Production changes are not controlled or reversible |

### P2 summary

| ID | Status | Finding | Classification | Primary impact |
| --- | --- | --- | --- | --- |
| SCALE-001 | NOT STARTED | Orders and invoices are returned without pagination | Engineering improvement | Memory/latency degradation at stated scale |
| SCALE-002 | NOT STARTED | Order lists load all combos and price every order in application code | Engineering improvement | Read amplification and repeated computation |
| SCALE-003 | NOT STARTED | Payment list is silently capped at 100 without pagination | Confirmed UI/data limitation | Cash summary omits older payments |
| PRC-005 | NOT STARTED | Schema tier documentation says `minQty` while the API/code use `upTo` | Documentation defect | Engineers can configure tiers incorrectly |
| PRC-006 | BLOCKED | Duplicate product lines can bypass intended volume-tier aggregation | Product gap | Split lines may undercharge |
| UI-001 | NOT STARTED | No create-order UI exists despite documented API capability | Product surface gap | Workflow cannot be completed entirely in UI |
| UI-002 | NOT STARTED | Loading, keyboard, modal, and narrow-screen behavior is incomplete | Product quality gap | Accessibility and usability limitations |
| OPS-001 | NOT STARTED | Logging is unstructured and no metrics/traces are defined | Operational gap | Slow incident diagnosis |
| OPS-002 | NOT STARTED | No health/readiness endpoint or request correlation exists | Operational gap | Automation and incident tracing are weak |
| OPS-003 | NOT STARTED | Destructive reset/seed commands have no environment guard | Engineering risk | Operator error could wipe a misconfigured database |
| DEPLOY-001 | NOT STARTED | No production build/deployment/runtime definition exists | Engineering improvement | Production operation is unspecified |
| DOC-001 | NOT STARTED | Client package name still reflects an older finance-planning project | Repository hygiene | Confusing ownership and artifacts |

## 5. Detailed P0 findings

### FIN-001 — Reports calculate revenue from mutable order items

**Priority:** P0  
**Classification:** Confirmed violation  
**Requirements:** REV-001, REV-DER-001  
**Evidence:** `src/controllers/reportController.ts:27-42`

#### Baseline behavior

Invoices are selected by `issueDate`, but reported revenue is calculated from the associated order's current stored `OrderItem.unitPrice × quantity`.

Order-item prices are mutable and are rewritten when orders are saved or invoices are generated.

#### Customer impact

A prior month's revenue can change without adding an invoice to that month, directly reproducing the enterprise-customer escalation.

#### Root cause

The report does not read immutable accounting facts. It crosses back from an invoice into mutable operational order data.

#### Required outcome

Report results for unchanged prior-period invoice membership must remain stable.

DEC-REV-001 through DEC-REV-003 establish finalized-invoice eligibility, immutable stored total as the report amount, and immutable `issueDate` as the accounting-period date.

#### Proposed remediation

- Resolve the canonical posted amount and revenue-eligibility decisions.
- Read only immutable finalized invoice facts.
- Add regression tests proving rate edits, comments, and unrelated order operations cannot change prior-period results.
- Add a reconciliation that compares invoice totals, invoice lines, and report aggregates.

#### Controls

- **Prevent:** Immutable report source; posted-date lock.
- **Detect:** Stored period control totals and repeat-run comparison.
- **Recover:** Identify affected invoices and issue auditable adjustments rather than rewriting posted history.

---

### FIN-002 — Posted orders remain editable through the server

**Priority:** P0  
**Classification:** Confirmed violation  
**Requirements:** ORD-005, INV-DER-001  
**Evidence:** `src/controllers/orderController.ts:221-336`

#### Baseline behavior

The UI disables core edits after posting, but `saveOrder` performs no server-side invoice-status check.

#### Customer impact

Direct API calls, future UI mistakes, or internal integrations can change the customer, order date, notes, quantities, rate links, and pricing associated with a posted invoice.

#### Root cause

The lifecycle invariant is implemented as presentation logic rather than a domain rule.

#### Proposed remediation

- Enforce the posted-order mutation rule in the server/domain boundary.
- Separate comment creation from financial order mutation.
- Reject prohibited changes before any writes occur.
- Add integration tests that bypass the UI.

#### Controls

- **Prevent:** Server guard plus transaction/database constraint where practical.
- **Detect:** Reconcile posted-invoice snapshots against protected source metadata.
- **Recover:** Flag existing mismatches for manual review and adjustment.

---

### FIN-003 — Adding a comment rerates a posted order

**Priority:** P0  
**Classification:** Confirmed violation  
**Requirements:** ORD-005, ORD-006, ORD-DER-001  
**Evidence:** `src/controllers/orderController.ts:279-335`

#### Baseline behavior

A comment-only request creates the comment and then unconditionally rerates every order item.

#### Customer impact

An explicitly allowed, seemingly harmless action can change the mutable values used by reports, altering historical revenue.

#### Root cause

Commenting and financial saving share one command with unconditional side effects.

#### Proposed remediation

- Introduce a comment-only operation or early comment path with no financial writes.
- Apply posted-state validation before any other mutation.
- Test that comments preserve order prices, invoice facts, and report results.

#### Controls

- **Prevent:** Command separation and write-set minimization.
- **Detect:** Audit/reconciliation of financial writes initiated by non-financial actions.
- **Recover:** Reconstruct affected report values from immutable invoice facts.

---

### FIN-004 — Posted invoices can be posted repeatedly and rewritten

**Priority:** P0  
**Classification:** Confirmed violation  
**Requirements:** INV-004, INV-005, INV-DER-001, INV-DER-002  
**Evidence:** `src/controllers/invoiceController.ts:202-266`

#### Baseline behavior

`postInvoice` does not require `DRAFT`. Every invocation recalculates lines from current rates, deletes existing lines, rewrites the total, and sets a new `postedAt`.

#### Customer impact

A finalized invoice can silently acquire different prices, dates, or posting evidence.

#### Root cause

Posting is implemented as a repeatable recalculation endpoint rather than a one-way state transition.

#### Proposed remediation

- Require DRAFT as the source state.
- Make posting one atomic command.
- Compute and persist final lines exactly once.
- Reject or safely return the prior result for duplicate requests after the idempotency decision is approved.

#### Controls

- **Prevent:** State guard, transaction, immutable fields, idempotency.
- **Detect:** Posted invoice checksum/version invariant.
- **Recover:** Adjustment workflow; never destructive reposting.

---

### FIN-005 — Posted invoice dates remain editable

**Priority:** P0  
**Classification:** Confirmed violation  
**Requirements:** INV-005, INV-DER-001, REV-001  
**Evidence:** `src/controllers/invoiceController.ts:117-129`

#### Baseline behavior

Issue and due dates can be updated in every invoice status.

#### Customer impact

Changing a posted issue date moves revenue between reporting periods without creating an invoice.

#### Root cause

Date editing has no lifecycle guard, and there is no period-close enforcement.

#### Proposed remediation

- Allow date changes only while the invoice is mutable.
- Resolve closed-period representation and timezone semantics.
- Test that posted invoices cannot be rebucketed.

#### Controls

- **Prevent:** Posted-date lock and optional period lock.
- **Detect:** Report-period membership reconciliation.
- **Recover:** Auditable correction in an allowed period.

---

### PRC-001 — Pricing has multiple implementations and conflicting sources

**Priority:** P0  
**Classification:** Integrity risk  
**Requirements:** PRC-001–005, AC-PRICE-001  
**Evidence:** `src/controllers/orderController.ts`, `src/controllers/invoiceController.ts`, `prisma/seed.ts`

#### Baseline behavior

Tiering, floors/ceilings, blended pricing, and combos are independently implemented across reads, saves, invoice generation, draft sync, posting, and seeding. Surfaces also read a mix of current rates, stored order prices, and invoice snapshots.

#### Customer impact

Equivalent orders can display or persist different numbers, directly matching the reported order-table/detail/invoice discrepancies.

#### Root cause

No authoritative pricing calculation or explicit mutable-versus-finalized source model exists.

#### Proposed remediation

- Resolve remaining pricing decisions in `PRODUCT_CONTRACT.md`.
- Extract one pure, testable pricing calculation with explicit inputs and outputs.
- Use it for every mutable pricing surface and final posting.
- Ensure finalized views read immutable snapshots rather than repricing.
- Add golden boundary/floor/ceiling/combo tests after rounding and stacking decisions are approved.

#### Controls

- **Prevent:** One pricing authority and exact arithmetic.
- **Detect:** Cross-surface consistency checks and property-based tests.
- **Recover:** Reprice mutable documents; use adjustments for finalized documents.

---

### PAY-001 — Payment applications can exceed received cash

**Priority:** P0  
**Classification:** Confirmed violation  
**Requirements:** PAY-003, PAY-DER-001  
**Evidence:** `src/controllers/paymentController.ts:42-68`

#### Baseline behavior

The backend accepts applications without checking the payment's remaining unapplied amount.

#### Customer impact

Meridian can allocate more money than it recorded as received, producing negative unapplied cash and inaccurate invoice balances.

#### Proposed remediation

- Calculate existing plus requested applications under a transaction.
- Reject requests exceeding recorded cash.
- Resolve invoice-balance, ownership, eligibility, and overpayment policies separately.

#### Controls

- **Prevent:** Conservation validation under lock/transaction.
- **Detect:** Payment amount versus application sum reconciliation.
- **Recover:** Auditable reversal/reapplication workflow.

---

### PAY-002 — Payment application is non-atomic and concurrency-unsafe

**Priority:** P0  
**Classification:** Integrity risk  
**Requirements:** PC-003–005, PAY-DER-001  
**Evidence:** `src/controllers/paymentController.ts:42-68`

#### Baseline behavior

Applications are processed sequentially. Each row is created before its invoice is read and updated. Concurrent requests can read the same `amountPaid` and overwrite one another.

#### Customer impact

- A batch may partially apply.
- Application rows can disagree with `Invoice.amountPaid`.
- Concurrent applications can lose invoice paid-amount updates.

#### Proposed remediation

- Resolve batch-failure semantics.
- Apply the batch in one transaction.
- Lock or atomically update affected payment/invoice rows on Postgres.
- Derive or reconcile `amountPaid` from applications.
- Add idempotency for retryable commands.

#### Controls

- **Prevent:** Transaction, row locking/serialization, idempotency.
- **Detect:** `amountPaid = sum(applications)` invariant.
- **Recover:** Rebuild cache from immutable applications and queue mismatches.

---

### ORD-001 — Order item IDs are not scoped to the target order

**Priority:** P0  
**Classification:** Integrity risk  
**Requirements:** PC-003–005, ORD-005  
**Evidence:** `src/controllers/orderController.ts:273-277`

#### Baseline behavior

`saveOrder(orderId, { items })` updates each supplied item by item ID alone and does not verify that the item belongs to `orderId`.

#### Customer impact

A malformed or malicious request for one order can alter quantities on another order, including an order associated with a finalized invoice.

#### Proposed remediation

- Validate item ownership before mutation.
- Update using both order and item identity or reject the entire request.
- Apply posted-order checks to every affected record.
- Add cross-order mutation tests.

#### Controls

- **Prevent:** Ownership validation and scoped writes.
- **Detect:** Audit logs and posted-order invariant scan.
- **Recover:** Restore mutable orders from audit history; adjust finalized records.

---

### TX-001 — Draft invoices can be transmitted

**Priority:** P0  
**Classification:** Confirmed violation  
**Requirements:** TX-DER-002  
**Evidence:** `src/controllers/invoiceController.ts:269-309`

#### Baseline behavior

`sendInvoice` performs no lifecycle check. The UI also exposes Send for draft invoices.

#### Customer impact

A customer can receive an invoice whose total and lines are still expected to change.

#### Proposed remediation

- Require a finalized invoice state before transmission.
- Enforce the rule server-side.
- Disable or hide invalid UI actions as a secondary guard.

---

### TX-002 — Invoice is marked sent before PDF render/attachment succeeds

**Priority:** P0  
**Classification:** Confirmed violation  
**Requirements:** TX-002, TX-DER-001  
**Evidence:** `src/controllers/invoiceController.ts:275-307`

#### Baseline behavior

The external stub runs, a transmission is inserted, and the invoice becomes `SENT` before PDF generation and attachment.

#### Customer impact

The system can claim success when no usable invoice document was attached.

#### Proposed remediation

- Resolve the delivery-state model.
- Persist a transmission attempt.
- Render/store the immutable document.
- Attempt handoff.
- Record evidence-backed success or failure.
- Update invoice-level delivery state only when its approved criterion is satisfied.

---

### TX-003 — Delivery has no durable failure, retry, or reconciliation workflow

**Priority:** P0  
**Classification:** Operational gap  
**Requirements:** TX-003, PC-004, PC-005  
**Evidence:** `src/services/transmission.ts`, `src/controllers/invoiceController.ts:312-326`

#### Baseline behavior

- Email and API stubs return immediate success.
- Portal progress advances only when manually refreshed.
- No failure state, retry schedule, timeout policy, dead-letter handling, automatic polling, or alert exists.

#### Customer impact

Missing invoices remain unknown until the customer reports nonreceipt or payment becomes overdue.

#### Proposed remediation

In production:

- Durable transmission-attempt records
- Transactional outbox
- Background worker
- Provider idempotency keys
- Webhook and/or automatic polling
- Retry/backoff policy
- Terminal failure states
- Reconciliation and operator work queue
- Alert threshold approved by product/operations

The mock can implement the state model and failure-aware service boundary, but cannot prove real provider delivery.

#### Controls

- **Prevent:** Durable idempotent handoff.
- **Detect:** Poll/webhook reconciliation and stuck-attempt alerts.
- **Recover:** Retry, fallback channel, and operator resolution.

---

### CTL-001 — Financial workflows lack encompassing transactions

**Priority:** P0  
**Classification:** Integrity risk  
**Requirements:** PC-003–005  
**Evidence:** `src/controllers/orderController.ts`, `src/controllers/invoiceController.ts`, `src/controllers/paymentController.ts`

#### Baseline behavior

Order creation/save, invoice generation/draft rebuild/posting, payment application, and transmission bookkeeping perform multiple dependent writes without one atomic boundary.

#### Customer impact

An error or process interruption can leave:

- Empty or partially created orders
- Rerated orders without invoices
- Invoices with deleted but unrecreated lines
- Partial payment batches
- Statuses inconsistent with transmission records

#### Proposed remediation

- Define each financial command's atomic write set.
- Execute it in a database transaction.
- On Postgres, use appropriate row locks or serialization for read-modify-write paths.
- Keep external network calls outside database transactions and coordinate them with an outbox/state machine.

## 6. Detailed P1 findings

### MONEY-001 — Floating-point money and missing rounding policy

**Priority:** P1  
**Classification:** Product gap / integrity risk  
**Requirements:** OPEN-MONEY-001  
**Evidence:** `prisma/schema.prisma`, repeated JavaScript number arithmetic

The current schema and calculations use binary floating point. The README specifies fractional rates and blended prices but does not define currency, precision, or rounding.

#### Proposed next step

Approve:

- Currency support
- Rate precision
- Intermediate calculation precision
- Line rounding point
- Rounding method
- Total reconciliation rule

Then migrate to an exact representation appropriate to those decisions. Integer cents alone are insufficient for rates such as `$0.085`; exact decimal rates plus integer/decimal finalized amounts may be appropriate.

---

### RPT-001 — Revenue eligibility was undefined and reports included drafts

**Priority:** P1  
**Classification:** Product gap — resolved and implemented  
**Requirements:** DEC-REV-001, DEC-REV-002, DEC-REV-003  
**Evidence:** `src/controllers/reportController.ts:28-38`

Before remediation, the report did not filter finalization state and read mutable order items.

Approved behavior now includes invoices with finalization evidence (`postedAt != null`), reads immutable `Invoice.total`, and buckets by immutable `issueDate`. DRAFT invoices are excluded.

---

### RPT-002 — Date-boundary and timezone semantics are undefined

**Priority:** P1  
**Classification:** Product gap / integrity risk  
**Requirements:** OPEN-CLS-002  
**Evidence:** `src/controllers/reportController.ts:27-60`

Date strings are parsed directly into JavaScript `Date`. A `to` date becomes an instant used with `lte`, which may exclude invoices later on that calendar date. Quarter/year bucketing uses process-local date methods.

Approve accounting timezone, inclusive/exclusive range semantics, and period-defining date before changing behavior.

---

### CLOSE-001 — No closed-period representation or enforcement

**Priority:** P1  
**Classification:** Product gap  
**Requirements:** CLS-001, CLS-002, OPEN-CLS-001

The close happens externally, but Meridian has no record or input that identifies a closed month. It therefore cannot enforce the README's prohibition on dating invoices into one.

#### Proposed options

1. A first-class accounting-period lock.
2. An externally managed cutoff supplied to Meridian.
3. Another explicit integration with the customer's close process.

Posted immutability and stable report sources are required independently of the chosen close mechanism.

---

### PRC-002 — Rate edits do not synchronize stored draft invoices

**Priority:** P1  
**Classification:** Product gap / integrity risk  
**Requirements:** OPEN-PRC-001  
**Evidence:** `src/controllers/rateController.ts:46-60`, `src/controllers/invoiceController.ts:132-198`

A rate edit changes only the rate row. Existing stored draft lines remain unchanged until an order save invokes synchronization, while order reads immediately use current rates.

Resolve whether rate changes alone should update existing drafts. Then make draft reads, persistence, and posting conform to that decision.

---

### PRC-003 — Pricing inputs are not validated

**Priority:** P1  
**Classification:** Integrity risk / product gap  
**Requirements:** OPEN-API-001, pricing ambiguities in Product Contract §8.3

Rates, tiers, combo percentages, quantities, floors, and ceilings have no approved or enforced ranges. Malformed schedules can undercharge, overcharge, skip quantities, or produce negative values.

The product contract must approve valid ranges and malformed-schedule behavior before enforcement is implemented.

---

### PRC-004 — Order-list response mixes live totals with stale lines

**Priority:** P1  
**Classification:** Integrity risk  
**Evidence:** `src/models/order.ts:47-76`, `src/controllers/orderController.ts:21-66`

`toOrderModel` maps stored order-item prices and amounts. `listOrders` then recomputes only `model.total` from current rates, leaving `items[].unitPrice` and `items[].amount` unchanged.

An API consumer can therefore receive a response where `order.total !== sum(order.items[].amount)`.

#### Proposed remediation

- Return a consistently priced order DTO from the authoritative pricing calculation, or
- Use a list DTO that omits line-level financial values.
- Add a response invariant test.

---

### RATE-001 — Mutable rates lack agreement history

**Priority:** P1  
**Classification:** Architecture gap  
**Evidence:** `prisma/schema.prisma:38-53`, `src/controllers/rateController.ts:48-60`

Each customer/product has one mutable rate row. `effectiveDate` exists but does not select a version.

#### Impact

- Historical agreement reconstruction is impossible from rates alone.
- Audit cannot explain which commercial terms produced a price.
- Future date-effective pricing cannot be represented safely.

#### Proposed remediation

After effective-date semantics are approved, use immutable rate versions with validity ranges and retain the exact pricing evidence used by finalized invoice lines.

---

### PAY-003 — `amountPaid` duplicates application totals

**Priority:** P1  
**Classification:** Integrity risk  
**Requirements:** OPEN-ST-004  
**Evidence:** `prisma/schema.prisma:105-156`, `src/controllers/paymentController.ts:56-65`

Invoice `amountPaid` is incrementally maintained while payment applications independently record the same fact. No invariant or reconciliation guarantees equality.

Resolve whether `amountPaid` is derived or cached. If cached, update it transactionally and reconcile it against applications.

---

### PAY-004 — Ownership, balance, and eligibility checks are absent

**Priority:** P1  
**Classification:** Product gap / integrity risk  
**Requirements:** OPEN-PAY-001, OPEN-PAY-002  
**Evidence:** `src/controllers/paymentController.ts:42-68`

Applications do not verify:

- Payment and invoice customer match
- Invoice has remaining balance
- Invoice state is eligible
- Application is positive

These are not all explicitly decided by the README. Resolve the product policies, then enforce them in the same atomic command as payment conservation.

---

### PAY-005 — Payment receipt accepts zero or negative amounts

**Priority:** P1  
**Classification:** Integrity risk / product gap  
**Requirements:** OPEN-API-001  
**Evidence:** `src/controllers/paymentController.ts:26-39`

`recordPayment` persists the supplied amount without range validation.

The README defines a payment as cash received, which strongly suggests a positive amount, but reversal/refund behavior is not specified. Approve the valid receipt range and model reversals explicitly rather than overloading negative receipts.

---

### STATE-001 — Invoice status conflates finalization, delivery, and payment

**Priority:** P1  
**Classification:** Product-model gap  
**Requirements:** OPEN-ST-005, OPEN-STATE-001  
**Evidence:** `prisma/schema.prisma:105-122`

One linear value cannot represent:

- Posted but fully paid before delivery
- Delivered and partially paid
- Delivery failed but later paid
- Multiple transmission attempts with mixed outcomes

Model finalization, delivery, and payment as independent dimensions unless a simpler approved model can represent every required scenario.

---

### TX-004 — Missing destination configuration falls back to `"unknown"`

**Priority:** P1  
**Classification:** Integrity risk  
**Evidence:** `src/controllers/invoiceController.ts:275-283`

Portal/API submission continues when required customer identifiers are absent.

Reject unsupported channel/customer combinations before creating a success state. Provide a clear operator-facing configuration error.

---

### TX-005 — PDF rendering is fixed-size and non-durable

**Priority:** P1  
**Classification:** Integrity / operational risk  
**Requirements:** OPEN-TX-003  
**Evidence:** `src/services/pdf.ts`

The renderer:

- Uses a fixed 64 KiB buffer
- Throws on overflow
- Produces a minimal text-like payload rather than a durable document artifact
- Does not store document identity, checksum, or immutable content reference

Approve supported document size and format. Persist the exact finalized document or a reproducible immutable snapshot/checksum so delivery can be proven.

---

### INV-001 — Duplicate invoice generation is unhandled after rerating writes

**Priority:** P1  
**Classification:** Integrity risk  
**Requirements:** INV-001, IDEMP-001  
**Evidence:** `src/controllers/invoiceController.ts:42-114`, `prisma/schema.prisma:105-122`

Invoice generation rerates and writes order items before attempting to create an invoice. If an invoice already exists, the unique `orderId` constraint causes creation to fail after those earlier writes.

#### Proposed remediation

- Check and lock the order/invoice relationship within a transaction.
- Decide whether duplicate generation returns the existing draft or a stable conflict.
- Do not mutate order pricing on a rejected duplicate request.

---

### ID-001 — Count-based identifier generation

**Priority:** P1  
**Classification:** Integrity risk / product gap  
**Requirements:** OPEN-ID-001  
**Evidence:** `src/controllers/orderController.ts:132-136`, `src/controllers/invoiceController.ts:37-40`

Concurrent requests can generate the same next value. Deletion may allow reuse.

Approve uniqueness, ordering, gaps, and reuse semantics; then use a Postgres sequence or another concurrency-safe allocator.

---

### API-001 — Missing validation and typed errors

**Priority:** P1  
**Classification:** Integrity risk  
**Requirements:** OPEN-API-001  
**Evidence:** `src/views`, `src/server.ts:10-13`

Raw request values enter controllers and every error is exposed as HTTP 500.

After input rules are approved:

- Validate at the boundary.
- Use stable domain error codes.
- Map malformed input, conflicts, missing records, and unexpected failures appropriately.
- Avoid exposing raw internal errors.

---

### IDEMP-001 — No idempotency contract

**Priority:** P1  
**Classification:** Integrity risk / product gap  
**Requirements:** INV-DER-002, OPEN-TX-002

Posting, invoice generation, transmission, and payment application may be retried after client/network uncertainty.

Approve per-command duplicate behavior. Use idempotency keys or immutable command records where duplicate effects would be harmful.

---

### AUTH-001 — No authentication, authorization, or trusted actor identity

**Priority:** P1  
**Classification:** Product/security gap  
**Evidence:** `src/server.ts`, `src/views`, client-supplied comment author in `src/controllers/orderController.ts:279-285`

The API has no authenticated principal or authorization checks. If reachable by an untrusted network client, every financial command is exposed and audit identity can be spoofed.

The README does not define users, roles, or tenancy. Before designing authorization, approve:

- Who operates Meridian
- Whether customers have direct access
- Which roles may price, post, send, apply cash, close periods, and correct records
- Tenant/customer data boundaries

---

### AUDIT-001 — No immutable audit history

**Priority:** P1  
**Classification:** Operational gap  
**Evidence:** Financial models generally lack actor, reason, version, and before/after evidence.

The system cannot reliably answer:

- Who changed a rate, order, invoice date, or payment?
- Why was it changed?
- What was the previous value?
- Which records and reports were affected?

Add actor attribution, reason codes where appropriate, immutable events, and protected retention after authorization requirements are approved.

---

### RECON-001 — No automated reconciliation

**Priority:** P1  
**Classification:** Operational gap  
**Requirements:** PC-004, PC-005

Recommended invariant jobs:

- Posted invoice total equals immutable line sum
- Posted invoice checksum never changes
- Invoice paid amount equals application sum
- Payment application sum does not exceed received amount
- Report period control total remains stable for unchanged membership
- Every sent/delivered invoice has supporting transmission/document evidence
- No transmission remains non-terminal beyond its approved threshold

Violations should create actionable records and alerts rather than only logs.

---

### TEST-001 — No automated financial-invariant tests

**Priority:** P1  
**Classification:** Engineering/control gap

The repository has no unit, integration, or end-to-end tests.

Minimum suite:

- Pure pricing examples and boundary properties
- Order/draft synchronization
- Posting immutability and retries
- Comment isolation
- Stable prior-period reporting
- Payment conservation/concurrency
- Transmission failure ordering
- API-level lifecycle enforcement

---

### DB-001 — Missing database-level constraints

**Priority:** P1  
**Classification:** Integrity risk

Statuses and methods are free-form strings, and most financial ranges have no database constraints.

After product decisions are approved, enforce invariants at the lowest practical layer using:

- Enums/check constraints
- Unique constraints
- Foreign-key ownership
- Nonnegative/range constraints
- Immutable-state triggers only where application transactions cannot provide sufficient protection

Avoid duplicating complex pricing policy in database triggers.

---

### MIG-001 — No versioned migration strategy

**Priority:** P1  
**Classification:** Engineering/operational gap

The repository uses Prisma `db push` and has no migration history.

Production Postgres requires reviewed forward migrations, data backfills, compatibility sequencing, validation, and rollback/roll-forward plans.

## 7. Detailed P2 findings

### SCALE-001 — Unpaginated order and invoice lists

Both list endpoints load all records and nested relations. At the stated customer/order volume, introduce cursor-based pagination, stable sorting, filters, and summary queries.

### SCALE-002 — Read-time application pricing amplification

Order listing loads every combo and recalculates every order in application code. After pricing semantics are centralized, profile the real workload and introduce bounded queries/caching only where evidence supports it.

### SCALE-003 — Payment list silently caps at 100

`listPayments` uses `take: 100`, but the API exposes no pagination metadata or continuation. The Cash Application page computes received and unapplied totals from this truncated set, making its summary inaccurate once more than 100 payments exist.

Evidence:

- `src/controllers/paymentController.ts:9-15`
- `client/src/pages/CashApplicationPage.tsx:19-28`

### PRC-005 — Tier schema documentation disagrees with the API

The Prisma schema comment describes tier objects using `minQty`, while the README, models, UI, and pricing code use `upTo`.

Evidence:

- `prisma/schema.prisma:38-46`
- `README.md:100`
- `src/models/rate.ts:9-17`

Correct documentation and enforce one validated tier schema before extending pricing behavior.

### PRC-006 — Duplicate product lines may bypass aggregate volume pricing

The order model permits the same product on multiple lines. Current pricing evaluates each line independently, so splitting one quantity across lines may produce a different tier charge than one aggregated line.

The README does not define whether tiers apply per line or per product total. Record and approve that decision before treating either result as correct.

### UI-001 — Missing create-order UI

The README documents `POST /api/orders`, but the UI only lists and edits seeded orders. Decide whether complete user-driven order creation belongs in this product revision.

### UI-002 — Accessibility and responsive gaps

Clickable table rows are not keyboard controls; modals lack complete focus management; detail loading often renders blank; wide tables and the fixed sidebar do not adapt fully to narrow screens.

These are real quality issues but rank below financial integrity.

### OPS-001 — Insufficient operational telemetry

Only console output exists. Add structured logs, correlation/command IDs, domain metrics, traces around external calls, dashboards, and alerts tied to approved service objectives.

### OPS-002 — Missing health/readiness and request correlation

The API provides no health/readiness endpoint and no correlation identifier across HTTP requests, financial commands, database writes, and transmission attempts.

Add these as operational controls when defining the production runtime.

### OPS-003 — Destructive database commands lack an environment guard

`db:reset` force-resets and seeds the configured database, while `db:seed` also wipes all records. These are appropriate local tools but dangerous if pointed at a production-like database.

Add explicit environment/database allowlisting before production operational tooling is introduced.

### DEPLOY-001 — Missing production operation model

There is no production server build, container/process definition, client hosting configuration, environment strategy, or worker deployment.

### DOC-001 — Package naming drift

The client package is still named `finance-planning-client`, likely inherited from a prior exercise. Rename when repository hygiene work is undertaken.

## 8. Proposed architecture

### 8.1 Keep a modular monolith

The expected volume is comfortably within a well-designed Postgres-backed monolith. Recommended module boundaries:

- Catalog and rate agreements
- Pricing
- Orders
- Invoicing/posting
- Payments/cash application
- Transmission
- Reporting/reconciliation
- Audit

Each module should expose explicit commands and queries rather than sharing mutable ORM operations across controllers.

### 8.2 Separate mutable operational data from immutable accounting facts

```text
Mutable rates/order
    → deterministic pricing
    → mutable draft invoice
    → atomic posting
    → immutable posted invoice/document
    → reporting, delivery, and payment reference immutable facts
```

Corrections to posted facts should use an approved compensating workflow, not edits.

### 8.3 Transactional command layer

Commands such as create order, generate invoice, synchronize draft, post invoice, and apply payment should:

1. Validate product invariants.
2. Load/lock the required state.
3. Compute the complete write set.
4. Commit atomically.
5. Emit an outbox/audit event.

External network calls must not occur while a database transaction is held.

### 8.4 Durable transmission pipeline

```text
Posted invoice
    → immutable document
    → outbox record
    → background worker
    → provider handoff
    → webhook/poll reconciliation
    → terminal evidence-backed state
    → alert/operator queue on failure or timeout
```

### 8.5 Reconciliation as a product feature

The CEO's requested guarantee cannot rely only on prevention. Reconciliation must continuously prove that financial and delivery invariants remain true.

## 9. Preventive, detective, and recovery control matrix

| Domain | Prevent | Detect | Recover |
| --- | --- | --- | --- |
| Pricing | One pricing authority; exact arithmetic; validated rules | Cross-surface/golden/property tests | Reprice mutable documents; adjust finalized documents |
| Posting | One-way transactional transition; immutable facts; idempotency | Posted checksum and line-total reconciliation | Credit/debit/void workflow after approval |
| Revenue | Report from immutable eligible facts; lock posted dates | Period control totals and membership checks | Auditable adjustment in an allowed period |
| Payments | Conservation, ownership/balance checks, transaction/locks | Payment/application and invoice/application reconciliation | Reversal/reapplication workflow |
| Transmission | Posted-only send; durable document; outbox/idempotency | Provider reconciliation, stuck-job alerts, document evidence | Retry, fallback channel, operator work queue |
| Access/audit | Authentication, authorization, scoped commands | Audit review and anomalous-change alerts | Revoke access; compensating financial action |
| Schema | Constraints and versioned migrations | Migration validation and invariant scans | Roll-forward repair and tested backfill |

## 10. Proposed implementation sequence

This sequence is based on customer/financial impact, not estimated duration.

### Phase 0 — Resolve only blocking product decisions

- [x] Revenue-eligible invoice states and canonical amount (DEC-REV-001 through DEC-REV-003)
- Money precision and rounding
- Posted-order display after rate changes
- Rate-change effect on drafts
- [x] Payment ownership/balance/eligibility (DEC-PAY-001 through DEC-PAY-003)
- Delivery-state definitions

### Phase 1 — Establish regression harness

- Add a test runner and isolated database setup.
- Encode the confirmed incidents before changing behavior.
- Add pure pricing examples after unresolved pricing decisions are approved.

### Phase 2 — Freeze posted facts and stabilize revenue

- Server-enforced posted-order mutation guard
- Comment-only non-financial path
- One-way transactional posting
- Posted invoice date lock
- Immutable revenue source
- Existing-data reconciliation

### Phase 3 — Protect cash application

- [x] Payment conservation
- [x] Approved ownership/balance/state validation
- [x] Atomic application batches
- [x] Serializable transaction and atomic cache updates
- [x] Command-level `amountPaid` reconciliation
- [ ] Controlled Postgres concurrency verification
- [ ] Background `amountPaid` reconciliation job

### Phase 4 — Centralize pricing

- [x] Shared deterministic pricing module for mutable reads, posting, and rate synchronization
- [x] Consistent mutable order and draft behavior
- [x] Frozen finalized-order display matching invoice facts
- [ ] Migrate remaining create/save/draft-generation/seed calculation copies
- [ ] Validated tier/combo inputs
- [ ] Exact arithmetic after approved money policy
- [ ] Rate-version roadmap

### Phase 5 — Make transmission truthful

- [x] Finalized-only transmission
- [x] Render document before provider handoff
- [x] Atomic successful transmission/invoice bookkeeping
- [ ] Durable document storage and checksum
- [ ] Failure-aware attempt state
- [ ] Separate delivery state
- [ ] Outbox/worker/retry/reconciliation design

### Phase 6 — Add systemic safeguards

- Idempotency
- Audit trail
- Reconciliation jobs
- Database constraints
- Versioned migrations
- Structured telemetry and alerts
- Closed-period mechanism after approval

### Phase 7 — Scale and product quality

- Pagination and summary queries
- UI completeness/accessibility
- Deployment/runtime hardening
- Repository hygiene

## 11. Mock-environment limitations

The following cannot be honestly completed as production guarantees using only the provided stubs:

- Proving real email delivery or bounce processing
- Proving external portal upload completion
- Proving clearinghouse acceptance/rejection behavior
- Running durable background workers
- Testing production Postgres locks and failure modes in SQLite
- Establishing real alert routing and on-call ownership
- Migrating/reconciling an existing production data set

The mock can still implement and test:

- Correct state transitions
- Failure-aware interfaces
- Durable-attempt/outbox schema
- Idempotency behavior
- Reconciliation logic against fake providers
- Transaction boundaries compatible with Postgres

## 12. Implemented changes

### Order mutation and comment isolation

**Status:** Implemented; automated verification complete, manual after-fix verification pending  
**Issues:** FIN-002, FIN-003, ORD-001; prevents the demonstrated FIN-001 comment path  
**Requirements:** ORD-005, ORD-006, ORD-DER-001  
**Files:** `src/controllers/orderController.ts`, `tests/p0-integrity.test.ts`

Changes:

- Core-field changes are rejected when an order has a finalized invoice.
- Comment-only requests use a nonfinancial path that does not reprice order items or synchronize invoice lines.
- Submitted order-item IDs are validated against the target order before any write.
- Empty/nonfinancial requests no longer trigger repricing.

Tests:

- FIN-001/FIN-003 comment isolation and revenue stability
- FIN-002 finalized-order mutation rejection
- ORD-001 cross-order item mutation rejection

Remaining limitations:

- Multi-write mutable-order changes are still non-transactional under CTL-001.
- The global API error handler still maps domain rejections to HTTP 500 pending OPEN-API-001.
- Manual after-fix acceptance remains to be recorded.

### One-way invoice posting and finalized-date lock

**Status:** Implemented; automated verification complete, manual after-fix verification pending  
**Issues:** FIN-004, FIN-005, CTL-001 posting subset  
**Requirements:** INV-004, INV-005, INV-DER-001, INV-DER-002, REV-001, DEC-INV-001  
**Files:** `src/controllers/invoiceController.ts`, `tests/p0-integrity.test.ts`, `PRODUCT_CONTRACT.md`

Changes:

- Already-finalized posting requests return the existing unchanged invoice under approved decision DEC-INV-001.
- Initial posting conditionally claims the DRAFT state and replaces lines, total, status, and `postedAt` in one database transaction.
- Concurrent posting attempts cannot perform a second line replacement after the state transition is claimed.
- Issue and due dates can be updated only while the invoice remains DRAFT.
- Date updates use a status-qualified write so a concurrent finalization cannot be overwritten.

Tests:

- FIN-004 reposting after a rate change preserves the complete finalized snapshot.
- INV-004/INV-DER-002 draft posting succeeds once and immediate retry is idempotent.
- FIN-005 finalized date changes are rejected without report rebucketing.

Remaining limitations:

- Posting still uses duplicated floating-point pricing pending the pricing and money-policy decisions.
- HTTP error mapping for prohibited date updates remains OPEN-API-001.
- PostgreSQL-specific lock behavior still requires production-database concurrency tests.
- Manual after-fix acceptance remains to be recorded.

### Immutable finalized-invoice revenue

**Status:** Implemented; automated verification complete, manual after-fix verification pending  
**Issues:** FIN-001, RPT-001  
**Requirements:** REV-001, REV-DER-001, DEC-REV-001, DEC-REV-002, DEC-REV-003  
**Files:** `src/controllers/reportController.ts`, `tests/p0-integrity.test.ts`, `PRODUCT_CONTRACT.md`

Changes:

- Revenue reports include finalized invoices based on `postedAt != null` and exclude mutable drafts.
- Reports read immutable `Invoice.total` rather than mutable source-order items.
- Revenue remains bucketed by the finalized invoice's immutable `issueDate`.
- Posting maintains the approved invariant that finalized total equals immutable line sum.

Tests:

- Mutable draft changes do not affect revenue and posting adds the invoice exactly once.
- Direct mutation of operational order-item pricing cannot alter finalized revenue.
- Finalized invoice totals reconcile to immutable line sums in seeded and newly posted examples.
- Comment and date regression scenarios continue to preserve report results.

Remaining limitations:

- Exact decimal representation and rounding remain OPEN-MONEY-001.
- Accounting timezone and inclusive range-end behavior remain OPEN-CLS-002.
- Closed-period representation and enforcement remain OPEN-CLS-001.
- Production reconciliation and alerting for total/line mismatches remain RECON-001.
- Manual after-fix acceptance remains to be recorded.

### Transactional payment application

**Status:** Implemented in the mock; automated verification complete, Postgres concurrency and manual after-fix verification pending  
**Issues:** PAY-001, PAY-002, PAY-003, PAY-004, CTL-001 payment subset  
**Requirements:** PAY-DER-001, DEC-PAY-001, DEC-PAY-002, DEC-PAY-003  
**Files:** `src/controllers/paymentController.ts`, `tests/p0-integrity.test.ts`, `PRODUCT_CONTRACT.md`

Changes:

- Rejects non-positive and non-finite application amounts before writes.
- Validates payment cash, customer ownership, finalized invoice eligibility, and invoice balance.
- Aggregates repeated invoice entries within a batch before balance validation.
- Validates `Invoice.amountPaid` against existing application evidence.
- Commits application rows and atomic paid-amount increments in one serializable transaction.
- Uses payment/invoice no-op updates to establish write conflicts for concurrent commands.
- Rejects an entire batch when any application is invalid.

Tests:

- Overapplication of unapplied cash
- Zero and negative amounts
- Cross-customer application
- Draft-invoice application
- Invoice-balance overapplication
- Atomic rollback when a later batch item is invalid
- Accepted cash and paid-amount reconciliation
- Concurrent SQLite smoke test proving one valid aggregate outcome

Remaining limitations:

- Controlled concurrency verification against production-like Postgres is still required.
- Retry idempotency remains OPEN and requires a request/command identity contract.
- Background reconciliation and alerting remain RECON-001.
- Reversal/reapplication remains OPEN-PAY-003.
- Exact decimal arithmetic remains OPEN-MONEY-001.
- Manual after-fix acceptance remains to be recorded.

### Finalized-only, render-first transmission

**Status:** Implemented for the mock service boundary; automated verification complete, manual after-fix verification pending  
**Issues:** TX-001, TX-002, CTL-001 transmission-bookkeeping subset  
**Requirements:** TX-001, TX-002, TX-DER-001, TX-DER-002  
**Files:** `src/controllers/invoiceController.ts`, `tests/p0-integrity.test.ts`, `PRODUCT_CONTRACT.md`

Changes:

- Requires `postedAt != null` before any transmission work; status text alone cannot bypass finalization.
- Validates the requested transmission method before rendering or provider invocation.
- Renders the required immutable invoice PDF before calling the provider.
- Rendering failure leaves invoice and transmission records unchanged.
- Attaches the rendered document before recording success.
- Commits the successful transmission record and invoice-level status update in one transaction.

Tests:

- Draft invoice rejection
- Unfinalized invoice with misleading POSTED status rejection
- Successful finalized EMAIL path without financial mutation
- Oversized PDF failure without successful invoice/transmission state

Remaining limitations:

- Invoice-level `SENT` still conflates delivery state and is unresolved under OPEN-TX-001.
- Portal `QUEUED` and API `ACCEPTED` semantics remain unresolved.
- Provider handoff and database bookkeeping are not coordinated by a durable outbox.
- A failure after provider handoff but before database commit requires the future reconciliation workflow.
- Document persistence/checksum, retry, polling/webhooks, alerting, and operator recovery remain TX-003/TX-005.
- Manual after-fix acceptance remains to be recorded.

### Lifecycle-aware order pricing consistency

**Status:** Customer-visible integrity behavior implemented and automated; broader pricing centralization remains partial  
**Issues:** PRC-001, PRC-002, PRC-004  
**Requirements:** ORD-002, ORD-003, ORD-005, INV-003, INV-005, DEC-ORD-001, DEC-PRC-001  
**Files:** `src/services/pricing.ts`, `src/controllers/orderController.ts`, `src/controllers/invoiceController.ts`, `src/controllers/rateController.ts`, `tests/p0-integrity.test.ts`, `PRODUCT_CONTRACT.md`

Changes:

- Mutable order list and detail responses use one shared line-pricing result.
- Each mutable response total equals the sum of the returned line amounts.
- Finalized order list/detail views use frozen stored prices instead of current hypothetical rates.
- Posting freezes order-item prices from the same calculation used for final invoice lines.
- Rate updates atomically synchronize affected mutable order items and DRAFT invoice lines/totals.
- Finalized orders and invoices are excluded from rate-update fanout.

Tests:

- Mutable list total, list lines, and detail lines agree after a rate edit.
- Finalized order list/detail prices remain equal to invoice facts after a later rate edit.
- Rate edits update existing mutable order and draft invoice totals together.

Remaining limitations:

- Create order, save/rerate, initial draft generation/synchronization, and seed generation still contain calculation copies.
- Multiple-combo stacking, duplicate product lines, malformed tiers, and missing-rate policy remain OPEN.
- Exact decimal representation and rounding remain OPEN-MONEY-001.
- Eager rate-update fanout may need version-aware invalidation at larger per-rate order counts.
- Manual after-fix acceptance remains to be recorded.

## 13. Verification record

### Automated verification

- `npm test` — PASS: 23 tests passed, 0 failed
- `npm run typecheck` — PASS
- `npm run test:typecheck` — PASS
- `npm run build --prefix client` — PASS: production client bundle generated
- `npx prisma validate` — PASS: schema valid; Prisma 7 configuration deprecation warning remains
- Isolated integration database — PASS: disposable `prisma/test.db`, recreated and removed by the harness

Coverage by integrity area:

- Order mutation/comment integrity: 3 passing scenarios
- Invoice posting/date immutability: 3 passing scenarios
- Revenue stability and authority: 4 passing scenarios
- Pricing lifecycle consistency: 3 passing scenarios
- Payment conservation/atomicity: 8 passing scenarios
- Transmission preconditions/failure ordering: 4 passing scenarios

### Manual verification

- Before-fix FIN-001 reproduction: user-confirmed
- After-fix acceptance pass: **PENDING**
- Evidence screenshots/response files: **PENDING**

Manual acceptance is not marked complete merely because integration tests pass. The repeatable procedures remain in `MANUAL_ACCEPTANCE.md`.

### Production-only verification not completed in the mock

- Controlled Postgres row-lock/serialization tests
- Provider delivery, bounce, webhook, retry, and reconciliation tests
- Existing production-data migration/backfill reconciliation
- Alert routing and operator recovery exercises

## 14. PR delivery checklist

- [x] Blocking product decisions for implemented behavior are documented and approved.
- [x] Code changes are traceable to issue and requirement IDs through §12 and automated tests.
- [x] Mock-verifiable P0 regressions are encoded as automated tests.
- [x] Implemented fixes are summarized in §12.
- [x] Remaining items retain evidence and priority.
- [x] Production/mock limitations are explicit.
- [x] Preventive, detective, and recovery controls are addressed.
- [x] Typechecks, tests, schema validation, and client build pass.
- [x] Migration and existing-data considerations are documented as remaining work.
- [ ] Manual after-fix acceptance is complete and linked.
- [ ] PR description links this final report and manual evidence.

