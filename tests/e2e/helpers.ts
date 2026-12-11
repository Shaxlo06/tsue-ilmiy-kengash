import { expect, type Page } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

export function credential(username: string): string {
  const file = path.resolve(".demo-data-e2e", "credentials.txt");
  if (!existsSync(file)) throw new Error("credentials.txt hali yaratilmagan");
  const line = readFileSync(file, "utf8").split("\n").find((l) => l.split(/\s+/)[0] === username);
  if (!line) throw new Error(`${username} topilmadi`);
  return line.split(/\s+/)[1];
}

export async function login(page: Page, username: string, password = credential(username)) {
  await page.goto("/login");
  await page.getByLabel("Login").fill(username);
  await page.getByLabel("Parol", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Tizimga kirish" }).click();
  // Natijani kutish: yo'naltirish yoki xato xabari
  await Promise.race([
    page.waitForURL((u) => !u.pathname.endsWith("/login")),
    page.getByRole("alert").filter({ hasText: /\S/ }).first().waitFor(),
  ]);
}

export async function logout(page: Page) {
  await page.getByRole("button", { name: "Profil menyusi" }).click();
  await page.getByRole("menuitem", { name: "Chiqish" }).click();
  await expect(page).toHaveURL(/\/login$/);
}
