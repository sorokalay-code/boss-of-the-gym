import {
  Alert,
  Badge,
  Button,
  Group,
  Paper,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { useState } from "react";
import { loadLabels } from "@/entities/exercise";
import type {
  ExerciseSession,
  SetDraft,
  Workout,
  WorkoutSet,
} from "@/entities/workout";
import { describeError, useJournal } from "@/features/training-journal";
import { kgText, parseKg, useAction } from "@/shared";

const labels = {
  work: "Рабочий",
  warmup: "Разминка",
  extra: "Дополнительный",
} as const;

export function SetRow({
  session,
  exercise,
  set,
  number,
}: {
  session: Workout;
  exercise: ExerciseSession;
  set: WorkoutSet;
  number: number;
}) {
  const { journal } = useJournal();
  const active = session.status === "active";
  const [editing, setEditing] = useState(false);
  const [draftError, setDraftError] = useState("");
  const [draft, setDraft] = useState<SetDraft>(
    () =>
      set.draft ?? {
        weight: kgText(
          set.result ? set.result.weightGrams : exercise.plan.weightGrams,
        ),
        reps: set.result ? String(set.result.reps) : "",
        rir: set.result?.rir == null ? "" : String(set.result.rir),
        note: set.result?.note ?? "",
      },
  );
  const action = useAction(describeError);
  const inputs = (active && set.status === "pending") || editing;

  function change(field: keyof SetDraft, value: string) {
    const next = { ...draft, [field]: value };
    setDraft(next);
    if (active && set.status === "pending") {
      void journal.session
        .draft(session.id, exercise.id, set.id, next)
        .catch((error: unknown) => setDraftError(describeError(error)));
    }
  }

  const bodyweight = exercise.loadKind === "bodyweight";
  const grams = bodyweight ? null : parseKg(draft.weight);
  const reps = /^\d{1,3}$/.test(draft.reps) ? Number(draft.reps) : NaN;
  const rir =
    draft.rir === ""
      ? null
      : /^\d{1,2}$/.test(draft.rir)
        ? Number(draft.rir)
        : NaN;
  return (
    <Paper p="sm" withBorder radius="md">
      <Stack gap="xs">
        <Group justify="space-between">
          <Text fw={700}>
            {number}. {labels[set.type]}
          </Text>
          {set.status === "done" && <Badge color="green">Записан</Badge>}
          {set.status === "skipped" && <Badge color="gray">Пропущен</Badge>}
        </Group>
        {(action.error || draftError) && (
          <Alert color="red">{action.error || draftError}</Alert>
        )}
        {inputs ? (
          <>
            <Group align="end" gap="xs">
              {!bodyweight && (
                <TextInput
                  label={`${loadLabels[exercise.loadKind]}, кг`}
                  inputMode="decimal"
                  w={150}
                  maxLength={20}
                  value={draft.weight}
                  onChange={(event) =>
                    change("weight", event.currentTarget.value)
                  }
                />
              )}
              <TextInput
                label="Повторы"
                inputMode="numeric"
                w={83}
                maxLength={10}
                value={draft.reps}
                onChange={(event) => change("reps", event.currentTarget.value)}
              />
              <TextInput
                label="RIR"
                inputMode="numeric"
                w={65}
                maxLength={10}
                value={draft.rir}
                onChange={(event) => change("rir", event.currentTarget.value)}
              />
            </Group>
            <TextInput
              label="Заметка"
              maxLength={500}
              value={draft.note}
              onChange={(event) => change("note", event.currentTarget.value)}
            />
            <Group gap="xs">
              <Button
                size="md"
                loading={action.busy}
                disabled={
                  grams === undefined ||
                  !Number.isFinite(reps) ||
                  Number.isNaN(rir)
                }
                onClick={() =>
                  void action.run(async () => {
                    if (grams === undefined) return;
                    await journal.session.record(
                      session.id,
                      session.revision,
                      exercise.id,
                      set.id,
                      { weightGrams: grams, reps, rir, note: draft.note },
                    );
                    setEditing(false);
                    setDraftError("");
                  })
                }
              >
                {editing ? "Сохранить правку" : "Подтвердить подход"}
              </Button>
              {editing ? (
                <Button
                  variant="subtle"
                  disabled={action.busy}
                  onClick={() => setEditing(false)}
                >
                  Отмена
                </Button>
              ) : (
                <Button
                  variant="subtle"
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(() =>
                      journal.session.skipSet(
                        session.id,
                        session.revision,
                        exercise.id,
                        set.id,
                      ),
                    )
                  }
                >
                  Пропустить
                </Button>
              )}
            </Group>
          </>
        ) : (
          <>
            {set.result && (
              <>
                <Text>
                  {set.result.weightGrams === null
                    ? ""
                    : `${kgText(set.result.weightGrams)} кг × `}
                  {set.result.reps} повт.
                  {set.result.rir !== null && ` · RIR ${set.result.rir}`}
                </Text>
                {set.result.note && <Text size="sm">{set.result.note}</Text>}
                {session.status !== "cancelled" && (
                  <Button
                    variant="subtle"
                    size="compact-sm"
                    w="fit-content"
                    onClick={() => {
                      if (!set.result) return;
                      setDraft({
                        weight: kgText(set.result.weightGrams),
                        reps: String(set.result.reps),
                        rir: set.result.rir?.toString() ?? "",
                        note: set.result.note,
                      });
                      setEditing(true);
                    }}
                  >
                    Исправить подход
                  </Button>
                )}
              </>
            )}
            {active && set.status === "skipped" && (
              <Button
                variant="subtle"
                loading={action.busy}
                w="fit-content"
                onClick={() =>
                  void action.run(() =>
                    journal.session.skipSet(
                      session.id,
                      session.revision,
                      exercise.id,
                      set.id,
                    ),
                  )
                }
              >
                Вернуть подход
              </Button>
            )}
            {set.status === "pending" && (
              <Text c="dimmed" size="sm">
                Не выполнен
              </Text>
            )}
          </>
        )}
      </Stack>
    </Paper>
  );
}
