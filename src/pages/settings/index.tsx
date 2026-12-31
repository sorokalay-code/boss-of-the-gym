import {
  Alert,
  Button,
  FileInput,
  Group,
  Modal,
  Paper,
  Radio,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  describeError,
  makeBackup,
  readBackup,
  useJournal,
  useJournalData,
} from "@/features/training-journal";
import type { Backup } from "@/features/training-journal";
import { formatDate, useAction } from "@/shared";

export function SettingsPage() {
  const journal = useJournal();
  const data = useJournalData((data) => data);
  const action = useAction(describeError);
  const [backup, setBackup] = useState<Backup>();
  const [file, setFile] = useState<File | null>(null);
  const [restored, setRestored] = useState(false);
  const active = data.workouts.some((workout) => workout.status === "active");

  function download() {
    const now = new Date().toISOString();
    const body = JSON.stringify(makeBackup(data, now), null, 2);
    const url = URL.createObjectURL(
      new Blob([body], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `boss-of-the-gym-${now.slice(0, 10)}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      <Title order={1}>Настройки</Title>
      {action.error && <Alert color="red">{action.error}</Alert>}
      {restored && <Alert color="green">Резервная копия восстановлена.</Alert>}
      <Paper withBorder p="lg" radius="md">
        <Radio.Group
          label="Тема оформления"
          value={data.settings.theme}
          onChange={(value) => {
            if (value === "light" || value === "dark" || value === "auto")
              void action.run(() => journal.program.setTheme(value));
          }}
        >
          <Group mt="md">
            <Radio value="auto" label="Системная" disabled={action.busy} />
            <Radio value="light" label="Светлая" disabled={action.busy} />
            <Radio value="dark" label="Тёмная" disabled={action.busy} />
          </Group>
        </Radio.Group>
      </Paper>
      <Paper withBorder p="lg" radius="md">
        <Stack>
          <Title order={2}>Резервная копия</Title>
          <Text>
            Тренировки хранятся в этом браузере. Сделайте копию перед очисткой
            данных сайта или переносом на другое устройство.
          </Text>
          <Text size="sm" c="dimmed">
            JSON содержит историю, программы, упражнения и настройки. Файл
            доступен для чтения любому, у кого есть копия.
          </Text>
          <Button w="fit-content" onClick={download}>
            Экспортировать JSON
          </Button>
          {active && (
            <Text size="sm">
              Импорт доступен после завершения или отмены тренировки.
            </Text>
          )}
          <FileInput
            label="Восстановление из JSON"
            placeholder="Выберите резервную копию"
            accept=".json,application/json"
            value={file}
            disabled={active || action.busy}
            onChange={(next) => {
              setFile(next);
              setRestored(false);
              if (next)
                void action.run(async () => {
                  setBackup(await readBackup(next));
                });
            }}
          />
        </Stack>
      </Paper>
      <Button component={Link} to="/exercises" variant="light" w="fit-content">
        Каталог упражнений
      </Button>
      <Modal
        opened={Boolean(backup)}
        onClose={() => {
          setBackup(undefined);
          setFile(null);
        }}
        title="Заменить локальные данные?"
      >
        {backup && (
          <Stack>
            {action.error && <Alert color="red">{action.error}</Alert>}
            <Text>
              Копия от {formatDate(backup.exportedAt)}. Упражнений:{" "}
              {backup.data.exercises.length}. Программ:{" "}
              {backup.data.programs.length}. Сессий:{" "}
              {backup.data.workouts.length}.
            </Text>
            <Text>
              Импорт заменит текущую базу целиком. При необходимости сначала
              экспортируйте её.
            </Text>
            <Group>
              <Button variant="light" onClick={download}>
                Экспортировать текущую базу
              </Button>
              <Button
                color="red"
                loading={action.busy}
                onClick={() =>
                  void action.run(async () => {
                    await journal.restore(backup);
                    setBackup(undefined);
                    setFile(null);
                    setRestored(true);
                  })
                }
              >
                Заменить данные
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </>
  );
}
