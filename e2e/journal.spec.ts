import { expect, test } from "@playwright/test";

test("восстанавливает офлайн-тренировку и открывает ранее не посещённый маршрут", async ({
  context,
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Главная" })).toBeVisible();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  await page.getByRole("link", { name: "Создать программу" }).click();
  await page.getByRole("button", { name: "Создать программу" }).click();
  await page.getByLabel("Название программы").fill("Пробный цикл");
  await page.getByRole("button", { name: "Создать своё упражнение" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Название упражнения").fill("Мой тестовый жим");
  await dialog.getByLabel("Основные мышцы").click();
  await page.getByRole("option", { name: "Грудь", exact: true }).click();
  await dialog.getByRole("heading", { name: "Новое упражнение" }).click();
  await dialog.getByRole("button", { name: "Сохранить упражнение" }).click();
  await expect(
    page.getByRole("heading", { name: "Мой тестовый жим" }),
  ).toBeVisible();
  await page.getByLabel("Внешний вес, кг").fill("10,5");
  await page.getByLabel("Рабочие подходы").fill("1");
  await page.getByRole("button", { name: "Сохранить программу" }).click();
  await expect(
    page.getByRole("heading", { name: "Пробный цикл" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Главная", exact: true }).last().click();

  await context.setOffline(true);
  await page.getByRole("button", { name: "Начать тренировку" }).click();
  await page.getByLabel("Повторы", { exact: true }).fill("8");
  await page.getByRole("button", { name: "Подтвердить подход" }).click();
  await expect(page.getByText("Записан", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText("10,5 кг × 8 повт.")).toBeVisible();
  await page.getByRole("button", { name: "Завершить тренировку" }).click();
  await page.getByRole("button", { name: "Да, завершить" }).click();
  await expect(page.getByText("Следующий вес · 13 кг")).toBeVisible();

  await page
    .getByRole("link", { name: "Аналитика", exact: true })
    .last()
    .click();
  await expect(page.getByRole("heading", { name: "Аналитика" })).toBeVisible();
  await expect(page.getByText("Рекорд за период · 10,5 кг")).toBeVisible();
  await page
    .getByRole("link", { name: "Настройки", exact: true })
    .last()
    .click();
  await page.getByText("Светлая", { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-mantine-color-scheme",
    "light",
  );
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Экспортировать JSON" }).click();
  expect((await download).suggestedFilename()).toMatch(
    /^boss-of-the-gym-.*\.json$/,
  );
});
