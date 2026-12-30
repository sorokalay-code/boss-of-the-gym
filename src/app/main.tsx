import "@mantine/core/styles.css";
import "./styles.css";
import { MantineProvider } from "@mantine/core";
import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createJournal, JournalProvider } from "@/features/training-journal";
import { createDatabase } from "./data/database";
import { router } from "./router";
import { theme } from "./theme";

const journal = createJournal(createDatabase().storage, {
  id: () => crypto.randomUUID(),
  now: () => new Date().toISOString(),
});
const root = document.getElementById("root");

if (root)
  createRoot(root).render(
    <StrictMode>
      <MantineProvider theme={theme} defaultColorScheme="auto">
        <JournalProvider journal={journal}>
          <RouterProvider router={router} />
        </JournalProvider>
      </MantineProvider>
    </StrictMode>,
  );
