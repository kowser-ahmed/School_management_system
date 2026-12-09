const db = require("../config/db");
const examSelect = `
 SELECT e.*,
 GROUP_CONCAT(DISTINCT ec.class_id ORDER BY ec.class_id) AS class_ids,
 GROUP_CONCAT(DISTINCT c.class_name ORDER BY c.class_name SEPARATOR ', ') AS class_names,
 JSON_ARRAYAGG(CASE WHEN ec.class_id IS NOT NULL THEN JSON_OBJECT(
   'class_id', ec.class_id, 'class_name', c.class_name,
   'result_status', ec.result_status, 'published_at', ec.published_at
 ) ELSE NULL END) AS class_details,
 CASE
   WHEN COUNT(DISTINCT ec.class_id) = 0 THEN 'draft'
   WHEN SUM(CASE WHEN ec.result_status = 'published' THEN 1 ELSE 0 END) = COUNT(DISTINCT ec.class_id) THEN 'published'
   WHEN SUM(CASE WHEN ec.result_status = 'published' THEN 1 ELSE 0 END) > 0 THEN 'partially_published'
   ELSE 'draft'
 END AS class_result_status,
 MAX(ec.published_at) AS class_published_at
 FROM exams e LEFT JOIN exam_classes ec ON ec.exam_id=e.exam_id
 LEFT JOIN classes c ON c.class_id=ec.class_id
`;
const normalize = row => row && ({
 ...row,
 result_status: row.class_result_status || "draft",
 published_at: row.class_published_at || null,
 class_ids: row.class_ids ? row.class_ids.split(",").map(Number) : (row.class_id ? [Number(row.class_id)] : []),
 class_names: row.class_names || "",
 class_details: (()=>{
   let details=row.class_details||[];
   if(typeof details==="string"){try{details=JSON.parse(details);}catch(_){details=[];}}
   return Array.isArray(details)?details.filter(item=>item&&item.class_id!=null):[];
 })()
});
const getAllExams = async () => { const [rows]=await db.query(`${examSelect} WHERE e.is_archived=0 AND e.merged_into_exam_id IS NULL GROUP BY e.exam_id ORDER BY e.exam_id DESC`); return rows.map(normalize); };
const getExamById = async id => { const [rows]=await db.query(`${examSelect} WHERE e.exam_id=? GROUP BY e.exam_id`,[id]); return normalize(rows[0]); };
const classIdsFor = data => [...new Set((Array.isArray(data.class_ids)&&data.class_ids.length?data.class_ids:[data.class_id]).map(Number).filter(id=>Number.isInteger(id)&&id>0))];
const createExam = async data => {
 const ids=classIdsFor(data);
 if(!ids.length) throw new Error("At least one valid class is required.");
 const conn=await db.getConnection();
 try {
  await conn.beginTransaction();
  // A shared exam is identified by normalized name + academic year.
  // Dates are schedule metadata, not identity: adding another class must reuse
  // the same exam even when its date range differs.
  const [existing]=await conn.query(`SELECT exam_id FROM exams
   WHERE is_archived=0 AND merged_into_exam_id IS NULL
   AND LOWER(TRIM(exam_name))=LOWER(TRIM(?))
   AND COALESCE(TRIM(academic_year),'')=COALESCE(TRIM(?),'')
   ORDER BY exam_id ASC LIMIT 1 FOR UPDATE`,
   [data.exam_name,data.academic_year||""]);
  let examId;
  if(existing.length){
   examId=Number(existing[0].exam_id);
   await conn.query("UPDATE exams SET status=? WHERE exam_id=?",[data.status||"scheduled",examId]);
  } else {
   const [created]=await conn.query(`INSERT INTO exams (exam_name,class_id,academic_year,start_date,end_date,status) VALUES (?,?,?,?,?,?)`,
    [data.exam_name,ids[0],data.academic_year,data.start_date||null,data.end_date||null,data.status||"scheduled"]);
   examId=Number(created.insertId);
  }
  for(const classId of ids) await conn.query("INSERT IGNORE INTO exam_classes (exam_id,class_id) VALUES (?,?)",[examId,classId]);
  await conn.commit(); return examId;
 } catch(error){await conn.rollback();throw error;} finally{conn.release();}
};
const updateExam = async (id,data) => {
 const ids=classIdsFor(data),conn=await db.getConnection();
 if(!ids.length) throw new Error("At least one valid class is required.");
 try {
  await conn.beginTransaction();
  const [r]=await conn.query(`UPDATE exams SET exam_name=?,class_id=?,academic_year=?,start_date=?,end_date=?,status=? WHERE exam_id=?`,
   [data.exam_name,ids[0],data.academic_year,data.start_date||null,data.end_date||null,data.status||"scheduled",id]);
  if(r.affectedRows){
   // Add newly selected classes without deleting existing assignments.
   // Removing an assignment can orphan marks, schedules and publication metadata.
   for(const classId of ids)await conn.query("INSERT IGNORE INTO exam_classes (exam_id,class_id) VALUES (?,?)",[id,classId]);
  }
  await conn.commit();return r.affectedRows;
 }catch(error){await conn.rollback();throw error;}finally{conn.release();}
};
// Archive exams instead of hard-deleting them so linked schedules, marks, settings and published results remain intact.
const deleteExam = async id => {const [r]=await db.query("UPDATE exams SET is_archived=1 WHERE exam_id=? AND is_archived=0",[id]);return r.affectedRows;};
const publishExamResult = async id => {
 const [exists]=await db.query("SELECT exam_id FROM exams WHERE exam_id=? LIMIT 1",[id]);
 if(!exists.length) return 0;
 await db.query("UPDATE exam_classes SET result_status='published', published_at=NOW() WHERE exam_id=?",[id]);
 return 1;
};
const unpublishExamResult = async id => {
 const [exists]=await db.query("SELECT exam_id FROM exams WHERE exam_id=? LIMIT 1",[id]);
 if(!exists.length) return 0;
 await db.query("UPDATE exam_classes SET result_status='draft', published_at=NULL WHERE exam_id=?",[id]);
 return 1;
};
const setClassPublication = async (examId,classId,status) => {
 const [exists]=await db.query("SELECT exam_class_id FROM exam_classes WHERE exam_id=? AND class_id=? LIMIT 1",[examId,classId]);
 if(!exists.length) return 0;
 await db.query("UPDATE exam_classes SET result_status=?, published_at=? WHERE exam_id=? AND class_id=?",
  [status,status==="published"?new Date():null,examId,classId]);
 return 1;
};
module.exports={getAllExams,getExamById,createExam,updateExam,deleteExam,publishExamResult,unpublishExamResult,setClassPublication};
