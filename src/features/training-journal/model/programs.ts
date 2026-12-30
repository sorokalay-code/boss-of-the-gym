import { exerciseSchema } from "@/entities/exercise";
import type { Exercise } from "@/entities/exercise";
import { programSchema } from "@/entities/training-program";
import type { TrainingProgram } from "@/entities/training-program";
import { JournalError } from "./contracts";
import type { JournalClock, JournalStorage, Settings } from "./contracts";

export function programCommands(storage: JournalStorage, clock: JournalClock) {
  return {
    saveExercise(input: Exercise) {
      return storage.transaction(async (db) => {
        const checked = exerciseSchema.safeParse(input);
        if (!checked.success)
          throw new JournalError(
            "Проверьте название, оборудование и группы мышц.",
          );
        const current = await db.getExercise(input.id);
        if (input.builtin || current?.builtin)
          throw new JournalError(
            "Встроенное упражнение можно добавить как своё.",
          );
        // Вид нагрузки определяет смысл сохранённых фактов и ссылок в программах.
        if (current && current.loadKind !== input.loadKind) {
          throw new JournalError(
            "Для другого вида нагрузки создайте новое упражнение.",
          );
        }
        await db.saveExercise(checked.data);
      });
    },
    saveProgram(input: TrainingProgram) {
      return storage.transaction(async (db) => {
        const checked = programSchema.safeParse(input);
        if (!checked.success)
          throw new JournalError(
            "Заполните название, дни, упражнения и проверьте параметры подходов.",
          );
        const current = await db.getProgram(input.id);
        if (current && current.revision !== input.revision) {
          throw new JournalError(
            "Программа уже изменилась. Откройте её заново.",
          );
        }
        const dayIds = new Set<string>();
        const slots = new Set<string>();
        for (const day of checked.data.days) {
          if (dayIds.has(day.id))
            throw new JournalError(
              "В программе повторяется идентификатор дня.",
            );
          dayIds.add(day.id);
          for (const slot of day.exercises) {
            if (slots.has(slot.id))
              throw new JournalError(
                "В программе повторяется идентификатор упражнения.",
              );
            slots.add(slot.id);
            const exercise = await db.getExercise(slot.exerciseId);
            if (
              !exercise ||
              (exercise.loadKind === "bodyweight") !==
                (slot.plan.weightGrams === null) ||
              (exercise.loadKind === "bodyweight" &&
                slot.plan.progression.strategyId !== "manual")
            ) {
              throw new JournalError(
                "Проверьте упражнение и вид его нагрузки.",
              );
            }
            for (const alternative of slot.alternatives) {
              if (!(await db.getExercise(alternative)))
                throw new JournalError("Альтернативное упражнение недоступно.");
            }
          }
        }
        const firstDay = checked.data.days[0]!;
        const expected = current?.nextDayId ?? checked.data.nextDayId;
        const program = {
          ...checked.data,
          revision: current ? current.revision + 1 : 1,
          nextDayId: checked.data.days.some((day) => day.id === expected)
            ? expected
            : firstDay.id,
        };
        await db.saveProgram(program);
        const settings = await db.settings();
        if (program.archived && settings.activeProgramId === program.id) {
          await db.saveSettings({ ...settings, activeProgramId: null });
        } else if (!program.archived && !settings.activeProgramId) {
          await db.saveSettings({ ...settings, activeProgramId: program.id });
        }
        return program;
      });
    },
    chooseProgram(id: string) {
      return storage.transaction(async (db) => {
        const program = await db.getProgram(id);
        if (!program || program.archived)
          throw new JournalError("Эта программа недоступна.");
        await db.saveSettings({
          ...(await db.settings()),
          activeProgramId: id,
        });
      });
    },
    setTheme(theme: Settings["theme"]) {
      return storage.transaction(async (db) =>
        db.saveSettings({ ...(await db.settings()), theme }),
      );
    },
    id: clock.id,
  };
}
