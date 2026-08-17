import { prisma } from "../db";
import { PaymentModel, toPaymentModel } from "../models/payment";

const paymentInclude = {
  customer: true,
  applications: { include: { invoice: true }, orderBy: { appliedAt: "asc" } },
} as const;

export async function listPayments(): Promise<PaymentModel[]> {
  const rows = await prisma.payment.findMany({
    include: paymentInclude,
    orderBy: { receivedAt: "desc" },
    take: 100,
  });
  return rows.map(toPaymentModel);
}

export async function getPayment(paymentId: string): Promise<PaymentModel> {
  const row = await prisma.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: paymentInclude,
  });
  return toPaymentModel(row);
}

// Step 1: record the cash as received from a customer.
export async function recordPayment(input: {
  customerId: string;
  amount: number;
  reference?: string;
}): Promise<PaymentModel> {
  const payment = await prisma.payment.create({
    data: {
      customerId: input.customerId,
      amount: input.amount,
      reference: input.reference,
    },
  });
  return getPayment(payment.id);
}

// Step 2: apply a payment across one or more invoices.
export async function applyPayment(
  paymentId: string,
  applications: { invoiceId: string; amount: number }[]
): Promise<PaymentModel> {
  if (applications.length === 0) return getPayment(paymentId);
  if (applications.some(({ amount }) => !Number.isFinite(amount) || amount <= 0)) {
    throw new Error("Payment application amounts must be positive finite numbers");
  }

  await prisma.$transaction(
    async (tx) => {
      // A no-op numeric update acquires the payment row for this command. This
      // serializes concurrent application batches for the same payment on
      // Postgres while preserving the recorded receipt amount.
      const payment = await tx.payment.update({
        where: { id: paymentId },
        data: { amount: { increment: 0 } },
      });

      const existingPaymentApplications = await tx.paymentApplication.aggregate({
        where: { paymentId },
        _sum: { amount: true },
      });
      const existingPaymentTotal = existingPaymentApplications._sum.amount ?? 0;
      const requestedPaymentTotal = applications.reduce(
        (sum, application) => sum + application.amount,
        0
      );
      if (existingPaymentTotal + requestedPaymentTotal > payment.amount) {
        throw new Error("Applications exceed the payment's unapplied cash");
      }

      const invoiceIds = [...new Set(applications.map(({ invoiceId }) => invoiceId))];
      // Lock every affected invoice before validating balances. A transaction
      // rollback removes these no-op writes along with any later application.
      const lockedInvoices = await tx.invoice.updateMany({
        where: { id: { in: invoiceIds } },
        data: { amountPaid: { increment: 0 } },
      });
      if (lockedInvoices.count !== invoiceIds.length) {
        throw new Error("Every payment application must reference an existing invoice");
      }

      const invoices = await tx.invoice.findMany({
        where: { id: { in: invoiceIds } },
      });
      const existingInvoiceApplications = await tx.paymentApplication.groupBy({
        by: ["invoiceId"],
        where: { invoiceId: { in: invoiceIds } },
        _sum: { amount: true },
      });
      const appliedByInvoice = new Map(
        existingInvoiceApplications.map((row) => [row.invoiceId, row._sum.amount ?? 0])
      );
      const requestedByInvoice = new Map<string, number>();
      for (const application of applications) {
        requestedByInvoice.set(
          application.invoiceId,
          (requestedByInvoice.get(application.invoiceId) ?? 0) + application.amount
        );
      }

      for (const invoice of invoices) {
        if (invoice.customerId !== payment.customerId) {
          throw new Error("Payment and invoice customers must match");
        }
        if (invoice.postedAt === null) {
          throw new Error("Payments can be applied only to finalized invoices");
        }
        const recordedApplications = appliedByInvoice.get(invoice.id) ?? 0;
        if (invoice.amountPaid !== recordedApplications) {
          throw new Error("Invoice paid amount does not reconcile to its applications");
        }
        const requested = requestedByInvoice.get(invoice.id) ?? 0;
        if (requested > invoice.total - invoice.amountPaid) {
          throw new Error("Applications exceed the invoice's outstanding balance");
        }
      }

      await tx.paymentApplication.createMany({
        data: applications.map((application) => ({
          paymentId,
          invoiceId: application.invoiceId,
          amount: application.amount,
        })),
      });

      for (const invoice of invoices) {
        const requested = requestedByInvoice.get(invoice.id) ?? 0;
        const amountPaid = invoice.amountPaid + requested;
        await tx.invoice.update({
          where: { id: invoice.id },
          data: {
            amountPaid: { increment: requested },
            status: amountPaid >= invoice.total ? "PAID" : invoice.status,
          },
        });
      }
    },
    { isolationLevel: "Serializable" }
  );

  return getPayment(paymentId);
}
