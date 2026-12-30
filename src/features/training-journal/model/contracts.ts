import { z } from "zod";
import type { Exercise } from "@/entities/exercise";
import type { TrainingProgram } from "@/entities/training-program";
import type { Workout } from "@/entities/workout";

export const settingsSchema = z.object({
  id: z.literal("profile"),
  activeProgramId: z.uuid().nullable(),
  theme: z.enum(["light", "dark", "auto"]),
});
export type Settings = z.infer<typeof settingsSchema>;

export const defaultSettings: Settings = {
  id: "profile",
  activeProgramId: null,
  theme: "auto",
};

export interface JournalData {
  exercises: Exercise[];
  programs: TrainingProgram[];
  workouts: Workout[];
  settings: Settings;
}

export interface JournalTransaction {
  getExercise(id: string): Promise<Exercise | undefined>;
  getProgram(id: string): Promise<TrainingProgram | undefined>;
  getWorkout(id: string): Promise<Workout | undefined>;
  activeWorkout(): Promise<Workout | undefined>;
  completedWorkouts(): Promise<Workout[]>;
  settings(): Promise<Settings>;
  saveExercise(item: Exercise): Promise<unknown>;
  saveProgram(item: TrainingProgram): Promise<unknown>;
  saveWorkout(item: Workout): Promise<unknown>;
  saveSettings(item: Settings): Promise<unknown>;
  replace(data: JournalData): Promise<void>;
}

export interface JournalStorage {
  subscribe(
    onData: (data: JournalData) => void,
    onError: () => void,
  ): () => void;
  transaction<T>(
    run: (transaction: JournalTransaction) => Promise<T>,
  ): Promise<T>;
}

export interface JournalClock {
  id(): string;
  now(): string;
}

export class JournalError extends Error {}

export function describeError(error: unknown): string {
  if (error instanceof JournalError) return error.message;
  if (error instanceof Error && error.name === "QuotaExceededError") {
    return "Не хватает места для записи. Освободите место и повторите действие.";
  }
  return "Не удалось сохранить данные. Повторите действие.";
}
