import {
  Alert,
  Button,
  Group,
  Modal,
  Stack,
  Text,
  TextInput,
} from "@mantine/core";
import { useState } from "react";
import type { Workout } from "@/entities/workout";
import { describeError, useJournal } from "@/features/training-journal";
import { kgText, parseKg, useAction } from "@/shared";

export function BodyWeight({ session }: { session: Workout }) {
  const { journal } = useJournal();
  const action = useAction(describeError);
  const [draft, setDraft] = useState<string>();
  const savedWeight = session.bodyWeightGrams;
  const grams = draft?.trim() ? parseKg(draft) : null;
  const invalid = grams === undefined || grams === 0;

  return (
    <Group gap="xs">
      {savedWeight !== null && (
        <Text size="sm">Масса тела · {kgText(savedWeight)} кг</Text>
      )}
      {session.status !== "cancelled" && (
        <Button variant="light" onClick={() => setDraft(kgText(savedWeight))}>
          {savedWeight === null ? "Указать массу тела" : "Изменить массу тела"}
        </Button>
      )}
      <Modal
        opened={draft !== undefined}
        onClose={() => setDraft(undefined)}
        title="Масса тела в этой тренировке"
      >
        <Stack
          component="form"
          onSubmit={(event) => {
            event.preventDefault();
            if (invalid) return;
            void action.run(async () => {
              await journal.session.setBodyWeight(
                session.id,
                session.revision,
                grams,
              );
              setDraft(undefined);
            });
          }}
        >
          {action.error && <Alert color="red">{action.error}</Alert>}
          <TextInput
            label="Масса тела, кг"
            inputMode="decimal"
            value={draft ?? ""}
            onChange={(event) => setDraft(event.currentTarget.value)}
            error={
              invalid ? "Введите положительную массу в килограммах." : undefined
            }
            description="Пустое поле оставляет тренировку без замера."
          />
          <Button type="submit" loading={action.busy} disabled={invalid}>
            Сохранить массу тела
          </Button>
        </Stack>
      </Modal>
    </Group>
  );
}
