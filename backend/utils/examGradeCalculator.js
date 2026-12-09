const calculateExamGrade = (totalMarks, maxMarks, passMarks, gradeScales) => {
    const total = Number(totalMarks);
    const maximum = Number(maxMarks);
    const pass = Number(passMarks);
    if (!Number.isFinite(total) || !Number.isFinite(maximum) ||
        !Number.isFinite(pass) || maximum <= 0 || total < 0 || total > maximum) {
        throw new Error("Invalid marks or subject maximum.");
    }
    if (total < pass) return { grade: "F", gradePoint: 0, remarks: "Fail", percentage: Number((total / maximum * 100).toFixed(2)) };
    const percentage = Number((total / maximum * 100).toFixed(2));
    const match = (gradeScales || []).find(item =>
        percentage >= Number(item.min_percentage) &&
        percentage <= Number(item.max_percentage)
    );
    if (!match) throw new Error(`No grade range configured for ${percentage}%.`);
    return {
        grade: match.grade_label,
        gradePoint: Number(match.grade_point),
        remarks: "Pass",
        percentage
    };
};

module.exports = { calculateExamGrade };
