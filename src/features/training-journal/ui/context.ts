import { createContext, useContext } from "react";
import type { JournalData } from "../model/contracts";
import type { Journal } from "../model/journal";

export const JournalContext = createContext<{
  journal: Journal;
  data: JournalData;
} | null>(null);

export function useJournal() {
  const value = useContext(JournalContext);
  if (!value) throw new Error("Дневник не подключён.");
  return value;
}
