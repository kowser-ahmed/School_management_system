# Exam & Result database migrations

These SQL files support two different setup paths. **Choose only the path that matches your database.** Do not run both migrations on the same database.

## Path A — Fresh setup

For a new database, or a database that has not yet had the Exam & Result module migration applied:

1. Create the `school_management` database and run the project's base schema.
2. Take a backup if the database contains any data.
3. Run the current `20261208_exam_result_module.sql` file:

   **PowerShell (from the repository root):**

   ```powershell
   Get-Content .\database\migrations\20261208_exam_result_module.sql -Raw | mysql -u root -p school_management
   ```

The current version of this migration includes the shared multi-class exam schema. Do not run `20261209_shared_multi_class_exams.sql` after it.

## Path B — Upgrade an existing Exam & Result database

Use this path only when the database has already run the **older, pre-multi-class** version of `20261208_exam_result_module.sql` (the version that added exam settings/results tables but did not add `exam_classes`, class-scoped settings, or exam archival columns).

1. Make a full database backup.
2. Run the upgrade migration:

   **PowerShell (from the repository root):**

   ```powershell
   Get-Content .\database\migrations\20261209_shared_multi_class_exams.sql -Raw | mysql -u root -p school_management
   ```

This upgrade creates the shared exam-to-class mapping, adds class scope to schedules/settings/results, and consolidates same-name, same-year exam records when they belong to distinct classes. It preserves the child records and archives the duplicate exam rows.

**Do not run this upgrade migration** if the current, updated `20261208_exam_result_module.sql` has already been applied. The upgrade migration is intended only for databases that already have the older Exam & Result schema.

## Verify after migration

Connect to MySQL and check that the mapping table exists:

```sql
SHOW TABLES LIKE 'exam_classes';
```

Check class assignments and publication status:

```sql
SELECT e.exam_id, e.exam_name, c.class_name, ec.result_status
FROM exams e
JOIN exam_classes ec ON ec.exam_id = e.exam_id
JOIN classes c ON c.class_id = ec.class_id
WHERE e.is_archived = 0
ORDER BY e.exam_id, c.class_id;
```

Check that schedules and results retain their class association:

```sql
SELECT exam_id, class_id, COUNT(*) AS total_schedules
FROM exam_schedule
GROUP BY exam_id, class_id;

SELECT exam_id, class_id, COUNT(*) AS total_results
FROM results
GROUP BY exam_id, class_id;
```

## Important notes

- These migrations target MySQL 8.0+ and the `school_management` database.
- Back up the database before applying a migration.
- Run each migration only once on a database matching its setup path.
- If a migration reports an SQL error, stop and inspect the database schema/state before attempting it again. Do not blindly rerun a partially applied migration.
- Never commit database dumps, credentials, or `.env` files to Git.
