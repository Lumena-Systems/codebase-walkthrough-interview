# Meridian Product Contract

**Status:** DRAFT — evidence-backed working contract  
**Authority:** Repository `README.md`  
**Scope:** Billing, receivables, and the customer-impacting integrity concerns described in the take-home  
**Purpose:** Separate explicit requirements, observed behavior, logical implications, proposals, and unresolved product decisions before implementation changes are made

This document does not treat the current implementation as the intended product merely because it exists. It also does not treat plausible engineering recommendations as approved product requirements.

## 1. How to read this contract

### 1.1 Provenance classes

Every material statement uses one of these classifications:

- **EXPLICIT** — directly stated by the README.
- **OBSERVED** — directly evidenced by the current implementation or seeded UI.
- **DERIVED** — logically necessary to satisfy one or more explicit requirements. The premises must be identified.
- **PROPOSED** — recommended behavior that is not established by the README.
- **OPEN** — the available evidence is insufficient or conflicting; a product decision is required.

### 1.2 Normative language

- **MUST / MUST NOT** — required or prohibited by an EXPLICIT requirement, an accepted DERIVED invariant, or a future approved decision.
- **SHOULD / SHOULD NOT** — recommended behavior that permits documented exceptions.
- **MAY** — optional behavior.

### 1.3 Evidence precedence

When evidence conflicts, use this order:

1. Explicit core requirements in `README.md:14-25`
2. Customer incidents and stated integrity goals in `README.md:3-10`
3. Necessary DERIVED invariants
4. Domain documentation in `README.md:28-57`
5. API documentation in `README.md:93-120`
6. Current implementation
7. Seeded examples and current UI behavior

Conflicts that cannot be resolved by this order remain OPEN. They must not be silently settled in code.

## 2. Product charter

### 2.1 Product purpose

**EXPLICIT — PC-001**

Meridian is a billing and accounts-receivable system that:

- Prices customer orders
- Generates invoices
- Transmits invoices through multiple channels
- Records and applies cash payments
- Reports revenue

Source: `README.md:30-32`.

### 2.2 Operating context

**EXPLICIT — PC-002**

The system is used by hundreds of customers, each processing hundreds of orders per day.

Source: `README.md:3`.

**EXPLICIT — PC-003**

Financial integrity is the first priority, and the stated quality bar is that finances must be correct.

Source: `README.md:3`.

**EXPLICIT — PC-004**

Controls must be resilient to engineering mistakes, including mistakes by junior engineers or mistakes missed in code review.

Source: `README.md:8`.

**EXPLICIT — PC-005**

When prevention fails, the system should detect and recover from problems before customers notice, or at minimum before the customer reports them.

Source: `README.md:8-10`.

### 2.3 Known unacceptable outcomes

The README identifies these customer-visible incidents:

- **INC-PRICE-001:** Prices differ between order tables and individual order views.
- **INC-PRICE-002:** Invoice prices differ from source-order prices.
- **INC-REV-001:** Revenue for a previously closed month changes without a new invoice being added.
- **INC-TX-001:** An invoice believed to have been sent is not received, and the failure remains unknown until payment becomes overdue.

Sources: `README.md:3`, `README.md:5`, and `README.md:7`.

## 3. Domain glossary

### 3.1 Customer

**EXPLICIT**

The party being billed. A customer has negotiated product rates that may be updated.

Source: `README.md:36`.

### 3.2 Product

**EXPLICIT**

An item sold through an order. Products have general pricing and may have customer-specific pricing.

Sources: `README.md:17`, `README.md:37`.

### 3.3 Rate

**EXPLICIT**

A customer-and-product-specific price consisting of either:

- A flat base price, or
- A schedule of quantity intervals

For each interval:

- Units within the interval are charged at that interval's unit price.
- The interval charge may be clamped by a floor.
- The interval charge may be clamped by a ceiling.

The line's unit price is the blended result across intervals.

Source: `README.md:38-43`.

### 3.4 Combo discount

**EXPLICIT**

A percentage discount linked to a set of products. It applies when all products in the combo appear on the order. A combo is either customer-specific or global.

Source: `README.md:41-43`.

### 3.5 Order

**EXPLICIT**

A customer's purchase containing products. It may also contain:

- Reference number
- Billing party
- Receiving party
- Notes
- Comments

Source: `README.md:44-49`.

### 3.6 Draft invoice

**EXPLICIT**

The initial invoice state. Until posting, source-order changes propagate to the draft invoice.

Sources: `README.md:17`, `README.md:50-52`.

### 3.7 Posted invoice

**EXPLICIT**

A finalized invoice. A posted invoice cannot be changed, and its associated order's core fields and pricing cannot be edited.

Sources: `README.md:17`, `README.md:19-20`, `README.md:50-54`.

### 3.8 Transmission

**EXPLICIT**

Delivery of a posted invoice through email, portal upload, or API submission. Each transmission renders and attaches the invoice PDF.

Sources: `README.md:31-32`, `README.md:52-54`.

The meanings of `QUEUED`, `UPLOADING`, `ACCEPTED`, `SENT`, and `DELIVERED` are not fully specified. See OPEN-TX-001.

### 3.9 Payment

**EXPLICIT**

Cash recorded as received from a customer. Recording receipt and applying cash are separate steps. A payment may be applied across one or more invoices; the remainder is unapplied cash.

Sources: `README.md:17`, `README.md:55-56`.

### 3.10 Monthly close

**EXPLICIT**

An external process supported by Meridian by preventing invoices from being dated into a previously closed month. If no invoice is added to a prior month, that month's revenue must not change.

Source: `README.md:22-23`.

### 3.11 Revenue

**EXPLICIT**

Meridian reports revenue by quarter, customer, and year over date ranges.

Source: `README.md:57`.

Approved revenue policy:

- Revenue eligibility begins when an invoice is finalized by posting; currently this is evidenced by non-null `postedAt`.
- A finalized invoice remains eligible through later delivery and payment states.
- DRAFT invoices are excluded.
- Reports use the immutable stored invoice total, which MUST equal the sum of immutable invoice-line amounts.
- The immutable invoice `issueDate` determines the accounting period.

See DEC-REV-001 through DEC-REV-003.

## 4. Explicit requirements register

### 4.1 Pricing

**PRC-001 — EXPLICIT**

Products MUST support general pricing and customer-specific pricing.

Source: `README.md:17`.

**PRC-002 — EXPLICIT**

Rates MUST support flat pricing or quantity intervals whose charges may have a floor and ceiling.

Source: `README.md:38-43`.

**PRC-003 — EXPLICIT**

The displayed line unit price for interval pricing MUST be the blended result.

Source: `README.md:41`.

**PRC-004 — EXPLICIT**

A combo discount applies only when every product linked to the combo is present on the order.

Source: `README.md:41-43`.

**PRC-005 — EXPLICIT**

A combo discount may be customer-specific or global.

Source: `README.md:42-43`.

### 4.2 Orders

**ORD-001 — EXPLICIT**

An order MUST contain products associated with a customer.

Source: `README.md:17`.

**ORD-002 — EXPLICIT**

An order total is not stored as an order-level field. It is recalculated from the customer's current rates whenever orders are viewed.

Source: `README.md:44-47`.

**ORD-003 — EXPLICIT**

Order-item prices are written back when an order is saved and when an invoice is generated.

Source: `README.md:47-48`.

**ORD-004 — EXPLICIT**

The order customer and order date may be changed until the invoice posts.

Source: `README.md:48-49`.

**ORD-005 — EXPLICIT**

After posting, the order's core fields and pricing MUST NOT be editable.

Source: `README.md:19-20`.

**ORD-006 — EXPLICIT**

Comments MAY still be added to an order after its invoice posts.

Source: `README.md:50-53`.

### 4.3 Invoice lifecycle

**INV-001 — EXPLICIT**

Each order has at most one invoice.

Source: `README.md:50`.

**INV-002 — EXPLICIT**

An invoice is initially created as a draft.

Source: `README.md:17`.

**INV-003 — EXPLICIT**

Until posting, source-order changes MUST propagate to the draft invoice.

Sources: `README.md:17`, `README.md:50-52`.

**INV-004 — EXPLICIT**

Posting finalizes an invoice.

Sources: `README.md:17`, `README.md:50-52`.

**INV-005 — EXPLICIT**

A posted invoice MUST NOT be changed.

Source: `README.md:17`.

**INV-006 — EXPLICIT**

Posted invoices are transmitted and paid after posting in the documented lifecycle.

Source: `README.md:52-54`.

### 4.4 Monthly close and reporting

**CLS-001 — EXPLICIT**

The monthly-close process occurs outside Meridian.

Source: `README.md:22-23`.

**CLS-002 — EXPLICIT**

Meridian MUST support monthly close by preventing invoices from being dated into a previously closed month.

Source: `README.md:22-23`.

The mechanism by which Meridian knows a month is closed is not specified. See OPEN-CLS-001.

**REV-001 — EXPLICIT**

If no invoice is added to a previous month, that month's reported revenue MUST NOT change.

Source: `README.md:23`.

**REV-002 — EXPLICIT**

Revenue reports MUST support quarterly, customer, and annual views over a date range.

Sources: `README.md:57`, `README.md:118-120`.

### 4.5 Transmissions

**TX-001 — EXPLICIT**

Posted invoices may be transmitted through email, portal upload, or clearinghouse API.

Sources: `README.md:31-32`, `README.md:52-54`.

**TX-002 — EXPLICIT**

Every transmission MUST render and attach the invoice PDF.

Source: `README.md:52-54`.

**TX-003 — DERIVED**

The system's controls must prevent, detect, or recover from invoices that are believed sent but were not received.

This is a required outcome derived from the explicit incident and hardening objective. It is not a claim that a particular implementation mechanism, delivery-status model, or service-level target is required.

Sources: `README.md:7-10`.

### 4.6 Payments

**PAY-001 — EXPLICIT**

Recording a payment and applying it to invoices MUST be separate steps.

Source: `README.md:55-56`.

**PAY-002 — EXPLICIT**

A single payment MAY be applied across multiple invoices.

Sources: `README.md:17`, `README.md:55-56`.

**PAY-003 — EXPLICIT**

The difference between the received payment and its applications is unapplied cash.

Source: `README.md:55-56`.

## 5. Derived invariants

These are logical consequences of explicit requirements. If a derivation is disputed, it must be reclassified as OPEN rather than silently enforced.

### 5.1 Posted financial immutability

**INV-DER-001 — DERIVED**

Once an invoice is posted, its lines, quantities, unit prices, line amounts, total, customer, source order, and financially relevant dates MUST NOT change.

Premises:

- INV-004: posting finalizes an invoice.
- INV-005: posted invoices cannot be changed.
- ORD-005: associated order core fields and pricing cannot be edited.

### 5.2 Comment isolation

**ORD-DER-001 — DERIVED**

Adding a comment to a posted order MUST NOT alter any order or invoice financial field.

Premises:

- ORD-005: posted order core fields and pricing cannot be edited.
- ORD-006: comments remain allowed.

### 5.3 Stable prior-period revenue

**REV-DER-001 — DERIVED**

Revenue for an invoice in a prior period MUST NOT be computed from data that may change without adding an invoice to that period.

Premise:

- REV-001: prior-period revenue cannot change when no invoice is added.

DEC-REV-001 through DEC-REV-003 establish that finalized invoices contribute their immutable stored total to the period identified by immutable `issueDate`. Invoice total and immutable line sum are subject to an enforced equality invariant.

### 5.4 Posting retry safety

**INV-DER-002 — DERIVED**

Repeating or retrying a successful posting operation MUST NOT produce different posted financial facts.

Premises:

- INV-004: posting finalizes an invoice.
- INV-005: posted invoices cannot be changed.

**DEC-INV-001 — APPROVED**

Repeating a posting request for an already finalized invoice returns the existing unchanged invoice. The operation is idempotent at the invoice boundary: it performs no repricing, line replacement, timestamp update, or other financial write.

Rationale: clients may retry after network uncertainty. Returning the finalized result provides safe retry behavior without weakening posted immutability.

### 5.5 Draft synchronization completeness

**INV-DER-003 — DERIVED**

When an allowed source-order change occurs before posting, all affected draft-invoice financial fields MUST be synchronized consistently.

Premise:

- INV-003: source-order changes propagate until posting.

### 5.6 Payment conservation

**PAY-DER-001 — DERIVED**

The sum of applications for a payment MUST NOT exceed the amount recorded as received.

Premises:

- PAY-001: received cash is recorded before application.
- PAY-003: unapplied cash is the difference between received and applied amounts.

A negative difference would not be “unapplied cash” under the documented model. DEC-PAY-001 permits received cash to exceed current invoice balances but requires that excess to remain unapplied; a payment cannot allocate cash that was not recorded as received.

### 5.7 Transmission document completeness

**TX-DER-001 — DERIVED**

A transmission MUST NOT be represented as successfully completed if its required invoice PDF was not rendered and attached.

Premise:

- TX-002: every transmission renders and attaches the invoice PDF.

### 5.8 Post-before-transmit ordering

**TX-DER-002 — DERIVED**

An invoice MUST be posted before it is transmitted.

Premise:

- INV-006 and TX-001 describe posted invoices as the invoices that are then transmitted.

## 6. Capability inventory

### 6.1 Customer administration

- **Documented capability:** List customers.
- **Current UI:** Customers appear in selectors; there is no customer-management page.
- **Current API:** `GET /api/customers`.
- **Product status:** Read behavior is documented. Create/update/delete behavior is not specified.

### 6.2 Product catalog

- **Documented capability:** List products with general pricing.
- **Current UI:** Read-only catalog.
- **Current API:** `GET /api/products`.
- **Product status:** Product mutation behavior is not specified.

### 6.3 Customer pricing

- **Documented capability:** List and update customer rates; create combo discounts.
- **Current UI:** Rate and interval editor; combo creation.
- **Current API:** Rate list/update and combo list/create.
- **Missing or unspecified:** Rate history, deletion, combo update/deletion, effective-date behavior.

### 6.4 Orders

- **Documented capability:** List, view, create, update, comment, and generate invoice.
- **Current UI:** List/view/update/comment/generate; no create-order UI.
- **Current API:** All documented operations exist.

### 6.5 Invoices

- **Documented capability:** List, view, update dates, post, transmit, and refresh portal transmission status.
- **Current UI:** All documented operations are surfaced.
- **Missing or unspecified:** Void, cancel, credit note, correction, resend semantics, and explicit closed-period control.

### 6.6 Cash application

- **Documented capability:** Record payment and apply it across invoices.
- **Current UI:** Both steps are surfaced.
- **Missing or unspecified:** Reversal, refund, credit balance, overpayment, write-off, and application correction.

### 6.7 Reports

- **Documented capability:** Revenue by quarter, customer, and year over date ranges.
- **Current UI:** Date filtering, summary values, chart, customer table, and annual table.
- **Missing or unspecified:** Revenue-state eligibility, correction handling, timezone, period close representation, export, and reconciliation.

## 7. Lifecycle contracts

### 7.1 Order lifecycle

The schema documents these status strings:

```text
OPEN → INVOICED → CLOSED
```

This is **OBSERVED** in `prisma/schema.prisma:67-80`; the README does not fully define status transition semantics.

Required behavior by associated invoice state:

#### No invoice

- Core order fields MAY be edited.
- Pricing is recalculated according to PRC and ORD requirements.
- An invoice MAY be generated.

#### Draft invoice

- Core order fields MAY be edited.
- Each allowed order change MUST propagate to the draft invoice.
- The invoice MAY be posted.

#### Posted or later invoice state

- Core order fields and pricing MUST NOT be edited.
- Comments MAY be added.
- Comment operations MUST NOT invoke financial mutation.

Whether an order's status should become `CLOSED`, and when, is OPEN.

### 7.2 Invoice lifecycle

The schema documents:

```text
DRAFT → POSTED → SENT → PAID
```

This is **OBSERVED** in `prisma/schema.prisma:105-122`. The README establishes draft, posted, transmitted, and paid stages but does not fully specify whether transmission and payment form a single linear state machine. For example, an invoice might be partially paid before delivery or sent through multiple channels.

Normative minimum:

- Creation begins in DRAFT.
- DRAFT follows allowed source-order changes.
- Posting transitions the invoice into an immutable finalized condition.
- A finalized invoice must remain immutable through all later delivery and payment states.
- Transmission occurs only after posting.
- Payment application must not make posted financial facts mutable.

### 7.3 Transmission lifecycle

The schema comments and stubbed services currently use:

```text
EMAIL: SENT
PORTAL: QUEUED → UPLOADING → DELIVERED
API: ACCEPTED
```

This is **OBSERVED**, not a fully approved product model.

OPEN questions include:

- Whether provider acceptance qualifies as sent
- Whether email handoff qualifies as sent
- What evidence qualifies as delivered
- Whether failed, retrying, bounced, rejected, and dead-letter states are required
- How multiple transmission attempts affect invoice-level status

### 7.4 Payment lifecycle

Minimum documented lifecycle:

```text
Payment recorded → zero or more applications → unapplied amount decreases
```

The README does not define payment reversal, application reversal, refunds, credits, or write-offs.

## 8. Pricing contract

### 8.1 Quantity-interval calculation

For a line with quantity `Q` and sorted intervals:

1. Determine the units of `Q` falling inside each interval.
2. Multiply those units by that interval's unit price.
3. Apply the optional floor and ceiling to that interval's charge.
4. Sum interval charges.
5. Divide by `Q` to produce the blended line unit price.

This algorithm is EXPLICIT in `README.md:38-43`.

### 8.2 Combo eligibility

A combo is eligible when all of its linked products appear on the order. Eligible discounts affect their linked lines.

This is EXPLICIT in `README.md:41-43`.

### 8.3 Pricing ambiguities

The following remain OPEN:

- Whether duplicate lines for the same product satisfy a combo once or multiple times
- Whether multiple eligible combos stack multiplicatively, add together, or use a priority rule
- Whether floors and ceilings apply before or after discounts
- Required behavior when intervals overlap, contain gaps, or omit an unbounded final interval
- Required behavior for zero or negative quantities
- Currency, precision, and rounding rules
- Whether a missing customer rate is automatically created from list price or causes the operation to be rejected
- Whether `Rate.effectiveDate` is informational or controls price selection

DEC-PRC-001 establishes that rate changes immediately affect existing mutable orders and draft invoices. DEC-ORD-001 establishes frozen finalized-order display.

The current implementation must not be treated as resolving these questions.

## 9. Source-of-truth register

### 9.1 Current observed storage

The current schema stores financial values in multiple places:

- `Product.listPrice`
- `Rate.unitPrice` and JSON tiers
- `OrderItem.unitPrice`
- `InvoiceLine.unitPrice`
- `InvoiceLine.amount`
- `Invoice.total`
- `Invoice.amountPaid`
- `Payment.amount`
- `PaymentApplication.amount`

Source: `prisma/schema.prisma`.

### 9.2 Explicitly established authority

- For a mutable order view, the README explicitly says to calculate using current customer rates.
- For a posted invoice, the README explicitly establishes immutability but does not explicitly name `Invoice.total` or `InvoiceLine` as the canonical amount.
- For revenue, the README establishes stability but does not explicitly identify the canonical amount or eligible invoice statuses.

### 9.3 Approved source-of-truth decisions

- **DEC-REV-001:** An invoice is revenue-eligible when finalized, currently evidenced by `postedAt != null`; later delivery and payment states do not change eligibility.
- **DEC-REV-002:** The finalized invoice snapshot contains immutable lines and an immutable stored total under the invariant `Invoice.total = sum(InvoiceLine.amount)`. Revenue reports read `Invoice.total`.
- **DEC-REV-003:** The finalized invoice's immutable `issueDate` determines its accounting period.
- **DEC-ORD-001:** Mutable order views use current rates; finalized order views use frozen order-item prices matching the finalized invoice.

These decisions resolve OPEN-ST-001, OPEN-ST-002, and OPEN-ST-003.

### 9.4 Required unresolved decisions

- **OPEN-ST-005:** Should invoice finalization, delivery, and payment be represented as independent state dimensions rather than one status string?

DEC-PAY-003 resolves OPEN-ST-004 by defining `Invoice.amountPaid` as a transactionally maintained cache subject to reconciliation with application totals.

## 10. Baseline observed behavior, deviations, and remediation status

This section preserves the implementation baseline used to identify each deviation. It is not a statement of intended product behavior. Entries explicitly marked RESOLVED describe pre-fix behavior retained for traceability.

### 10.1 Live order reads

**OBS-ORD-001 — OBSERVED**

Order list totals and order detail lines/totals are recalculated from current rate rows and combo discounts during reads.

Evidence:

- `src/controllers/orderController.ts:12-67`
- `src/controllers/orderController.ts:70-124`

Disposition:

- Consistent with ORD-002 before posting.
- DEC-ORD-001 resolves the conflict: live repricing applies only before finalization, and finalized order views use frozen stored prices matching the authoritative invoice.

Remediation status: **RESOLVED** for order list/detail reads and posting freeze behavior.

### 10.2 Posted-order updates are not rejected by the server

**OBS-ORD-002 — OBSERVED**

`saveOrder` does not check associated invoice status before changing customer, date, notes, quantities, rate links, or item prices.

Evidence: `src/controllers/orderController.ts:221-336`.

Classification: Confirmed violation of ORD-005.

Remediation status: **RESOLVED** — finalized-order core mutations are now rejected before any write.

### 10.3 Comments trigger repricing

**OBS-ORD-003 — OBSERVED**

A comment-only call to `saveOrder` creates the comment and then rerates every item before returning.

Evidence:

- Comment write: `src/controllers/orderController.ts:279-287`
- Unconditional rerating: `src/controllers/orderController.ts:289-335`

Classification: Confirmed violation of ORD-DER-001 when the associated invoice has posted.

Remediation status: **RESOLVED** — comment-only requests now use a nonfinancial path.

### 10.4 Draft synchronization is destructive and non-atomic

**OBS-INV-001 — OBSERVED**

Draft synchronization deletes existing invoice lines and then updates the invoice and recreates its lines in a separate operation.

Evidence: `src/controllers/invoiceController.ts:190-197`.

Classification:

- The intended final result supports INV-003.
- Partial-failure behavior is not specified.
- This implementation creates an integrity risk because synchronization is not atomic.

### 10.5 Posting may be repeated

**OBS-INV-002 — OBSERVED**

`postInvoice` does not require the invoice to be DRAFT. It recalculates final lines, deletes existing lines, and writes a new `postedAt` on every call.

Evidence: `src/controllers/invoiceController.ts:202-266`.

Classification: Confirmed violation of INV-005 and INV-DER-002 after the first successful post.

Remediation status: **RESOLVED** — DEC-INV-001 makes repeat posting idempotent, and initial posting is transactional.

### 10.6 Posted invoice dates remain editable

**OBS-INV-003 — OBSERVED**

`updateInvoice` updates issue and due dates without checking invoice status.

Evidence: `src/controllers/invoiceController.ts:117-129`.

Classification: Confirmed violation of INV-DER-001 for posted invoices.

Remediation status: **RESOLVED** — date writes are restricted to invoices that remain DRAFT.

### 10.7 Revenue reads mutable order items

**OBS-REV-001 — OBSERVED**

Reports select invoices by issue date but calculate each invoice's revenue from associated `OrderItem.unitPrice × quantity`.

Evidence: `src/controllers/reportController.ts:27-42`.

Classification: Confirmed violation of REV-DER-001 because order-item prices are mutable.

Remediation status: **RESOLVED** — reports now read immutable finalized `Invoice.total`.

### 10.8 Reports include every invoice status

**OBS-REV-002 — OBSERVED**

The report query does not filter invoice status.

Evidence: `src/controllers/reportController.ts:28-38`.

Classification: Requirements gap. The README does not define which invoice statuses qualify as revenue.

Remediation status: **RESOLVED** — DEC-REV-001 excludes drafts and uses `postedAt != null` as current finalization evidence.

### 10.9 Sending is not restricted to posted invoices

**OBS-TX-001 — OBSERVED**

`sendInvoice` performs no invoice-status check.

Evidence: `src/controllers/invoiceController.ts:269-309`.

Classification: Confirmed violation of TX-DER-002.

Remediation status: **RESOLVED** — transmission now requires finalization evidence (`postedAt != null`) rather than trusting the combined status string.

### 10.10 Invoice is marked sent before PDF rendering and attachment

**OBS-TX-002 — OBSERVED**

The carrier stub is invoked, a transmission is created, and the invoice is marked `SENT` before PDF rendering and attachment.

Evidence: `src/controllers/invoiceController.ts:275-307`.

Classification: Confirmed violation of TX-DER-001 if rendering or attachment fails.

Remediation status: **RESOLVED** for document-render ordering and successful bookkeeping. PDF rendering now completes before provider invocation, and rendering failure leaves invoice/transmission state unchanged. Durable provider-attempt recovery remains OPEN-TX-001 through OPEN-TX-003.

### 10.11 Portal queueing marks the invoice sent

**OBS-TX-003 — OBSERVED**

The portal service returns `QUEUED`, but `sendInvoice` immediately sets the invoice status to `SENT`.

Evidence:

- `src/services/transmission.ts:9-18`
- `src/controllers/invoiceController.ts:278-295`

Classification: OPEN pending the approved definition of invoice-level `SENT`.

### 10.12 Payment applications are not constrained

**OBS-PAY-001 — OBSERVED**

`applyPayment` creates each application and increments each invoice's paid amount without validating:

- Total applied against payment amount
- Invoice balance
- Payment/invoice customer relationship
- Invoice lifecycle eligibility
- Duplicate or retried requests

Evidence: `src/controllers/paymentController.ts:42-68`.

Classification:

- Exceeding the payment amount violates PAY-DER-001.
- Other behaviors require explicit product decisions or additional derived-invariant review.

Remediation status: **RESOLVED** for application validation and atomicity under DEC-PAY-001 through DEC-PAY-003. Retry idempotency and reversal workflows remain OPEN.

### 10.13 Multi-write financial operations are not atomic

**OBS-CTL-001 — OBSERVED**

Order creation/saving, draft synchronization, posting, payment application, and transmission bookkeeping perform multiple writes without an encompassing database transaction.

Evidence:

- `src/controllers/orderController.ts`
- `src/controllers/invoiceController.ts`
- `src/controllers/paymentController.ts`

Classification: Integrity-control gap. Exact technical remediation is an engineering decision.

Remediation status: **PARTIAL** — invoice posting and payment application now have encompassing transactions; other listed commands remain pending.

### 10.14 Monetary values use floating-point storage

**OBS-MONEY-001 — OBSERVED**

The schema uses `Float` for prices, quantities, totals, payment amounts, and applications.

Evidence: `prisma/schema.prisma`.

Classification:

- Currency and rounding requirements are OPEN.
- Binary floating-point storage is an identified financial-integrity risk, not by itself evidence of a particular customer incident.

### 10.15 Pricing logic is duplicated

**OBS-PRC-001 — OBSERVED**

The interval, floor/ceiling, blended-price, and combo-discount calculation is independently implemented in order reads, order creation/saving, invoice generation/synchronization/posting, and seed generation.

Evidence:

- `src/controllers/orderController.ts`
- `src/controllers/invoiceController.ts`
- `prisma/seed.ts`

Classification:

- This creates a structural risk that equivalent pricing surfaces diverge.
- The required product outcome is consistent pricing; whether engineering uses one pure function, a shared service, or another design is an engineering decision.

Remediation status: **PARTIAL** — mutable order list/detail reads and posting now use `src/services/pricing.ts`; create/save, draft generation/synchronization, and seed paths still contain duplicated calculations.

### 10.16 Rate edits do not synchronize stored drafts

**OBS-PRC-002 — OBSERVED**

Updating a rate changes only the rate row. It does not rerate affected order items or rebuild affected draft invoices. Draft synchronization occurs only through `saveOrder`, while invoice detail reads stored draft lines.

Evidence:

- `src/controllers/rateController.ts:46-60`
- `src/controllers/orderController.ts:335`
- `src/controllers/invoiceController.ts:132-198`

Classification: Requirements gap pending OPEN-PRC-001. The README does not unambiguously establish whether a rate edit alone must update existing drafts immediately.

Remediation status: **RESOLVED** — rate updates now atomically synchronize affected mutable order prices and draft invoice lines/totals.

### 10.17 Missing rates are created from list price

**OBS-PRC-003 — OBSERVED**

Order creation and customer changes create a missing customer/product rate from the product's list price.

Evidence:

- `src/controllers/orderController.ts:141-165`
- `src/controllers/orderController.ts:243-266`

Classification: Requirements gap. General and customer-specific pricing are explicit, but automatic persistence of a fallback rate is not.

### 10.18 Sequence numbers use record counts

**OBS-ID-001 — OBSERVED**

Order references and invoice numbers are generated from current table counts. Invoice numbers have a uniqueness constraint; order references do not.

Evidence:

- `src/controllers/orderController.ts:132-136`
- `src/controllers/invoiceController.ts:37-40`
- `prisma/schema.prisma:67-80`
- `prisma/schema.prisma:105-122`

Classification:

- Concurrent generation, deletion, or retries can cause collisions or reuse.
- Uniqueness and reuse policy are not fully specified by the README.
- Concurrency-safe identifier allocation is a proposed integrity control, not an explicit product requirement.

### 10.19 Write inputs and errors lack a validation contract

**OBS-API-001 — OBSERVED**

HTTP request bodies are passed to controllers without a schema-validation layer. The global error handler returns every propagated error as HTTP 500 with its raw message.

Evidence:

- `src/views/ordersView.ts`
- `src/views/invoicesView.ts`
- `src/views/paymentsView.ts`
- `src/server.ts:10-13`

Classification:

- Input ranges and malformed-request behavior are mostly unspecified.
- Stable error codes, HTTP status mapping, and a particular validation library are not established product requirements.
- Silent acceptance of values that violate approved financial invariants would be non-conforming.

### 10.20 PDF rendering has a fixed size limit

**OBS-TX-004 — OBSERVED**

Invoice rendering writes into a fixed 64 KiB buffer and throws when it is exhausted. The service comment says invoices can contain thousands of lines, but the maximum renderable invoice is not defined or tested.

Evidence: `src/services/pdf.ts:1-55`.

Classification:

- A failed render must not become a successful transmission under TX-DER-001.
- Maximum supported invoice size and document-format requirements are OPEN non-functional decisions.

### 10.21 Invoice status conflates independent concerns

**OBS-STATE-001 — OBSERVED**

One invoice `status` string represents draft/finalization, delivery, and payment progression (`DRAFT | POSTED | SENT | PAID`). A fully paid invoice can no longer express whether delivery succeeded, and a sent invoice can no longer express partial-payment state.

Evidence:

- `prisma/schema.prisma:105-122`
- `src/controllers/invoiceController.ts:257-295`
- `src/controllers/paymentController.ts:56-65`

Classification: Product-model gap. OPEN-ST-005 must be resolved before treating the current sequence as an authoritative lifecycle.

## 11. Product decision register

No item in this section is approved merely by appearing here.

### DEC-ORD-001 — Mutable and finalized order display

Orders without a finalized invoice and orders with a DRAFT invoice use current rates. Once an invoice is finalized, order list and detail views use frozen stored order-item prices that MUST match the authoritative finalized invoice snapshot. Later rate changes do not alter or hypothetically reprice the finalized order display.

Status: APPROVED. Resolves OPEN-ORD-001 and OPEN-ST-003.

### DEC-PRC-001 — Rate changes and mutable orders/drafts

Updating a rate logically affects all existing orders that do not have a finalized invoice. Their mutable order prices and any DRAFT invoice MUST reflect the new rate before they are next returned or posted.

“Immediately” defines externally visible behavior. The implementation may eagerly synchronize affected records or use version-aware recomputation, provided no stale mixed state is exposed.

Status: APPROVED. Resolves OPEN-PRC-001.

### OPEN-PRC-002 — Multiple combo discounts

Question:

If multiple combos apply to one line, do they stack, use the best discount, use priority, or become mutually exclusive?

Status: OPEN.

### OPEN-PRC-003 — Missing customer rate

Question:

When an order needs a product for which its customer has no negotiated rate, should Meridian use list price transiently, create a customer rate from list price, or reject the operation for missing commercial configuration?

Status: OPEN.

### OPEN-PRC-004 — Effective-date semantics

Question:

Does `Rate.effectiveDate` determine which rate applies as of an order or invoice date, or is it informational only in the current product?

Status: OPEN.

### OPEN-MONEY-001 — Currency and rounding

Questions:

- Which currencies are supported?
- At what precision are rates stored?
- At what stage are interval charges, discounts, blended prices, lines, invoices, and reports rounded?
- Which rounding method is required?

Status: OPEN.

### DEC-REV-001 — Revenue eligibility

An invoice contributes to revenue after posting finalizes it. In the current model, `postedAt != null` is the finalization evidence; this is intentionally stronger than checking the combined status string. DRAFT invoices do not contribute. Later delivery and payment states do not remove eligibility.

Rationale: drafts are mutable and therefore cannot satisfy stable prior-period reporting. Delivery and payment occur after finalization and are not established revenue-recognition events by the README.

Status: APPROVED. Resolves OPEN-REV-001.

### DEC-REV-002 — Revenue amount

The authoritative finalized invoice snapshot contains immutable invoice lines and an immutable stored total. `Invoice.total` MUST equal the sum of `InvoiceLine.amount` under the approved money and rounding policy. Revenue reports read `Invoice.total`; any mismatch is an integrity incident requiring reconciliation rather than silent source selection.

Status: APPROVED. Resolves OPEN-REV-002, OPEN-ST-001, and OPEN-ST-002.

### DEC-REV-003 — Revenue period

Posting is the finalization event, while the immutable invoice `issueDate` determines the accounting period in which the finalized total is reported.

Rationale: the README describes supporting monthly close by preventing invoices from being dated into a closed month and describes customers moving invoice dates into future months after close.

Status: APPROVED. Partially resolves OPEN-CLS-002.

### OPEN-CLS-001 — Closed-period representation

Question:

The close process is external, but how does Meridian know that an invoice date belongs to a closed month?

Possible mechanisms are engineering/product proposals, not current requirements.

Status: OPEN.

### OPEN-CLS-002 — Date and timezone semantics

Questions:

- Which timezone defines month boundaries?
- Is the report `to` date inclusive through the end of that date?

DEC-REV-003 establishes that `issueDate` controls the accounting period. Timezone and range-boundary semantics remain OPEN.

Status: OPEN.

### OPEN-TX-001 — Delivery status semantics

Questions:

- What exact evidence means queued, submitted, accepted, sent, and delivered for each channel?
- What state is customer-facing?
- Which states trigger retries, alerts, or operator action?
- Does invoice-level status represent the latest attempt, any successful attempt, or an aggregate?

Status: OPEN.

### OPEN-TX-002 — Retry and duplicate-send behavior

Question:

What should happen when a client retries after a timeout and the original provider request may have succeeded?

Status: OPEN.

### OPEN-TX-003 — Supported document size

Question:

What maximum invoice line count or document size must PDF rendering and transmission support without truncation or failure?

Status: OPEN.

### DEC-PAY-001 — Received cash and unapplied balance

A received payment may exceed the customer's currently open invoice balances. Cash that is not validly applied remains unapplied on the payment; it MUST NOT be forced onto an invoice or make unapplied cash negative.

Status: APPROVED. Resolves OPEN-PAY-001 for the current model. A separate transferable credit-document model remains out of scope.

### DEC-PAY-002 — Application eligibility and limits

Each payment application MUST:

- Be a finite positive amount
- Target an invoice belonging to the payment's customer
- Target a finalized invoice, currently evidenced by `postedAt != null`
- Not exceed that invoice's outstanding balance, including the aggregate of other applications in the same request
- Not cause aggregate applications for the payment to exceed received cash

Zero and negative applications are rejected. Reversals require a future explicit correction workflow rather than negative applications.

Status: APPROVED. Resolves OPEN-PAY-002 and the application-range portion of OPEN-API-001.

### DEC-PAY-003 — Atomic batches and paid-amount cache

A payment-application request is one atomic command. Every application is validated before any application or invoice update is committed; if any application is invalid, the entire batch is rejected without financial effect.

`Invoice.amountPaid` is a transactionally maintained cache and MUST equal the sum of payment applications for that invoice. Application creation and cache updates commit in the same transaction. Mismatches are integrity incidents requiring reconciliation.

Status: APPROVED. Resolves the proposed batch behavior and OPEN-ST-004.

### OPEN-PAY-003 — Reversals and corrections

Question:

How are incorrect payment applications reversed or reapplied without destroying audit history?

Status: OPEN.

### OPEN-CORR-001 — Posted-invoice correction

Question:

How should an incorrect posted invoice be corrected: credit note, debit note, void-and-reissue, or another explicit workflow?

Status: OPEN.

### OPEN-ID-001 — Identifier guarantees

Questions:

- Must order references and invoice numbers be unique?
- Must they be monotonic?
- Are gaps permitted?
- May a number ever be reused after deletion or a failed operation?

Status: OPEN.

### OPEN-API-001 — Validation and error contract

Questions:

- Which input ranges and shapes must each write endpoint accept?
- Which invalid requests are rejected versus normalized?
- What stable error codes and HTTP statuses are required?

Status: OPEN.

### OPEN-STATE-001 — Independent invoice states

Question:

Should finalization, delivery, and payment be modeled independently so that states such as posted-but-paid, delivered-but-partially-paid, and failed-delivery-but-paid remain representable?

Status: OPEN.

## 12. Decision tables

### 12.1 Order mutation by invoice condition

| Invoice condition | Edit customer/date/notes/items | Add comment | Reprice stored items | Sync draft invoice |
| --- | --- | --- | --- | --- |
| No invoice | Allowed | Allowed | Required on save | Not applicable |
| DRAFT | Allowed | Allowed | Required on save | Required after allowed order change |
| Posted or later | Prohibited | Allowed | Prohibited | Prohibited |

Provenance: ORD-003 through ORD-006, INV-003, and ORD-DER-001.

Whether `notes` are a “core field” after posting is not separately defined, but the domain documentation says posted order editing is limited to comments. Therefore changing notes after posting is treated as prohibited.

### 12.2 Invoice actions by condition

| Invoice condition | Update financial/date fields | Post | Transmit | Apply payment |
| --- | --- | --- | --- | --- |
| DRAFT | Source-order propagation and allowed draft date updates | Allowed | Prohibited | Prohibited |
| POSTED | Prohibited | Must not change financial facts | Allowed | Allowed under DEC-PAY-002 |
| Later finalized state | Prohibited | Must not change financial facts | Resend semantics OPEN | Allowed when balance remains under DEC-PAY-002 |

Provenance: INV-003 through INV-006 and TX-DER-002.

### 12.3 Payment application minimum rules

| Condition | Required outcome |
| --- | --- |
| Application amount is zero | Reject the entire batch |
| Application amount is negative or non-finite | Reject the entire batch |
| Total applications exceed received payment | Reject; violates PAY-DER-001 |
| Payment or invoice does not exist | Reject with no partial financial effect |
| Payment and invoice customers differ | Reject the entire batch |
| Invoice is not finalized | Reject the entire batch |
| Applications exceed invoice outstanding balance | Reject the entire batch |
| A later application in a batch is invalid | Reject the entire batch atomically |
| Retry repeats an already successful application | Idempotency behavior is OPEN; duplicate financial effect would require explicit authorization |

## 13. Acceptance scenarios

These scenarios are behavioral contracts, not implementation prescriptions.

### AC-PRICE-001 — List/detail consistency

Given the same mutable order and unchanged pricing inputs:

- The order list total and detail total MUST agree.
- The detail total MUST equal the sum of displayed line amounts under the approved rounding policy.

Provenance: INC-PRICE-001 and the PRC requirements.

Rounding remains OPEN, so exact fractional acceptance values cannot yet be finalized.

### AC-DRAFT-001 — Draft follows order

Given an order with a draft invoice:

1. Change an allowed source-order field affecting invoice pricing.
2. Save the order successfully.
3. Read the draft invoice.

Expected:

- Draft lines and total reflect the allowed order change.
- No mixture of pre-change and post-change financial data is visible.

Provenance: INV-003 and INV-DER-003.

### AC-POST-001 — Posting freezes financial facts

Given a valid draft invoice:

1. Post it successfully.
2. Record all invoice financial facts.
3. Change the customer's current rate.
4. Attempt to edit the source order.
5. Retry the post request.

Expected:

- Source-order financial edits are rejected.
- The posted invoice facts remain identical.
- The retry does not produce different financial facts.

Provenance: INV-004, INV-005, ORD-005, INV-DER-001, and INV-DER-002.

### AC-COMMENT-001 — Posted comment isolation

Given an order with a posted invoice:

1. Record stored order prices, invoice facts, and affected report results.
2. Add a comment.
3. Read the same records and reports.

Expected:

- The comment is added.
- No financial field or report amount changes.

Provenance: ORD-005, ORD-006, ORD-DER-001, and REV-001.

### AC-REVENUE-001 — Closed-period stability

Given a prior period whose invoice membership does not change:

1. Record its report results.
2. Update mutable customer rates.
3. Add allowed comments.
4. Perform other non-invoice-creation operations permitted after close.
5. Run the report again.

Expected:

- Revenue for the period is unchanged.

Provenance: REV-001 and REV-DER-001.

The setup for representing a closed period and the revenue-eligible invoice set remain OPEN.

### AC-DATE-001 — Posted date immutability

Given a posted invoice:

1. Attempt to change its issue date or due date.

Expected:

- The posted invoice is unchanged.

Provenance: INV-005 and INV-DER-001.

### AC-TX-001 — Draft cannot transmit

Given a draft invoice:

1. Attempt transmission by any supported channel.

Expected:

- No transmission is performed.
- The invoice remains a draft.

Provenance: TX-DER-002.

### AC-TX-002 — Failed document generation is not successful delivery

Given a posted invoice whose required PDF cannot be rendered or attached:

1. Attempt transmission.

Expected:

- The attempt is not represented as successfully completed.
- The invoice is not represented as successfully sent solely because a pre-attachment carrier call occurred.

Provenance: TX-002 and TX-DER-001.

The exact failure state and recovery workflow remain OPEN.

### AC-PAY-001 — Application conserves received cash

Given a payment with amount `P` and prior applications totaling `A`:

1. Attempt new applications totaling more than `P - A`.

Expected:

- The operation does not create applications whose total exceeds `P`.
- No partial applications or invoice updates remain from a rejected batch.
- Every accepted application satisfies DEC-PAY-002.
- `Invoice.amountPaid` remains equal to the sum of applications.

Provenance: PAY-003 and PAY-DER-001.

Payment conservation is DERIVED. DEC-PAY-001 through DEC-PAY-003 approve application eligibility, atomic batches, and the paid-amount cache policy.

## 14. Current reproducibility catalog

The seed is destructive and deterministic. Resetting with `npm run db:reset` restores the baseline described below.

### 14.1 Seeded lifecycle examples

- `ord_7`: open order without an invoice
- `ord_6` → `inv_6`: draft invoice
- `ord_8` → `inv_7`: draft invoice
- `ord_4` → `inv_4`: posted invoice
- `ord_3` → `inv_3`: sent invoice
- `ord_5` → `inv_5`: sent invoice with a delivered portal transmission
- `ord_1` → `inv_1`: paid invoice
- `ord_2` → `inv_2`: paid invoice
- `pay_4`: payment with unapplied cash

Evidence: `prisma/seed.ts`.

### 14.2 REPRO-PRICE-REV-001

Purpose: Demonstrate live price divergence and revenue mutation.

1. Reset the seed.
2. Record `inv_3`'s posted total and the affected 2025 report result.
3. Change Acme's flat Premium Support rate.
4. Open `ord_3` and compare its displayed amount with `inv_3`.
5. Add a comment to `ord_3`.
6. Run the report again.

Expected current behavior from code inspection:

- The order read reflects the current rate.
- The posted invoice retains its stored lines.
- The comment invokes rerating and writes new order-item prices.
- The report changes because it reads order-item prices.

Relevant evidence:

- `src/controllers/orderController.ts:70-124`
- `src/controllers/orderController.ts:279-335`
- `src/controllers/reportController.ts:27-42`

### 14.3 REPRO-TX-001

Purpose: Demonstrate transmission before posting.

1. Reset the seed.
2. Open draft `inv_6`.
3. Send it through a supported channel.
4. Inspect invoice status and `postedAt`.

Expected current behavior from code inspection:

- Transmission is attempted.
- Invoice status becomes `SENT`.
- `postedAt` remains empty.

Evidence: `src/controllers/invoiceController.ts:269-309`.

### 14.4 REPRO-DATE-001

Purpose: Demonstrate posted-date mutability and report rebucketing.

1. Reset the seed.
2. Record report results containing `inv_4`.
3. Change `inv_4`'s issue date to another reporting period.
4. Run reports again.

Expected current behavior from code inspection:

- The date update succeeds.
- Revenue moves between date buckets.

Evidence:

- `src/controllers/invoiceController.ts:117-129`
- `src/controllers/reportController.ts:27-42`

### 14.5 REPRO-PAY-001

Purpose: Demonstrate payment overapplication.

1. Reset the seed.
2. Open `pay_4`, which has unapplied cash.
3. Enter applications totaling more than the unapplied amount.
4. Apply them and inspect payment/invoice balances.

Expected current behavior from code inspection:

- Applications are created.
- Invoice paid amounts are incremented.
- Payment may have negative computed unapplied cash.

Evidence: `src/controllers/paymentController.ts:42-68`.

## 15. Control requirements

The README requires safeguards beyond code review but does not prescribe specific technologies.

### 15.1 Preventive controls

**EXPLICIT OUTCOME**

Customer-impacting integrity defects should be prevented even when an engineer makes a mistake.

Source: `README.md:8`.

Candidate preventive control categories include:

- State-transition enforcement
- Immutable posted records
- Validated financial conservation rules
- Atomic financial mutations
- Database-level constraints
- Idempotent commands

The categories are PROPOSED engineering/product controls until approved.

### 15.2 Detective controls

**EXPLICIT OUTCOME**

When prevention fails, Meridian should know before customers report the problem.

Source: `README.md:8-10`.

Candidate detective controls include:

- Financial invariant checks
- Period-over-period control totals
- Delivery-state reconciliation
- Stuck-transmission monitoring
- Payment-to-application reconciliation
- Alerts with affected customer and invoice context

Specific mechanisms and service levels are OPEN.

### 15.3 Recovery controls

**EXPLICIT OUTCOME**

Meridian should be able to recover before customers notice, or already have corrected the issue when contacted.

Source: `README.md:8-10`.

Candidate recovery capabilities include:

- Safe retries
- Transmission retry/fallback
- Payment-application reversal
- Posted-invoice adjustment documents
- Operator work queues
- Auditable compensating actions

The exact product workflows are OPEN.

## 16. Non-functional requirements

### 16.1 Integrity

**EXPLICIT**

Financial correctness is the highest priority.

Source: `README.md:3`.

### 16.2 Scale

**EXPLICIT**

The system must support hundreds of customers processing hundreds of orders per day each.

Source: `README.md:3`.

No latency, throughput, availability, or recovery targets are specified.

### 16.3 Production database assumption

**EXPLICIT**

SQLite is for development simplicity; engineering decisions should assume a modern Postgres production database.

Source: `README.md:25`.

### 16.4 Reliability and observability

The README requires proactive detection and recovery, but exact service-level objectives, retention periods, alert thresholds, and ownership are OPEN.

## 17. Traceability

| Incident | Requirements/invariants | Current evidence | Acceptance scenarios |
| --- | --- | --- | --- |
| Table/detail price mismatch | PRC-001–005, ORD-002 | OBS-ORD-001 | AC-PRICE-001 |
| Invoice/order price mismatch | INV-003–005, ORD-005, INV-DER-001 | OBS-ORD-002, OBS-ORD-003 | AC-DRAFT-001, AC-POST-001, AC-COMMENT-001 |
| Closed revenue changes | REV-001, REV-DER-001 | OBS-REV-001, OBS-INV-003 | AC-REVENUE-001, AC-DATE-001 |
| Invoice believed sent but not received | TX-001–003, TX-DER-001–002 | OBS-TX-001–003 | AC-TX-001, AC-TX-002 |
| Payment integrity exposure | PAY-001–003, PAY-DER-001 | OBS-PAY-001 | AC-PAY-001 |

## 18. Definition of ready for implementation

A material behavior change is ready for implementation only when:

1. It references at least one requirement or invariant ID.
2. Its provenance is EXPLICIT, accepted DERIVED, or an approved product decision.
3. Current behavior is evidenced.
4. Expected behavior is unambiguous enough to test.
5. Any blocking OPEN decision is resolved.
6. Acceptance criteria identify both success and relevant failure behavior.

## 19. Definition of done

A change is complete only when:

1. The approved product behavior is implemented at the authoritative server/domain boundary.
2. Bypassing the UI cannot violate the requirement.
3. Relevant writes cannot leave prohibited partial financial state.
4. Automated tests reference the requirement or invariant.
5. Detective and recovery gaps are either implemented or documented with priority.
6. This contract is updated if an approved product decision changed.

## 20. Approval record

This document remains a DRAFT reconstructed from the README and source code.

Approved decisions:

- **DEC-INV-001:** Repeating a posting request for an already finalized invoice returns the existing unchanged invoice.
- **DEC-REV-001:** Finalized invoices are revenue-eligible; DRAFT invoices are excluded.
- **DEC-REV-002:** Revenue reports read immutable `Invoice.total`, which must equal immutable invoice-line sum.
- **DEC-REV-003:** Immutable invoice `issueDate` determines the revenue period.
- **DEC-PAY-001:** Excess received cash remains unapplied and cannot be forced onto invoices.
- **DEC-PAY-002:** Applications must be positive, same-customer, finalized-invoice, and within payment and invoice balances.
- **DEC-PAY-003:** Application batches are atomic and maintain `amountPaid = sum(applications)`.
- **DEC-ORD-001:** Mutable orders use current rates; finalized order views use frozen prices matching the finalized invoice.
- **DEC-PRC-001:** Rate changes immediately synchronize existing mutable orders and draft invoices.

All other OPEN and PROPOSED items remain unapproved.

Before implementation, the two participants in this take-home should:

1. Review the explicit requirement extraction against the README.
2. Review each DERIVED invariant and accept or reclassify it.
3. Resolve only the OPEN decisions required for the selected fixes.
4. Record approved decisions and rationale in this document.

