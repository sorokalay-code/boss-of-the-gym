import {
  Alert,
  Button,
  Group,
  MultiSelect,
  Paper,
  Select,
  Stack,
  TextInput,
  Title,
} from "@mantine/core";
import { useState } from "react";
import { customExercise } from "@/entities/exercise";
import type { Exercise } from "@/entities/exercise";
import { defaultPlan } from "@/entities/training-program";
import type { TrainingProgram, WorkoutDay } from "@/entities/training-program";
import { ExerciseEditor } from "@/features/exercise-catalog";
import {
  describeError,
  useJournal,
  useJournalData,
} from "@/features/training-journal";
import { useAction } from "@/shared";
import { PlanFields } from "./plan-fields";

function move<T>(items: T[], index: number, direction: -1 | 1) {
  const next = index + direction;
  if (next < 0 || next >= items.length) return items;
  const reordered = [...items];
  const [item] = reordered.splice(index, 1);
  if (item !== undefined) reordered.splice(next, 0, item);
  return reordered;
}

export function ProgramEditor({
  original,
  close,
}: {
  original: TrainingProgram;
  close: () => void;
}) {
  const journal = useJournal();
  const exercises = useJournalData((data) => data.exercises);
  const [draft, setDraft] = useState(original);
  const [newExercise, setNewExercise] = useState<{
    dayId: string;
    exercise: Exercise;
  }>();
  const action = useAction(describeError);
  const choices = exercises
    .filter((exercise) => !exercise.archived)
    .map((exercise) => ({ value: exercise.id, label: exercise.name }));

  function setDay(id: string, change: (day: WorkoutDay) => WorkoutDay) {
    setDraft((current) => ({
      ...current,
      days: current.days.map((day) => (day.id === id ? change(day) : day)),
    }));
  }

  function add(dayId: string, exercise: Exercise) {
    setDay(dayId, (day) => ({
      ...day,
      exercises: [
        ...day.exercises,
        {
          id: journal.program.id(),
          exerciseId: exercise.id,
          plan: defaultPlan(exercise.loadKind === "bodyweight"),
          alternatives: [],
        },
      ],
    }));
  }

  return (
    <Stack
      component="form"
      onSubmit={(event) => {
        event.preventDefault();
        void action.run(async () => {
          await journal.program.saveProgram(draft);
          close();
        });
      }}
    >
      <Title order={1}>Редактор программы</Title>
      {action.error && <Alert color="red">{action.error}</Alert>}
      <TextInput
        label="Название программы"
        value={draft.name}
        required
        maxLength={100}
        onChange={(event) => {
          const name = event.currentTarget.value;
          setDraft({ ...draft, name });
        }}
      />
      {draft.days.map((day, dayIndex) => (
        <Paper key={day.id} p="md" withBorder radius="md">
          <Stack>
            <Group align="end">
              <TextInput
                label={`День ${dayIndex + 1}`}
                required
                value={day.name}
                maxLength={100}
                onChange={(event) => {
                  const name = event.currentTarget.value;
                  setDay(day.id, (item) => ({ ...item, name }));
                }}
              />
              <Button
                aria-label="Поднять день"
                variant="subtle"
                disabled={dayIndex === 0}
                onClick={() =>
                  setDraft({ ...draft, days: move(draft.days, dayIndex, -1) })
                }
              >
                ↑
              </Button>
              <Button
                aria-label="Опустить день"
                variant="subtle"
                disabled={dayIndex + 1 === draft.days.length}
                onClick={() =>
                  setDraft({ ...draft, days: move(draft.days, dayIndex, 1) })
                }
              >
                ↓
              </Button>
              <Button
                variant="subtle"
                color="red"
                disabled={draft.days.length < 2}
                onClick={() =>
                  setDraft({
                    ...draft,
                    days: draft.days.filter((item) => item.id !== day.id),
                  })
                }
              >
                Убрать день
              </Button>
            </Group>
            {day.exercises.map((slot, index) => {
              const exercise = exercises.find(
                (item) => item.id === slot.exerciseId,
              );
              if (!exercise) return null;
              return (
                <Paper key={slot.id} p="sm" withBorder radius="md">
                  <Stack gap="sm">
                    <Group justify="space-between">
                      <Title order={3}>{exercise.name}</Title>
                      <Group gap={4}>
                        <Button
                          aria-label="Поднять упражнение"
                          variant="subtle"
                          disabled={index === 0}
                          onClick={() =>
                            setDay(day.id, (item) => ({
                              ...item,
                              exercises: move(item.exercises, index, -1),
                            }))
                          }
                        >
                          ↑
                        </Button>
                        <Button
                          aria-label="Опустить упражнение"
                          variant="subtle"
                          disabled={index + 1 === day.exercises.length}
                          onClick={() =>
                            setDay(day.id, (item) => ({
                              ...item,
                              exercises: move(item.exercises, index, 1),
                            }))
                          }
                        >
                          ↓
                        </Button>
                        <Button
                          variant="subtle"
                          color="red"
                          onClick={() =>
                            setDay(day.id, (item) => ({
                              ...item,
                              exercises: item.exercises.filter(
                                (entry) => entry.id !== slot.id,
                              ),
                            }))
                          }
                        >
                          Убрать
                        </Button>
                      </Group>
                    </Group>
                    <PlanFields
                      exercise={exercise}
                      plan={slot.plan}
                      onChange={(plan) =>
                        setDay(day.id, (item) => ({
                          ...item,
                          exercises: item.exercises.map((entry) =>
                            entry.id === slot.id ? { ...entry, plan } : entry,
                          ),
                        }))
                      }
                    />
                    <MultiSelect
                      label="Альтернативы"
                      searchable
                      data={choices.filter(
                        (choice) => choice.value !== slot.exerciseId,
                      )}
                      value={slot.alternatives}
                      onChange={(alternatives) =>
                        setDay(day.id, (item) => ({
                          ...item,
                          exercises: item.exercises.map((entry) =>
                            entry.id === slot.id
                              ? { ...entry, alternatives }
                              : entry,
                          ),
                        }))
                      }
                    />
                  </Stack>
                </Paper>
              );
            })}
            <Group align="end">
              <Select
                label="Добавить упражнение"
                placeholder="Выберите из каталога"
                searchable
                data={choices}
                value={null}
                onChange={(id) => {
                  const exercise = exercises.find((item) => item.id === id);
                  if (exercise) add(day.id, exercise);
                }}
              />
              <Button
                variant="light"
                onClick={() =>
                  setNewExercise({
                    dayId: day.id,
                    exercise: customExercise(journal.program.id()),
                  })
                }
              >
                Создать своё упражнение
              </Button>
            </Group>
          </Stack>
        </Paper>
      ))}
      <Group>
        <Button
          variant="light"
          onClick={() =>
            setDraft({
              ...draft,
              days: [
                ...draft.days,
                {
                  id: journal.program.id(),
                  name: `День ${draft.days.length + 1}`,
                  exercises: [],
                },
              ],
            })
          }
        >
          Добавить день
        </Button>
        <Button type="submit" loading={action.busy}>
          Сохранить программу
        </Button>
        <Button variant="subtle" onClick={close}>
          Отмена
        </Button>
      </Group>
      {newExercise && (
        <ExerciseEditor
          initial={newExercise.exercise}
          errorText={describeError}
          close={() => setNewExercise(undefined)}
          save={async (exercise) => {
            await journal.program.saveExercise(exercise);
            add(newExercise.dayId, exercise);
          }}
        />
      )}
    </Stack>
  );
}
