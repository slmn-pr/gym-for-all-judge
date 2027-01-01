# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: roles.spec.ts >> administrator can view competitions, create a team, and assign a seeded judge
- Location: tests\e2e\roles.spec.ts:60:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('تیم افزوده شد')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('تیم افزوده شد') with timeout 5000ms
  - waiting for getByText('تیم افزوده شد')

```

```yaml
- complementary:
  - strong: GYM for Life
  - text: داوری مسابقات
  - navigation "ناوبری اصلی":
    - button "مسابقات"
    - button "تیم‌ها"
    - button "داورها"
    - button "اصلاح امتیاز"
  - text: م
  - strong: مدیر آزمایشی
  - text: مدیر سامانه
  - button "خروج"
- main:
  - text: نقش فعلی
  - strong: مدیر سامانه
  - heading "تیم‌ها و ترتیب اجرا" [level=1]
  - paragraph: تنظیمات معتبر مسابقه و تغییرات حساس ثبت و ممیزی می‌شوند.
  - alert: Cannot read properties of null (reading 'reset')
  - heading "افزودن تیم" [level=2]
  - text: مسابقه
  - combobox "مسابقه" [required]:
    - option "انتخاب کنید"
    - option "مسابقه تستی 1 — باشگاه قیانوری" [selected]
    - option "مسابقه تستی 1 — باشگاه قیانوری"
    - option "مسابقه 30 دی ماه — قیانوری"
    - option "مسابقه آزمایشی گیمنور — تهران - مجموعه ورزشی قیانوری"
    - option "مسابقه تستی — قیانوری"
  - text: نام تیم
  - textbox "نام تیم" [required]: تیم E2E 1798813850160
  - text: شماره تیم
  - textbox "شماره تیم" [required]: "9"
  - text: نام مربی
  - textbox "نام مربی" [required]: مربی E2E
  - text: تم اجرا
  - textbox "تم اجرا" [required]: آزمایشی
  - text: ترتیب رسمی اجرا
  - spinbutton "ترتیب رسمی اجرا" [required]: "3"
  - button "افزودن تیم"
```

# Test source

```ts
  1  | import { expect, test, type Page } from "@playwright/test";
  2  | 
  3  | const accounts = {
  4  |   judge: { username: "judge", password: "Judge!123" },
  5  |   judge2: { username: "judge2", password: "Judge2!123" },
  6  |   secretary: { username: "secretary", password: "Secretary!123" },
  7  |   secretary2: { username: "secretary2", password: "Secretary2!123" },
  8  |   administrator: { username: "administrator", password: "Admin!123" },
  9  | };
  10 | 
  11 | async function login(page: Page, username: string, password: string) {
  12 |   await page.goto("/");
  13 |   await page.getByLabel("نام کاربری").fill(username);
  14 |   await page.getByLabel("رمز عبور").fill(password);
  15 |   await page.getByRole("button", { name: "ورود امن" }).click();
  16 |   await expect(page.getByText("نقش فعلی")).toBeVisible();
  17 | }
  18 | 
  19 | async function logout(page: Page) {
  20 |   await page.getByRole("button", { name: "خروج", exact: true }).click();
  21 |   await expect(page.getByRole("heading", { name: "ورود به سامانه" })).toBeVisible();
  22 | }
  23 | 
  24 | test("seeded test accounts can login and logout", async ({ page }) => {
  25 |   for (const account of Object.values(accounts)) {
  26 |     await login(page, account.username, account.password);
  27 |     await logout(page);
  28 |   }
  29 | });
  30 | 
  31 | test("judge sees only judge routes and can open and save a seeded scoring form", async ({ page }) => {
  32 |   await login(page, accounts.judge.username, accounts.judge.password);
  33 |   await expect(page.getByText("داور", { exact: true }).first()).toBeVisible();
  34 |   await expect(page.getByRole("button", { name: "مسابقات" })).not.toBeVisible();
  35 | 
  36 |   await page.getByLabel("مسابقه").selectOption({ index: 1 });
  37 |   await page.getByLabel("تیم").selectOption({ index: 1 });
  38 |   await page.getByRole("button", { name: "باز کردن فرم" }).click();
  39 | 
  40 |   await expect(page.getByText("فهرست معیارها از پیکربندی مسابقه بارگذاری نشده است")).toBeVisible();
  41 |   await page.getByRole("button", { name: "ذخیره پیش‌نویس" }).click();
  42 |   await expect(page.getByText("پیش‌نویس توسط سرور تأیید شد")).toBeVisible();
  43 |   await logout(page);
  44 | });
  45 | 
  46 | test("secretaries see progress and results routes and can load seeded progress", async ({ page }) => {
  47 |   await login(page, accounts.secretary.username, accounts.secretary.password);
  48 |   await expect(page.getByRole("button", { name: "پیشرفت داوری" })).toBeVisible();
  49 |   await expect(page.getByRole("button", { name: "نتایج ثبت‌شده" })).toBeVisible();
  50 | 
  51 |   await page.getByLabel("مسابقه").selectOption({ index: 1 });
  52 |   await page.getByRole("button", { name: "نمایش وضعیت" }).click();
  53 |   await expect(page.getByRole("table", { name: "وضعیت داوری" })).toBeVisible();
  54 | 
  55 |   await page.getByRole("button", { name: "نتایج ثبت‌شده" }).click();
  56 |   await expect(page.getByRole("heading", { name: "نتایج ثبت‌شده" })).toBeVisible();
  57 |   await logout(page);
  58 | });
  59 | 
  60 | test("administrator can view competitions, create a team, and assign a seeded judge", async ({ page }) => {
  61 |   await login(page, accounts.administrator.username, accounts.administrator.password);
  62 | 
  63 |   await expect(page.getByRole("heading", { name: "مسابقات", exact: true })).toBeVisible();
  64 |   await expect(page.getByText("مسابقه آزمایشی گیمنور")).toBeVisible();
  65 | 
  66 |   await page.getByRole("button", { name: "تیم‌ها", exact: true }).click();
  67 |   await page.getByLabel("مسابقه").selectOption({ index: 1 });
  68 |   await page.getByLabel("نام تیم").fill(`تیم E2E ${Date.now()}`);
  69 |   await page.getByLabel("شماره تیم").fill("9");
  70 |   await page.getByLabel("نام مربی").fill("مربی E2E");
  71 |   await page.getByLabel("تم اجرا").fill("آزمایشی");
  72 |   await page.getByLabel("ترتیب رسمی اجرا").fill("3");
  73 |   await page.getByRole("button", { name: "افزودن تیم" }).click();
> 74 |   await expect(page.getByText("تیم افزوده شد")).toBeVisible();
     |                                                 ^ Error: expect(locator).toBeVisible() failed
  75 | 
  76 |   await page.getByRole("button", { name: "داورها", exact: true }).click();
  77 |   await page.getByLabel("مسابقه").selectOption({ index: 1 });
  78 |   await page.getByLabel("داور").selectOption({ index: 1 });
  79 |   await page.getByRole("button", { name: "ثبت انتساب" }).click();
  80 |   await expect(page.getByText("داور به مسابقه منتسب شد")).toBeVisible();
  81 | 
  82 |   await page.getByRole("button", { name: "اصلاح امتیاز" }).click();
  83 |   await expect(page.getByRole("heading", { name: "اصلاح نهایی‌شده" })).toBeVisible();
  84 |   await expect(page.getByLabel("مسابقه")).toBeVisible();
  85 |   await expect(page.getByLabel("ارسال نهایی")).toBeVisible();
  86 |   await expect(page.getByLabel("معیار")).toBeVisible();
  87 |   await logout(page);
  88 | });
  89 | 
```