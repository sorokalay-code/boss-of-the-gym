import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, devices } from "@playwright/test";
import { build, preview } from "vite";

process.env.BOSS_GYM_BASE = "/boss-of-the-gym/";

const port = Number(process.env.BOSS_GYM_E2E_PORT ?? "4178");
const outDir = `dist-e2e/${port}`;
const initialUrl = `http://127.0.0.1:${port}/boss-of-the-gym/`;
const watchdog = setTimeout(() => {
  console.error("Сквозная проверка превысила 120 секунд.");
  process.exit(1);
}, 120_000);

let server;
let browser;

try {
  await build({ build: { outDir } });
  server = await preview({
    build: { outDir },
    preview: { host: "127.0.0.1", port, strictPort: true },
  });
  browser = await chromium.launch();
  await checkUpdate();
  await checkJournal();
} finally {
  try {
    await browser?.close();
    if (server) {
      server.httpServer.closeAllConnections();
      await new Promise((done) => server.httpServer.close(done));
    }
  } finally {
    clearTimeout(watchdog);
  }
}

async function openJournal(context) {
  context.setDefaultTimeout(7500);
  const page = await context.newPage();
  await page.goto(initialUrl);
  await page.getByRole("heading", { name: "Главная" }).waitFor();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  return page;
}

async function checkUpdate() {
  const context = await browser.newContext(devices["Pixel 7"]);
  const page = await openJournal(context);
  await page.getByRole("button", { name: "Свободная тренировка" }).click();
  await page.getByText("В процессе", { exact: true }).waitFor();
  const other = await context.newPage();
  await other.setViewportSize({ width: 1280, height: 900 });
  await other.goto(page.url());
  await other.getByText("В процессе", { exact: true }).waitFor();

  await page.getByRole("button", { name: "Указать массу тела" }).click();
  await page.getByLabel("Масса тела, кг").fill("79,1");
  await page.getByRole("button", { name: "Сохранить массу тела" }).click();
  await other.getByText("Масса тела · 79,1 кг", { exact: true }).waitFor();

  const workerFile = resolve(outDir, "sw.js");
  const initial = await readFile(workerFile);
  try {
    await writeFile(
      workerFile,
      Buffer.concat([initial, Buffer.from("\n// Новая тестовая ревизия\n")]),
    );
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      void registration?.update().catch(() => undefined);
    });
    await page.waitForFunction(async () =>
      Boolean((await navigator.serviceWorker.getRegistration())?.waiting),
    );
    await page.getByText("Доступно обновление", { exact: true }).waitFor();
    await page.getByText("В процессе", { exact: true }).waitFor();
    await other.getByText("В процессе", { exact: true }).waitFor();
    console.log(
      "Обновление PWA ожидает, активная тренировка открыта в двух вкладках.",
    );
  } finally {
    await writeFile(workerFile, initial);
    await context.close();
  }
}

async function checkJournal() {
  const context = await browser.newContext(devices["Pixel 7"]);
  const page = await openJournal(context);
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
  await page.getByRole("heading", { name: "Мой тестовый жим" }).waitFor();
  await page.getByLabel("Внешний вес, кг").fill("10,5");
  await page.getByLabel("Рабочие подходы").fill("1");
  await page.getByRole("button", { name: "Сохранить программу" }).click();
  await page.getByRole("heading", { name: "Пробный цикл" }).waitFor();
  await page.getByRole("link", { name: "Главная", exact: true }).last().click();
  console.log("Пользовательское упражнение добавлено в программу.");

  await context.setOffline(true);
  await page.getByRole("button", { name: "Начать тренировку" }).click();
  await page.getByRole("button", { name: "Указать массу тела" }).click();
  await page.getByLabel("Масса тела, кг").fill("78,4");
  await page.getByRole("button", { name: "Сохранить массу тела" }).click();
  await page.getByText("Масса тела · 78,4 кг", { exact: true }).waitFor();
  await page.getByLabel("Повторы", { exact: true }).fill("8");
  await page.getByRole("button", { name: "Подтвердить подход" }).click();
  await page.getByText("Записан", { exact: true }).waitFor();
  await page.reload();
  await page.getByText("10,5 кг × 8 повт.").waitFor();
  await page.getByText("Масса тела · 78,4 кг", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Завершить тренировку" }).click();
  await page.getByRole("button", { name: "Да, завершить" }).click();
  await page.getByText("Следующий вес · 13 кг").waitFor();
  await page
    .getByRole("link", { name: "Тренировки", exact: true })
    .last()
    .click();
  await page.getByText("Масса тела · 78,4 кг", { exact: true }).waitFor();
  console.log("Подход сохранён без сети и восстановился после перезагрузки.");

  await page
    .getByRole("link", { name: "Аналитика", exact: true })
    .last()
    .click();
  await page.getByRole("heading", { name: "Аналитика" }).waitFor();
  await page.getByText("Рекорд за период · 10,5 кг").waitFor();
  await page
    .getByRole("link", { name: "Настройки", exact: true })
    .last()
    .click();
  await page.getByText("Светлая", { exact: true }).click();
  await page.waitForFunction(
    () => document.documentElement.dataset.mantineColorScheme === "light",
  );
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Экспортировать JSON" }).click(),
  ]);
  assert.match(download.suggestedFilename(), /^boss-of-the-gym-.*\.json$/);
  console.log("Аналитика, смена темы и экспорт работают без сети.");
  await context.close();
}
