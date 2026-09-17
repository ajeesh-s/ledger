// packages/core/src/budget/allocations.ts

import type { Money } from "../money/money";
import { add, subtract, sum, zero } from "../money/money";

export type Allocation = {
  readonly categoryId: string;
  readonly budgeted: Money;
  readonly rollover: boolean;
};

export type AllocationWithSpend = Allocation & {
  readonly spent: Money;
  readonly remaining: Money;
};

export function computeAllocations(
  allocations: Allocation[],
  spentByCategory: Map<string, Money>,
): AllocationWithSpend[] {
  return allocations.map((alloc) => {
    const spent = spentByCategory.get(alloc.categoryId) ?? zero(alloc.budgeted.currency);
    const remaining = subtract(alloc.budgeted, spent);
    return { ...alloc, spent, remaining };
  });
}

export function totalBudgeted(allocations: Allocation[]): Money {
  if (allocations.length === 0) return zero("GBP");
  const currency = allocations[0]!.budgeted.currency;
  return sum(allocations.map((a) => a.budgeted), currency);
}

export function totalSpent(allocations: AllocationWithSpend[]): Money {
  if (allocations.length === 0) return zero("GBP");
  const currency = allocations[0]!.spent.currency;
  return sum(allocations.map((a) => a.spent), currency);
}

export function computeRollovers(
  allocations: AllocationWithSpend[],
): Map<string, Money> {
  const result = new Map<string, Money>();
  for (const alloc of allocations) {
    if (alloc.rollover) {
      result.set(alloc.categoryId, alloc.remaining);
    }
  }
  return result;
}
