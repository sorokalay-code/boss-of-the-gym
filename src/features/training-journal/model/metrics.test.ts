import { expect, it } from "vitest";
import { defaultPlan } from "@/entities/training-program";
import type { Workout, WorkoutSet } from "@/entities/workout";
import { exerciseMetrics, newExerciseRecord } from "./metrics";

const exerciseId = "exercise";

function result(
  id: string,
  type: WorkoutSet["type"],
  weightGrams: number | null,
  reps = 8,
): WorkoutSet {
  return {
    id,
    type,
    status: "done",
    result: { weightGrams, reps, rir: null, note: "" },
    completedAt: "2026-02-01T10:01:00.000Z",
    draft: null,
  };
}

function workout(
  id: string,
  day: string,
  sets: WorkoutSet[],
  status: Workout["status"] = "completed",
): Workout {
  return {
    id,
    revision: 1,
    status,
    bodyWeightGrams: null,
    program: null,
    restUntil: null,
    startedAt: `2026-02-${day}T10:00:00.000Z`,
    endedAt: `2026-02-${day}T10:30:00.000Z`,
    exercises: [
      {
        id: "entry",
        exerciseId,
        originalExerciseId: exerciseId,
        programExerciseId: null,
        name: "Пробное упражнение",
        loadKind: "external",
        plan: defaultPlan(),
        skipped: false,
        accepted: null,
        alternatives: [],
        sets,
      },
    ],
  };
}

it("считает максимум рабочего веса и число подходов без разминки и отменённых тренировок", () => {
  const first = workout("first", "01", [
    result("a", "work", 10_500),
    result("b", "extra", 12_500),
    result("c", "warmup", 50_000),
  ]);
  const second = workout("second", "02", [result("a", "work", 11_000)]);
  const cancelled = workout(
    "cancelled",
    "03",
    [result("a", "work", 80_000)],
    "cancelled",
  );
  const workouts = [second, cancelled, first];
  const metrics = exerciseMetrics(workouts, exerciseId, "", "", false);
  expect(metrics.points.map((point) => point.value)).toEqual([12.5, 11]);
  expect(metrics.best).toBe(12.5);
  expect(metrics.count).toBe(3);
  expect(newExerciseRecord(workouts, second, exerciseId, false)).toBeNull();
});

it("использует повторы для собственного веса и учитывает нулевую дополнительную нагрузку отдельно", () => {
  const unloaded = workout("unloaded", "01", [result("a", "work", null, 11)]);
  const added = workout("added", "02", [result("a", "work", 0, 15)]);
  expect(
    exerciseMetrics([unloaded, added], exerciseId, "", "", true).best,
  ).toBe(11);
  expect(
    exerciseMetrics([unloaded, added], exerciseId, "", "", false).best,
  ).toBe(0);
});
