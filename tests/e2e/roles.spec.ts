import { expect, test, type Page } from "@playwright/test";

const accounts = {
  judge: { username: "judge", password: "Judge!123" },
  judge2: { username: "judge2", password: "Judge2!123" },
  secretary: { username: "secretary", password: "Secretary!123" },
  secretary2: { username: "secretary2", password: "Secretary2!123" },
  administrator: { username: "administrator", password: "Admin!123" },
};

async function login(page: Page, username: string, password: string) {
  await page.goto("/");
  await page.getByLabel("نام کاربری").fill(username);
  await page.getByLabel("رمز عبور").fill(password);
  await page.getByRole("button", { name: "ورود امن" }).click();
  await expect(page.getByText("نقش فعلی")).toBeVisible();
}

async function logout(page: Page) {
  await page.getByRole("button", { name: "خروج", exact: true }).click();
  await expect(page.getByRole("heading", { name: "ورود به سامانه" })).toBeVisible();
}

test("seeded test accounts can login and logout", async ({ page }) => {
  for (const account of Object.values(accounts)) {
    await login(page, account.username, account.password);
    await logout(page);
  }
});

test("judge sees only judge routes and can open and save a seeded scoring form", async ({ page }) => {
  await login(page, accounts.judge.username, accounts.judge.password);
  await expect(page.getByText("داور", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "مسابقات" })).not.toBeVisible();

  await page.getByLabel("مسابقه").selectOption({ label: "مسابقه آزمایشی گیمنور — تهران - مجموعه ورزشی قیانوری" });
  await page.getByLabel("تیم").selectOption({ index: 1 });
  await page.getByRole("button", { name: "باز کردن فرم" }).click();

  await expect(page.getByText("فهرست معیارها از پیکربندی مسابقه بارگذاری نشده است")).toBeVisible();
  await page.getByRole("button", { name: "ذخیره پیش‌نویس" }).click();
  await expect(page.getByText("پیش‌نویس توسط سرور تأیید شد")).toBeVisible();
  await logout(page);
});

test("secretaries see progress and results routes and can load seeded progress", async ({ page }) => {
  await login(page, accounts.secretary.username, accounts.secretary.password);
  await expect(page.getByRole("button", { name: "پیشرفت داوری" })).toBeVisible();
  await expect(page.getByRole("button", { name: "نتایج ثبت‌شده" })).toBeVisible();

  await page.getByLabel("مسابقه").selectOption({ label: "مسابقه آزمایشی گیمنور — تهران - مجموعه ورزشی قیانوری" });
  await page.getByRole("button", { name: "نمایش وضعیت" }).click();
  await expect(page.getByRole("table", { name: "وضعیت داوری" })).toBeVisible();

  await page.getByRole("button", { name: "نتایج ثبت‌شده" }).click();
  await expect(page.getByRole("heading", { name: "نتایج ثبت‌شده" })).toBeVisible();
  await logout(page);
});

test("administrator can view competitions, create a team, and assign a seeded judge", async ({ page }) => {
  await login(page, accounts.administrator.username, accounts.administrator.password);

  await expect(page.getByRole("heading", { name: "مسابقات", exact: true })).toBeVisible();
  await expect(page.getByText("مسابقه آزمایشی گیمنور")).toBeVisible();

  await page.getByRole("button", { name: "تیم‌ها", exact: true }).click();
  await page.getByLabel("مسابقه").selectOption({ label: "مسابقه آزمایشی گیمنور — تهران - مجموعه ورزشی قیانوری" });
  await page.getByLabel("نام تیم").fill(`تیم E2E ${Date.now()}`);
  await page.getByLabel("شماره تیم").fill("9");
  await page.getByLabel("نام مربی").fill("مربی E2E");
  await page.getByLabel("تم اجرا").fill("آزمایشی");
  await page.getByLabel("ترتیب رسمی اجرا").fill("3");
  await page.getByRole("button", { name: "افزودن تیم" }).click();
  await expect(page.getByText("تیم افزوده شد")).toBeVisible();

  await page.getByRole("button", { name: "داورها", exact: true }).click();
  await page.getByLabel("مسابقه").selectOption({ label: "مسابقه آزمایشی گیمنور — تهران - مجموعه ورزشی قیانوری" });
  await page.getByLabel("داور").selectOption({ index: 1 });
  await page.getByRole("button", { name: "ثبت انتساب" }).click();
  await expect(page.getByText("داور به مسابقه منتسب شد")).toBeVisible();

  await page.getByRole("button", { name: "اصلاح امتیاز" }).click();
  await expect(page.getByRole("heading", { name: "اصلاح نهایی‌شده" })).toBeVisible();
  await expect(page.getByLabel("مسابقه")).toBeVisible();
  await expect(page.getByLabel("ارسال نهایی")).toBeVisible();
  await expect(page.getByLabel("معیار")).toBeVisible();
  await logout(page);
});
