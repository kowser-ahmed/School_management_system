const db = require("../config/db");
const getAllExamSchedules = async () => {
 const [rows]=await db.query(`SELECT es.schedule_id,es.exam_id,es.class_id,es.section_id,sec.section_name,e.exam_name,c.class_name,es.subject_id,s.subject_name,es.exam_date,es.start_time,es.end_time,es.room,es.room AS room_number
 FROM exam_schedule es JOIN exams e ON es.exam_id=e.exam_id JOIN classes c ON es.class_id=c.class_id
 LEFT JOIN sections sec ON es.section_id=sec.section_id JOIN subjects s ON es.subject_id=s.subject_id ORDER BY es.exam_date ASC`);
 return rows;
};
const getExamScheduleById=async id=>{const [r]=await db.query("SELECT * FROM exam_schedule WHERE schedule_id=?",[id]);return r[0];};
const getSchedulesByExamId=async id=>{const [r]=await db.query("SELECT es.*,s.subject_name,s.subject_code FROM exam_schedule es JOIN subjects s ON es.subject_id=s.subject_id WHERE es.exam_id=? ORDER BY es.exam_date ASC",[id]);return r;};
const validate=async(conn,d)=>{
 const [assigned]=await conn.query("SELECT 1 FROM exam_classes WHERE exam_id=? AND class_id=?",[d.exam_id,d.class_id]);
 if(!assigned.length)throw new Error("Selected class is not assigned to this examination.");
 const [subject]=await conn.query("SELECT class_id FROM subjects WHERE subject_id=?",[d.subject_id]);
 if(!subject.length)throw new Error("Subject not found.");
 if(subject[0].class_id!==null&&Number(subject[0].class_id)!==Number(d.class_id))throw new Error("Selected subject does not belong to the selected class.");
 if(d.section_id){const [section]=await conn.query("SELECT class_id FROM sections WHERE section_id=?",[d.section_id]);if(!section.length||Number(section[0].class_id)!==Number(d.class_id))throw new Error("Selected section does not belong to the selected class.");}
};
const createExamSchedule=async d=>{const conn=await db.getConnection();try{await validate(conn,d);const [r]=await conn.query("INSERT INTO exam_schedule (exam_id,class_id,section_id,subject_id,exam_date,start_time,end_time,room) VALUES (?,?,?,?,?,?,?,?)",[d.exam_id,d.class_id,d.section_id||null,d.subject_id,d.exam_date,d.start_time,d.end_time,d.room]);return r.insertId;}finally{conn.release();}};
const updateExamSchedule=async(id,d)=>{const conn=await db.getConnection();try{await validate(conn,d);const [r]=await conn.query("UPDATE exam_schedule SET exam_id=?,class_id=?,section_id=?,subject_id=?,exam_date=?,start_time=?,end_time=?,room=? WHERE schedule_id=?",[d.exam_id,d.class_id,d.section_id||null,d.subject_id,d.exam_date,d.start_time,d.end_time,d.room,id]);return r.affectedRows;}finally{conn.release();}};
const deleteExamSchedule=async id=>{const [r]=await db.query("DELETE FROM exam_schedule WHERE schedule_id=?",[id]);return r.affectedRows;};
module.exports={getAllExamSchedules,getExamScheduleById,getSchedulesByExamId,createExamSchedule,updateExamSchedule,deleteExamSchedule};
