import { z } from "zod";
import { exerciseSchema } from "@/entities/exercise";
import { programSchema } from "@/entities/training-program";
import { workoutSchema } from "@/entities/workout";
import { JournalError, settingsSchema } from "./contracts";
import type { JournalData } from "./contracts";

const format = z.object({
  appId: z.literal("boss-of-the-gym"),
  formatVersion: z.literal(1),
  schemaVersion: z.literal(1),
  exportedAt: z.iso.datetime(),
  data: z.object({
    exercises: z.array(exerciseSchema),
    programs: z.array(programSchema),
    workouts: z.array(workoutSchema),
    settings: settingsSchema,
  }),
});

export type Backup = z.infer<typeof format>;

export function makeBackup(data: JournalData, exportedAt: string): Backup {
  return {
    appId: "boss-of-the-gym",
    formatVersion: 1,
    schemaVersion: 1,
    exportedAt,
    data,
  };
}

function unique(items: ReadonlyArray<{ id: string }>) {
  return new Set(items.map((item) => item.id)).size === items.length;
}

export async function readBackup(file: File): Promise<Backup> {
  if (file.size > 25 * 1024 * 1024)
    throw new JournalError("Размер резервной копии превышает 25 МБ.");
  let contents: unknown;
  try {
    contents = JSON.parse(await file.text());
  } catch {
    throw new JournalError("Не удалось прочитать JSON-файл.");
  }
  const parsed = format.safeParse(contents);
  if (!parsed.success)
    throw new JournalError(
      "Формат резервной копии повреждён или не поддерживается.",
    );
  const { exercises, programs, workouts, settings } = parsed.data.data;
  const byExercise = new Map(
    exercises.map((exercise) => [exercise.id, exercise]),
  );
  const activeProgram = programs.find(
    (program) => program.id === settings.activeProgramId,
  );
  const badPrograms = programs.some(
    (program) =>
      !unique(program.days) ||
      !program.days.some((day) => day.id === program.nextDayId) ||
      !unique(program.days.flatMap((day) => day.exercises)) ||
      program.days.some((day) =>
        day.exercises.some((slot) => {
          const exercise = byExercise.get(slot.exerciseId);
          return (
            !exercise ||
            (exercise.loadKind === "bodyweight") !==
              (slot.plan.weightGrams === null) ||
            (exercise.loadKind === "bodyweight" &&
              slot.plan.progression.strategyId !== "manual") ||
            slot.alternatives.some((id) => !byExercise.has(id))
          );
        }),
      ),
  );
  const badWorkouts = workouts.some(
    (workout) =>
      !unique(workout.exercises) ||
      (workout.program &&
        !programs.some((program) => program.id === workout.program?.id)) ||
      workout.exercises.some(
        (item) =>
          !unique(item.sets) ||
          !byExercise.has(item.exerciseId) ||
          !byExercise.has(item.originalExerciseId) ||
          item.alternatives.some((id) => !byExercise.has(id)) ||
          item.sets.some(
            (set) =>
              set.result &&
              (item.loadKind === "bodyweight") !==
                (set.result.weightGrams === null),
          ),
      ),
  );
  if (
    !unique(exercises) ||
    !unique(programs) ||
    !unique(workouts) ||
    (settings.activeProgramId !== null &&
      (!activeProgram || activeProgram.archived)) ||
    workouts.filter((workout) => workout.status === "active").length > 1 ||
    badPrograms ||
    badWorkouts
  ) {
    throw new JournalError(
      "В копии обнаружены повторяющиеся записи или некорректные ссылки.",
    );
  }
  return parsed.data;
}
