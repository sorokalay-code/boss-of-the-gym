import {
  Alert,
  Button,
  Group,
  Paper,
  Select,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  describeError,
  useJournal,
  useJournalData,
} from "@/features/training-journal";
import { useAction } from "@/shared";

export function HomePage() {
  const journal = useJournal();
  const navigate = useNavigate();
  const action = useAction(describeError);
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const active = useJournalData((data) =>
    data.workouts.find((item) => item.status === "active"),
  );
  const program = useJournalData((data) =>
    data.programs.find(
      (item) => item.id === data.settings.activeProgramId && !item.archived,
    ),
  );
  const dayId = program?.days.some((day) => day.id === pickedDay)
    ? pickedDay
    : program?.nextDayId;

  function start(free: boolean) {
    void action.run(async () => {
      const id = await journal.session.start(
        free ? undefined : program?.id,
        free ? undefined : (dayId ?? undefined),
      );
      await navigate({ to: "/workouts/$id", params: { id } });
    });
  }

  return (
    <>
      <Title order={1}>Главная</Title>
      {action.error && <Alert color="red">{action.error}</Alert>}
      {active ? (
        <Paper withBorder p="lg" radius="md">
          <Stack align="start">
            <Title order={2}>Незавершённая тренировка</Title>
            <Text>{active.program?.dayName ?? "Свободная тренировка"}</Text>
            <Button
              renderRoot={(props) => (
                <Link
                  {...props}
                  to="/workouts/$id"
                  params={{ id: active.id }}
                />
              )}
            >
              Продолжить
            </Button>
          </Stack>
        </Paper>
      ) : (
        <Paper withBorder p="lg" radius="md">
          <Stack>
            <Title order={2}>{program?.name ?? "Начать тренировку"}</Title>
            {program && (
              <Select
                label="День программы"
                value={dayId}
                onChange={setPickedDay}
                data={program.days.map((day) => ({
                  value: day.id,
                  label: day.name,
                }))}
                allowDeselect={false}
              />
            )}
            <Group>
              {program ? (
                <Button loading={action.busy} onClick={() => start(false)}>
                  Начать тренировку
                </Button>
              ) : (
                <Button component={Link} to="/programs">
                  Создать программу
                </Button>
              )}
              <Button
                variant="light"
                disabled={action.busy}
                onClick={() => start(true)}
              >
                Свободная тренировка
              </Button>
            </Group>
          </Stack>
        </Paper>
      )}
    </>
  );
}
