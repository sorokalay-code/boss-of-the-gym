import {
  Anchor,
  Button,
  Group,
  Paper,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useJournalData } from "@/features/training-journal";
import { formatDate, kgText } from "@/shared";

export function HistoryPage() {
  const workouts = useJournalData((data) => data.workouts);
  const exercises = useJournalData((data) => data.exercises);
  const programs = useJournalData((data) => data.programs);
  const [exercise, setExercise] = useState<string | null>(null);
  const [program, setProgram] = useState<string | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const active = workouts.find((item) => item.status === "active");
  const completed = workouts.filter(
    (item) =>
      item.status === "completed" &&
      (!exercise ||
        item.exercises.some((entry) => entry.exerciseId === exercise)) &&
      (!program || item.program?.id === program) &&
      (!from || Date.parse(item.startedAt) >= Date.parse(`${from}T00:00:00`)) &&
      (!to || Date.parse(item.startedAt) <= Date.parse(`${to}T23:59:59.999`)),
  );
  return (
    <>
      <Group justify="space-between">
        <Title order={1}>Тренировки</Title>
        {active && (
          <Button
            renderRoot={(props) => (
              <Link {...props} to="/workouts/$id" params={{ id: active.id }} />
            )}
          >
            Продолжить тренировку
          </Button>
        )}
      </Group>
      <Group align="end">
        <Select
          label="Упражнение"
          searchable
          clearable
          value={exercise}
          onChange={setExercise}
          data={exercises.map((item) => ({
            value: item.id,
            label: item.name,
          }))}
        />
        <Select
          label="Программа"
          clearable
          value={program}
          onChange={setProgram}
          data={programs.map((item) => ({
            value: item.id,
            label: item.name,
          }))}
        />
        <TextInput
          label="Период с"
          type="date"
          value={from}
          onChange={(event) => setFrom(event.currentTarget.value)}
        />
        <TextInput
          label="Период по"
          type="date"
          value={to}
          onChange={(event) => setTo(event.currentTarget.value)}
        />
      </Group>
      {!completed.length && (
        <Text c="dimmed">Завершённых тренировок за выбранный период нет.</Text>
      )}
      <Stack gap="sm">
        {completed.map((item) => (
          <Paper p="md" radius="md" withBorder key={item.id}>
            <Group justify="space-between">
              <div>
                <Anchor
                  renderRoot={(props) => (
                    <Link
                      {...props}
                      to="/workouts/$id"
                      params={{ id: item.id }}
                    />
                  )}
                  fw={700}
                >
                  {item.program?.dayName ?? "Свободная тренировка"}
                </Anchor>
                <Text size="sm" c="dimmed">
                  {formatDate(item.startedAt)}
                  {item.program && ` · ${item.program.name}`}
                </Text>
                {item.bodyWeightGrams !== null && (
                  <Text size="sm" c="dimmed">
                    Масса тела · {kgText(item.bodyWeightGrams)} кг
                  </Text>
                )}
              </div>
              <Text size="sm">
                Рабочих подходов:{" "}
                {
                  item.exercises
                    .flatMap((entry) => entry.sets)
                    .filter(
                      (set) => set.type !== "warmup" && set.status === "done",
                    ).length
                }
              </Text>
            </Group>
          </Paper>
        ))}
      </Stack>
    </>
  );
}
