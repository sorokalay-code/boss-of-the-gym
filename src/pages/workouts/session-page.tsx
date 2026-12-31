import {
  Alert,
  Badge,
  Button,
  Group,
  Modal,
  Select,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { defaultPlan } from "@/entities/training-program";
import type { Workout } from "@/entities/workout";
import {
  describeError,
  useJournal,
  useJournalData,
} from "@/features/training-journal";
import { formatDate, useAction } from "@/shared";
import { BodyWeight } from "./body-weight";
import { ExerciseCard } from "./exercise-card";
import { Rest } from "./rest";

export function SessionPage({ id }: { id: string }) {
  const session = useJournalData((data) =>
    data.workouts.find((item) => item.id === id),
  );
  return session ? (
    <Details key={session.id} session={session} />
  ) : (
    <Alert>Тренировка недоступна на этом устройстве.</Alert>
  );
}

function Details({ session }: { session: Workout }) {
  const journal = useJournal();
  const exercises = useJournalData((data) => data.exercises);
  const action = useAction(describeError);
  const [focused, setFocused] = useState<string>();
  const [replaceId, setReplaceId] = useState<string>();
  const [pick, setPick] = useState(false);
  const [confirm, setConfirm] = useState<"completed" | "cancelled">();
  const [savedTemplate, setSavedTemplate] = useState(false);
  const active = session.status === "active";
  const current =
    session.exercises.find((exercise) => exercise.id === focused) ??
    session.exercises.find(
      (exercise) =>
        !exercise.skipped &&
        exercise.sets.some((set) => set.status === "pending"),
    ) ??
    session.exercises[0];
  const visible = active && current ? [current] : session.exercises;
  const incomplete = session.exercises.some(
    (exercise) =>
      !exercise.skipped &&
      exercise.sets.some((set) => set.status === "pending"),
  );
  const eligible = exercises.filter((exercise) => !exercise.archived);
  const alternatives =
    session.exercises.find((exercise) => exercise.id === replaceId)
      ?.alternatives ?? [];
  const options = [...eligible]
    .sort(
      (a, b) =>
        Number(alternatives.includes(b.id)) -
        Number(alternatives.includes(a.id)),
    )
    .map((exercise) => ({
      value: exercise.id,
      label: alternatives.includes(exercise.id)
        ? `${exercise.name} · альтернатива`
        : exercise.name,
    }));

  function choose(replacement?: string) {
    setReplaceId(replacement);
    setPick(true);
  }

  function saveTemplate() {
    void action.run(async () => {
      const dayId = journal.program.id();
      const exercises = session.exercises
        .filter((exercise) => !exercise.skipped)
        .map((exercise) => {
          const plan = defaultPlan(exercise.loadKind === "bodyweight");
          const workingSets = exercise.sets.filter(
            (set) => set.type !== "warmup" && set.status === "done",
          );
          plan.workSets = Math.min(30, Math.max(1, workingSets.length));
          if (exercise.loadKind !== "bodyweight")
            plan.weightGrams = workingSets.at(-1)?.result?.weightGrams ?? 0;
          return {
            id: journal.program.id(),
            exerciseId: exercise.exerciseId,
            alternatives: [],
            plan,
          };
        });
      await journal.program.saveProgram({
        id: journal.program.id(),
        revision: 1,
        archived: false,
        nextDayId: dayId,
        name: `Тренировка ${formatDate(session.startedAt)}`,
        days: [{ id: dayId, name: "День 1", exercises }],
      });
      setSavedTemplate(true);
    });
  }

  return (
    <>
      <Group justify="space-between">
        <Title order={1}>
          {session.program?.dayName ?? "Свободная тренировка"}
        </Title>
        <Badge
          color={
            active ? "blue" : session.status === "completed" ? "green" : "gray"
          }
        >
          {active
            ? "В процессе"
            : session.status === "completed"
              ? "Завершена"
              : "Отменена"}
        </Badge>
      </Group>
      <Text size="sm" c="dimmed">
        {formatDate(session.startedAt)}
        {session.program && ` · ${session.program.name}`}
      </Text>
      <BodyWeight session={session} />
      {action.error && <Alert color="red">{action.error}</Alert>}
      {active && (
        <>
          <Rest session={session} />
          <Group align="end">
            {current && (
              <Select
                label="Текущее упражнение"
                data={session.exercises.map((exercise, index) => ({
                  value: exercise.id,
                  label: `${index + 1}. ${exercise.name}`,
                }))}
                value={current.id}
                allowDeselect={false}
                onChange={(value) => setFocused(value ?? undefined)}
              />
            )}
            <Button variant="light" onClick={() => choose()}>
              Добавить упражнение
            </Button>
          </Group>
        </>
      )}
      {visible.map((exercise) => (
        <ExerciseCard
          key={exercise.id}
          session={session}
          exercise={exercise}
          replace={() => choose(exercise.id)}
        />
      ))}
      {active && (
        <Group>
          <Button onClick={() => setConfirm("completed")}>
            Завершить тренировку
          </Button>
          <Button
            variant="subtle"
            color="red"
            onClick={() => setConfirm("cancelled")}
          >
            Отменить тренировку
          </Button>
        </Group>
      )}
      {!session.program &&
        session.status === "completed" &&
        session.exercises.some((item) => !item.skipped) &&
        (savedTemplate ? (
          <Button
            component={Link}
            to="/programs"
            variant="light"
            w="fit-content"
          >
            Открыть сохранённую программу
          </Button>
        ) : (
          <Button
            w="fit-content"
            variant="light"
            loading={action.busy}
            onClick={saveTemplate}
          >
            Сохранить как программу
          </Button>
        ))}
      <Modal
        opened={pick}
        onClose={() => setPick(false)}
        title={replaceId ? "Заменить упражнение" : "Добавить упражнение"}
      >
        {action.error && <Alert color="red">{action.error}</Alert>}
        <Select
          label="Упражнение"
          searchable
          data={options}
          disabled={action.busy}
          value={null}
          onChange={(id) => {
            if (id)
              void action.run(async () => {
                await journal.session.addExercise(
                  session.id,
                  session.revision,
                  id,
                  replaceId,
                );
                setPick(false);
              });
          }}
        />
        <Button component={Link} to="/exercises" variant="subtle" mt="sm">
          Открыть каталог
        </Button>
      </Modal>
      <Modal
        opened={Boolean(confirm)}
        onClose={() => setConfirm(undefined)}
        title={
          confirm === "cancelled"
            ? "Отменить тренировку?"
            : "Завершить тренировку?"
        }
      >
        <Stack>
          {action.error && <Alert color="red">{action.error}</Alert>}
          <Text>
            {confirm === "cancelled"
              ? "Отменённая сессия не попадёт в историю завершённых тренировок и аналитику."
              : incomplete
                ? "В тренировке остались незаполненные подходы. Сохранить выполненное и завершить?"
                : "Выполненные подходы появятся в истории."}
          </Text>
          <Group>
            <Button
              loading={action.busy}
              color={confirm === "cancelled" ? "red" : undefined}
              onClick={() => {
                if (confirm)
                  void action.run(async () => {
                    await journal.session.finish(
                      session.id,
                      session.revision,
                      confirm,
                    );
                    setConfirm(undefined);
                  });
              }}
            >
              {confirm === "cancelled" ? "Да, отменить" : "Да, завершить"}
            </Button>
            <Button variant="subtle" onClick={() => setConfirm(undefined)}>
              Вернуться
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
