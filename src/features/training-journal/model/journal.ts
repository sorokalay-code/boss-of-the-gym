import { programCommands } from "./programs";
import { sessionCommands } from "./session";
import { JournalError } from "./contracts";
import type { Backup } from "./backup";
import type { JournalClock, JournalStorage } from "./contracts";

export function createJournal(storage: JournalStorage, clock: JournalClock) {
  return {
    subscribe: storage.subscribe,
    program: programCommands(storage, clock),
    session: sessionCommands(storage, clock),
    restore(backup: Backup) {
      return storage.transaction(async (db) => {
        if (await db.activeWorkout())
          throw new JournalError(
            "Завершите или отмените активную тренировку перед импортом.",
          );
        await db.replace(backup.data);
      });
    },
  };
}

export type Journal = ReturnType<typeof createJournal>;
