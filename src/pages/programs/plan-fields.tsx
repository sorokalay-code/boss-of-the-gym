import { Group, NumberInput, Select, TextInput } from "@mantine/core";
import { useState } from "react";
import type { Exercise } from "@/entities/exercise";
import { loadLabels } from "@/entities/exercise";
import type { ExercisePlan } from "@/entities/training-program";
import { kgText, parseKg } from "@/shared";

export function PlanFields({
  plan,
  exercise,
  onChange,
}: {
  plan: ExercisePlan;
  exercise: Exercise;
  onChange: (plan: ExercisePlan) => void;
}) {
  const [weight, setWeight] = useState(kgText(plan.weightGrams));
  const [step, setStep] = useState(
    plan.progression.strategyId === "double"
      ? kgText(plan.progression.incrementGrams)
      : "2,5",
  );
  const counts = [
    ["workSets", "Рабочие подходы", 1, 30],
    ["warmupSets", "Разминка", 0, 20],
    ["minReps", "Повторы от", 1, 999],
    ["maxReps", "Повторы до", 1, 999],
    ["restSeconds", "Отдых, с", 0, 1800],
  ] as const;
  return (
    <Group align="end" gap="sm">
      {counts.map(([key, label, min, max]) => (
        <NumberInput
          key={key}
          label={label}
          w={122}
          min={min}
          max={max}
          value={plan[key] < 0 ? "" : plan[key]}
          onChange={(value) =>
            onChange({ ...plan, [key]: typeof value === "number" ? value : -1 })
          }
        />
      ))}
      {exercise.loadKind !== "bodyweight" && (
        <>
          <TextInput
            label={`${loadLabels[exercise.loadKind]}, кг`}
            value={weight}
            inputMode="decimal"
            w={168}
            onChange={(event) => {
              const value = event.currentTarget.value;
              setWeight(value);
              onChange({ ...plan, weightGrams: parseKg(value) ?? -1 });
            }}
          />
          <Select
            label="Прогрессия"
            w={195}
            allowDeselect={false}
            value={plan.progression.strategyId}
            data={[
              { value: "double", label: "Двойная прогрессия" },
              { value: "manual", label: "Ручная" },
            ]}
            onChange={(value) =>
              onChange({
                ...plan,
                progression:
                  value === "double"
                    ? {
                        strategyId: "double",
                        strategyVersion: 1,
                        configVersion: 1,
                        incrementGrams: parseKg(step) ?? -1,
                      }
                    : {
                        strategyId: "manual",
                        strategyVersion: 1,
                        configVersion: 1,
                      },
              })
            }
          />
          {plan.progression.strategyId === "double" && (
            <TextInput
              label="Шаг, кг"
              w={112}
              inputMode="decimal"
              value={step}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setStep(value);
                onChange({
                  ...plan,
                  progression: {
                    strategyId: "double",
                    strategyVersion: 1,
                    configVersion: 1,
                    incrementGrams: parseKg(value) ?? -1,
                  },
                });
              }}
            />
          )}
        </>
      )}
    </Group>
  );
}
