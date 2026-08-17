import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { prisma } from "../src/db";
import {
  getInvoice,
  postInvoice,
  sendInvoice,
  updateInvoice,
} from "../src/controllers/invoiceController";
import { getOrder, listOrders, saveOrder } from "../src/controllers/orderController";
import { applyPayment } from "../src/controllers/paymentController";
import { updateRate } from "../src/controllers/rateController";
import { annualRevenue } from "../src/controllers/reportController";
import {
  captureOutcome,
  invoiceFinancialSnapshot,
  orderFinancialSnapshot,
  paymentFinancialSnapshot,
  resetDatabase,
} from "./helpers/database";

describe("P0 financial integrity invariants", () => {
  beforeEach(resetDatabase);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  test("FIN-001/FIN-003: adding a posted-order comment cannot change financial state or historical revenue", async () => {
    const revenueBefore = await annualRevenue({});
    const invoiceBefore = await invoiceFinancialSnapshot("inv_3");
    const commentCountBefore = await prisma.orderComment.count({ where: { orderId: "ord_3" } });

    await prisma.rate.update({
      where: { id: "rate_acme_support" },
      data: { unitPrice: 1950 },
    });
    const orderBeforeComment = await orderFinancialSnapshot("ord_3");

    await saveOrder("ord_3", {
      comment: { author: "test", body: "Comment isolation regression" },
    });

    const orderAfterComment = await orderFinancialSnapshot("ord_3");
    const invoiceAfter = await invoiceFinancialSnapshot("inv_3");
    const revenueAfter = await annualRevenue({});
    const commentCountAfter = await prisma.orderComment.count({ where: { orderId: "ord_3" } });

    expect.soft(commentCountAfter).toBe(commentCountBefore + 1);
    expect.soft(orderAfterComment).toEqual(orderBeforeComment);
    expect.soft(invoiceAfter).toEqual(invoiceBefore);
    expect.soft(revenueAfter).toEqual(revenueBefore);
  });

  test("FIN-002: a posted order rejects core-field mutations without changing financial state", async () => {
    const orderBefore = await orderFinancialSnapshot("ord_4");
    const invoiceBefore = await invoiceFinancialSnapshot("inv_4");

    const outcome = await captureOutcome(() =>
      saveOrder("ord_4", {
        orderDate: "2026-02-15",
        notes: "This must not be accepted after posting",
      })
    );

    const orderAfter = await orderFinancialSnapshot("ord_4");
    const invoiceAfter = await invoiceFinancialSnapshot("inv_4");

    expect.soft(outcome.succeeded).toBe(false);
    expect.soft(orderAfter).toEqual(orderBefore);
    expect.soft(invoiceAfter).toEqual(invoiceBefore);
  });

  test("FIN-004: retrying post cannot rewrite a finalized invoice", async () => {
    const invoiceBefore = await invoiceFinancialSnapshot("inv_4");

    await prisma.rate.update({
      where: { id: "rate_casc_device" },
      data: {
        tiers: [
          { upTo: 100, unitPrice: 199 },
          { upTo: null, unitPrice: 300, floor: 1000 },
        ],
      },
    });

    const outcome = await captureOutcome(() => postInvoice("inv_4"));
    const invoiceAfter = await invoiceFinancialSnapshot("inv_4");

    expect.soft(outcome.succeeded).toBe(true);
    expect(invoiceAfter).toEqual(invoiceBefore);
  });

  test("INV-004/INV-DER-002: posting a draft finalizes once and retry is idempotent", async () => {
    const draftBefore = await invoiceFinancialSnapshot("inv_6");
    expect(draftBefore.status).toBe("DRAFT");

    await postInvoice("inv_6");
    const posted = await invoiceFinancialSnapshot("inv_6");

    expect.soft(posted.status).toBe("POSTED");
    expect.soft(posted.postedAt).not.toBeNull();
    expect.soft(posted.lines.length).toBeGreaterThan(0);
    expect
      .soft(posted.total)
      .toBeCloseTo(posted.lines.reduce((sum, line) => sum + line.amount, 0), 8);

    await postInvoice("inv_6");
    const afterRetry = await invoiceFinancialSnapshot("inv_6");

    expect(afterRetry).toEqual(posted);
  });

  test("FIN-005: a posted invoice rejects date changes without rebucketing revenue", async () => {
    const invoiceBefore = await invoiceFinancialSnapshot("inv_4");
    const revenueBefore = await annualRevenue({});

    const outcome = await captureOutcome(() =>
      updateInvoice("inv_4", { issueDate: "2025-12-15" })
    );

    const invoiceAfter = await invoiceFinancialSnapshot("inv_4");
    const revenueAfter = await annualRevenue({});

    expect.soft(outcome.succeeded).toBe(false);
    expect.soft(invoiceAfter).toEqual(invoiceBefore);
    expect.soft(revenueAfter).toEqual(revenueBefore);
  });

  test("DEC-REV-001/DEC-REV-003: mutable drafts are excluded and enter revenue once when posted", async () => {
    const revenueBefore = await annualRevenue({});
    const seatLine = await prisma.orderItem.findFirstOrThrow({
      where: { orderId: "ord_6", productId: "prod_seat" },
    });

    await saveOrder("ord_6", {
      items: [{ id: seatLine.id, quantity: 36 }],
    });
    const revenueAfterDraftChange = await annualRevenue({});

    expect.soft(revenueAfterDraftChange).toEqual(revenueBefore);

    await postInvoice("inv_6");
    const postedInvoice = await invoiceFinancialSnapshot("inv_6");
    const revenueAfterPosting = await annualRevenue({});
    const before2026 = revenueBefore.find(({ year }) => year === 2026)!;
    const after2026 = revenueAfterPosting.find(({ year }) => year === 2026)!;

    expect.soft(after2026.invoiceCount).toBe(before2026.invoiceCount + 1);
    expect.soft(after2026.revenue).toBeCloseTo(before2026.revenue + postedInvoice.total, 8);

    await postInvoice("inv_6");
    expect(await annualRevenue({})).toEqual(revenueAfterPosting);
  });

  test("DEC-REV-002: reports use finalized invoice totals rather than mutable order items", async () => {
    const finalizedInvoices = await prisma.invoice.findMany({
      where: { postedAt: { not: null } },
      include: { lines: true },
    });
    for (const invoice of finalizedInvoices) {
      expect
        .soft(invoice.total)
        .toBeCloseTo(invoice.lines.reduce((sum, line) => sum + line.amount, 0), 8);
    }

    const mutableOrderItem = await prisma.orderItem.findFirstOrThrow({
      where: { orderId: "ord_3" },
    });
    await prisma.orderItem.update({
      where: { id: mutableOrderItem.id },
      data: { unitPrice: mutableOrderItem.unitPrice + 1000 },
    });

    const expectedByYear = new Map<number, { invoiceCount: number; revenue: number }>();
    for (const invoice of finalizedInvoices) {
      const year = invoice.issueDate.getFullYear();
      const bucket = expectedByYear.get(year) ?? { invoiceCount: 0, revenue: 0 };
      bucket.invoiceCount += 1;
      bucket.revenue += invoice.total;
      expectedByYear.set(year, bucket);
    }

    const report = await annualRevenue({});
    expect(report).toEqual(
      [...expectedByYear.entries()]
        .sort(([left], [right]) => left - right)
        .map(([year, values]) => ({ year, ...values }))
    );
  });

  test("PRC-001: an order-list response has internally consistent lines and total", async () => {
    await prisma.rate.update({
      where: { id: "rate_acme_support" },
      data: { unitPrice: 1950 },
    });

    const order = (await listOrders()).find(({ id }) => id === "ord_3");
    const detail = await getOrder("ord_3");
    expect(order).toBeDefined();

    const lineTotal = order!.items.reduce((sum, item) => sum + item.amount, 0);
    expect.soft(order!.total).toBeCloseTo(lineTotal, 8);
    expect.soft(order!.total).toBeCloseTo(detail.total, 8);
    expect
      .soft(
        order!.items.map(({ productId, quantity, unitPrice, amount }) => ({
          productId,
          quantity,
          unitPrice,
          amount,
        }))
      )
      .toEqual(
        detail.items.map(({ productId, quantity, unitPrice, amount }) => ({
          productId,
          quantity,
          unitPrice,
          amount,
        }))
      );
  });

  test("DEC-ORD-001: finalized order list/detail remain frozen to the invoice after rate changes", async () => {
    const invoice = await getInvoice("inv_3");

    await updateRate("rate_acme_support", { unitPrice: 1950 });

    const listOrder = (await listOrders()).find(({ id }) => id === "ord_3")!;
    const detailOrder = await getOrder("ord_3");
    const invoiceLinesByProduct = new Map(
      invoice.lines.map((line) => [line.description.split(" @ ")[0], line])
    );

    expect.soft(listOrder.total).toBeCloseTo(invoice.total, 8);
    expect.soft(detailOrder.total).toBeCloseTo(invoice.total, 8);
    for (const item of detailOrder.items) {
      const invoiceLine = invoiceLinesByProduct.get(item.productName!);
      expect.soft(invoiceLine).toBeDefined();
      expect.soft(item.unitPrice).toBeCloseTo(invoiceLine!.unitPrice, 8);
      expect.soft(item.amount).toBeCloseTo(invoiceLine!.amount, 8);
    }
  });

  test("DEC-PRC-001: rate edits synchronize existing mutable orders and draft invoices", async () => {
    const orderBefore = await getOrder("ord_6");
    const invoiceBefore = await getInvoice("inv_6");

    await updateRate("rate_casc_support", { unitPrice: 1200 });

    const listOrder = (await listOrders()).find(({ id }) => id === "ord_6")!;
    const detailOrder = await getOrder("ord_6");
    const draftInvoice = await getInvoice("inv_6");

    expect.soft(detailOrder.total).not.toBe(orderBefore.total);
    expect.soft(draftInvoice.total).not.toBe(invoiceBefore.total);
    expect.soft(listOrder.total).toBeCloseTo(detailOrder.total, 8);
    expect.soft(draftInvoice.total).toBeCloseTo(detailOrder.total, 8);
  });

  test("PAY-001: applications cannot exceed a payment's unapplied cash", async () => {
    const paymentBefore = await paymentFinancialSnapshot("pay_4");
    const invoiceBefore = await invoiceFinancialSnapshot("inv_5");

    const outcome = await captureOutcome(() =>
      applyPayment("pay_4", [{ invoiceId: "inv_5", amount: 1501 }])
    );

    const paymentAfter = await paymentFinancialSnapshot("pay_4");
    const invoiceAfter = await invoiceFinancialSnapshot("inv_5");

    expect.soft(outcome.succeeded).toBe(false);
    expect.soft(paymentAfter).toEqual(paymentBefore);
    expect.soft(invoiceAfter).toEqual(invoiceBefore);
  });

  test("DEC-PAY-002: zero and negative applications reject without financial effect", async () => {
    const paymentBefore = await paymentFinancialSnapshot("pay_4");
    const invoiceBefore = await invoiceFinancialSnapshot("inv_5");

    const zeroOutcome = await captureOutcome(() =>
      applyPayment("pay_4", [{ invoiceId: "inv_5", amount: 0 }])
    );
    const negativeOutcome = await captureOutcome(() =>
      applyPayment("pay_4", [{ invoiceId: "inv_5", amount: -1 }])
    );

    expect.soft(zeroOutcome.succeeded).toBe(false);
    expect.soft(negativeOutcome.succeeded).toBe(false);
    expect.soft(await paymentFinancialSnapshot("pay_4")).toEqual(paymentBefore);
    expect.soft(await invoiceFinancialSnapshot("inv_5")).toEqual(invoiceBefore);
  });

  test("DEC-PAY-002: payment and invoice customers must match", async () => {
    const paymentBefore = await paymentFinancialSnapshot("pay_4");
    const invoiceBefore = await invoiceFinancialSnapshot("inv_4");

    const outcome = await captureOutcome(() =>
      applyPayment("pay_4", [{ invoiceId: "inv_4", amount: 100 }])
    );

    expect.soft(outcome.succeeded).toBe(false);
    expect.soft(await paymentFinancialSnapshot("pay_4")).toEqual(paymentBefore);
    expect.soft(await invoiceFinancialSnapshot("inv_4")).toEqual(invoiceBefore);
  });

  test("DEC-PAY-002: draft invoices cannot receive payment applications", async () => {
    const paymentBefore = await paymentFinancialSnapshot("pay_4");
    const invoiceBefore = await invoiceFinancialSnapshot("inv_7");

    const outcome = await captureOutcome(() =>
      applyPayment("pay_4", [{ invoiceId: "inv_7", amount: 100 }])
    );

    expect.soft(outcome.succeeded).toBe(false);
    expect.soft(await paymentFinancialSnapshot("pay_4")).toEqual(paymentBefore);
    expect.soft(await invoiceFinancialSnapshot("inv_7")).toEqual(invoiceBefore);
  });

  test("DEC-PAY-002: applications cannot exceed invoice outstanding balance", async () => {
    await prisma.payment.create({
      data: {
        id: "pay_invoice_balance",
        customerId: "cust_bluebird",
        amount: 5000,
        reference: "Invoice balance test",
      },
    });
    const paymentBefore = await paymentFinancialSnapshot("pay_invoice_balance");
    const invoiceBefore = await invoiceFinancialSnapshot("inv_5");

    const outcome = await captureOutcome(() =>
      applyPayment("pay_invoice_balance", [{ invoiceId: "inv_5", amount: 1504 }])
    );

    expect.soft(outcome.succeeded).toBe(false);
    expect
      .soft(await paymentFinancialSnapshot("pay_invoice_balance"))
      .toEqual(paymentBefore);
    expect.soft(await invoiceFinancialSnapshot("inv_5")).toEqual(invoiceBefore);
  });

  test("DEC-PAY-003: one invalid application rolls back the entire batch", async () => {
    const paymentBefore = await paymentFinancialSnapshot("pay_4");
    const invoiceBefore = await invoiceFinancialSnapshot("inv_5");

    const outcome = await captureOutcome(() =>
      applyPayment("pay_4", [
        { invoiceId: "inv_5", amount: 500 },
        { invoiceId: "missing_invoice", amount: 100 },
      ])
    );

    expect.soft(outcome.succeeded).toBe(false);
    expect.soft(await paymentFinancialSnapshot("pay_4")).toEqual(paymentBefore);
    expect.soft(await invoiceFinancialSnapshot("inv_5")).toEqual(invoiceBefore);
  });

  test("DEC-PAY-003: accepted applications preserve cash and paid-amount reconciliation", async () => {
    const outcome = await captureOutcome(() =>
      applyPayment("pay_4", [{ invoiceId: "inv_5", amount: 1500 }])
    );
    const payment = await paymentFinancialSnapshot("pay_4");
    const invoice = await invoiceFinancialSnapshot("inv_5");
    const invoiceApplications = await prisma.paymentApplication.findMany({
      where: { invoiceId: "inv_5" },
    });

    expect.soft(outcome.succeeded).toBe(true);
    expect
      .soft(payment.applications.reduce((sum, application) => sum + application.amount, 0))
      .toBe(payment.amount);
    expect
      .soft(invoice.amountPaid)
      .toBeCloseTo(
        invoiceApplications.reduce((sum, application) => sum + application.amount, 0),
        8
      );
  });

  test("PAY-002: concurrent batches cannot overapply cash or desynchronize paid amount", async () => {
    const outcomes = await Promise.allSettled([
      applyPayment("pay_4", [{ invoiceId: "inv_5", amount: 1000 }]),
      applyPayment("pay_4", [{ invoiceId: "inv_5", amount: 1000 }]),
    ]);
    const payment = await paymentFinancialSnapshot("pay_4");
    const invoice = await invoiceFinancialSnapshot("inv_5");
    const invoiceApplications = await prisma.paymentApplication.findMany({
      where: { invoiceId: "inv_5" },
    });
    const paymentApplied = payment.applications.reduce(
      (sum, application) => sum + application.amount,
      0
    );
    const invoiceApplied = invoiceApplications.reduce(
      (sum, application) => sum + application.amount,
      0
    );

    expect.soft(outcomes.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect.soft(outcomes.filter(({ status }) => status === "rejected")).toHaveLength(1);
    expect.soft(paymentApplied).toBeLessThanOrEqual(payment.amount);
    expect.soft(invoice.amountPaid).toBeCloseTo(invoiceApplied, 8);
  });

  test("ORD-001: an order update cannot mutate an item belonging to another order", async () => {
    const foreignItem = await prisma.orderItem.findFirstOrThrow({
      where: { orderId: "ord_4" },
      orderBy: { id: "asc" },
    });
    const targetBefore = await orderFinancialSnapshot("ord_7");
    const foreignBefore = await orderFinancialSnapshot("ord_4");

    const outcome = await captureOutcome(() =>
      saveOrder("ord_7", {
        items: [{ id: foreignItem.id, quantity: 999 }],
      })
    );

    const targetAfter = await orderFinancialSnapshot("ord_7");
    const foreignAfter = await orderFinancialSnapshot("ord_4");

    expect.soft(outcome.succeeded).toBe(false);
    expect.soft(targetAfter).toEqual(targetBefore);
    expect.soft(foreignAfter).toEqual(foreignBefore);
  });

  test("TX-001: a draft invoice cannot create a transmission or become sent", async () => {
    const invoiceBefore = await invoiceFinancialSnapshot("inv_6");
    const transmissionCountBefore = await prisma.transmission.count({
      where: { invoiceId: "inv_6" },
    });

    const outcome = await captureOutcome(() => sendInvoice("inv_6", "EMAIL"));

    const invoiceAfter = await invoiceFinancialSnapshot("inv_6");
    const transmissionCountAfter = await prisma.transmission.count({
      where: { invoiceId: "inv_6" },
    });

    expect.soft(outcome.succeeded).toBe(false);
    expect.soft(invoiceAfter).toEqual(invoiceBefore);
    expect.soft(transmissionCountAfter).toBe(transmissionCountBefore);
  });

  test("TX-DER-002: status text cannot substitute for finalization evidence", async () => {
    await prisma.invoice.update({
      where: { id: "inv_6" },
      data: { status: "POSTED" },
    });
    const invoiceBefore = await invoiceFinancialSnapshot("inv_6");

    const outcome = await captureOutcome(() => sendInvoice("inv_6", "EMAIL"));

    expect.soft(outcome.succeeded).toBe(false);
    expect.soft(await invoiceFinancialSnapshot("inv_6")).toEqual(invoiceBefore);
    expect.soft(await prisma.transmission.count({ where: { invoiceId: "inv_6" } })).toBe(0);
  });

  test("TX-002: successful finalized transmission preserves invoice financial facts", async () => {
    const invoiceBefore = await invoiceFinancialSnapshot("inv_4");
    const { status: _statusBefore, ...financialBefore } = invoiceBefore;
    const transmissionCountBefore = await prisma.transmission.count({
      where: { invoiceId: "inv_4" },
    });

    const outcome = await captureOutcome(() => sendInvoice("inv_4", "EMAIL"));

    const invoiceAfter = await invoiceFinancialSnapshot("inv_4");
    const { status: _statusAfter, ...financialAfter } = invoiceAfter;
    const transmissionsAfter = await prisma.transmission.findMany({
      where: { invoiceId: "inv_4" },
    });

    expect.soft(outcome.succeeded).toBe(true);
    expect.soft(financialAfter).toEqual(financialBefore);
    expect.soft(transmissionsAfter).toHaveLength(transmissionCountBefore + 1);
    expect.soft(transmissionsAfter.at(-1)?.method).toBe("EMAIL");
  });

  test("TX-002: PDF rendering failure cannot leave successful transmission state", async () => {
    await prisma.invoice.create({
      data: {
        id: "inv_oversized",
        number: "INV-OVERSIZED",
        customerId: "cust_acme",
        orderId: "ord_7",
        status: "POSTED",
        issueDate: new Date("2026-08-01"),
        dueDate: new Date("2026-08-31"),
        postedAt: new Date("2026-08-01"),
        total: 900,
      },
    });
    await prisma.invoiceLine.createMany({
      data: Array.from({ length: 900 }, (_, index) => ({
        invoiceId: "inv_oversized",
        description: `Oversized invoice line ${String(index).padStart(4, "0")}`,
        quantity: 1,
        unitPrice: 1,
        amount: 1,
      })),
    });

    const outcome = await captureOutcome(() => sendInvoice("inv_oversized", "EMAIL"));
    const invoiceAfter = await prisma.invoice.findUniqueOrThrow({
      where: { id: "inv_oversized" },
    });
    const transmissionsAfter = await prisma.transmission.findMany({
      where: { invoiceId: "inv_oversized" },
    });

    expect.soft(outcome.succeeded).toBe(false);
    expect.soft(invoiceAfter.status).toBe("POSTED");
    expect.soft(transmissionsAfter.some(({ status }) => status === "SENT")).toBe(false);
  });
});
