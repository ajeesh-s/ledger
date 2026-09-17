// packages/core/src/debt/strategies.ts
//
// Debt payoff ordering strategies.
// Snowball: lowest balance first (motivational wins).
// Avalanche: highest APR first (mathematically optimal).
// Custom: user-specified order.

export type DebtInput = {
  readonly id: string;
  readonly balanceMinor: bigint;
  readonly apr: number;       // Annual percentage rate as a number (e.g. 19.9)
  readonly minPaymentMinor: bigint;
};

export type Strategy = "snowball" | "avalanche" | "custom";

/**
 * Sort debts by strategy. Returns a new array; does not mutate input.
 * @param debts         Array of debts to order.
 * @param strategy      Payoff strategy.
 * @param customOrder   For "custom" strategy: ordered list of debt IDs.
 */
export function orderByStrategy(
  debts: DebtInput[],
  strategy: Strategy,
  customOrder?: string[],
): DebtInput[] {
  const copy = [...debts];
  switch (strategy) {
    case "snowball":
      return copy.sort((a, b) =>
        a.balanceMinor < b.balanceMinor
          ? -1
          : a.balanceMinor > b.balanceMinor
            ? 1
            : 0,
      );
    case "avalanche":
      return copy.sort((a, b) => b.apr - a.apr);
    case "custom": {
      if (!customOrder || customOrder.length === 0) return copy;
      const indexMap = new Map(customOrder.map((id, i) => [id, i]));
      return copy.sort((a, b) => {
        const ai = indexMap.get(a.id) ?? Infinity;
        const bi = indexMap.get(b.id) ?? Infinity;
        return ai - bi;
      });
    }
  }
}
