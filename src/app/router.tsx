import { Alert, Anchor, Center, Loader } from "@mantine/core";
import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Link,
} from "@tanstack/react-router";
import { HomePage } from "@/pages/home";
import { Layout } from "./layout";

const rootRoute = createRootRoute({
  component: Layout,
  notFoundComponent: () => (
    <Alert title="Страница не найдена">
      <Anchor component={Link} to="/">
        Вернуться на главную
      </Anchor>
    </Alert>
  ),
  errorComponent: () => (
    <Alert color="red" title="Не удалось открыть страницу">
      Перезагрузите приложение и повторите действие.
    </Alert>
  ),
});

const home = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: HomePage,
});
const programs = createRoute({
  getParentRoute: () => rootRoute,
  path: "/programs",
  component: lazyRouteComponent(
    () => import("@/pages/programs"),
    "ProgramsPage",
  ),
});
const history = createRoute({
  getParentRoute: () => rootRoute,
  path: "/workouts",
  component: lazyRouteComponent(
    () => import("@/pages/workouts"),
    "HistoryPage",
  ),
});
const Session = lazyRouteComponent(
  () => import("@/pages/workouts"),
  "SessionPage",
);
const workout = createRoute({
  getParentRoute: () => rootRoute,
  path: "/workouts/$id",
  component: function WorkoutRoute() {
    return <Session id={workout.useParams().id} />;
  },
});
const exercises = createRoute({
  getParentRoute: () => rootRoute,
  path: "/exercises",
  component: lazyRouteComponent(
    () => import("@/pages/exercises"),
    "ExercisesPage",
  ),
});
const analytics = createRoute({
  getParentRoute: () => rootRoute,
  path: "/analytics",
  component: lazyRouteComponent(
    () => import("@/pages/analytics"),
    "AnalyticsPage",
  ),
});
const settings = createRoute({
  getParentRoute: () => rootRoute,
  path: "/settings",
  component: lazyRouteComponent(
    () => import("@/pages/settings"),
    "SettingsPage",
  ),
});

export const router = createRouter({
  routeTree: rootRoute.addChildren([
    home,
    programs,
    history,
    workout,
    exercises,
    analytics,
    settings,
  ]),
  history: createHashHistory(),
  defaultPendingComponent: () => (
    <Center mih={180}>
      <Loader aria-label="Открываем страницу" />
    </Center>
  ),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
