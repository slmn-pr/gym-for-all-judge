ALTER TABLE "User"
  ALTER COLUMN "username" TYPE VARCHAR(64);

ALTER TABLE "User"
  ADD CONSTRAINT "User_username_format"
  CHECK ("username" ~ '^[a-z0-9][a-z0-9._-]{2,63}$');

UPDATE "User"
SET "username" = 'judge'
WHERE id = '00000000-0000-0000-0000-000000000001';

UPDATE "User"
SET "username" = 'secretary'
WHERE id = '00000000-0000-0000-0000-000000000002';

UPDATE "User"
SET "username" = 'administrator'
WHERE id = '00000000-0000-0000-0000-000000000003';

WITH numbered AS (
  SELECT id,
         CASE role
           WHEN 'JUDGE' THEN 'judge_' || lpad(row_number() OVER (PARTITION BY role ORDER BY "createdAt", id)::text, 3, '0')
           WHEN 'COMPETITION_SECRETARY' THEN 'secretary_' || lpad(row_number() OVER (PARTITION BY role ORDER BY "createdAt", id)::text, 3, '0')
           ELSE 'administrator_' || lpad(row_number() OVER (PARTITION BY role ORDER BY "createdAt", id)::text, 3, '0')
         END AS generated_username
  FROM "User"
  WHERE "username" LIKE 'user-%'
     OR "username" ~* '^[0-9a-f-]{36}$'
)
UPDATE "User" u
SET "username" = numbered.generated_username
FROM numbered
WHERE u.id = numbered.id;
