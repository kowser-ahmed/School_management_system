# AI Insights Integration

This branch adds four database-backed academic assistance features. Smart SMS is intentionally excluded.

## Features

1. **Student performance risk indicator** — uses published exam grade points and attendance. It reports insufficient data if two published exams with grade points are not available. It does not treat raw marks as percentages because the current schema has no maximum-marks field.
2. **Attendance anomaly detection** — examines actual recorded attendance history, and requires at least 10 records before reporting a pattern.
3. **Automatic progress report** — summarizes published raw marks, subject averages, and recorded attendance.
4. **Academic chatbot** — answers attendance, result, progress, fee, and class-routine questions using the selected student's live records (fee details are limited to admin, parent, and student roles).

The current implementation is an explainable rule-based baseline, not a trained or validated machine-learning model. No demo dataset is used by these endpoints.

## Database migration

Run this migration once against the existing `school_management` database (it is safe to rerun):

`database/migrations/20261208_ai_insights_support.sql`

It adds the `marked_by` column already referenced by the attendance model and creates `parent_students` for verified parent-child access.

### Link parent accounts to students

Parent access stays disabled until each relationship is explicitly recorded. First inspect the relevant IDs:

```sql
SELECT user_id, full_name, email
FROM users
WHERE role = 'parent';

SELECT student_id, student_code, full_name, guardian_phone
FROM students;
```

After verifying the correct parent/student pair, insert it:

```sql
INSERT INTO parent_students (parent_user_id, student_id)
VALUES (PARENT_USER_ID, STUDENT_ID);
```

Replace the two values with the verified numeric IDs. Do not infer links from matching phone numbers alone.

## API

All endpoints require the existing JWT bearer token.

- `GET /api/ai/insights`
  - Student: returns their own data; no ID is needed.
  - Admin/teacher/parent: pass `?student_id=123`.
  - Teacher access is restricted to assigned class/section.
  - Parent access is restricted to rows in `parent_students`.
- `POST /api/ai/chat`
  - JSON body: `{"message":"What is the attendance percentage?","student_id":123}`
  - Students can omit `student_id`; other roles must provide it.

## Freshness

Insights are calculated from MySQL whenever the page is opened or refreshed. There is no cached prediction to become stale and no separate scheduler is required. New attendance/results are reflected on the next request.

## Run locally

1. Pull this branch.
2. Run the database migration.
3. Start the existing backend and frontend as usual.
4. Sign in and open **AI Insights** from the sidebar.
5. Use a student account to view its own insights, or enter a student ID as an admin/teacher/parent.

The AI endpoints run in the existing Node backend; the separate Python prototype is not required for this integration.
