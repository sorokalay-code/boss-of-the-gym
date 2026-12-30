import { z } from "zod";
import {
  progressionSchema,
  repsSchema,
  weightSchema,
} from "@/entities/progression/@x/training-program";

export const planSchema = z
  .object({
    workSets: z.int().min(1).max(30),
    warmupSets: z.int().min(0).max(20),
    minReps: repsSchema.min(1),
    maxReps: repsSchema.min(1),
    weightGrams: weightSchema.nullable(),
    restSeconds: z.int().min(0).max(1800),
    progression: progressionSchema,
  })
  .refine((value) => value.minReps <= value.maxReps);

export const programExerciseSchema = z.object({
  id: z.uuid(),
  exerciseId: z.uuid(),
  alternatives: z.array(z.uuid()).max(30),
  plan: planSchema,
});

const daySchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(100),
  exercises: z.array(programExerciseSchema).min(1).max(50),
});

export const programSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(100),
  days: z.array(daySchema).min(1).max(60),
  archived: z.boolean(),
  revision: z.int().min(1),
  nextDayId: z.uuid(),
});

export type TrainingProgram = z.infer<typeof programSchema>;
export type WorkoutDay = z.infer<typeof daySchema>;
export type ExercisePlan = z.infer<typeof planSchema>;
export type ProgramExercise = z.infer<typeof programExerciseSchema>;

export function defaultPlan(bodyweight = false): ExercisePlan {
  return {
    workSets: 3,
    warmupSets: 0,
    minReps: 6,
    maxReps: 8,
    weightGrams: bodyweight ? null : 0,
    restSeconds: 120,
    progression: bodyweight
      ? { strategyId: "manual", strategyVersion: 1, configVersion: 1 }
      : {
          strategyId: "double",
          strategyVersion: 1,
          configVersion: 1,
          incrementGrams: 2500,
        },
  };
}
