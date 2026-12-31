import {
  Alert,
  Badge,
  Button,
  Group,
  Paper,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { useState } from "react";
import { customExercise, loadLabels } from "@/entities/exercise";
import type { Exercise } from "@/entities/exercise";
import { ExerciseEditor } from "@/features/exercise-catalog";
import {
  describeError,
  useJournal,
  useJournalData,
} from "@/features/training-journal";
import { useAction } from "@/shared";

export function ExercisesPage() {
  const journal = useJournal();
  const exercises = useJournalData((data) => data.exercises);
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<Exercise>();
  const action = useAction(describeError);
  const matches = exercises.filter((exercise) =>
    [exercise.name, exercise.equipment, ...exercise.primaryMuscles].some(
      (value) =>
        value
          .toLocaleLowerCase("ru")
          .includes(search.trim().toLocaleLowerCase("ru")),
    ),
  );

  return (
    <>
      <Group justify="space-between">
        <Title order={1}>Упражнения</Title>
        <Button onClick={() => setEditor(customExercise(journal.program.id()))}>
          Добавить своё
        </Button>
      </Group>
      {editor && (
        <ExerciseEditor
          initial={editor}
          close={() => setEditor(undefined)}
          save={journal.program.saveExercise}
          errorText={describeError}
        />
      )}
      {action.error && <Alert color="red">{action.error}</Alert>}
      <TextInput
        label="Поиск по названию, мышцам или оборудованию"
        value={search}
        onChange={(event) => setSearch(event.currentTarget.value)}
      />
      {!matches.length && <Text c="dimmed">Упражнения не найдены.</Text>}
      <Stack gap="sm">
        {matches.map((exercise) => (
          <Paper key={exercise.id} withBorder radius="md" p="md">
            <Group justify="space-between">
              <div>
                <Group gap="xs">
                  <Text fw={700}>{exercise.name}</Text>
                  {exercise.archived && <Badge color="gray">В архиве</Badge>}
                </Group>
                <Text size="sm" c="dimmed">
                  {exercise.equipment} · {loadLabels[exercise.loadKind]}
                </Text>
                <Text size="sm">{exercise.primaryMuscles.join(", ")}</Text>
                {exercise.note && <Text size="sm">{exercise.note}</Text>}
              </div>
              {!exercise.builtin && (
                <Group gap="xs">
                  <Button variant="light" onClick={() => setEditor(exercise)}>
                    Изменить
                  </Button>
                  <Button
                    variant="subtle"
                    disabled={action.busy}
                    onClick={() =>
                      void action.run(() =>
                        journal.program.saveExercise({
                          ...exercise,
                          archived: !exercise.archived,
                        }),
                      )
                    }
                  >
                    {exercise.archived ? "Восстановить" : "В архив"}
                  </Button>
                </Group>
              )}
            </Group>
          </Paper>
        ))}
      </Stack>
    </>
  );
}
