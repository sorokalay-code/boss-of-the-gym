import { Alert, Button, Group, Paper, Text } from "@mantine/core";
import { useEffect, useState } from "react";
import type { Workout } from "@/entities/workout";
import { describeError, useJournal } from "@/features/training-journal";
import { useAction } from "@/shared";

export function Rest({ session }: { session: Workout }) {
  const { journal } = useJournal();
  const action = useAction(describeError);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!session.restUntil) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [session.restUntil]);
  if (!session.restUntil) return null;
  const seconds = Math.max(
    0,
    Math.ceil((Date.parse(session.restUntil) - now) / 1000),
  );
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <Paper withBorder p="sm" radius="md">
      {action.error && <Alert color="red">{action.error}</Alert>}
      <Group justify="space-between">
        <Text fw={750}>{seconds ? `Отдых ${time}` : "Отдых завершён"}</Text>
        <Group gap="xs">
          <Button
            size="compact-sm"
            variant="light"
            disabled={action.busy}
            onClick={() =>
              void action.run(() =>
                journal.session.setRest(
                  session.id,
                  session.revision,
                  seconds + 15,
                ),
              )
            }
          >
            +15 с
          </Button>
          <Button
            size="compact-sm"
            variant="subtle"
            disabled={action.busy}
            onClick={() =>
              void action.run(() =>
                journal.session.setRest(session.id, session.revision, 0),
              )
            }
          >
            Закрыть таймер
          </Button>
        </Group>
      </Group>
    </Paper>
  );
}
