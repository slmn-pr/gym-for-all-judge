# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: roles.spec.ts >> judge sees only judge routes and can open and save a seeded scoring form
- Location: tests\e2e\roles.spec.ts:31:1

# Error details

```
Test timeout of 30000ms exceeded.
```

# Page snapshot

```yaml
- generic [ref=e3]:
  - complementary [ref=e4]:
    - generic [ref=e14]:
      - strong [ref=e15]: GYM for Life
      - generic [ref=e16]: داوری مسابقات
    - navigation "ناوبری اصلی" [ref=e17]:
      - button "تیم‌ها" [ref=e18] [cursor=pointer]
    - generic [ref=e25]:
      - generic [ref=e26]:
        - generic [ref=e27]: د
        - generic [ref=e28]:
          - strong [ref=e29]: داور آزمایشی
          - generic [ref=e30]: داور
      - button "خروج" [ref=e31] [cursor=pointer]
  - main [ref=e36]:
    - generic [ref=e38]:
      - generic [ref=e39]: نقش فعلی
      - strong [ref=e40]: داور
    - generic [ref=e41]:
      - generic [ref=e43]:
        - heading "امتیازدهی تیم" [level=1] [ref=e44]
        - paragraph [ref=e45]: فقط فرم‌های اختصاص‌یافته به حساب شما قابل دسترسی است.
      - generic [ref=e46]:
        - generic [ref=e47]:
          - generic [ref=e48]:
            - generic [ref=e49]: مسابقه
            - combobox "مسابقه" [required] [ref=e50]:
              - option "انتخاب کنید"
              - option "مسابقه تستی 1 — باشگاه قیانوری" [selected]
              - option "مسابقه تستی 1 — باشگاه قیانوری"
              - option "مسابقه 30 دی ماه — قیانوری"
              - option "مسابقه آزمایشی گیمنور — تهران - مجموعه ورزشی قیانوری"
              - option "مسابقه تستی — قیانوری"
          - generic [ref=e51]:
            - generic [ref=e52]: تیم
            - combobox "تیم Forbidden" [disabled] [required] [ref=e53]:
              - option "دریافت ناموفق" [selected]
            - alert [ref=e54]: Forbidden
          - button "باز کردن فرم" [ref=e55] [cursor=pointer]
        - generic [ref=e56]: مجموع امتیاز، امتیاز داوران دیگر و نتایج کلی تا پایان مجاز نیستند.
```