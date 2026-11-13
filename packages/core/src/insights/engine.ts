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
  /** One insight, several (e.g. one per category), or null when the rule doesn't apply. */
  readonly evaluate: (input: TInput) => Insight | readonly Insight[] | null;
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
    const out = rule.evaluate(input);
    if (out === null) continue;
    if (isInsightList(out)) results.push(...out);
    else results.push(out);
  }
  return results;
}

function isInsightList(v: Insight | readonly Insight[]): v is readonly Insight[] {
  return Array.isArray(v);
}
