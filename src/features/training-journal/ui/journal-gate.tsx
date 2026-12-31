import { Alert, Center, Loader, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";
import { useJournalStatus } from "../model/store";

export function JournalGate({ children }: { children: ReactNode }) {
  const status = useJournalStatus();
  if (status === "error")
    return (
      <Alert color="red" title="Хранилище недоступно">
        Перезагрузите страницу. При обновлении закройте другие вкладки
        приложения.
      </Alert>
    );
  if (status === "loading")
    return (
      <Center mih="55vh">
        <Stack align="center">
          <Loader />
          <Text>Открываем дневник</Text>
        </Stack>
      </Center>
    );
  return children;
}
