import { expect, test, type Page } from "@playwright/test";
import { login, logout } from "./helpers";

async function registerApplicant(page: Page, name: string) {
  await page.goto("/applicants/new");
  await page.getByLabel("F.I.Sh.").fill(name);
  await page.getByLabel("Ixtisoslik").selectOption({ index: 1 });
  await page.getByLabel("Dissertatsiya mavzusi").fill("Hududiy sanoat klasterlarining raqamli transformatsiyasi (E2E)");
  await page.getByLabel("Ilmiy rahbar (maslahatchi)").fill("Rahbar Sinov (E2E)");
  await page.getByRole("button", { name: "Ro‘yxatga olish" }).click();
  await expect(page).toHaveURL(/\/applicants\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

const approve = async (page: Page, code: string) => {
  const row = page.getByTestId(`req-${code}`);
  await row.getByRole("button", { name: "Tasdiqlash" }).click();
  await expect(row.getByText(/^Tasdiqlangan/)).toBeVisible();
};

test("Ilmiy kotib: ro‘yxatga olish → bandlar → o‘tish → kamchilik → istisno → ortga qaytarish", async ({ page }) => {
  await login(page, "kotib.2303");
  await registerApplicant(page, "Sinovov Kotibjon (E2E)");
  const url = page.url();

  const stageHeading = page.getByTestId("current-stage");
  await expect(stageHeading).toHaveText("Talabgorni ro‘yxatga olish");
  const next = page.getByRole("button", { name: "Keyingi bosqichga o‘tkazish" });
  await expect(next).toBeDisabled();

  await approve(page, "PERSONAL_DATA");
  await approve(page, "SUPERVISOR_ASSIGNED");
  await expect(next).toBeEnabled();
  await next.click();
  await expect(stageHeading).toHaveText("Dastlabki hujjatlarni topshirish");

  // Kamchilik: band qaytariladi -> bosqich "Qayta ishlash talab etiladi"
  await page.getByTestId("req-DIPLOMAS").getByRole("button", { name: "Qaytarish" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("Kamchilik (izoh)").fill("Diplom ilovasi yo‘q");
  await dlg.getByRole("button", { name: "Tasdiqlash" }).click();
  await expect(page.getByTestId("req-DIPLOMAS").getByText("Qaytarilgan: Diplom ilovasi yo‘q")).toBeVisible();
  await expect(page.getByText("Qayta ishlash talab etiladi").first()).toBeVisible();

  // Istisno: bandlar bajarilmagan, sabab bilan o'tkaziladi
  await page.getByRole("button", { name: "Istisno tartibida o‘tkazish" }).click();
  await dlg.getByLabel("Sabab").fill("Hujjatlar asl nusxada kengash majlisida taqdim etilgan");
  await dlg.getByRole("button", { name: "Tasdiqlash" }).click();
  await expect(stageHeading).toHaveText("Hujjatlarning dastlabki ekspertizasi");
  const history = page.getByTestId("transitions");
  await expect(history.getByText("Istisno")).toBeVisible();
  await expect(history.getByText("Sabab: Hujjatlar asl nusxada kengash majlisida taqdim etilgan")).toBeVisible();

  // Ortga qaytarish
  await page.getByRole("button", { name: "Ortga qaytarish" }).click();
  await dlg.getByLabel("Qaysi bosqichga").selectOption({ label: "2. Dastlabki hujjatlarni topshirish" });
  await dlg.getByLabel("Sabab").fill("Diplom ilovasi hali taqdim etilmagan");
  await dlg.getByRole("button", { name: "Tasdiqlash" }).click();
  await expect(stageHeading).toHaveText("Dastlabki hujjatlarni topshirish");
  // ro‘yxatga olish, o‘tish, kamchilik, istisno, qaytarish
  await expect(history.locator("li")).toHaveCount(5);
  await expect(page.getByRole("list", { name: "Workflow bosqichlari" }).getByText("Talabgorni ro‘yxatga olish")).toBeVisible();

  // Boshqa kengash kotibi bu talabgorni umuman ko'rmaydi (404)
  await logout(page);
  await login(page, "kotib.2301");
  await page.goto(url);
  await expect(page.getByText("Sahifa topilmadi yoki o‘chirilgan.")).toBeVisible();
  await page.goto("/applicants");
  await expect(page.getByRole("link", { name: "Sinovov Kotibjon (E2E)" })).toHaveCount(0);
});

test("Super Admin: talabgor + hisob yaratish; parol bir marta ko‘rsatiladi", async ({ page }) => {
  await login(page, "superadmin");
  await page.goto("/applicants/new");
  await page.locator("#council_id").selectOption({ index: 2 });
  await page.getByLabel("Ilmiy daraja").selectOption("DSC");
  await page.getByLabel("F.I.Sh.").fill("Hisobli Talabgor (E2E)");
  await page.getByLabel("Ixtisoslik").selectOption({ index: 1 });
  await page.getByLabel("Dissertatsiya mavzusi").fill("Makroiqtisodiy barqarorlik modellari (E2E)");
  await page.getByLabel("Talabgor uchun tizimga kirish hisobini yaratish").check();
  await page.getByRole("button", { name: "Ro‘yxatga olish" }).click();
  await expect(page.getByText("Vaqtinchalik parol faqat hozir ko‘rsatiladi")).toBeVisible();
  await expect(page.getByText(/^dsc\.\d{4}\.\d{4}$/)).toBeVisible();
  expect((await page.getByTestId("temp-password").textContent())!.length).toBeGreaterThanOrEqual(16);
  await page.getByRole("button", { name: "Tushunarli, yopish" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Hisobli Talabgor (E2E)" })).toBeVisible();
  await expect(page.getByText("Talabgorni ro‘yxatga olish").first()).toBeVisible();
});

test("Kengash a’zosi talabgor kartasini o‘zgartira olmaydi", async ({ page }) => {
  await login(page, "azo.2303.002");
  await page.goto("/applicants/new");
  await expect(page).toHaveURL(/\/forbidden$/);
});
