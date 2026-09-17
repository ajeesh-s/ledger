// packages/core/src/debt/simulator.ts

import type { Money } from "../money/money";
import { add, fromMinorUnits, isZero, subtract, toMinorUnits, zero } from "../money/money";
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
};

export function simulatePayoff(
  debts: DebtInput[],
  strategy: Strategy,
  extraMinor: bigint,
  currency: string,
  customOrder?: string[],
  maxMonths = 600,
): DebtSimulationResult {
  if (debts.length === 0) {
    return { months: [], totalInterestPaid: zero(currency), payoffMonths: 0, currency };
  }

  let balances = new Map(debts.map((d) => [d.id, d.balanceMinor]));
  let totalInterest = zero(currency);
  const months: DebtSimulationMonth[] = [];

  for (let month = 1; month <= maxMonths; month++) {
    const ordered = orderByStrategy(
      debts.filter((d) => (balances.get(d.id) ?? 0n) > 0n),
      strategy,
      customOrder,
    );

    if (ordered.length === 0) break;

    const monthPayments: DebtSimulationMonth["payments"] = [];
    let monthTotal = zero(currency);

    for (const debt of debts) {
      const balance = balances.get(debt.id) ?? 0n;
      if (balance <= 0n) continue;

      const monthlyRate = debt.apr / 12 / 100;
      const interestMinor = BigInt(Math.round(Number(balance) * monthlyRate));
      const interest = fromMinorUnits(interestMinor, currency);

      const minPayment = fromMinorUnits(debt.minPaymentMinor, currency);
      const balancePlusInterest = fromMinorUnits(balance + interestMinor, currency);
      const payment = toMinorUnits(minPayment) >= toMinorUnits(balancePlusInterest)
        ? balancePlusInterest
        : minPayment;

      const principalMinor = toMinorUnits(payment) - interestMinor;
      const newBalance = balance - (principalMinor > 0n ? principalMinor : 0n);

      balances.set(debt.id, newBalance < 0n ? 0n : newBalance);
      totalInterest = add(totalInterest, interest);
      monthTotal = add(monthTotal, payment);

      monthPayments.push({
        debtId: debt.id,
        payment,
        interest,
        principal: fromMinorUnits(principalMinor > 0n ? principalMinor : 0n, currency),
        balance: fromMinorUnits(newBalance < 0n ? 0n : newBalance, currency),
      });
    }

    if (extraMinor > 0n) {
      const focusDebt = ordered[0];
      if (focusDebt) {
        const remaining = balances.get(focusDebt.id) ?? 0n;
        if (remaining > 0n) {
          const extra = remaining < extraMinor ? remaining : extraMinor;
          balances.set(focusDebt.id, remaining - extra);
          monthTotal = add(monthTotal, fromMinorUnits(extra, currency));
          const entry = monthPayments.find((p) => p.debtId === focusDebt.id);
          if (entry) {
            const idx = monthPayments.indexOf(entry);
            monthPayments[idx] = {
              ...entry,
              payment: add(entry.payment, fromMinorUnits(extra, currency)),
              principal: add(entry.principal, fromMinorUnits(extra, currency)),
              balance: fromMinorUnits(
                (balances.get(focusDebt.id) ?? 0n),
                currency,
              ),
            };
          }
        }
      }
    }

    months.push({ month, payments: monthPayments, totalPaid: monthTotal });

    const allPaid = [...balances.values()].every((b) => b <= 0n);
    if (allPaid) break;
  }

  return {
    months,
    totalInterestPaid: totalInterest,
    payoffMonths: months.length,
    currency,
  };
}
