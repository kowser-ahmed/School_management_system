const permissions = {
    admin: ["*"],

    teacher: [
        "students:read",
        "teachers:read",
        "classes:read",
        "sections:read",
        "subjects:read",
        "notices:read",
        "holidays:read",
        "accessories:generate",

        // Attendance permissions; controller validates class/section assignment.
        "attendance:read",
        "attendance:create",
        "attendance:update",

        // Exam permissions; controller-level assignment checks are required.
        "exams:read",
        "exams:create",
        "exams:update",
        "exams:delete",

        // Teachers may enter and update marks, but cannot delete results.
        "results:read",
        "results:create",
        "results:update",

        // Leave permissions
        "leave:read",
        "leave:create"
    ],

    staff: [
        "leave:read",
        "leave:create"
    ],

    accountant: [
        "fees:read",
        "fees:create",
        "fees:update",
        "fees:delete",
        "student-fees:read",
        "student-fees:create",
        "dues:read",
        "payments:read",
        "payments:create",
        "income:read",
        "income:create",
        "income:update",
        "income:delete",
        "expenses:read",
        "expenses:create",
        "expenses:update",
        "expenses:delete",
        "payslips:read",
        "payslips:create",
        "payslips:pay",
        "notices:read",
        "holidays:read"
    ],

    parent: [
        "children:read",
        "attendance:read",
        "results:read",
        "fees:read",
        "notices:read",
        "holidays:read"
    ],

    student: [
        "profile:read",
        "attendance:read",
        "results:read",
        "fees:read",
        "student:fees:read",
        "student:dues:read",
        "student:payments:read",
        "notices:read",
        "holidays:read"
    ]
};

module.exports = permissions;
