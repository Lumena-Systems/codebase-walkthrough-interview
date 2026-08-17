export interface PricingTier {
  upTo: number | null;
  unitPrice: number;
  floor?: number | null;
  ceiling?: number | null;
}

export interface PricingItem {
  id: string;
  productId: string;
  quantity: number;
  rate: {
    unitPrice: number;
    tiers: unknown;
  };
}

export interface PricingCombo {
  percentOff: number;
  products: { id: string }[];
}

export interface PricedItem {
  id: string;
  unitPrice: number;
  amount: number;
}

export interface OrderPricing {
  items: PricedItem[];
  total: number;
}

// This is the shared authority for mutable order read pricing. It implements
// only the README-established interval/floor/ceiling and combo eligibility
// behavior. Open stacking, malformed-tier, and rounding policies remain
// explicitly unchanged from the baseline implementation.
export function calculateOrderPricing(
  items: PricingItem[],
  combos: PricingCombo[]
): OrderPricing {
  const productIds = items.map((item) => item.productId);
  const pricedItems = items.map((item) => {
    let unitPrice = item.rate.unitPrice;
    const tiers = (item.rate.tiers as PricingTier[] | null) ?? [];

    if (tiers.length > 0 && item.quantity > 0) {
      let total = 0;
      let lower = 0;
      for (const tier of [...tiers].sort(
        (left, right) => (left.upTo ?? Infinity) - (right.upTo ?? Infinity)
      )) {
        const upper = tier.upTo ?? Infinity;
        const units = Math.min(item.quantity, upper) - lower;
        if (units > 0) {
          let charge = units * tier.unitPrice;
          if (tier.floor != null && charge < tier.floor) charge = tier.floor;
          if (tier.ceiling != null && charge > tier.ceiling) charge = tier.ceiling;
          total += charge;
        }
        lower = upper;
        if (upper >= item.quantity) break;
      }
      unitPrice = total / item.quantity;
    }

    for (const combo of combos) {
      const comboProductIds = combo.products.map((product) => product.id);
      if (
        comboProductIds.every((productId) => productIds.includes(productId)) &&
        comboProductIds.includes(item.productId)
      ) {
        unitPrice *= 1 - combo.percentOff / 100;
      }
    }

    return {
      id: item.id,
      unitPrice,
      amount: unitPrice * item.quantity,
    };
  });

  return {
    items: pricedItems,
    total: pricedItems.reduce((sum, item) => sum + item.amount, 0),
  };
}
