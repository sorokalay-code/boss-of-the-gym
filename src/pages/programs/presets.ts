const id = (number: number) =>
  `10000000-0000-4000-8000-${String(number).padStart(12, "0")}`;

const templates: ReadonlyArray<{
  name: string;
  days: Array<[string, number[]]>;
}> = [
  {
    name: "Full Body",
    days: [
      ["День A", [1, 2, 11]],
      ["День B", [3, 5, 12]],
    ],
  },
  {
    name: "Классический сплит",
    days: [
      ["Грудь и трицепс", [2, 6, 13]],
      ["Спина и бицепс", [4, 11, 8]],
      ["Ноги и плечи", [1, 9, 7]],
    ],
  },
  {
    name: "Сплит антагонистов",
    days: [
      ["Грудь и спина", [2, 4, 6, 12]],
      ["Бицепс и трицепс", [8, 13]],
      ["Передняя и задняя поверхность бедра", [9, 10, 18]],
    ],
  },
  {
    name: "Push/Pull/Legs",
    days: [
      ["Жимы", [2, 5, 13]],
      ["Тяги", [11, 12, 8]],
      ["Ноги", [1, 9, 10]],
    ],
  },
  {
    name: "Upper/Lower",
    days: [
      ["Верх", [2, 4, 7, 11]],
      ["Низ", [1, 9, 10, 18]],
    ],
  },
];

export const presets = templates.map((template) => ({
  name: template.name,
  days: template.days.map(([name, exercises]) => ({
    name,
    exercises: exercises.map(id),
  })),
}));
