import "fake-indexeddb/auto";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import Dexie from "dexie";
import { afterEach, expect, it } from "vitest";
import { customExercise } from "@/entities/exercise";
import { defaultPlan } from "@/entities/training-program";
import {
  createJournal,
  getRecommendation,
  makeBackup,
  readBackup,
} from "@/features/training-journal";
import { createDatabase } from "./database";

const databases: ReturnType<typeof createDatabase>[] = [];
const now = () => "2026-02-01T10:00:00.000Z";
const backupV1Path = new URL("./fixtures/backup-v1.json", import.meta.url);

function setup(name = randomUUID()) {
  const instance = createDatabase(name);
  databases.push(instance);
  return {
    ...instance,
    journal: createJournal(instance.storage, { id: randomUUID, now }),
  };
}

afterEach(async () => {
  for (const { db } of databases) db.close();
  for (const { db } of databases.splice(0)) await db.delete();
});

it("сохраняет снимок, подходы и решение о прогрессии после открытия базы другой вкладкой", async () => {
  const name = randomUUID();
  const first = setup(name);
  const second = setup(name);
  const custom = {
    ...customExercise(randomUUID()),
    name: "Мой жим",
    primaryMuscles: ["Грудь"],
  };
  await first.journal.program.saveExercise(custom);
  const dayId = randomUUID();
  const nextDayId = randomUUID();
  const program = await first.journal.program.saveProgram({
    id: randomUUID(),
    name: "Пробный цикл",
    revision: 1,
    archived: false,
    nextDayId: dayId,
    days: [dayId, nextDayId].map((id) => ({
      id,
      name: "Пробный день",
      exercises: [
        {
          id: randomUUID(),
          exerciseId: custom.id,
          alternatives: [],
          plan: { ...defaultPlan(), weightGrams: 80_000 },
        },
      ],
    })),
  });
  const [id, concurrent] = await Promise.all([
    first.journal.session.start(program.id),
    second.journal.session.start(),
  ]);
  expect(concurrent).toBe(id);
  let session = (await second.read()).workouts[0]!;
  const exercise = session.exercises[0]!;
  const firstSet = exercise.sets[0]!;
  await first.journal.session.draft(id, exercise.id, firstSet.id, {
    weight: "80,0",
    reps: "8",
    rir: "0",
    note: "",
  });
  expect(
    (await second.read()).workouts[0]?.exercises[0]?.sets[0]?.draft?.rir,
  ).toBe("0");
  for (const set of exercise.sets) {
    await first.journal.session.record(
      id,
      session.revision,
      exercise.id,
      set.id,
      { weightGrams: 80_000, reps: 8, rir: 0, note: "" },
    );
    session = (await second.read()).workouts[0]!;
  }
  await first.journal.program.saveExercise({
    ...custom,
    name: "Переименованный жим",
    archived: true,
  });
  await Promise.all([
    first.journal.session.finish(id, session.revision, "completed"),
    second.journal.session.finish(id, session.revision, "completed"),
  ]);
  const finished = await second.read();
  session = finished.workouts[0]!;
  expect(finished.workouts).toHaveLength(1);
  expect(finished.programs[0]?.nextDayId).toBe(nextDayId);
  expect(session.exercises[0]?.name).toBe("Мой жим");
  expect(session.exercises[0]?.sets[0]?.result?.rir).toBe(0);
  expect(getRecommendation(session, session.exercises[0]!)).toEqual({
    kind: "increase",
    weightGrams: 82500,
  });
  await second.journal.session.accept(id, session.revision, exercise.id);
  const accepted = await first.read();
  expect(accepted.programs[0]?.days[0]?.exercises[0]?.plan.weightGrams).toBe(
    82500,
  );
  await first.journal.session.record(
    id,
    accepted.workouts[0]!.revision,
    exercise.id,
    firstSet.id,
    {
      weightGrams: 80_000,
      reps: 7,
      rir: null,
      note: "Исправлено",
    },
  );
  const corrected = await first.read();
  expect(corrected.programs[0]?.days[0]?.exercises[0]?.plan.weightGrams).toBe(
    82500,
  );
  expect(corrected.workouts[0]?.exercises[0]?.accepted?.weightGrams).toBe(
    82500,
  );
  expect(
    getRecommendation(
      corrected.workouts[0]!,
      corrected.workouts[0]!.exercises[0]!,
    ),
  ).toEqual({ kind: "keep", weightGrams: 80000 });
});

it("переносит UUID и факты целиком и откатывает неудачную замену", async () => {
  const source = setup();
  const target = setup();
  const sessionId = await source.journal.session.start();
  const sample = await source.read();
  const backup = makeBackup(sample, now());
  const parsed = await readBackup(
    new File([JSON.stringify(backup)], "backup.json"),
  );
  await target.journal.restore(parsed);
  expect(await target.read()).toEqual(sample);
  await expect(target.journal.restore(parsed)).rejects.toThrow(
    "активную тренировку",
  );
  const before = await target.read();
  const exercise = before.exercises[0]!;
  await expect(
    target.storage.transaction((db) =>
      db.replace({ ...before, exercises: [exercise, exercise] }),
    ),
  ).rejects.toThrow();
  expect(await target.read()).toEqual(before);
  expect(before.workouts[0]?.id).toBe(sessionId);
  const invalid = {
    ...backup,
    data: { ...sample, exercises: [exercise, exercise] },
  };
  await expect(
    readBackup(new File([JSON.stringify(invalid)], "backup.json")),
  ).rejects.toThrow("повторяющиеся");
});

it("восстанавливает опубликованный формат v1 с исходными UUID и историей", async () => {
  const contents = await readFile(backupV1Path, "utf8");
  const name = randomUUID();
  const target = setup(name);
  const backup = await readBackup(new File([contents], "backup-v1.json"));

  await target.journal.restore(backup);
  target.db.close();

  const reopened = setup(name);
  const { workouts, ...restored } = await reopened.read();
  const legacyWorkouts = workouts.map(({ bodyWeightGrams, ...workout }) => {
    expect(bodyWeightGrams).toBeNull();
    return workout;
  });

  // Сравнение с исходным файлом выявляет потерю полей при валидации.
  expect({
    appId: "boss-of-the-gym",
    formatVersion: 1,
    schemaVersion: 1,
    exportedAt: "2026-02-05T18:35:00.000Z",
    data: { ...restored, workouts: legacyWorkouts },
  }).toStrictEqual(JSON.parse(contents));
});

it("обновляет существующую IndexedDB v1 и оставляет массу старых тренировок пустой", async () => {
  const contents = await readFile(backupV1Path, "utf8");
  const { data } = await readBackup(new File([contents], "backup-v1.json"));
  const name = randomUUID();
  const legacy = new Dexie(name);
  legacy.version(1).stores({
    exercises: "id",
    programs: "id",
    workouts: "id, status, startedAt",
    settings: "id",
  });
  try {
    await legacy.table("workouts").bulkAdd(
      data.workouts.map((workout) => {
        const { bodyWeightGrams, ...record } = workout;
        expect(bodyWeightGrams).toBeNull();
        return record;
      }),
    );
  } finally {
    legacy.close();
  }

  const upgraded = setup(name);
  expect((await upgraded.read()).workouts).toStrictEqual(data.workouts);
});
