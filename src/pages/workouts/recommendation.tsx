import { Alert, Button, Stack, Text } from "@mantine/core";
import type { ExerciseSession, Workout } from "@/entities/workout";
import {
  describeError,
  getRecommendation,
  useJournal,
} from "@/features/training-journal";
import { kgText, useAction } from "@/shared";

const reasons = {
  manual: "Нагрузка меняется вручную.",
  incomplete: "Выполнены не все плановые рабочие подходы.",
  substituted: "Упражнение заменено или в плане отсутствует.",
  "different-weight":
    "Рабочие подходы выполнены с весом, отличающимся от плана.",
  limit: "Следующий вес выходит за допустимый диапазон.",
};

export function RecommendationView({
  session,
  exercise,
}: {
  session: Workout;
  exercise: ExerciseSession;
}) {
  const { journal } = useJournal();
  const action = useAction(describeError);
  const advice = getRecommendation(session, exercise);
  return (
    <Stack gap="xs">
      {action.error && <Alert color="red">{action.error}</Alert>}
      {advice.kind === "unavailable" ? (
        <Text size="sm" c="dimmed">
          {reasons[advice.reason]}
        </Text>
      ) : (
        <Text fw={650}>
          {advice.kind === "increase" ? "Следующий вес" : "Сохранить вес"} ·{" "}
          {kgText(advice.weightGrams)} кг
        </Text>
      )}
      {exercise.accepted && (
        <Text size="sm">
          Ранее применено {kgText(exercise.accepted.weightGrams)} кг.
          {(advice.kind !== "increase" ||
            advice.weightGrams !== exercise.accepted.weightGrams) &&
            " После исправления результат расчёта изменился."}
        </Text>
      )}
      {!exercise.accepted && advice.kind === "increase" && (
        <Button
          variant="light"
          w="fit-content"
          loading={action.busy}
          onClick={() =>
            void action.run(() =>
              journal.session.accept(session.id, session.revision, exercise.id),
            )
          }
        >
          Применить к программе
        </Button>
      )}
    </Stack>
  );
}
