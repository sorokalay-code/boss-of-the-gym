import { recommend } from "@/entities/progression";
import { defaultPlan } from "@/entities/training-program";
import {
  bodyWeightSchema,
  newSet,
  resultSchema,
  workoutSchema,
} from "@/entities/workout";
import type {
  ExerciseSession,
  SetDraft,
  SetResult,
  Workout,
} from "@/entities/workout";
import { JournalError } from "./contracts";
import type {
  JournalClock,
  JournalStorage,
  JournalTransaction,
} from "./contracts";
import { lifecycleCommands, snapshot } from "./session-lifecycle";

export function getRecommendation(session: Workout, exercise: ExerciseSession) {
  return recommend({
    config: exercise.plan.progression,
    completed: session.status === "completed" && !exercise.skipped,
    substituted:
      exercise.exerciseId !== exercise.originalExerciseId ||
      !exercise.programExerciseId,
    weightGrams: exercise.plan.weightGrams,
    maxReps: exercise.plan.maxReps,
    planned: exercise.sets
      .filter((set) => set.type === "work")
      .map((set) => ({
        status: set.status,
        weightGrams: set.result?.weightGrams ?? null,
        reps: set.result?.reps ?? null,
      })),
  });
}

export function sessionCommands(storage: JournalStorage, clock: JournalClock) {
  function change(
    id: string,
    revision: number,
    run: (session: Workout, db: JournalTransaction) => void | Promise<void>,
    activeOnly = true,
  ) {
    return storage.transaction(async (db) => {
      const session = await db.getWorkout(id);
      if (
        !session ||
        (activeOnly && session.status !== "active") ||
        session.status === "cancelled"
      ) {
        throw new JournalError("Тренировка уже закрыта или недоступна.");
      }
      if (session.revision !== revision)
        throw new JournalError(
          "Тренировка уже изменилась. Проверьте актуальные данные.",
        );
      await run(session, db);
      session.revision += 1;
      const checked = workoutSchema.safeParse(session);
      if (!checked.success)
        throw new JournalError("Проверьте параметры тренировки.");
      await db.saveWorkout(checked.data);
    });
  }

  function entry(session: Workout, id: string) {
    const exercise = session.exercises.find((item) => item.id === id);
    if (!exercise) throw new JournalError("Упражнение недоступно.");
    return exercise;
  }

  function setEntry(session: Workout, exerciseId: string, setId: string) {
    const exercise = entry(session, exerciseId);
    const set = exercise.sets.find((item) => item.id === setId);
    if (!set || exercise.skipped) throw new JournalError("Подход недоступен.");
    return { exercise, set };
  }

  return {
    ...lifecycleCommands(storage, clock),
    setBodyWeight(id: string, revision: number, weightGrams: number | null) {
      return change(
        id,
        revision,
        (session) => {
          const checked = bodyWeightSchema.nullable().safeParse(weightGrams);
          if (!checked.success)
            throw new JournalError(
              "Введите корректную массу тела в килограммах.",
            );
          session.bodyWeightGrams = checked.data;
        },
        false,
      );
    },
    draft(id: string, exerciseId: string, setId: string, draft: SetDraft) {
      return storage.transaction(async (db) => {
        const session = await db.getWorkout(id);
        if (!session || session.status !== "active") return;
        const { set } = setEntry(session, exerciseId, setId);
        if (set.status !== "pending") return;
        set.draft = draft;
        await db.saveWorkout(workoutSchema.parse(session));
      });
    },
    record(
      id: string,
      revision: number,
      exerciseId: string,
      setId: string,
      input: SetResult,
    ) {
      return change(
        id,
        revision,
        (session) => {
          const { exercise, set } = setEntry(session, exerciseId, setId);
          const checked = resultSchema.safeParse(input);
          if (
            !checked.success ||
            (exercise.loadKind === "bodyweight") !==
              (input.weightGrams === null)
          ) {
            throw new JournalError(
              "Введите корректный вес, целое число повторений и RIR при необходимости.",
            );
          }
          const recordedAt = clock.now();
          const firstRecord = set.status !== "done";
          set.status = "done";
          set.result = checked.data;
          set.draft = null;
          set.completedAt ??= recordedAt;
          if (
            firstRecord &&
            session.status === "active" &&
            exercise.plan.restSeconds > 0
          ) {
            session.restUntil = new Date(
              Date.parse(recordedAt) + exercise.plan.restSeconds * 1000,
            ).toISOString();
          }
        },
        false,
      );
    },
    skipSet(id: string, revision: number, exerciseId: string, setId: string) {
      return change(id, revision, (session) => {
        const { set } = setEntry(session, exerciseId, setId);
        if (set.status === "done")
          throw new JournalError("Подтверждённый подход можно исправить.");
        set.status = set.status === "skipped" ? "pending" : "skipped";
      });
    },
    addSet(
      id: string,
      revision: number,
      exerciseId: string,
      type: "extra" | "warmup",
    ) {
      return change(id, revision, (session) => {
        entry(session, exerciseId).sets.push(newSet(clock.id(), type));
      });
    },
    addExercise(
      id: string,
      revision: number,
      exerciseId: string,
      replaceId?: string,
    ) {
      return change(id, revision, async (session, db) => {
        const exercise = await db.getExercise(exerciseId);
        if (!exercise || exercise.archived)
          throw new JournalError("Упражнение недоступно.");
        const source = replaceId ? entry(session, replaceId) : undefined;
        if (source?.sets.some((set) => set.status === "done")) {
          throw new JournalError(
            "Добавьте новое упражнение, чтобы сохранить выполненные подходы.",
          );
        }
        const plan = defaultPlan(exercise.loadKind === "bodyweight");
        plan.progression = {
          strategyId: "manual",
          strategyVersion: 1,
          configVersion: 1,
        };
        const next = snapshot(exercise, plan, clock);
        if (!source) session.exercises.push(next);
        else
          Object.assign(source, next, {
            id: source.id,
            originalExerciseId: source.originalExerciseId,
          });
      });
    },
    changeExercise(
      id: string,
      revision: number,
      exerciseId: string,
      action: "skip" | "remove" | "up" | "down",
    ) {
      return change(id, revision, (session) => {
        const exercise = entry(session, exerciseId);
        const index = session.exercises.indexOf(exercise);
        if (action === "up" || action === "down") {
          const next = index + (action === "up" ? -1 : 1);
          if (next >= 0 && next < session.exercises.length) {
            session.exercises.splice(index, 1);
            session.exercises.splice(next, 0, exercise);
          }
          return;
        }
        if (exercise.sets.some((set) => set.status === "done")) {
          throw new JournalError("В упражнении уже есть выполненные подходы.");
        }
        if (action === "skip") exercise.skipped = !exercise.skipped;
        else session.exercises.splice(index, 1);
      });
    },
    setRest(id: string, revision: number, seconds: number) {
      return change(id, revision, (session) => {
        session.restUntil =
          seconds > 0
            ? new Date(Date.parse(clock.now()) + seconds * 1000).toISOString()
            : null;
      });
    },
    accept(id: string, revision: number, exerciseId: string) {
      return change(
        id,
        revision,
        async (session, db) => {
          const source = session.program;
          const exercise = entry(session, exerciseId);
          const advice = getRecommendation(session, exercise);
          if (exercise.accepted) return;
          if (!source || advice.kind !== "increase")
            throw new JournalError("Повышение нагрузки недоступно.");
          const program = await db.getProgram(source.id);
          const slot = program?.days
            .find((day) => day.id === source.dayId)
            ?.exercises.find((item) => item.id === exercise.programExerciseId);
          if (
            !program ||
            program.archived ||
            !slot ||
            slot.exerciseId !== exercise.exerciseId ||
            JSON.stringify(slot.plan) !== JSON.stringify(exercise.plan)
          ) {
            throw new JournalError(
              "План изменился. При необходимости укажите нагрузку вручную.",
            );
          }
          const newer = (await db.completedWorkouts()).some(
            (item) =>
              item.id !== session.id &&
              item.program?.id === source.id &&
              item.endedAt !== null &&
              session.endedAt !== null &&
              item.endedAt >= session.endedAt &&
              item.exercises.some(
                (entry) =>
                  entry.programExerciseId === slot.id && !entry.skipped,
              ),
          );
          if (newer)
            throw new JournalError(
              "У этого упражнения уже есть более свежая тренировка.",
            );
          slot.plan.weightGrams = advice.weightGrams;
          exercise.accepted = {
            weightGrams: advice.weightGrams,
            at: clock.now(),
          };
          program.revision += 1;
          await db.saveProgram(program);
        },
        false,
      );
    },
  };
}
