import "@mantine/core/styles.css";
import "./styles.css";
import { MantineProvider } from "@mantine/core";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  connectJournal,
  createJournal,
  JournalGate,
} from "@/features/training-journal";
import { createDatabase } from "./data/database";
import { router } from "./router";
import { theme } from "./theme";

const { db, storage } = createDatabase();
const journal = createJournal(storage, {
  id: () => crypto.randomUUID(),
  now: () => new Date().toISOString(),
});
const root = document.getElementById("root");

if (root) {
  const disconnect = connectJournal(journal);
  import.meta.hot?.dispose(() => {
    disconnect();
    db.close();
  });
  createRoot(root).render(
    <StrictMode>
      <MantineProvider theme={theme} defaultColorScheme="auto">
        <JournalGate>
          <RouterProvider router={router} />
        </JournalGate>
      </MantineProvider>
    </StrictMode>,
  );
}
