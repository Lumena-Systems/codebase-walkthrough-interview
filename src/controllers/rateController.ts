import { prisma } from "../db";
import {
  ComboDiscountModel,
  RateModel,
  RateTier,
  toComboDiscountModel,
  toRateModel,
} from "../models/rate";
import { calculateOrderPricing } from "../services/pricing";

export async function listRates(customerId?: string): Promise<RateModel[]> {
  const rows = await prisma.rate.findMany({
    where: customerId ? { customerId } : undefined,
    include: { product: true },
    orderBy: { effectiveDate: "asc" },
  });
  return rows.map(toRateModel);
}

// Combos scoped to the customer plus the global ones (customerId null).
export async function listComboDiscounts(customerId?: string): Promise<ComboDiscountModel[]> {
  const rows = await prisma.comboDiscount.findMany({
    where: customerId ? { OR: [{ customerId }, { customerId: null }] } : undefined,
    include: { products: true },
  });
  return rows.map(toComboDiscountModel);
}

export async function createComboDiscount(input: {
  name: string;
  productIds: string[];
  percentOff: number;
  customerId?: string | null;
}): Promise<ComboDiscountModel> {
  const row = await prisma.comboDiscount.create({
    data: {
      name: input.name,
      percentOff: input.percentOff,
      customerId: input.customerId ?? null,
      products: { connect: (input.productIds ?? []).map((id) => ({ id })) },
    },
    include: { products: true },
  });
  return toComboDiscountModel(row);
}

// Update a customer's rate and atomically synchronize every affected mutable
// order and draft invoice. Finalized orders retain their frozen stored prices.
export async function updateRate(
  rateId: string,
  input: { unitPrice: number; tiers?: RateTier[] }
): Promise<RateModel> {
  const rate = await prisma.$transaction(async (tx) => {
    const updatedRate = await tx.rate.update({
      where: { id: rateId },
      data: {
        unitPrice: input.unitPrice,
        tiers: input.tiers !== undefined ? (input.tiers as object[]) : undefined,
      },
      include: { product: true },
    });

    const affectedItems = await tx.orderItem.findMany({
      where: { rateId },
      select: {
        orderId: true,
        order: {
          select: {
            invoice: { select: { postedAt: true } },
          },
        },
      },
    });
    const mutableOrderIds = [
      ...new Set(
        affectedItems
          .filter(({ order }) => order.invoice?.postedAt == null)
          .map(({ orderId }) => orderId)
      ),
    ];

    for (const orderId of mutableOrderIds) {
      const order = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: {
          items: { include: { product: true, rate: true } },
          invoice: true,
        },
      });
      const combos = await tx.comboDiscount.findMany({
        where: { OR: [{ customerId: order.customerId }, { customerId: null }] },
        include: { products: true },
      });
      const pricing = calculateOrderPricing(order.items, combos);

      for (const pricedItem of pricing.items) {
        await tx.orderItem.update({
          where: { id: pricedItem.id },
          data: { unitPrice: pricedItem.unitPrice },
        });
      }

      if (order.invoice?.status === "DRAFT") {
        const lines = order.items.map((item, index) => ({
          description: `${item.product.name} @ ${item.product.unit}`,
          quantity: item.quantity,
          unitPrice: pricing.items[index].unitPrice,
          amount: pricing.items[index].amount,
        }));
        await tx.invoiceLine.deleteMany({ where: { invoiceId: order.invoice.id } });
        await tx.invoice.update({
          where: { id: order.invoice.id },
          data: {
            total: pricing.total,
            lines: { create: lines },
          },
        });
      }
    }

    return updatedRate;
  });
  return toRateModel(rate);
}
