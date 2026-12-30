import { z } from "zod";
import { loadKindSchema } from "@/entities/exercise/@x/workout";
import { repsSchema, weightSchema } from "@/entities/progression/@x/workout";
import { planSchema } from "@/entities/training-program/@x/workout";

const draftSchema = z.object({
  weight: z.string().max(20),
  reps: z.string().max(10),
  rir: z.string().max(10),
  note: z.string().max(500),
});

export const resultSchema = z.object({
  weightGrams: weightSchema.nullable(),
  reps: repsSchema,
  rir: z.int().min(0).max(99).nullable(),
  note: z.string().trim().max(500),
});

const setSchema = z
  .object({
    id: z.uuid(),
    type: z.enum(["work", "warmup", "extra"]),
    status: z.enum(["pending", "done", "skipped"]),
    result: resultSchema.nullable(),
    completedAt: z.iso.datetime().nullable(),
    draft: draftSchema.nullable(),
  })
  .refine(
    (set) =>
      (set.status === "done") ===
      (set.result !== null && set.completedAt !== null),
  );

const exerciseSessionSchema = z.object({
  id: z.uuid(),
  exerciseId: z.uuid(),
  originalExerciseId: z.uuid(),
  name: z.string().min(1).max(100),
  loadKind: loadKindSchema,
  programExerciseId: z.uuid().nullable(),
  plan: planSchema,
  alternatives: z.array(z.uuid()).max(30),
  sets: z.array(setSchema).max(100),
  skipped: z.boolean(),
  accepted: z
    .object({ weightGrams: weightSchema, at: z.iso.datetime() })
    .nullable(),
});

const workoutFields = z.object({
  id: z.uuid(),
  revision: z.int().min(1),
  status: z.enum(["active", "completed", "cancelled"]),
  program: z
    .object({
      id: z.uuid(),
      name: z.string().min(1).max(100),
      revision: z.int().min(1),
      dayId: z.uuid(),
      dayName: z.string().min(1).max(100),
      expectedDayId: z.uuid(),
      dayOrder: z.array(z.uuid()).min(1).max(60),
    })
    .nullable(),
  startedAt: z.iso.datetime(),
  endedAt: z.iso.datetime().nullable(),
  restUntil: z.iso.datetime().nullable(),
  exercises: z.array(exerciseSessionSchema).max(50),
});

function hasConsistentEnd(session: z.infer<typeof workoutFields>) {
  return (session.status === "active") === (session.endedAt === null);
}

export const bodyWeightSchema = weightSchema.min(1);
export const workoutV1Schema = workoutFields.refine(hasConsistentEnd);
export const workoutSchema = workoutFields
  .extend({ bodyWeightGrams: bodyWeightSchema.nullable() })
  .refine(hasConsistentEnd);

export type Workout = z.infer<typeof workoutSchema>;
export type ExerciseSession = z.infer<typeof exerciseSessionSchema>;
export type WorkoutSet = z.infer<typeof setSchema>;
export type SetResult = z.infer<typeof resultSchema>;
export type SetDraft = z.infer<typeof draftSchema>;

export function newSet(id: string, type: WorkoutSet["type"]): WorkoutSet {
  return {
    id,
    type,
    status: "pending",
    result: null,
    completedAt: null,
    draft: null,
  };
}
