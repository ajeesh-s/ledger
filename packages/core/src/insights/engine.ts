// packages/core/src/insights/engine.ts
//
// Insight engine: runs a set of rules against user data and returns
// structured payloads (never pre-formatted strings — clients render copy).

export type InsightPayload = Record<string, unknown>;

export type Insight = {
  readonly ruleKey: string;
  readonly payload: InsightPayload;
};

export type InsightRule<TInput> = {
  readonly key: string;
  readonly evaluate: (input: TInput) => Insight | null;
};

/**
 * Run all rules against the given input and collect non-null insights.
 */
export function runInsightRules<TInput>(
  rules: InsightRule<TInput>[],
  input: TInput,
): Insight[] {
  const results: Insight[] = [];
  for (const rule of rules) {
    const insight = rule.evaluate(input);
    if (insight !== null) {
      results.push(insight);
    }
  }
  return results;
}
