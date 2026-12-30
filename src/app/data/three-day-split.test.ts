import "fake-indexeddb/auto";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { catalog } from "@/entities/exercise";
import {
  createJournal,
  getRecommendation,
  readBackup,
} from "@/features/training-journal";
import { createDatabase } from "./database";

it("восстанавливает все 20 недель сплита с массой тела и двойной прогрессией", async () => {
  const contents = await readFile(
    new URL("../../../examples/three-day-split/backup.json", import.meta.url),
    "utf8",
  );
  const backup = await readBackup(new File([contents], "backup.json"));
  const { db, storage, read } = createDatabase(randomUUID());
  try {
    const journal = createJournal(storage, {
      id: randomUUID,
      now: () => backup.exportedAt,
    });
    await journal.restore(backup);
    const restored = await read();
    expect(restored).toStrictEqual(backup.data);
    const [program] = restored.programs;
    expect(program?.name).toBe("Трёхдневный сплит");
    const slots = program?.days.flatMap((day) => day.exercises) ?? [];
    expect(new Set(slots.map((slot) => slot.exerciseId)).size).toBe(18);
    const libraryIds = new Set(catalog.map((exercise) => exercise.id));
    expect(
      slots.filter((slot) => libraryIds.has(slot.exerciseId)),
    ).toHaveLength(7);
    expect(
      program?.days.map((day) =>
        day.exercises.reduce((total, item) => total + item.plan.workSets, 0),
      ),
    ).toEqual([13, 14, 19]);

    const workouts = [...restored.workouts].reverse();
    expect(workouts).toHaveLength(60);
    expect(workouts[0]?.bodyWeightGrams).toBe(78_000);
    expect(workouts.at(-1)?.bodyWeightGrams).toBe(80_300);

    let workingSets = 0;
    let increases = 0;
    const nextWeightBySlot = new Map<string, number>();
    const squatId = catalog.find(
      (item) => item.name === "Приседание со штангой",
    )?.id;
    for (const [index, workout] of workouts.entries()) {
      const dayIndex = index % 3;
      expect(new Date(workout.startedAt).getUTCDay()).toBe(1 + dayIndex * 2);
      expect(workout.program?.dayId).toBe(program?.days[dayIndex]?.id);
      expect(workout.status).toBe("completed");
      expect(workout.bodyWeightGrams).toBeGreaterThan(0);
      for (const exercise of workout.exercises) {
        const { programExerciseId, plan } = exercise;
        if (programExerciseId === null || plan.weightGrams === null)
          throw new Error(
            "В рабочем сплите отсутствует упражнение программы или его нагрузка.",
          );
        expect(plan.progression).toMatchObject({
          strategyId: "double",
          incrementGrams: 2500,
        });
        const previousWeight = nextWeightBySlot.get(programExerciseId);
        if (previousWeight !== undefined)
          expect(plan.weightGrams).toBe(previousWeight);
        const sets = exercise.sets.filter((set) => set.type === "work");
        expect(sets).toHaveLength(plan.workSets);
        const allowedRir = exercise.exerciseId === squatId ? [2, 3] : [1, 2];
        for (const set of sets) {
          expect(set.status).toBe("done");
          expect(set.result?.weightGrams).toBe(plan.weightGrams);
          expect(allowedRir).toContain(set.result?.rir);
        }
        workingSets += sets.length;
        const recommendation = getRecommendation(workout, exercise);
        if (exercise.accepted) {
          increases++;
          expect(recommendation).toEqual({
            kind: "increase",
            weightGrams: exercise.accepted.weightGrams,
          });
        }
        nextWeightBySlot.set(
          programExerciseId,
          exercise.accepted?.weightGrams ?? plan.weightGrams,
        );
      }
    }
    expect(workingSets).toBe(920);
    expect(increases).toBeGreaterThan(0);
  } finally {
    db.close();
    await db.delete();
  }
});
