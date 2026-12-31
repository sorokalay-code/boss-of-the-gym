import "@mantine/charts/styles.css";
import { LineChart } from "@mantine/charts";
import {
  Group,
  Paper,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useState } from "react";
import { exerciseMetrics, useJournalData } from "@/features/training-journal";
import { formatDate } from "@/shared";

const valueFormat = new Intl.NumberFormat("ru", { maximumFractionDigits: 3 });

export function AnalyticsPage() {
  const workouts = useJournalData((data) => data.workouts);
  const exercises = useJournalData((data) => data.exercises);
  const [id, setId] = useState<string | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const available = new Set(
    workouts
      .filter((session) => session.status === "completed")
      .flatMap((session) =>
        session.exercises
          .filter((exercise) =>
            exercise.sets.some(
              (set) => set.type !== "warmup" && set.status === "done",
            ),
          )
          .map((exercise) => exercise.exerciseId),
      ),
  );
  const choices = exercises.filter((exercise) => available.has(exercise.id));
  const exercise = choices.find((item) => item.id === id) ?? choices[0];
  const bodyweight = exercise?.loadKind === "bodyweight";
  const metric = bodyweight
    ? "Максимум повторений"
    : "Максимальный рабочий вес";
  const unit = bodyweight ? "повт." : "кг";
  const result =
    exercise && exerciseMetrics(workouts, exercise.id, from, to, bodyweight);

  return (
    <>
      <Title order={1}>Аналитика</Title>
      <Group align="end">
        <Select
          label="Упражнение"
          searchable
          data={choices.map((item) => ({
            value: item.id,
            label: item.name,
          }))}
          value={exercise?.id ?? null}
          allowDeselect={false}
          onChange={setId}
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
      {!result?.points.length ? (
        <Text c="dimmed">
          За выбранный период нет выполненных рабочих подходов.
        </Text>
      ) : (
        <Paper p="md" radius="md" withBorder>
          <Stack>
            <Title order={2}>
              {metric}, {unit}
            </Title>
            <Group>
              <Text fw={700}>
                Рекорд за период · {valueFormat.format(result.best ?? 0)} {unit}
              </Text>
              <Text>Рабочих подходов · {result.count}</Text>
            </Group>
            <LineChart
              h={245}
              data={result.points.map((point) => ({
                ...point,
                date: formatDate(point.date),
              }))}
              dataKey="date"
              series={[
                {
                  name: "value",
                  label: metric,
                  color: "brass.5",
                },
              ]}
              valueFormatter={(value) => valueFormat.format(value)}
              curveType="linear"
              unit={` ${unit}`}
            />
            <Table.ScrollContainer minWidth={310}>
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Тренировка</Table.Th>
                    <Table.Th>{metric}</Table.Th>
                    <Table.Th>Подходы</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {[...result.points].reverse().map((point) => (
                    <Table.Tr key={point.id}>
                      <Table.Td>{formatDate(point.date)}</Table.Td>
                      <Table.Td>
                        {valueFormat.format(point.value)} {unit}
                      </Table.Td>
                      <Table.Td>{point.count}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Stack>
        </Paper>
      )}
    </>
  );
}
