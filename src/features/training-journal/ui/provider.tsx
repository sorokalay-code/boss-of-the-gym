import { Alert, Center, Loader, Stack, Text } from "@mantine/core";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { JournalData } from "../model/contracts";
import type { Journal } from "../model/journal";
import { JournalContext } from "./context";

export function JournalProvider({
  journal,
  children,
}: {
  journal: Journal;
  children: ReactNode;
}) {
  const [data, setData] = useState<JournalData>();
  const [error, setError] = useState(false);

  useEffect(() => journal.subscribe(setData, () => setError(true)), [journal]);

  if (error)
    return (
      <Alert color="red" title="Хранилище недоступно">
        Перезагрузите страницу. При обновлении закройте другие вкладки
        приложения.
      </Alert>
    );
  if (!data)
    return (
      <Center mih="55vh">
        <Stack align="center">
          <Loader />
          <Text>Открываем дневник</Text>
        </Stack>
      </Center>
    );
  return (
    <JournalContext.Provider value={{ journal, data }}>
      {children}
    </JournalContext.Provider>
  );
}
