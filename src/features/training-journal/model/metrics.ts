import type { Workout } from "@/entities/workout";

export function newExerciseRecord(
  workouts: Workout[],
  session: Workout,
  exerciseId: string,
  bodyweight: boolean,
) {
  const { best } = exerciseMetrics([session], exerciseId, "", "", bodyweight);
  if (best === null) return null;
  const earlier = workouts.filter((item) => item.startedAt < session.startedAt);
  const previous = exerciseMetrics(
    earlier,
    exerciseId,
    "",
    "",
    bodyweight,
  ).best;
  return previous === null || best > previous ? best : null;
}

export function exerciseMetrics(
  workouts: Workout[],
  exerciseId: string,
  from: string,
  to: string,
  bodyweight: boolean,
) {
  const points = workouts
    .flatMap((session) => {
      const time = Date.parse(session.startedAt);
      if (
        session.status !== "completed" ||
        (from && time < Date.parse(`${from}T00:00:00`)) ||
        (to && time > Date.parse(`${to}T23:59:59.999`))
      )
        return [];
      const sets = session.exercises.flatMap((exercise) =>
        !exercise.skipped && exercise.exerciseId === exerciseId
          ? exercise.sets.filter(
              (set) =>
                set.status === "done" &&
                set.type !== "warmup" &&
                set.result !== null,
            )
          : [],
      );
      const values = sets.flatMap((set) => {
        if (!set.result) return [];
        if (bodyweight)
          return set.result.weightGrams === null ? [set.result.reps] : [];
        return set.result.weightGrams === null
          ? []
          : [set.result.weightGrams / 1000];
      });
      return values.length
        ? [
            {
              id: session.id,
              date: session.startedAt,
              value: Math.max(...values),
              count: values.length,
            },
          ]
        : [];
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    points,
    best: points.length
      ? Math.max(...points.map((point) => point.value))
      : null,
    count: points.reduce((count, item) => count + item.count, 0),
  };
}
