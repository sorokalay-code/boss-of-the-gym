import { create } from "zustand";
import { defaultSettings } from "./contracts";
import type { JournalData } from "./contracts";
import type { Journal } from "./journal";

type Status = "loading" | "ready" | "error";

interface JournalState {
  data: JournalData;
  journal: Journal | null;
  status: Status;
}

const emptyData: JournalData = {
  exercises: [],
  programs: [],
  workouts: [],
  settings: defaultSettings,
};

const useJournalStore = create<JournalState>()(() => ({
  data: emptyData,
  journal: null,
  status: "loading",
}));

export function connectJournal(journal: Journal) {
  useJournalStore.setState({ journal, data: emptyData, status: "loading" });
  return journal.subscribe(
    (data) => useJournalStore.setState({ data, status: "ready" }),
    () => useJournalStore.setState({ status: "error" }),
  );
}

export function useJournalData<T>(select: (data: JournalData) => T): T {
  return useJournalStore((state) => select(state.data));
}

export function useJournal() {
  const journal = useJournalStore((state) => state.journal);
  if (!journal) throw new Error("Дневник не подключён.");
  return journal;
}

export function useJournalStatus() {
  return useJournalStore((state) => state.status);
}
