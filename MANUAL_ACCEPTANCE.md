# Meridian P0 Manual Acceptance Guide

**Status:** DRAFT — before/after test procedures  
**Issue authority:** [`HARDENING_REPORT.md`](./HARDENING_REPORT.md)  
**Product authority:** [`PRODUCT_CONTRACT.md`](./PRODUCT_CONTRACT.md)

## 1. Purpose

This guide provides repeatable, reviewer-friendly before/after procedures for the P0 findings in `HARDENING_REPORT.md`.

For each case:

1. Run it against the original implementation and record the failure under **Before fix**.
2. Reset the database.
3. Run the identical procedure against the changed implementation.
4. Record the result under **After fix**.
5. Add an automated regression test for the same invariant whenever possible.

Manual testing demonstrates the user-visible problem. It does not replace automated tests for concurrency, atomic rollback, idempotency, or broad pricing combinations.

## 2. Safety

`npm run db:reset` destroys every record in the configured database.

Before running any scenario:

1. Open `.env`.
2. Confirm it contains:

   ```text
   DATABASE_URL="file:./dev.db"
   ```

3. Confirm this is your disposable local database.
4. Do not run these procedures against a shared, staging, or production database.

## 3. Start the application

Use two terminals from the repository root.

### Terminal 1 — API

```bash
npm run dev
```

Expected:

```text
billing api listening on http://localhost:4600
```

### Terminal 2 — UI

```bash
npm run client
```

Expected UI:

```text
http://localhost:5273
```

Open that URL in the browser.

The sidebar should show:

- Orders
- Invoices
- Cash Application
- Products & Pricing
- Reports

## 4. Reset to the known seed before every case

Stop neither server unless a scenario explicitly says to do so.

From another terminal:

```bash
npm run db:reset
```

Expected final output:

```text
seeded: {
  customers: 3,
  products: 5,
  rates: 10,
  orders: 8,
  invoices: 7,
  payments: 4
}
```

After reset:

1. Return to the browser.
2. Perform a hard refresh.
3. Confirm the Orders page contains `SO-0001` through `SO-0008`.

If the browser still shows prior values, hard-refresh again. Pages do not automatically receive database-reset notifications.

## 5. Evidence to capture

Create one before/after record per issue:

```text
Issue:
Branch/commit:
Date:
Database reset confirmed:
Steps completed:
Before values:
Action:
HTTP/UI result:
After values:
Expected result:
Pass/fail:
Screenshot or response file:
Notes:
```

For UI scenarios, capture screenshots of:

- The value before the action
- The action or form
- The resulting value/status

For API scenarios, preserve:

- Request
- HTTP status
- Response body
- Relevant GET response before and after

## 6. Seeded records used in this guide

| User-facing record | Internal ID | Customer | Initial state |
| --- | --- | --- | --- |
| `SO-0001` / `INV-00001` | `ord_1` / `inv_1` | Acme Logistics | PAID |
| `SO-0002` / `INV-00002` | `ord_2` / `inv_2` | Bluebird Media | PAID |
| `SO-0003` / `INV-00003` | `ord_3` / `inv_3` | Acme Logistics | SENT |
| `SO-0004` / `INV-00004` | `ord_4` / `inv_4` | Cascade Manufacturing | POSTED |
| `SO-0005` / `INV-00005` | `ord_5` / `inv_5` | Bluebird Media | SENT |
| `SO-0006` / `INV-00006` | `ord_6` / `inv_6` | Cascade Manufacturing | DRAFT |
| `SO-0007` | `ord_7` | Acme Logistics | No invoice |
| `SO-0008` / `INV-00007` | `ord_8` / `inv_7` | Bluebird Media | DRAFT |

Payment used below:

- Customer: Bluebird Media
- Received: Mar 20, 2026
- Reference: `WIRE 5541`
- Amount: `$2,500.00`
- Initially applied: `$1,000.00`
- Initially unapplied: `$1,500.00`
- Internal ID: `pay_4`

## 7. FIN-001 — Historical revenue changes from mutable order prices

**Test type:** UI-first  
**Requirement:** REV-001, REV-DER-001  
**Reset required:** Yes

### What this demonstrates

Changing a current rate does not initially alter the report because reports read stored order-item prices. Adding a permitted comment then rerates the posted order, which changes those stored values and historical revenue.

### Baseline

1. Reset the database.
2. In the sidebar, click **Reports**.
3. Leave both date fields blank.
4. Locate the **Annual revenue** table.
5. Record the 2025 row:

   ```text
   Year: 2025
   Invoices: 3
   Revenue: $22,862.80
   ```

6. Take a screenshot.
7. In the sidebar, click **Invoices**.
8. Click invoice `INV-00003`.
9. Record its subtotal:

   ```text
   $16,227.00
   ```

10. Take a screenshot.

### Change the current rate

1. In the sidebar, click **Products & Pricing**.
2. Scroll to **Rate agreement**.
3. Use the customer selector in that card and choose **Acme Logistics**.
4. Find the row for **Premium Support** with SKU `SUP-PREM`.
5. Click **Edit** on that row.
6. In the **Edit rate — Premium Support** modal, change **Base price** from:

   ```text
   950
   ```

   to:

   ```text
   1950
   ```

7. Leave quantity intervals empty.
8. Click **Save rate**.

### Confirm the order/invoice divergence

1. In the sidebar, click **Orders**.
2. Locate `SO-0003`.
3. Record its displayed total. It should now be:

   ```text
   $17,127.00
   ```

4. Click `SO-0003`.
5. Confirm the order total is `$17,127.00`.
6. In the right-side **Details** card, click its linked invoice `INV-00003`.
7. Confirm the invoice still shows:

   ```text
   $16,227.00
   ```

This is already evidence of a posted order/invoice display mismatch. Do not reset yet.

### Trigger the historical revenue change

1. Return to `SO-0003` using the **Source order** link or browser back button.
2. Scroll to **Comments**.
3. In **Add a comment…**, enter:

   ```text
   Manual acceptance test comment
   ```

4. Click **Comment**.
5. In the sidebar, click **Reports**.
6. Locate the 2025 row in **Annual revenue** again.

### Before fix — expected failure

The 2025 value changes from:

```text
$22,862.80
```

to:

```text
$23,762.80
```

No invoice was added to 2025. The comment caused the stored Premium Support line on the posted order to increase by `$900.00` after its 10% combo discount.

### After fix — expected result

- The comment is present on `SO-0003`.
- `INV-00003` is unchanged.
- The 2025 report remains `$22,862.80`.
- No financial `OrderItem` field changes because of the comment.

### Evidence

- Screenshot of 2025 revenue before
- Screenshot of rate edit
- Screenshot of order/invoice mismatch before fixes
- Screenshot of comment
- Screenshot of 2025 revenue afterward

### Automated counterpart

An integration test should:

1. Seed the database.
2. Record report output.
3. Change the rate.
4. Add a comment.
5. Assert identical report output and unchanged posted financial fields.

## 8. FIN-002 — Posted order mutation through the API

**Test type:** API required; the UI intentionally blocks the mutation  
**Requirement:** ORD-005  
**Reset required:** Yes

### What this demonstrates

The UI lock is not a server-side control.

### Prepare

1. Reset the database.
2. In the UI, click **Orders**.
3. Click `SO-0004`.
4. Confirm the yellow warning:

   ```text
   This order is locked.
   ```

5. Confirm invoice `INV-00004` is shown as Posted.

### Read the current order through the API

Run:

```bash
curl -s http://localhost:4600/api/orders/ord_4
```

Record:

- `orderDate`
- `notes`
- Quantities
- Total

### Attempt a prohibited notes/date mutation

```bash
curl -i \
  -X PUT \
  http://localhost:4600/api/orders/ord_4 \
  -H 'Content-Type: application/json' \
  --data '{
    "orderDate": "2026-02-15",
    "notes": "This should not be accepted after posting"
  }'
```

Then fetch it again:

```bash
curl -s http://localhost:4600/api/orders/ord_4
```

### Before fix — expected failure

- PUT returns success.
- `orderDate` becomes `2026-02-15`.
- Notes are changed despite the posted invoice.

### After fix — expected result

- PUT returns a stable 4xx domain error.
- The order date and notes remain unchanged.
- No order-item or invoice financial value changes.

The exact HTTP status/error code remains subject to OPEN-API-001. Record the chosen behavior once approved.

### Automated counterpart

API integration tests must attempt every prohibited field independently and in mixed payloads.

## 9. FIN-003 — Comment-only operation must not reprice

**Test type:** UI  
**Requirement:** ORD-DER-001  
**Reset required:** Yes

FIN-001 demonstrates the full report impact. This case isolates comment behavior.

### Prepare

1. Reset.
2. Change Acme's Premium Support rate from `$950.00` to `$1,950.00` using the exact UI steps in FIN-001.
3. Open **Invoices** → `INV-00003`.
4. Record its subtotal: `$16,227.00`.
5. Open **Reports** and record 2025 revenue: `$22,862.80`.

### Add only a comment

1. Open **Orders** → `SO-0003`.
2. Do not modify any quantity, date, customer, or note.
3. Add:

   ```text
   Comment-only isolation test
   ```

4. Click **Comment**.
5. Return to **Reports**.

### Before fix — expected failure

2025 revenue changes to `$23,762.80`.

### After fix — expected result

- Comment appears.
- Revenue remains `$22,862.80`.
- Invoice remains `$16,227.00`.
- No order pricing write occurs.

### Automated counterpart

Assert the database write set contains one new comment and no changed financial records.

## 10. FIN-004 — Reposting a finalized invoice

**Test type:** API required; UI hides Post after the first post  
**Requirement:** INV-005, INV-DER-002  
**Reset required:** Yes

### Prepare

1. Reset.
2. Fetch the posted invoice:

   ```bash
   curl -s http://localhost:4600/api/invoices/inv_4
   ```

3. Save:

   - `postedAt`
   - `total`
   - Every line quantity, unit price, and amount

### Change a current rate used by the source order

`SO-0004` uses Cascade's Fleet Tracker Device rate. Update its second interval:

```bash
curl -i \
  -X PUT \
  http://localhost:4600/api/rates/rate_casc_device \
  -H 'Content-Type: application/json' \
  --data '{
    "unitPrice": 199,
    "tiers": [
      { "upTo": 100, "unitPrice": 199 },
      { "upTo": null, "unitPrice": 300, "floor": 1000 }
    ]
  }'
```

### Repost

```bash
curl -i \
  -X POST \
  http://localhost:4600/api/invoices/inv_4/post
```

Fetch the invoice again:

```bash
curl -s http://localhost:4600/api/invoices/inv_4
```

### Before fix — expected failure

- Repost returns success.
- `postedAt` changes.
- Invoice lines and total are recalculated using the new rate.

### After fix — expected result

- Financial fields and original `postedAt` remain byte-for-byte unchanged.
- The request either:
  - Returns a conflict, or
  - Returns the unchanged existing result

The exact duplicate-command response remains an idempotency decision. Immutability does not.

### Automated counterpart

Run posting twice with an intervening rate change and compare a full financial snapshot.

## 11. FIN-005 — Posted invoice date mutation and report rebucketing

**Test type:** UI  
**Requirement:** INV-005, REV-001  
**Reset required:** Yes

### Prepare

1. Reset.
2. Click **Reports**.
3. Record both the 2025 and 2026 rows in **Annual revenue**.
4. Click **Invoices**.
5. Open `INV-00004`.
6. Confirm status is **Posted**.
7. In the **Details** card, record:

   ```text
   Issued: Jan 12, 2026
   ```

### Move the posted invoice into 2025

1. In **Issued**, choose:

   ```text
   Dec 15, 2025
   ```

   or enter:

   ```text
   2025-12-15
   ```

2. Leave the Due date unchanged.
3. Click **Save dates**.
4. Return to **Reports**.
5. Record the annual rows again.

### Before fix — expected failure

- Date update succeeds.
- `INV-00004` moves from the 2026 report to the 2025 report.
- No new invoice was created.

The invoice contributes approximately `$21,399.88` when formatted as USD, so the annual totals move materially.

### After fix — expected result

- Posted date controls are disabled or read-only in the UI.
- A direct API attempt is also rejected.
- `INV-00004.issueDate` remains `2026-01-12`.
- Annual report membership and values remain unchanged.

### Automated counterpart

Test both UI-state behavior and server rejection for POSTED, SENT, and PAID invoices.

## 12. PRC-001 — Cross-surface pricing consistency

**Test type:** UI plus API  
**Requirement:** AC-PRICE-001  
**Reset required:** Yes

### Important limitation

This is partly a structural finding. Some current seed examples may coincidentally agree because the duplicated formulas presently produce the same arithmetic. A passing manual example does not remove the need for one pricing authority and automated boundary/property tests.

### Scenario A — Mutable order list and detail

1. Reset.
2. Click **Orders**.
3. Record `SO-0007`'s list total.
4. Click `SO-0007`.
5. Record:

   - Each displayed line amount
   - Order total

6. Add the displayed line amounts manually.

Expected invariant:

```text
List total = Detail total = Sum of detail line amounts
```

### Scenario B — List API response consistency after rate edit

1. Reset.
2. Change Acme's Premium Support rate from `$950.00` to `$1,950.00`.
3. Fetch:

   ```bash
   curl -s http://localhost:4600/api/orders
   ```

4. Find the object whose `id` is `ord_3`.
5. Compare:

   ```text
   order.total
   ```

   with:

   ```text
   sum(order.items[*].amount)
   ```

### Before fix — expected failure

`order.total` reflects current rates while `items[*].amount` still reflects stored prices. The response can disagree with itself.

### After fix — expected result

The API either:

- Returns consistently repriced lines and total, or
- Uses a list DTO that does not include stale line-level monetary fields.

### Scenario C — Finalized order/invoice display

Use the FIN-001 rate-change steps and compare `SO-0003` with `INV-00003`.

Expected fixed behavior is blocked by OPEN-ORD-001:

- Option 1: Posted order displays its frozen invoiced amount.
- Option 2: Posted order clearly distinguishes current hypothetical pricing from invoiced pricing.

Do not mark Scenario C passed until that decision is approved.

### Automated counterpart

- Golden tier boundary tests
- Floor/ceiling tests
- Combo eligibility tests
- Cross-entry-point equivalence tests
- Property: sum(lines) equals total under approved rounding

## 13. PAY-001 — Payment overapplication

**Test type:** UI  
**Requirement:** PAY-DER-001  
**Reset required:** Yes

### Prepare

1. Reset.
2. In the sidebar, click **Cash Application**.
3. In the **Payments** table, locate:

   ```text
   Received: Mar 20, 2026
   Customer: Bluebird Media
   Reference: WIRE 5541
   Amount: $2,500.00
   Applied: $1,000.00
   Unapplied: $1,500.00
   ```

4. Click that row.
5. A modal titled **Payment from Bluebird Media** opens.
6. Confirm the modal shows `$1,500.00` unapplied.
7. Under **Apply remaining $1,500.00 — open invoices**, locate `INV-00005`.

### Overapply by one dollar

1. In `INV-00005`'s **Apply amount**, enter:

   ```text
   1501
   ```

2. The modal footer should show:

   ```text
   Apply $1,501.00
   ```

3. Click **Apply $1,501.00**.

### Before fix — expected failure

- Application succeeds.
- The success banner says a negative amount remains unapplied.
- Reopen `WIRE 5541`.
- Unapplied cash is `-$1.00`.

### After fix — expected result

- Request is rejected.
- Payment remains:

  ```text
  Applied: $1,000.00
  Unapplied: $1,500.00
  ```

- `INV-00005` is unchanged.
- No application row was created.

The UI may also prevent entering too much, but server rejection is required.

### Automated counterpart

Test exact remaining amount, one cent over, large overapplication, zero, negative, and retry behavior.

## 14. PAY-002 — Concurrent payment applications

**Test type:** Two-terminal API experiment; automated test required  
**Requirement:** PAY-DER-001, CTL-001  
**Reset required:** Yes

### Why this is not a reliable manual-only test

Race outcomes depend on scheduling and SQLite locking. A manual run may pass even when the implementation is unsafe.

### Manual smoke procedure

1. Reset.
2. Open two terminals.
3. Prepare this request in both:

   ```bash
   curl -i \
     -X POST \
     http://localhost:4600/api/payments/pay_4/apply \
     -H 'Content-Type: application/json' \
     --data '{
       "applications": [
         { "invoiceId": "inv_5", "amount": 1000 }
       ]
     }'
   ```

4. Press Enter in both terminals as close together as possible.
5. Inspect the payment:

   ```bash
   curl -s http://localhost:4600/api/payments/pay_4
   ```

6. Inspect the invoice:

   ```bash
   curl -s http://localhost:4600/api/invoices/inv_5
   ```

### Before fix — possible failures

- Both requests succeed even though only `$1,500.00` was available.
- Payment becomes overapplied.
- `Invoice.amountPaid` disagrees with the sum of its applications.
- One request partially completes.

### After fix — required invariant

- Aggregate applications never exceed available cash.
- Application rows and `amountPaid` agree.
- The approved concurrency behavior is deterministic.

### Automated counterpart

Use a Postgres integration test with controlled concurrent transactions. SQLite cannot prove production locking behavior.

## 15. ORD-001 — Cross-order item mutation

**Test type:** API required  
**Requirement:** Order ownership integrity  
**Reset required:** Yes

### Prepare

1. Reset.
2. Fetch posted `SO-0004`:

   ```bash
   curl -s http://localhost:4600/api/orders/ord_4
   ```

3. Copy the `id` of its first item. It is generated during seeding and may change after every reset.
4. Record that item's original quantity.

### Send the foreign item ID to another order

Replace `PASTE_ITEM_ID_HERE`:

```bash
curl -i \
  -X PUT \
  http://localhost:4600/api/orders/ord_7 \
  -H 'Content-Type: application/json' \
  --data '{
    "items": [
      {
        "id": "PASTE_ITEM_ID_HERE",
        "quantity": 999
      }
    ]
  }'
```

Fetch `SO-0004` again:

```bash
curl -s http://localhost:4600/api/orders/ord_4
```

### Before fix — expected failure

- PUT targeting `ord_7` succeeds.
- The item belonging to posted `ord_4` now has quantity `999`.

### After fix — expected result

- Request is rejected.
- Neither `ord_7` nor `ord_4` changes.
- The server verifies that every submitted item belongs to the target order before any write.

### Automated counterpart

Test foreign IDs from mutable orders, posted orders, and nonexistent IDs in mixed batches.

## 16. TX-001 — Sending a draft invoice

**Test type:** UI  
**Requirement:** TX-DER-002  
**Reset required:** Yes

### Prepare

1. Reset.
2. In the sidebar, click **Invoices**.
3. Click `INV-00006`.
4. Confirm:

   - Status badge: **Draft**
   - Yellow banner begins with **Draft.**
   - Posted field says **Not posted**

### Send the draft

1. In the top-right method selector, choose **Email**.
2. Click **Send**.
3. Wait for the page to reload.

### Before fix — expected failure

- Status becomes **Sent**.
- Posted still says **Not posted**.
- A transmission appears.
- Return to **Orders** → `SO-0006`.
- The order is now shown as locked because the UI treats every non-DRAFT invoice status as locked.

### After fix — expected result

- Send action is unavailable for a draft, or clicking it shows a clear error.
- Direct API submission is also rejected.
- Invoice remains DRAFT.
- `postedAt` remains empty.
- No transmission is created.
- `SO-0006` remains editable.

### Automated counterpart

Server integration test must call the send endpoint directly for every ineligible state.

## 17. TX-002 — PDF failure must not leave SENT state

**Test type:** API setup; automated failure adapter preferred  
**Requirement:** TX-002, TX-DER-001  
**Reset required:** Yes

### Why this needs special setup

Seeded invoices are too small to exhaust the fixed 64 KiB PDF buffer. The current implementation has no configurable failure adapter, so the reproducible pre-fix route is to create a large invoice.

### Create a large order

Reset, then run this Node 20 script from the repository root:

```bash
node <<'NODE'
const items = Array.from({ length: 900 }, () => ({
  productId: "prod_support",
  quantity: 1,
}));

const response = await fetch("http://localhost:4600/api/orders", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    customerId: "cust_acme",
    items,
    notes: "Oversized PDF manual acceptance fixture",
  }),
});

const body = await response.json();
console.log("status", response.status);
console.log("order id", body.id);
console.log("reference", body.reference);
NODE
```

Copy the printed order ID.

### Generate and post its invoice

Replace `ORDER_ID`:

```bash
curl -s \
  -X POST \
  http://localhost:4600/api/orders/ORDER_ID/invoice
```

Copy the returned invoice ID.

Post it:

```bash
curl -i \
  -X POST \
  http://localhost:4600/api/invoices/INVOICE_ID/post
```

### Send it

```bash
curl -i \
  -X POST \
  http://localhost:4600/api/invoices/INVOICE_ID/send \
  -H 'Content-Type: application/json' \
  --data '{ "method": "EMAIL" }'
```

Then fetch it:

```bash
curl -s http://localhost:4600/api/invoices/INVOICE_ID
```

### Before fix — expected failure

- Send request returns HTTP 500 containing `PDF render buffer exhausted`.
- Despite the error, invoice status is `SENT`.
- A successful-looking EMAIL transmission exists.

### After fix — expected result

- Invoice is not represented as successfully sent.
- No success transmission exists without a rendered/attached document.
- A failure attempt is retained if that is part of the approved model.
- The exact immutable document or its evidence is available for successful sends.

### Preferred automated counterpart

After the transmission service is dependency-injected, use a deterministic fake renderer that throws. Do not depend on a 900-line fixture for routine tests.

## 18. TX-003 — Stuck portal delivery detection

**Test type:** UI observation; reliable after-test requires approved worker/reconciliation behavior  
**Requirement:** TX-003, PC-004, PC-005  
**Reset required:** Yes

### Current behavior

1. Reset.
2. Click **Invoices**.
3. Open `INV-00004`, which is Posted.
4. In the top-right method selector, choose **Portal upload**.
5. Click **Send**.
6. Wait for the page to reload.
7. In **Transmissions**, observe:

   - Method: `PORTAL`
   - Status: `Queued`
   - A **Check status** button

8. Do not click **Check status**.
9. Wait at least 30 seconds.
10. Refresh the browser page normally.

### Before fix — expected failure

- Transmission still shows **Queued** because nothing polls automatically.
- Invoice-level status already says **Sent**.
- No alert or operator work item exists.

Now click **Check status**:

- The stub advances to **Delivered** because enough wall-clock time has elapsed.

This demonstrates that delivery progress depends on manual intervention.

### After fix — expected result

The exact expected timing is blocked by OPEN-TX-001 and any approved operational threshold.

Once approved:

- Nonterminal attempts are reconciled automatically.
- Invoice-level state does not overclaim delivery.
- Stuck or failed attempts become actionable without a customer report.
- Manual **Check status** may remain as a convenience, not the control mechanism.

### Automated counterpart

Use a fake provider clock/status sequence and test:

- Queued → uploading → delivered
- Queued indefinitely
- Explicit failure
- Provider timeout
- Duplicate webhook/poll result

## 19. CTL-001 — Atomic rollback of financial commands

**Test type:** Automated fault injection required  
**Requirement:** PC-003–005  
**Reset required:** Yes

### Why ordinary UI testing is insufficient

The defect occurs only when an operation fails between dependent writes. Manually stopping the process at the right instruction is nondeterministic and may produce misleading results.

### Commands requiring independent rollback tests

- Create order
- Save/rerate order
- Generate invoice
- Synchronize draft invoice
- Post invoice
- Apply payment batch
- Persist transmission state

### Example — draft synchronization

Initial state:

1. Reset.
2. Record every line and total on `INV-00006`.

Injected failure:

1. Configure the database/service test double to throw after deleting old invoice lines but before creating replacements.
2. Save an order change that invokes draft synchronization.

### Before fix — expected failure

Invoice may retain no lines or a mismatched total.

### After fix — expected result

- The command fails.
- Every order and invoice field remains exactly as it was before the command.
- No partial audit/outbox state is committed.

### Manual smoke check after implementation

The UI can verify normal successful behavior:

1. Reset.
2. Open `SO-0006`.
3. Change Standard Seat quantity from `35` to `36`.
4. Click **Save changes**.
5. Open linked `INV-00006`.
6. Confirm quantity and total updated together.

This verifies the happy path only. It does not prove rollback.

## 20. Before/after execution checklist

For each issue:

- [ ] Confirm `.env` points to the disposable SQLite file.
- [ ] Reset the database.
- [ ] Record branch/commit.
- [ ] Record initial API/UI values.
- [ ] Execute only the documented action.
- [ ] Record HTTP status and response where applicable.
- [ ] Record final API/UI values.
- [ ] Compare with **Before fix** expectation.
- [ ] Reset again before testing the fixed implementation.
- [ ] Repeat identical steps.
- [ ] Compare with **After fix** expectation.
- [ ] Link automated regression test.
- [ ] Add the result to `HARDENING_REPORT.md` §12 and §13.

## 21. Final PR evidence

The final PR should summarize:

- Which manual cases were run
- Before-fix failure observed
- After-fix result
- Automated test path for each case
- Any case blocked by an OPEN product decision
- Any production-only behavior that the mock cannot prove

Suggested PR checklist:

```text
[ ] FIN-001
[ ] FIN-002
[ ] FIN-003
[ ] FIN-004
[ ] FIN-005
[ ] PRC-001
[ ] PAY-001
[ ] PAY-002
[ ] ORD-001
[ ] TX-001
[ ] TX-002
[ ] TX-003
[ ] CTL-001
```

