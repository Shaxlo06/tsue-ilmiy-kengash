import { expect, test } from "@playwright/test";
import { credential, login, logout } from "./helpers";

test.describe.configure({ mode: "serial" });

test("autentifikatsiyasiz foydalanuvchi /login ga yo‘naltiriladi", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Tizimga kirish" })).toBeVisible();
});

test("noto‘g‘ri parol umumiy xato xabarini ko‘rsatadi", async ({ page }) => {
  await page.goto("/login"); // demo seed shu yerda yaratiladi
  await login(page, "superadmin", "Wrong-Password-123!");
  await expect(page.getByRole("alert").filter({ hasText: "Login yoki parol" })).toHaveText("Login yoki parol noto‘g‘ri");
  await login(page, "mavjud.emas", "Wrong-Password-123!");
  await expect(page.getByRole("alert").filter({ hasText: "Login yoki parol" })).toHaveText("Login yoki parol noto‘g‘ri");
});

test("Super Admin: dashboard KPI’lari va filtrlangan o‘tish", async ({ page }) => {
  await login(page, "superadmin");
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Barcha ilmiy kengashlar monitoringi" })).toBeVisible();
  const kpis = page.getByRole("region", { name: "Asosiy ko‘rsatkichlar" }).getByRole("link");
  await expect(kpis).toHaveCount(11);
  await expect(kpis.first()).toContainText("5");
  await page.getByRole("link", { name: /PhD talabgorlari/ }).click();
  await expect(page).toHaveURL(/\/applicants\?degree=PHD/);
  await expect(page.getByRole("cell", { name: "DSc", exact: true })).toHaveCount(0);
});

test("Super Admin: kengash yaratish, ixtisoslik biriktirish, arxivlash", async ({ page }) => {
  await login(page, "superadmin");
  await page.getByRole("link", { name: "Ilmiy kengashlar" }).first().click();
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(6);
  await page.getByRole("link", { name: "Yangi kengash" }).click();
  await page.getByLabel("Kengash shifri").fill("PhD.03/2026.E2E.01");
  await page.getByLabel("Kengash nomi").fill("E2E bir martalik kengash");
  await page.getByLabel("Bir martalik kengash").check();
  await page.getByRole("button", { name: "Saqlash" }).click();
  await expect(page.getByRole("heading", { name: "E2E bir martalik kengash" })).toBeVisible();

  await page.getByLabel("Qo‘shiladigan ixtisoslik").selectOption({ label: "08.00.16 — Raqamli iqtisodiyot va xalqaro raqamli integratsiya" });
  await page.getByRole("button", { name: "Qo‘shish" }).click();
  await page.getByRole("button", { name: "O‘zgarishlarni saqlash" }).click();
  await expect(page.getByText("Ixtisosliklar saqlandi")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("cell", { name: "08.00.16" })).toBeVisible();

  await page.getByRole("button", { name: "Arxivlash" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Arxivlash" }).click();
  await expect(page.getByText("Arxivlangan").first()).toBeVisible();

  // takroriy shifr rad etiladi
  await page.goto("/councils/new");
  await page.getByLabel("Kengash shifri").fill("DSc.03/2025.27.12.I.23.01");
  await page.getByRole("button", { name: "Saqlash" }).click();
  await expect(page.getByText(/allaqachon mavjud/)).toBeVisible();
});

test("Hisob yaratish → vaqtinchalik parol → majburiy parol almashtirish", async ({ page }) => {
  await login(page, "superadmin");
  await page.goto("/users");
  await page.getByRole("button", { name: "Yangi foydalanuvchi" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("Asosiy rol").selectOption("COUNCIL_MEMBER");
  await dlg.getByRole("button", { name: "Taklif" }).click();
  await expect(dlg.getByLabel("Login")).toHaveValue(/^azo\.2301\.\d{3}$/);
  const username = await dlg.getByLabel("Login").inputValue();
  await dlg.getByLabel("F.I.Sh.").fill("E2E Test A’zo");
  await dlg.getByRole("button", { name: "Hisob yaratish" }).click();
  const pw = (await dlg.getByTestId("temp-password").textContent())!.trim();
  expect(pw.length).toBeGreaterThanOrEqual(16);
  await dlg.getByRole("button", { name: "Tushunarli, yopish" }).click();
  await expect(page.getByRole("heading", { name: "E2E Test A’zo" })).toBeVisible();
  await logout(page);

  await login(page, username, pw);
  await expect(page).toHaveURL(/\/change-password$/);
  await page.goto("/dashboard"); // majburiy o'zgartirishni chetlab bo'lmaydi
  await expect(page).toHaveURL(/\/change-password$/);
  await page.getByLabel("Joriy (vaqtinchalik) parol").fill(pw);
  await page.getByLabel("Yangi parol", { exact: true }).fill("weak");
  await page.getByLabel("Yangi parolni takrorlang").fill("weak");
  await page.getByRole("button", { name: "Parolni saqlash" }).click();
  await expect(page.getByText(/kamida 12 belgi/i).first()).toBeVisible();
  await page.getByLabel("Joriy (vaqtinchalik) parol").fill(pw);
  await page.getByLabel("Yangi parol", { exact: true }).fill("E2e-Strong-Password-2026");
  await page.getByLabel("Yangi parolni takrorlang").fill("E2e-Strong-Password-2026");
  await page.getByRole("button", { name: "Parolni saqlash" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Ilmiy kengash a’zosi").first()).toBeVisible();
});

test("Ilmiy kotib: faqat o‘z kengashi; boshqa kengash va admin sahifalari yopiq", async ({ page }) => {
  await login(page, "kotib.2303");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/councils");
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Yangi kengash" })).toHaveCount(0);
  const ownHref = await page.getByRole("table").getByRole("link").first().getAttribute("href");

  await logout(page);
  await login(page, "superadmin");
  await page.goto("/councils");
  const otherHref = await page.getByRole("table").getByRole("link", { name: "Ilmiy kengash №1" }).getAttribute("href");
  expect(otherHref).not.toBe(ownHref);
  await logout(page);

  await login(page, "kotib.2303");
  await page.goto(otherHref!);
  await expect(page).toHaveURL(/\/forbidden$/);
  await page.goto("/users");
  await expect(page).toHaveURL(/\/forbidden$/);
  await page.goto(`${ownHref}/edit`);
  await expect(page).toHaveURL(/\/forbidden$/);
  const menu = page.getByRole("navigation", { name: "Asosiy menyu" });
  await expect(menu.getByRole("link", { name: "Talabgorlar" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Foydalanuvchilar" })).toHaveCount(0);
});

test("Role Switcher: bir foydalanuvchi — bir nechta kengashda turli rollar", async ({ page }) => {
  await login(page, "azo.2303.001");
  await page.getByRole("button", { name: /Ilmiy kengash a’zosi/ }).click();
  const items = page.getByRole("menuitemradio");
  await expect(items).toHaveCount(3);
  await page.getByRole("menuitemradio", { name: /Ilmiy seminar a’zosi/ }).click();
  await expect(page.getByText("Ilmiy seminar a’zosi").first()).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Asosiy menyu" }).getByText("Seminar jadvali")).toBeVisible();
});

test("Talabgor: o‘z jarayoni timeline’ini ko‘radi, monitoringga kira olmaydi", async ({ page }) => {
  await login(page, "phd.2026.0001", credential("phd.2026.0001"));
  await expect(page.getByText("Dissertatsiya jarayoni")).toBeVisible();
  await page.goto("/applicants");
  await expect(page).toHaveURL(/\/forbidden$/);
});
