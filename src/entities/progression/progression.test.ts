import { describe, expect, it } from "vitest";
import { recommend } from "./index";

type Facts = Parameters<typeof recommend>[0];

function facts(reps: Array<number | null>, weightGrams = 80_000): Facts {
  return {
    config: {
      strategyId: "double",
      strategyVersion: 1,
      configVersion: 1,
      incrementGrams: 2500,
    },
    completed: true,
    substituted: false,
    weightGrams,
    maxReps: 8,
    planned: reps.map((count) => ({
      status: count === null ? "skipped" : "done",
      reps: count,
      weightGrams,
    })),
  };
}

describe("двойная прогрессия", () => {
  it.each([
    [8, 8, 8],
    [11, 10, 11],
    [8, 8],
  ])(
    "повышает вес при достижении верхней границы во всех подходах",
    (...reps) => {
      expect(recommend(facts(reps))).toEqual({
        kind: "increase",
        weightGrams: 82500,
      });
    },
  );

  it.each([
    [8, 7, 6],
    [8, 8, 5],
    [8, 8, 0],
  ])("сохраняет вес при выполнении ниже верхней границы", (...reps) => {
    expect(recommend(facts(reps))).toEqual({
      kind: "keep",
      weightGrams: 80000,
    });
  });

  it("учитывает нулевой дополнительный вес и дробный шаг", () => {
    expect(recommend(facts([8, 8, 8], 0))).toEqual({
      kind: "increase",
      weightGrams: 2500,
    });
  });

  it("объясняет недоступность при пропуске, незавершённой сессии, подмене и другом весе", () => {
    const full = facts([8, 8, 8]);
    expect(recommend(facts([8, 8, null]))).toEqual({
      kind: "unavailable",
      reason: "incomplete",
    });
    expect(recommend({ ...full, completed: false })).toEqual({
      kind: "unavailable",
      reason: "incomplete",
    });
    expect(recommend({ ...full, substituted: true })).toEqual({
      kind: "unavailable",
      reason: "substituted",
    });
    full.planned = [
      { status: "done", reps: 8, weightGrams: 77_500 },
      ...full.planned.slice(1),
    ];
    expect(recommend(full)).toEqual({
      kind: "unavailable",
      reason: "different-weight",
    });
  });
});
