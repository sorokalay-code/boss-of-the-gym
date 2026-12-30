import {
  Alert,
  Button,
  Modal,
  MultiSelect,
  Select,
  Stack,
  Textarea,
  TextInput,
} from "@mantine/core";
import { useState } from "react";
import {
  equipmentOptions,
  loadLabels,
  muscleGroups,
} from "@/entities/exercise";
import type { Exercise } from "@/entities/exercise";
import { useAction } from "@/shared";

interface Props {
  initial: Exercise;
  close: () => void;
  save: (exercise: Exercise) => Promise<void>;
  errorText: (failure: unknown) => string;
}

export function ExerciseEditor({ initial, close, save, errorText }: Props) {
  const [exercise, setExercise] = useState(initial);
  const action = useAction(errorText);
  function set<K extends keyof Exercise>(key: K, value: Exercise[K]) {
    setExercise((current) => ({ ...current, [key]: value }));
  }
  return (
    <Modal
      opened
      onClose={close}
      title={initial.name ? "Редактировать упражнение" : "Новое упражнение"}
    >
      <Stack
        component="form"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void action.run(async () => {
            await save(exercise);
            close();
          });
        }}
      >
        {action.error && <Alert color="red">{action.error}</Alert>}
        <TextInput
          label="Название упражнения"
          value={exercise.name}
          onChange={(event) => set("name", event.currentTarget.value)}
          required
          maxLength={100}
        />
        <Select
          label="Вид нагрузки"
          data={Object.entries(loadLabels).map(([value, label]) => ({
            value,
            label,
          }))}
          value={exercise.loadKind}
          onChange={(value) => {
            if (
              value === "external" ||
              value === "dumbbell" ||
              value === "added" ||
              value === "bodyweight"
            )
              set("loadKind", value);
          }}
          disabled={Boolean(initial.name)}
          allowDeselect={false}
        />
        <Select
          label="Оборудование"
          data={equipmentOptions}
          value={exercise.equipment}
          onChange={(value) => {
            if (value) set("equipment", value);
          }}
          allowDeselect={false}
        />
        <MultiSelect
          label="Основные мышцы"
          searchable
          maxDropdownHeight={148}
          data={muscleGroups}
          value={exercise.primaryMuscles}
          onChange={(value) => set("primaryMuscles", value)}
        />
        <MultiSelect
          label="Дополнительные мышцы"
          searchable
          maxDropdownHeight={148}
          data={muscleGroups}
          value={exercise.secondaryMuscles}
          onChange={(value) => set("secondaryMuscles", value)}
        />
        <Textarea
          label="Заметка"
          value={exercise.note}
          onChange={(event) => set("note", event.currentTarget.value)}
          maxLength={500}
        />
        <Button type="submit" loading={action.busy}>
          Сохранить упражнение
        </Button>
      </Stack>
    </Modal>
  );
}
