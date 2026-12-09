const db=require("../config/db");
const getAllResults=async()=>{const [rows]=await db.query(`SELECT r.*,st.full_name,st.roll_number,sub.subject_name,e.exam_name,c.class_name
 FROM results r JOIN students st ON r.student_id=st.student_id JOIN subjects sub ON r.subject_id=sub.subject_id
 JOIN exams e ON r.exam_id=e.exam_id JOIN classes c ON r.class_id=c.class_id ORDER BY r.result_id DESC`);return rows;};
const getResultById=async id=>{const [rows]=await db.query("SELECT * FROM results WHERE result_id=?",[id]);return rows[0];};
const getResultsByStudentId=async id=>{const [rows]=await db.query(`SELECT r.*,sub.subject_name,e.exam_name,c.class_name,ec.result_status,ec.published_at
 FROM results r JOIN subjects sub ON r.subject_id=sub.subject_id JOIN exams e ON r.exam_id=e.exam_id
 JOIN exam_classes ec ON ec.exam_id=r.exam_id AND ec.class_id=r.class_id JOIN classes c ON c.class_id=r.class_id
 WHERE r.student_id=? AND ec.result_status='published' AND e.is_archived=0
 ORDER BY e.start_date DESC`,[id]);return rows;};
const getResultsByExamId=async(examId,classId)=>{const params=[examId];let filter="";if(classId){filter=" AND r.class_id=?";params.push(classId);}
 const [rows]=await db.query(`SELECT r.*,st.full_name,st.roll_number,sub.subject_name,c.class_name
 FROM results r JOIN students st ON r.student_id=st.student_id JOIN subjects sub ON r.subject_id=sub.subject_id
 JOIN classes c ON r.class_id=c.class_id WHERE r.exam_id=?${filter} ORDER BY c.class_id,st.roll_number ASC`,params);
 if(!rows.length)return rows;const ids=rows.map(x=>x.result_id),ph=ids.map(()=>"?").join(",");
 const [marks]=await db.query(`SELECT rcm.result_id,rcm.component_id,rcm.marks,emc.component_name FROM result_component_marks rcm JOIN exam_mark_components emc ON emc.component_id=rcm.component_id WHERE rcm.result_id IN (${ph})`,ids);
 const by=new Map();for(const m of marks){if(!by.has(m.result_id))by.set(m.result_id,[]);by.get(m.result_id).push(m);}
 return rows.map(r=>({...r,components:by.get(r.result_id)||[]}));
};
const createResult=async d=>{
 const [student]=await db.query("SELECT class_id FROM students WHERE student_id=?",[d.student_id]);
 if(!student.length)throw new Error("Student not found.");
 const classId=Number(d.class_id || student[0].class_id);
 if(!Number.isInteger(classId)||classId<=0||Number(student[0].class_id)!==classId)throw new Error("Student does not belong to the selected exam class.");
 const [assigned]=await db.query("SELECT 1 FROM exam_classes WHERE exam_id=? AND class_id=?",[d.exam_id,classId]);
 if(!assigned.length)throw new Error("Selected class is not assigned to this examination.");
 const [subject]=await db.query("SELECT class_id FROM subjects WHERE subject_id=?",[d.subject_id]);
 if(!subject.length||(subject[0].class_id!==null&&Number(subject[0].class_id)!==classId))throw new Error("Subject does not belong to the selected exam class.");
 const [r]=await db.query(`INSERT INTO results (exam_id,class_id,student_id,subject_id,marks,grade,grade_point,remarks) VALUES (?,?,?,?,?,?,?,?)`,[d.exam_id,classId,d.student_id,d.subject_id,d.marks,d.grade,d.grade_point,d.remarks]);return r.insertId;
};
const updateResult=async(id,d)=>{const [r]=await db.query(`UPDATE results SET marks=?,grade=?,grade_point=?,remarks=? WHERE result_id=?`,[d.marks,d.grade,d.grade_point,d.remarks,id]);return r.affectedRows;};
const deleteResult=async id=>{const connection=await db.getConnection();try{await connection.beginTransaction();try{await connection.query("DELETE FROM result_component_marks WHERE result_id=?",[id]);}catch(error){if(error.code!=="ER_NO_SUCH_TABLE")throw error;}const [r]=await connection.query("DELETE FROM results WHERE result_id=?",[id]);await connection.commit();return r.affectedRows;}catch(error){await connection.rollback();throw error;}finally{connection.release();}};
const deleteClassResults=async(examId,classId)=>{const connection=await db.getConnection();try{await connection.beginTransaction();const [rows]=await connection.query("SELECT result_id FROM results WHERE exam_id=? AND class_id=? FOR UPDATE",[examId,classId]);if(!rows.length){await connection.commit();return 0;}const ids=rows.map(row=>Number(row.result_id));const placeholders=ids.map(()=>"?").join(",");try{await connection.query(`DELETE FROM result_component_marks WHERE result_id IN (${placeholders})`,ids);}catch(error){if(error.code!=="ER_NO_SUCH_TABLE")throw error;}const [deleted]=await connection.query("DELETE FROM results WHERE exam_id=? AND class_id=?",[examId,classId]);await connection.commit();return deleted.affectedRows;}catch(error){await connection.rollback();throw error;}finally{connection.release();}};
module.exports={getAllResults,getResultById,getResultsByStudentId,getResultsByExamId,createResult,updateResult,deleteResult,deleteClassResults};
