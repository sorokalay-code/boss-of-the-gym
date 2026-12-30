import type { Exercise } from "@/entities/exercise";
import type { ExercisePlan } from "@/entities/training-program";
import { newSet } from "@/entities/workout";
import type { ExerciseSession, Workout } from "@/entities/workout";
import { JournalError } from "./contracts";
import type { JournalClock, JournalStorage } from "./contracts";

export function snapshot(
  exercise: Exercise,
  plan: ExercisePlan,
  clock: JournalClock,
): ExerciseSession {
  return {
    id: clock.id(),
    exerciseId: exercise.id,
    originalExerciseId: exercise.id,
    name: exercise.name,
    loadKind: exercise.loadKind,
    programExerciseId: null,
    plan,
    alternatives: [],
    skipped: false,
    accepted: null,
    sets: [
      ...Array.from({ length: plan.warmupSets }, () =>
        newSet(clock.id(), "warmup"),
      ),
      ...Array.from({ length: plan.workSets }, () =>
        newSet(clock.id(), "work"),
      ),
    ],
  };
}

export function lifecycleCommands(
  storage: JournalStorage,
  clock: JournalClock,
) {
  return {
    start(programId?: string, dayId?: string) {
      return storage.transaction(async (db) => {
        const active = await db.activeWorkout();
        if (active) return active.id;
        const session: Workout = {
          id: clock.id(),
          revision: 1,
          status: "active",
          program: null,
          bodyWeightGrams: null,
          exercises: [],
          startedAt: clock.now(),
          endedAt: null,
          restUntil: null,
        };
        if (programId) {
          const program = await db.getProgram(programId);
          const day = program?.days.find(
            (item) => item.id === (dayId ?? program.nextDayId),
          );
          if (!program || program.archived || !day)
            throw new JournalError("Выбранный день недоступен.");
          session.program = {
            id: program.id,
            name: program.name,
            revision: program.revision,
            dayId: day.id,
            dayName: day.name,
            expectedDayId: program.nextDayId,
            dayOrder: program.days.map((item) => item.id),
          };
          for (const slot of day.exercises) {
            const exercise = await db.getExercise(slot.exerciseId);
            if (!exercise)
              throw new JournalError("Упражнение из программы недоступно.");
            session.exercises.push({
              ...snapshot(exercise, slot.plan, clock),
              programExerciseId: slot.id,
              alternatives: slot.alternatives,
              skipped: exercise.archived,
            });
          }
        }
        await db.saveWorkout(session);
        return session.id;
      });
    },
    finish(id: string, revision: number, status: "completed" | "cancelled") {
      return storage.transaction(async (db) => {
        const session = await db.getWorkout(id);
        if (session?.status === status) return;
        if (
          !session ||
          session.status !== "active" ||
          session.revision !== revision
        ) {
          throw new JournalError(
            "Тренировка уже изменилась. Проверьте актуальные данные.",
          );
        }
        session.status = status;
        session.endedAt = clock.now();
        session.restUntil = null;
        session.revision += 1;
        const source = session.program;
        if (
          status === "completed" &&
          source &&
          source.dayId === source.expectedDayId
        ) {
          const program = await db.getProgram(source.id);
          const settings = await db.settings();
          if (
            program &&
            !program.archived &&
            settings.activeProgramId === program.id &&
            program.nextDayId === source.dayId &&
            program.days.length === source.dayOrder.length &&
            program.days.every(
              (day, index) => day.id === source.dayOrder[index],
            )
          ) {
            const index = program.days.findIndex(
              (day) => day.id === source.dayId,
            );
            const next = program.days[(index + 1) % program.days.length];
            if (index >= 0 && next)
              await db.saveProgram({ ...program, nextDayId: next.id });
          }
        }
        await db.saveWorkout(session);
      });
    },
  };
}
