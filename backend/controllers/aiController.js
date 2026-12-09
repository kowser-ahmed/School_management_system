
const db = require("../config/db");
const { buildPublishedResultsQuery } = require("../utils/publishedResultsQuery");
const idOk = (v) => Number.isInteger(Number(v)) && Number(v) > 0;

async function resolveStudent(req) {
  const role = String(req.user?.role || "").toLowerCase();
  const userId = Number(req.user?.user_id);
  const requestedId = req.query.student_id || req.body?.student_id;
  if (role === "student") {
    const [rows] = await db.query("SELECT student_id, full_name, class_id, section_id FROM students WHERE user_id = ? AND status = 'active' LIMIT 1", [userId]);
    if (!rows.length) throw Object.assign(new Error("Student profile not found."), {status:404});
    if (requestedId && Number(requestedId) !== Number(rows[0].student_id)) throw Object.assign(new Error("You can only access your own academic data."), {status:403});
    return rows[0];
  }
  if (!["admin","teacher","parent"].includes(role)) throw Object.assign(new Error("AI insights are not available for this role."), {status:403});
  if (!idOk(requestedId)) throw Object.assign(new Error("Please provide a valid student_id."), {status:400});
  const [students] = await db.query("SELECT student_id, full_name, class_id, section_id FROM students WHERE student_id = ? AND status = 'active' LIMIT 1", [Number(requestedId)]);
  if (!students.length) throw Object.assign(new Error("Active student not found."), {status:404});
  const student = students[0];
  if (role === "teacher") {
    const [rows] = await db.query("SELECT 1 FROM teachers t INNER JOIN teacher_subjects ts ON ts.teacher_id=t.teacher_id WHERE t.user_id=? AND t.status='active' AND ts.class_id=? AND ts.section_id=? LIMIT 1", [userId, student.class_id, student.section_id]);
    if (!rows.length) throw Object.assign(new Error("You are not assigned to this student's class and section."), {status:403});
  }
  if (role === "parent") {
    try {
      const [rows] = await db.query("SELECT 1 FROM parent_students WHERE parent_user_id=? AND student_id=? LIMIT 1", [userId, student.student_id]);
      if (!rows.length) throw Object.assign(new Error("This student is not linked to your parent account."), {status:403});
    } catch (e) {
      if (e.status) throw e;
      if (e.code === "ER_NO_SUCH_TABLE") throw Object.assign(new Error("Parent-child linking is not configured in the database yet. Ask the administrator to configure the parent-student link."), {status:503});
      throw e;
    }
  }
  return student;
}

async function getMetrics(studentId) {
  const [attendanceRows] = await db.query("SELECT attendance_date,status FROM student_attendance WHERE student_id=? ORDER BY attendance_date DESC,attendance_id DESC LIMIT 120", [studentId]);
  // Detect the active schema so this AI feature works both before and after
  // the multi-class Exam & Result migration is applied.
  const [schemaColumns] = await db.query(
    `SELECT TABLE_NAME, COLUMN_NAME
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND ((TABLE_NAME = 'exam_classes' AND COLUMN_NAME IN ('exam_id', 'class_id', 'result_status'))
         OR (TABLE_NAME = 'results' AND COLUMN_NAME = 'class_id')
         OR (TABLE_NAME = 'exams' AND COLUMN_NAME IN ('result_status', 'class_id'))
         OR (TABLE_NAME = 'exam_subject_settings' AND COLUMN_NAME IN ('exam_id', 'class_id', 'subject_id', 'max_marks')))`
  );
  const hasColumn = (table, column) => schemaColumns.some(
    item => item.TABLE_NAME === table && item.COLUMN_NAME === column
  );
  const resultQuery = buildPublishedResultsQuery({
    hasExamClasses: ['exam_id', 'class_id', 'result_status'].every(column => hasColumn('exam_classes', column)),
    hasResultClassId: hasColumn('results', 'class_id'),
    hasExamResultStatus: hasColumn('exams', 'result_status'),
    hasExamSubjectSettings: ['exam_id', 'subject_id', 'max_marks'].every(column => hasColumn('exam_subject_settings', column)),
    hasSettingsClassId: hasColumn('exam_subject_settings', 'class_id'),
    hasExamClassId: hasColumn('exams', 'class_id')
  });
  const [resultRows] = await db.query(resultQuery, [studentId]);
  const total = attendanceRows.length;
  const normalizedStatus = value => String(value || "").trim().toLowerCase();
  const present = attendanceRows.filter(x => ["present", "late"].includes(normalizedStatus(x.status))).length;
  const absent = attendanceRows.filter(x => normalizedStatus(x.status) === "absent").length;
  const late = attendanceRows.filter(x => normalizedStatus(x.status) === "late").length;
  const attendancePct = total ? Number((present / total * 100).toFixed(1)) : null;

  const examMap = new Map();
  for (const row of resultRows) {
    if (!examMap.has(row.exam_id)) examMap.set(row.exam_id,{exam_name:row.exam_name,start_date:row.start_date,marks:[],gradePoints:[]});
    examMap.get(row.exam_id).marks.push(Number(row.marks));
    if (row.grade_point !== null && row.grade_point !== undefined) examMap.get(row.exam_id).gradePoints.push(Number(row.grade_point));
  }
  const exams = [...examMap.values()].map(e=>({
    ...e,
    averageMarks:Number((e.marks.reduce((a,b)=>a+b,0)/e.marks.length).toFixed(2)),
    averageGradePoint:e.gradePoints.length?Number((e.gradePoints.reduce((a,b)=>a+b,0)/e.gradePoints.length).toFixed(2)):null
  }));
  const allMarks = resultRows.map(x=>Number(x.marks));
  const overallMarks = allMarks.length?Number((allMarks.reduce((a,b)=>a+b,0)/allMarks.length).toFixed(2)):null;
  const allGradePoints=resultRows.filter(x=>x.grade_point!==null&&x.grade_point!==undefined).map(x=>Number(x.grade_point));
  const overallGradePoint=allGradePoints.length?Number((allGradePoints.reduce((a,b)=>a+b,0)/allGradePoints.length).toFixed(2)):null;

  let performanceRisk;
  const gpExams = exams.filter(x => x.averageGradePoint !== null);
  if (overallGradePoint === null || attendancePct === null || gpExams.length < 2) {
    performanceRisk = {
      status: "insufficient_data",
      overall_grade_point: overallGradePoint,
      latest_exam_grade_point: gpExams[0]?.averageGradePoint ?? null,
      attendance_percentage: attendancePct,
      message: "At least two published exams with grade points and recorded attendance are needed to assess performance trends."
    };
  } else {
    const decline = gpExams[1].averageGradePoint - gpExams[0].averageGradePoint;
    const riskFactors = [];
    if (overallGradePoint < 2) riskFactors.push("Overall grade point is below 2.00");
    if (attendancePct < 60) riskFactors.push("Attendance is below the 60% high-risk threshold");
    if (decline >= 1.5) riskFactors.push("Grade point has declined by at least 1.50 since the previous exam");
    if (attendancePct >= 60 && attendancePct < 75) riskFactors.push("Attendance is below the 75% monitoring target");
    if (overallGradePoint >= 3 && decline < 0.75) {
      // Strong academic performance is explicitly reflected in the explanation;
      // attendance can still create a monitoring concern independently.
    }
    const high = overallGradePoint < 2 || attendancePct < 60 || decline >= 1.5;
    const medium = !high && (overallGradePoint < 3 || attendancePct < 75 || decline >= 0.75);
    const status = high ? "high" : medium ? "medium" : "low";
    performanceRisk = {
      status,
      overall_grade_point: overallGradePoint,
      latest_exam_grade_point: gpExams[0].averageGradePoint,
      previous_exam_grade_point: gpExams[1].averageGradePoint,
      attendance_percentage: attendancePct,
      risk_factors: riskFactors,
      message: riskFactors.length
        ? "Academic performance is currently " + (overallGradePoint >= 3 ? "strong (overall grade point " + overallGradePoint.toFixed(2) + ")" : "below the expected level") + ", but " + riskFactors.join("; ").toLowerCase() + "."
        : "Published grade points and attendance are within the configured monitoring thresholds."
    };
  }

  let attendanceAnomaly;
  if (total < 10) attendanceAnomaly = {
    status: "insufficient_data",
    total_records: total,
    records_needed: 10 - total,
    message: "Only " + total + " attendance record(s) are available. Add " + (10 - total) + " more record(s) to check attendance patterns."
  };
  else {
    const recent=attendanceRows.slice(0,Math.min(5,total)), earlier=attendanceRows.slice(recent.length);
    const rate = xs => xs.length ? xs.filter(x => ["present", "late"].includes(normalizedStatus(x.status))).length / xs.length * 100 : null;
    const recentRate=rate(recent), earlierRate=rate(earlier);
    const consecutive = attendanceRows.slice(0, 3).length === 3 && attendanceRows.slice(0, 3).every(x => normalizedStatus(x.status) === "absent");
    const drop=earlier.length>=5&&earlierRate!==null&&earlierRate-recentRate>=30;
    attendanceAnomaly={status:consecutive||drop?"anomaly":"normal",recent_attendance:Number(recentRate.toFixed(1)),previous_attendance:earlierRate===null?null:Number(earlierRate.toFixed(1)),message:consecutive?"Three most recent recorded school days are marked absent.":drop?"Recent attendance is at least 30 percentage points below the earlier recorded pattern.":"No unusual attendance drop was found in available records."};
  }

  const subjectMap = new Map();
  const percentageRows = [];
  for (const row of resultRows) {
    if (!subjectMap.has(row.subject_name)) subjectMap.set(row.subject_name, { marks: [], percentages: [] });
    const subject = subjectMap.get(row.subject_name);
    const marks = Number(row.marks);
    subject.marks.push(marks);
    const maximum = Number(row.max_marks);
    if (row.max_marks !== null && row.max_marks !== undefined && Number.isFinite(maximum) && maximum > 0 && Number.isFinite(marks) && marks >= 0 && marks <= maximum) {
      const percentage = Number((marks / maximum * 100).toFixed(2));
      subject.percentages.push(percentage);
      percentageRows.push(percentage);
    }
  }
  const subjects = [...subjectMap.entries()].map(([subject_name, values]) => ({
    subject_name,
    average_marks: Number((values.marks.reduce((a, b) => a + b, 0) / values.marks.length).toFixed(2)),
    average_percentage: values.percentages.length
      ? Number((values.percentages.reduce((a, b) => a + b, 0) / values.percentages.length).toFixed(2))
      : null
  })).sort((a, b) => (a.average_percentage ?? a.average_marks) - (b.average_percentage ?? b.average_marks));
  const enough = resultRows.length > 0 && attendancePct !== null;
  const averagePercentage = percentageRows.length
    ? Number((percentageRows.reduce((a, b) => a + b, 0) / percentageRows.length).toFixed(2))
    : null;
  const lowSubjects = subjects.filter(item => item.average_percentage !== null && item.average_percentage < 50);
  const recommendations = [];
  if (attendancePct !== null && attendancePct < 75) recommendations.push("Contact the guardian and arrange teacher follow-up to improve attendance");
  if (overallGradePoint !== null && overallGradePoint < 3) recommendations.push("Provide academic support and review the student's weaker subjects");
  if (lowSubjects.length) recommendations.push("Arrange extra support in " + lowSubjects.map(item => item.subject_name).join(", "));
  if (!recommendations.length && enough) recommendations.push("Maintain the current study routine and continue monitoring attendance and subject-wise progress");
  const progressReport = {
    status: enough ? "available" : "insufficient_data",
    average_marks: overallMarks,
    average_percentage: averagePercentage,
    percentage_coverage: { available_records: percentageRows.length, total_result_records: resultRows.length },
    average_grade_point: overallGradePoint,
    attendance_percentage: attendancePct,
    subject_averages: subjects,
    summary: !enough
      ? "There are not enough published result and attendance records to generate a complete progress summary."
      : averagePercentage === null
        ? "Average recorded marks are " + overallMarks + ". Percentage cannot be calculated because maximum marks are not configured for these results. Recorded attendance is " + attendancePct + "%."
        : percentageRows.length === resultRows.length
          ? "Average recorded marks are " + overallMarks + " (" + averagePercentage + "% of the configured maximum marks). Recorded attendance is " + attendancePct + "%."
          : "Average recorded marks are " + overallMarks + ". The calculated percentage is " + averagePercentage + "% for " + percentageRows.length + " of " + resultRows.length + " result records; maximum marks are missing for the remaining records. Recorded attendance is " + attendancePct + "%.",
    recommendation: !enough
      ? "Add published exam results and attendance records to generate this report."
      : recommendations.join(". ") + "."
  };
  return {
    attendance: { total_records: total, present_records: present, absent_records: absent, late_records: late, attendance_percentage: attendancePct },
    performanceRisk,
    attendanceAnomaly,
    progressReport
  };
}

async function getInsights(req,res){
  try{const student=await resolveStudent(req);const data=await getMetrics(student.student_id);data.progressReport.student_name=student.full_name;return res.json({success:true,student,generated_at:new Date().toISOString(),data});}
  catch(e){console.error("AI insights error:",e.message);return res.status(e.status||500).json({success:false,message:e.status?e.message:"Unable to generate insights from current database records."});}
}
async function chat(req,res){
  try{
    const message=String(req.body?.message||"").trim();
    if(!message||message.length>500)return res.status(400).json({success:false,message:"Message must be between 1 and 500 characters."});
    const student=await resolveStudent(req);const m=await getMetrics(student.student_id);const q=message.toLowerCase();let answer;
    if(/attendance|absent|present|late/.test(q))answer=m.attendance.attendance_percentage===null?"There are no recorded attendance entries for this student yet.":student.full_name+"'s recorded attendance is "+m.attendance.attendance_percentage+"% based on "+m.attendance.total_records+" entries. "+m.attendanceAnomaly.message;
    else if(/result|mark|grade|exam|performance/.test(q))answer=m.performanceRisk.status==="insufficient_data"?m.performanceRisk.message:"Average grade point: "+m.performanceRisk.overall_grade_point+". Latest exam grade point: "+m.performanceRisk.latest_exam_grade_point+". Risk indicator: "+m.performanceRisk.status+". "+m.performanceRisk.message;
    else if(/report|progress|subject/.test(q))answer=m.progressReport.summary+" "+m.progressReport.recommendation;
    else if(/fee|payment|due|tuition/.test(q)){
      if(!["admin","parent","student"].includes(String(req.user.role).toLowerCase())) answer="Fee information is not available through the teacher chatbot.";
      else {
        const [fees]=await db.query("SELECT fs.fee_name,sf.due_amount,sf.paid_amount,sf.status,sf.due_date FROM student_fees sf INNER JOIN fee_structure fs ON fs.fee_id=sf.fee_id WHERE sf.student_id=? ORDER BY sf.due_date DESC LIMIT 20",[student.student_id]);
        if(!fees.length) answer="No fee records were found for "+student.full_name+".";
        else {
          const outstanding=fees.reduce((sum,row)=>sum+Math.max(0,Number(row.due_amount)-Number(row.paid_amount)),0);
          answer=student.full_name+"'s fee records show "+fees.length+" item(s), with total outstanding balance "+outstanding.toFixed(2)+". "+fees.slice(0,5).map(row=>row.fee_name+": "+row.status+" (due "+Math.max(0,Number(row.due_amount)-Number(row.paid_amount)).toFixed(2)+")").join("; ");
        }
      }
    }
    else if(/routine|timetable|class schedule|schedule/.test(q)){
      const [routine]=await db.query("SELECT r.day_of_week,r.start_time,r.end_time,r.room,sub.subject_name,t.full_name AS teacher_name FROM routines r INNER JOIN subjects sub ON sub.subject_id=r.subject_id LEFT JOIN teachers t ON t.teacher_id=r.teacher_id WHERE r.class_id=? AND (r.section_id=? OR r.section_id IS NULL) ORDER BY FIELD(r.day_of_week,'Saturday','Sunday','Monday','Tuesday','Wednesday','Thursday','Friday'),r.start_time LIMIT 40",[student.class_id,student.section_id]);
      answer=routine.length?routine.map(row=>row.day_of_week+" "+String(row.start_time).slice(0,5)+"-"+String(row.end_time).slice(0,5)+": "+row.subject_name+(row.teacher_name?" with "+row.teacher_name:"")+(row.room?" (Room "+row.room+")":"")).join("; "):"No class routine records were found for this student's class and section.";
    }
    else if(/\b(hello|hi|hey)\b/.test(q))answer="Hello! I can answer questions about "+student.full_name+"'s attendance, published results, progress, fees, and class routine.";
    else answer="I can answer questions about this student's attendance, published exam results, progress, fee records, and class routine.";
    return res.json({success:true,student:{student_id:student.student_id,full_name:student.full_name},answer,based_on:"Live school database records"});
  }catch(e){console.error("AI chatbot error:",e.message);return res.status(e.status||500).json({success:false,message:e.status?e.message:"Unable to answer from current database records."});}
}
module.exports={getInsights,chat};
