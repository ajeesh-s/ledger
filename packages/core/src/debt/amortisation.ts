// packages/core/src/debt/amortisation.ts

import type { Money } from "../money/money";
import { add, fromMinorUnits, gt, isZero, subtract, toMinorUnits, zero } from "../money/money";

export type AmortisationRow = {
  readonly month: number;       // 1-indexed
  readonly payment: Money;      // Total payment this month
  readonly principal: Money;    // Portion reducing balance
  readonly interest: Money;     // Portion that is interest
  readonly balance: Money;      // Remaining balance after payment
};

export type AmortisationSchedule = {
  readonly rows: AmortisationRow[];
  readonly totalInterest: Money;
  readonly totalPaid: Money;
  readonly payoffMonths: number;
};

export function amortise(
  balanceMinor: bigint,
  annualRatePct: number,
  monthlyPayment: Money,
  currency: string,
  maxMonths = 600,
): AmortisationSchedule {
  if (balanceMinor <= 0n) {
    throw new RangeError("Balance must be positive.");
  }
  if (annualRatePct < 0) {
    throw new RangeError("APR must be non-negative.");
  }

  const monthlyRatePct = annualRatePct / 12 / 100;
  const rows: AmortisationRow[] = [];
  let balance = fromMinorUnits(balanceMinor, currency);
  let totalInterest = zero(currency);
  let totalPaid = zero(currency);

  for (let month = 1; month <= maxMonths; month++) {
    if (isZero(balance) || toMinorUnits(balance) <= 0n) break;

    const interestMinor =
      BigInt(Math.round(Number(toMinorUnits(balance)) * monthlyRatePct));
    const interest = fromMinorUnits(interestMinor, currency);

    const amountDue = add(balance, interest);
    const payment = gt(monthlyPayment, amountDue) ? amountDue : monthlyPayment;

    const principalMinor =
      toMinorUnits(payment) - interestMinor;
    const principal = fromMinorUnits(
      principalMinor > 0n ? principalMinor : 0n,
      currency,
    );

    balance = subtract(balance, principal);
    if (toMinorUnits(balance) < 0n) balance = zero(currency);

    totalInterest = add(totalInterest, interest);
    totalPaid = add(totalPaid, payment);

    rows.push({ month, payment, principal, interest, balance });

    if (isZero(balance) || toMinorUnits(balance) <= 0n) break;
  }

  return {
    rows,
    totalInterest,
    totalPaid,
    payoffMonths: rows.length,
  };
}
