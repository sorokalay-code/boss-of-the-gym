import {
  Alert,
  Badge,
  Button,
  Group,
  Paper,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { loadLabels } from "@/entities/exercise";
import type { ExerciseSession, Workout } from "@/entities/workout";
import {
  describeError,
  newExerciseRecord,
  useJournal,
  useJournalData,
} from "@/features/training-journal";
import { kgText, useAction } from "@/shared";
import { RecommendationView } from "./recommendation";
import { SetRow } from "./set-row";

export function ExerciseCard({
  session,
  exercise,
  replace,
}: {
  session: Workout;
  exercise: ExerciseSession;
  replace: () => void;
}) {
  const journal = useJournal();
  const workouts = useJournalData((data) => data.workouts);
  const action = useAction(describeError);
  const active = session.status === "active";

  const previous = workouts
    .find(
      (item) =>
        item.status === "completed" &&
        item.startedAt < session.startedAt &&
        item.exercises.some(
          (entry) => !entry.skipped && entry.exerciseId === exercise.exerciseId,
        ),
    )
    ?.exercises.find((entry) => entry.exerciseId === exercise.exerciseId);
  const previousReps = previous?.sets.flatMap((set) =>
    set.type !== "warmup" && set.result ? [set.result.reps] : [],
  );
  const bodyweight = exercise.loadKind === "bodyweight";
  const record =
    session.status === "completed" && !exercise.skipped
      ? newExerciseRecord(workouts, session, exercise.exerciseId, bodyweight)
      : null;
  return (
    <Paper p="md" withBorder radius="md" key={exercise.id}>
      <Stack>
        {action.error && <Alert color="red">{action.error}</Alert>}
        <Group justify="space-between">
          <Title order={2}>{exercise.name}</Title>
          {exercise.skipped && <Badge color="gray">Пропущено</Badge>}
        </Group>
        <Text c="dimmed" size="sm">
          {exercise.plan.workSets} × {exercise.plan.minReps}–
          {exercise.plan.maxReps}
          {exercise.plan.weightGrams !== null &&
            ` · ${kgText(exercise.plan.weightGrams)} кг`}{" "}
          · {loadLabels[exercise.loadKind]}
        </Text>
        {!!previousReps?.length && (
          <Text size="sm">Прошлые повторы · {previousReps.join(" / ")}</Text>
        )}
        {record !== null && (
          <Badge color="green">
            Рекорд на дату тренировки ·{" "}
            {bodyweight
              ? `${record} повт.`
              : `${kgText(Math.round(record * 1000))} кг`}
          </Badge>
        )}
        {active && (
          <Group gap="xs">
            <Button
              size="compact-sm"
              variant="subtle"
              disabled={exercise.sets.some((set) => set.status === "done")}
              onClick={replace}
            >
              Заменить
            </Button>
            {(["up", "down", "skip", "remove"] as const).map((operation) => (
              <Button
                key={operation}
                variant="subtle"
                size="compact-sm"
                disabled={action.busy}
                onClick={() =>
                  void action.run(() =>
                    journal.session.changeExercise(
                      session.id,
                      session.revision,
                      exercise.id,
                      operation,
                    ),
                  )
                }
              >
                {operation === "up"
                  ? "Выше"
                  : operation === "down"
                    ? "Ниже"
                    : operation === "remove"
                      ? "Убрать"
                      : exercise.skipped
                        ? "Вернуть"
                        : "Пропустить упражнение"}
              </Button>
            ))}
          </Group>
        )}
        {!exercise.skipped &&
          exercise.sets.map((set, index) => (
            <SetRow
              key={set.id}
              session={session}
              exercise={exercise}
              set={set}
              number={index + 1}
            />
          ))}
        {active && !exercise.skipped && (
          <Group>
            <Button
              variant="light"
              disabled={action.busy}
              onClick={() =>
                void action.run(() =>
                  journal.session.addSet(
                    session.id,
                    session.revision,
                    exercise.id,
                    "extra",
                  ),
                )
              }
            >
              Дополнительный подход
            </Button>
            <Button
              variant="subtle"
              disabled={action.busy}
              onClick={() =>
                void action.run(() =>
                  journal.session.addSet(
                    session.id,
                    session.revision,
                    exercise.id,
                    "warmup",
                  ),
                )
              }
            >
              Добавить разминку
            </Button>
          </Group>
        )}
        {session.status === "completed" && (
          <RecommendationView session={session} exercise={exercise} />
        )}
      </Stack>
    </Paper>
  );
}
