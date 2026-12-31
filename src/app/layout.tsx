import {
  Alert,
  Anchor,
  AppShell,
  Box,
  Button,
  Container,
  Group,
  NavLink,
  Stack,
  Text,
  useMantineColorScheme,
} from "@mantine/core";
import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { useJournalData } from "@/features/training-journal";
import classes from "./layout.module.css";

const links = [
  { to: "/", label: "Главная" },
  { to: "/workouts", label: "Тренировки" },
  { to: "/programs", label: "Программы" },
  { to: "/analytics", label: "Аналитика" },
  { to: "/settings", label: "Настройки" },
] as const;

export function Layout() {
  const activeId = useJournalData(
    (data) => data.workouts.find((item) => item.status === "active")?.id,
  );
  const theme = useJournalData((data) => data.settings.theme);
  const { setColorScheme } = useMantineColorScheme();
  const path = useRouterState({ select: (state) => state.location.pathname });
  const [online, setOnline] = useState(navigator.onLine);
  const [controlled, setControlled] = useState(
    Boolean(navigator.serviceWorker?.controller),
  );
  const {
    offlineReady: [ready],
    needRefresh: [update],
  } = useRegisterSW();

  useEffect(() => setColorScheme(theme), [theme, setColorScheme]);
  useEffect(() => {
    const network = () => setOnline(navigator.onLine);
    const controller = () =>
      setControlled(Boolean(navigator.serviceWorker.controller));
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    navigator.serviceWorker?.addEventListener("controllerchange", controller);
    return () => {
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
      navigator.serviceWorker?.removeEventListener(
        "controllerchange",
        controller,
      );
    };
  }, []);

  function selected(to: string) {
    return path === to || (to !== "/" && path.startsWith(`${to}/`));
  }

  return (
    <AppShell
      header={{ height: 62 }}
      navbar={{ width: 218, breakpoint: "sm", collapsed: { mobile: true } }}
    >
      <AppShell.Header>
        <Group justify="space-between" h="100%" px="md" wrap="nowrap">
          <Anchor component={Link} to="/" fw={800} className={classes.brand}>
            Boss of the Gym
          </Anchor>
          <Group gap="xs" wrap="nowrap">
            {activeId && (
              <Button
                renderRoot={(props) => (
                  <Link
                    {...props}
                    to="/workouts/$id"
                    params={{ id: activeId }}
                  />
                )}
                size="compact-sm"
                variant="light"
              >
                К тренировке
              </Button>
            )}
            <Text size="xs" c="dimmed" role="status">
              {!online
                ? "Без сети"
                : ready || controlled
                  ? "Доступно офлайн"
                  : "В сети"}
            </Text>
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="sm" component="nav" aria-label="Основная навигация">
        {links.map(({ to, label }) => (
          <NavLink
            key={to}
            component={Link}
            to={to}
            label={label}
            active={selected(to)}
            aria-current={selected(to) ? "page" : undefined}
          />
        ))}
      </AppShell.Navbar>
      <AppShell.Main>
        <Container size="lg" className={classes.content}>
          <Stack gap="lg">
            {update && (
              <Alert title="Доступно обновление">
                После окончания записи закройте все окна приложения. При
                следующем открытии загрузится новая версия.
              </Alert>
            )}
            <Outlet />
          </Stack>
        </Container>
      </AppShell.Main>
      <Box
        component="nav"
        aria-label="Мобильная навигация"
        className={classes.mobileNav}
        hiddenFrom="sm"
      >
        {links.map(({ to, label }) => (
          <Anchor
            key={to}
            component={Link}
            to={to}
            className={classes.mobileLink}
            aria-current={selected(to) ? "page" : undefined}
          >
            {label}
          </Anchor>
        ))}
      </Box>
    </AppShell>
  );
}
