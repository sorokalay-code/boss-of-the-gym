import {
  Alert,
  Badge,
  Button,
  Group,
  Paper,
  Select,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { defaultPlan } from "@/entities/training-program";
import type { TrainingProgram, WorkoutDay } from "@/entities/training-program";
import {
  describeError,
  useJournal,
  useJournalData,
} from "@/features/training-journal";
import { useAction } from "@/shared";
import { ProgramEditor } from "./editor";
import { presets } from "./presets";

export function ProgramsPage() {
  const journal = useJournal();
  const exercises = useJournalData((data) => data.exercises);
  const programs = useJournalData((data) => data.programs);
  const activeProgramId = useJournalData(
    (data) => data.settings.activeProgramId,
  );
  const action = useAction(describeError);
  const [editor, setEditor] = useState<TrainingProgram>();
  const id = journal.program.id;

  function newProgram(
    name = "",
    days: WorkoutDay[] = [{ id: id(), name: "День 1", exercises: [] }],
  ) {
    const first = days[0];
    if (first)
      setEditor({
        id: id(),
        name,
        days,
        nextDayId: first.id,
        archived: false,
        revision: 1,
      });
  }

  function fromPreset(name: string | null) {
    const preset = presets.find((item) => item.name === name);
    if (!preset) return;
    newProgram(
      preset.name,
      preset.days.map((day) => ({
        id: id(),
        name: day.name,
        exercises: day.exercises.flatMap((exerciseId) => {
          const exercise = exercises.find(
            (item) => item.id === exerciseId && !item.archived,
          );
          return exercise
            ? [
                {
                  id: id(),
                  exerciseId,
                  alternatives: [],
                  plan: defaultPlan(exercise.loadKind === "bodyweight"),
                },
              ]
            : [];
        }),
      })),
    );
  }

  if (editor)
    return (
      <ProgramEditor
        key={editor.id}
        original={editor}
        close={() => setEditor(undefined)}
      />
    );
  return (
    <>
      <Title order={1}>Программы</Title>
      {action.error && <Alert color="red">{action.error}</Alert>}
      <Group align="end">
        <Button onClick={() => newProgram()}>Создать программу</Button>
        <Select
          label="Готовые шаблоны"
          placeholder="Выберите шаблон"
          data={presets.map((item) => item.name)}
          value={null}
          onChange={fromPreset}
        />
        <Button variant="subtle" component={Link} to="/exercises">
          Каталог упражнений
        </Button>
      </Group>
      {!programs.length && (
        <Text c="dimmed">
          Создайте первый тренировочный день или начните с шаблона.
        </Text>
      )}
      {programs.map((program) => (
        <Paper withBorder p="lg" radius="md" key={program.id}>
          <Stack>
            <Group>
              <Title order={2}>{program.name}</Title>
              {program.archived && <Badge color="gray">В архиве</Badge>}
              {activeProgramId === program.id && <Badge>Активная</Badge>}
            </Group>
            <Text size="sm">
              {program.days.map((day) => day.name).join(" → ")}
            </Text>
            <Group>
              <Button onClick={() => setEditor(program)} variant="light">
                Изменить
              </Button>
              <Button
                variant="subtle"
                onClick={() =>
                  newProgram(
                    `${program.name} (копия)`,
                    program.days.map((day) => ({
                      ...day,
                      id: id(),
                      exercises: day.exercises.map((slot) => ({
                        ...slot,
                        id: id(),
                      })),
                    })),
                  )
                }
              >
                Копировать
              </Button>
              {!program.archived && activeProgramId !== program.id && (
                <Button
                  variant="light"
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(() =>
                      journal.program.chooseProgram(program.id),
                    )
                  }
                >
                  Сделать активной
                </Button>
              )}
              <Button
                variant="subtle"
                disabled={action.busy}
                onClick={() =>
                  void action.run(() =>
                    journal.program.saveProgram({
                      ...program,
                      archived: !program.archived,
                    }),
                  )
                }
              >
                {program.archived ? "Восстановить" : "В архив"}
              </Button>
            </Group>
          </Stack>
        </Paper>
      ))}
    </>
  );
}
