// packages/core/src/debt/simulator.ts
//
// Month-by-month payoff simulation for Snowball / Avalanche / Custom strategies.
//
// Each month:
//   1. Interest accrues on every open debt (unpaid interest is added to the balance).
//   2. Every open debt receives its minimum payment (capped at what is owed).
//   3. The rest of the monthly budget — the extra amount PLUS the minimums of debts that
//      are already cleared ("rolled over") — goes to the focus debt chosen by the strategy,
//      cascading to the next debt if the focus debt is cleared mid-month.
//
// The monthly budget is constant: sum of all starting minimums + extra. That is what makes
// Snowball and Avalanche differ — earlier versions dropped the freed-up minimums and sent
// the extra only to one debt, which understated both strategies.

import type { Money } from "../money/money";
import { fromMinorUnits } from "../money/money";
import type { DebtInput, Strategy } from "./strategies";
import { orderByStrategy } from "./strategies";

export type DebtSimulationMonth = {
  readonly month: number;
  readonly payments: Array<{
    debtId: string;
    payment: Money;
    interest: Money;
    principal: Money;
    balance: Money;
  }>;
  readonly totalPaid: Money;
};

export type DebtSimulationResult = {
  readonly months: DebtSimulationMonth[];
  readonly totalInterestPaid: Money;
  readonly payoffMonths: number;
  readonly currency: string;
  /** False when the debts are not cleared within `maxMonths` (payments don't outpace interest). */
  readonly paidOff: boolean;
};

export function simulatePayoff(
  debts: DebtInput[],
  strategy: Strategy,
  extraMinor: bigint,
  currency: string,
  customOrder?: string[],
  maxMonths = 600,
): DebtSimulationResult {
  const open = debts.filter((d) => d.balanceMinor > 0n);
  if (open.length === 0) {
    return { months: [], totalInterestPaid: fromMinorUnits(0n, currency), payoffMonths: 0, currency, paidOff: true };
  }

  const extra = extraMinor > 0n ? extraMinor : 0n;
  const monthlyBudget = open.reduce((s, d) => s + (d.minPaymentMinor > 0n ? d.minPaymentMinor : 0n), 0n) + extra;
  // Focus order is fixed from the starting balances / APRs.
  const order = orderByStrategy(open, strategy, customOrder);

  const balances = new Map(open.map((d) => [d.id, d.balanceMinor]));
  let totalInterestMinor = 0n;
  const months: DebtSimulationMonth[] = [];
  let paidOff = false;

  for (let month = 1; month <= maxMonths; month++) {
    const paid = new Map<string, bigint>();
    const interestOf = new Map<string, bigint>();

    // 1. Interest
    for (const d of open) {
      const bal = balances.get(d.id) ?? 0n;
      if (bal <= 0n) continue;
      const interest = BigInt(Math.round(Number(bal) * (d.apr / 12 / 100)));
      interestOf.set(d.id, interest);
      balances.set(d.id, bal + interest);
      totalInterestMinor += interest;
    }

    // 2. Minimums
    let remaining = monthlyBudget;
    for (const d of open) {
      const bal = balances.get(d.id) ?? 0n;
      if (bal <= 0n) continue;
      const min = d.minPaymentMinor > 0n ? d.minPaymentMinor : 0n;
      const pay = min < bal ? min : bal;
      const capped = pay < remaining ? pay : remaining;
      balances.set(d.id, bal - capped);
      paid.set(d.id, capped);
      remaining -= capped;
    }

    // 3. Extra + rolled-over minimums go to the focus debt(s)
    for (const d of order) {
      if (remaining <= 0n) break;
      const bal = balances.get(d.id) ?? 0n;
      if (bal <= 0n) continue;
      const pay = remaining < bal ? remaining : bal;
      balances.set(d.id, bal - pay);
      paid.set(d.id, (paid.get(d.id) ?? 0n) + pay);
      remaining -= pay;
    }

    let monthTotal = 0n;
    const payments: DebtSimulationMonth["payments"] = [];
    for (const d of open) {
      if (!interestOf.has(d.id)) continue;
      const p = paid.get(d.id) ?? 0n;
      const i = interestOf.get(d.id) ?? 0n;
      monthTotal += p;
      payments.push({
        debtId: d.id,
        payment: fromMinorUnits(p, currency),
        interest: fromMinorUnits(i, currency),
        principal: fromMinorUnits(p > i ? p - i : 0n, currency),
        balance: fromMinorUnits(balances.get(d.id) ?? 0n, currency),
      });
    }
    months.push({ month, payments, totalPaid: fromMinorUnits(monthTotal, currency) });

    if ([...balances.values()].every((b) => b <= 0n)) {
      paidOff = true;
      break;
    }
  }

  return {
    months,
    totalInterestPaid: fromMinorUnits(totalInterestMinor, currency),
    payoffMonths: months.length,
    currency,
    paidOff,
  };
}
