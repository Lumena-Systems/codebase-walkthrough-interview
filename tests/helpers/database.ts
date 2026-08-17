import { seedDatabase } from "../../prisma/seed";
import { prisma } from "../../src/db";

const TEST_DATABASE_URL = "file:./test.db";

export async function resetDatabase(): Promise<void> {
  if (process.env.DATABASE_URL !== TEST_DATABASE_URL) {
    throw new Error(`Refusing to seed non-test database: ${process.env.DATABASE_URL ?? "<unset>"}`);
  }

  await seedDatabase();
}

export async function orderFinancialSnapshot(orderId: string) {
  return prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    select: {
      customerId: true,
      notes: true,
      orderDate: true,
      status: true,
      items: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          productId: true,
          quantity: true,
          rateId: true,
          unitPrice: true,
        },
      },
    },
  });
}

export async function invoiceFinancialSnapshot(invoiceId: string) {
  return prisma.invoice.findUniqueOrThrow({
    where: { id: invoiceId },
    select: {
      amountPaid: true,
      customerId: true,
      dueDate: true,
      issueDate: true,
      orderId: true,
      postedAt: true,
      status: true,
      total: true,
      lines: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          amount: true,
          description: true,
          quantity: true,
          unitPrice: true,
        },
      },
    },
  });
}

export async function paymentFinancialSnapshot(paymentId: string) {
  return prisma.payment.findUniqueOrThrow({
    where: { id: paymentId },
    select: {
      id: true,
      amount: true,
      customerId: true,
      receivedAt: true,
      reference: true,
      applications: {
        orderBy: { appliedAt: "asc" },
        select: {
          id: true,
          amount: true,
          appliedAt: true,
          invoiceId: true,
        },
      },
    },
  });
}

export async function captureOutcome(action: () => Promise<unknown>) {
  try {
    await action();
    return { succeeded: true, error: null };
  } catch (error) {
    return { succeeded: false, error };
  }
}
