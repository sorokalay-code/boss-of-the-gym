import { z } from "zod";

export const loadKindSchema = z.enum([
  "external",
  "dumbbell",
  "added",
  "bodyweight",
]);
export type LoadKind = z.infer<typeof loadKindSchema>;

export const loadLabels: Record<LoadKind, string> = {
  external: "Внешний вес",
  dumbbell: "Вес одной гантели",
  added: "Дополнительный вес",
  bodyweight: "Собственный вес",
};

export const muscleGroups = [
  "Ноги",
  "Ягодицы",
  "Спина",
  "Грудь",
  "Плечи",
  "Бицепс",
  "Трицепс",
  "Кор",
];
export const equipmentOptions = [
  "Штанга",
  "Гантели",
  "Тренажёр",
  "Блок",
  "Турник",
  "Брусья",
  "Без оборудования",
];

export const exerciseSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(100),
  loadKind: loadKindSchema,
  equipment: z.string().trim().min(1).max(80),
  primaryMuscles: z.array(z.string().trim().min(1).max(80)).min(1).max(10),
  secondaryMuscles: z.array(z.string().trim().min(1).max(80)).max(10),
  note: z.string().trim().max(500),
  archived: z.boolean(),
  builtin: z.boolean(),
});

export type Exercise = z.infer<typeof exerciseSchema>;

export function customExercise(id: string): Exercise {
  return {
    id,
    name: "",
    loadKind: "external",
    equipment: "Штанга",
    primaryMuscles: [],
    secondaryMuscles: [],
    note: "",
    builtin: false,
    archived: false,
  };
}
