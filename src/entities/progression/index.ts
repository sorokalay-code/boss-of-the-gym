import { z } from "zod";

export const weightSchema = z.int().min(0).max(2_000_000);
export const repsSchema = z.int().min(0).max(999);

export const progressionSchema = z.discriminatedUnion("strategyId", [
  z.object({
    strategyId: z.literal("manual"),
    strategyVersion: z.literal(1),
    configVersion: z.literal(1),
  }),
  z.object({
    strategyId: z.literal("double"),
    strategyVersion: z.literal(1),
    configVersion: z.literal(1),
    incrementGrams: weightSchema.min(1),
  }),
]);

export type ProgressionConfig = z.infer<typeof progressionSchema>;

interface Facts {
  config: ProgressionConfig;
  completed: boolean;
  substituted: boolean;
  weightGrams: number | null;
  maxReps: number;
  planned: ReadonlyArray<{
    status: string;
    weightGrams: number | null;
    reps: number | null;
  }>;
}

export type Recommendation =
  | { kind: "increase" | "keep"; weightGrams: number }
  | {
      kind: "unavailable";
      reason:
        "manual" | "incomplete" | "substituted" | "different-weight" | "limit";
    };

function doubleProgression(
  facts: Facts,
  incrementGrams: number,
): Recommendation {
  if (facts.substituted) return { kind: "unavailable", reason: "substituted" };
  if (
    !facts.completed ||
    facts.planned.length === 0 ||
    facts.planned.some((set) => set.status !== "done")
  ) {
    return { kind: "unavailable", reason: "incomplete" };
  }
  const { weightGrams } = facts;
  if (
    weightGrams === null ||
    facts.planned.some((set) => set.weightGrams !== weightGrams)
  ) {
    return { kind: "unavailable", reason: "different-weight" };
  }
  if (
    facts.planned.some((set) => set.reps === null || set.reps < facts.maxReps)
  ) {
    return { kind: "keep", weightGrams };
  }
  const next = weightGrams + incrementGrams;
  if (!weightSchema.safeParse(next).success)
    return { kind: "unavailable", reason: "limit" };
  return { kind: "increase", weightGrams: next };
}

const strategies = {
  manual: (): Recommendation => ({ kind: "unavailable", reason: "manual" }),
  double: doubleProgression,
};

export function recommend(facts: Facts): Recommendation {
  if (facts.config.strategyId === "double")
    return strategies.double(facts, facts.config.incrementGrams);
  return strategies.manual();
}
