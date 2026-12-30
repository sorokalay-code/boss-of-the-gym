import Dexie, { liveQuery } from "dexie";
import type { EntityTable } from "dexie";
import { catalog } from "@/entities/exercise";
import type { Exercise } from "@/entities/exercise";
import type { TrainingProgram } from "@/entities/training-program";
import type { Workout } from "@/entities/workout";
import { defaultSettings } from "@/features/training-journal";
import type {
  JournalData,
  JournalStorage,
  Settings,
} from "@/features/training-journal";

export function createDatabase(name = "boss-of-the-gym") {
  const db = new Dexie(name) as Dexie & {
    exercises: EntityTable<Exercise, "id">;
    programs: EntityTable<TrainingProgram, "id">;
    workouts: EntityTable<Workout, "id">;
    settings: EntityTable<Settings, "id">;
  };
  db.version(1).stores({
    exercises: "id",
    programs: "id",
    workouts: "id, status, startedAt",
    settings: "id",
  });
  db.version(2)
    .stores({})
    .upgrade((transaction) =>
      transaction
        .table<{ bodyWeightGrams?: number | null }>("workouts")
        .toCollection()
        .modify((workout) => {
          workout.bodyWeightGrams ??= null;
        }),
    );
  db.on("populate", async () => {
    await db.exercises.bulkAdd(catalog);
    await db.settings.add(defaultSettings);
  });

  async function read(): Promise<JournalData> {
    const [exercises, programs, workouts, settings] = await db.transaction(
      "r",
      [db.exercises, db.programs, db.workouts, db.settings],
      () =>
        Promise.all([
          db.exercises.toArray(),
          db.programs.toArray(),
          db.workouts.orderBy("startedAt").reverse().toArray(),
          db.settings.get("profile"),
        ]),
    );
    return {
      exercises,
      programs,
      workouts,
      settings: settings ?? defaultSettings,
    };
  }

  const storage: JournalStorage = {
    subscribe(onData, onError) {
      const subscription = liveQuery(read).subscribe({
        next: onData,
        error: onError,
      });
      return () => subscription.unsubscribe();
    },
    transaction(run) {
      return db.transaction(
        "rw",
        [db.exercises, db.programs, db.workouts, db.settings],
        () =>
          run({
            getExercise: (id) => db.exercises.get(id),
            getProgram: (id) => db.programs.get(id),
            getWorkout: (id) => db.workouts.get(id),
            activeWorkout: () =>
              db.workouts.where("status").equals("active").first(),
            completedWorkouts: () =>
              db.workouts.where("status").equals("completed").toArray(),
            settings: async () =>
              (await db.settings.get("profile")) ?? defaultSettings,
            saveExercise: (item) => db.exercises.put(item),
            saveProgram: (item) => db.programs.put(item),
            saveWorkout: (item) => db.workouts.put(item),
            saveSettings: (item) => db.settings.put(item),
            async replace(data) {
              await Promise.all([
                db.exercises.clear(),
                db.programs.clear(),
                db.workouts.clear(),
                db.settings.clear(),
              ]);
              await Promise.all([
                db.exercises.bulkAdd(data.exercises),
                db.programs.bulkAdd(data.programs),
                db.workouts.bulkAdd(data.workouts),
                db.settings.add(data.settings),
              ]);
            },
          }),
      );
    },
  };
  return { db, storage, read };
}
