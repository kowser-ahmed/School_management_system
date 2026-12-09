const Exam = require("../models/examModel");
const validId = value => Number.isInteger(Number(value)) && Number(value) > 0;

const getAllExams = async (req,res) => {
    try { res.status(200).json({success:true,message:"Exams retrieved successfully.",data:await Exam.getAllExams()}); }
    catch(error){ console.error("Get all exams error:",error); res.status(500).json({success:false,message:"Failed to retrieve exams."}); }
};
const getExamById = async (req,res) => {
    const id=Number(req.params.id);
    if(!validId(id)) return res.status(400).json({success:false,message:"Invalid exam ID."});
    try { const exam=await Exam.getExamById(id); if(!exam)return res.status(404).json({success:false,message:"Exam not found."}); res.json({success:true,data:exam}); }
    catch(error){ console.error(error); res.status(500).json({success:false,message:"Failed to retrieve exam."}); }
};
const createExam = async (req,res) => {
    const {exam_name,academic_year,start_date,end_date,status}=req.body||{};
    const classIds=Array.isArray(req.body?.class_ids)?req.body.class_ids:(req.body?.class_id?[req.body.class_id]:[]);
    if(!exam_name?.trim()) return res.status(400).json({success:false,message:"Exam name is required."});
    if(!classIds.length || classIds.some(id=>!validId(id))) return res.status(400).json({success:false,message:"Select at least one valid class."});
    try {
        const examId=await Exam.createExam({exam_name:exam_name.trim(),class_ids:classIds,academic_year,start_date:start_date||null,end_date:end_date||null,status:status||"scheduled"});
        res.status(201).json({success:true,message:"Exam created successfully.",data:{exam_id:examId}});
    } catch(error){ console.error("Create exam error:",error); res.status(400).json({success:false,message:error.message||"Failed to create examination."}); }
};
const updateExam = async (req,res) => {
    const id=Number(req.params.id), {exam_name,academic_year,start_date,end_date,status}=req.body||{};
    const classIds=Array.isArray(req.body?.class_ids)?req.body.class_ids:(req.body?.class_id?[req.body.class_id]:[]);
    if(!validId(id)) return res.status(400).json({success:false,message:"Invalid exam ID."});
    if(!exam_name?.trim()) return res.status(400).json({success:false,message:"Exam name is required."});
    if(!classIds.length || classIds.some(classId=>!validId(classId))) return res.status(400).json({success:false,message:"Select at least one valid class."});
    try {
        const affected=await Exam.updateExam(id,{exam_name:exam_name.trim(),class_ids:classIds,academic_year,start_date:start_date||null,end_date:end_date||null,status:status||"scheduled"});
        if(!affected)return res.status(404).json({success:false,message:"Exam not found."});
        res.json({success:true,message:"Exam updated successfully."});
    } catch(error){ console.error(error); res.status(400).json({success:false,message:error.message||"Failed to update exam."}); }
};
const deleteExam = async (req,res) => {
    const id=Number(req.params.id); if(!validId(id))return res.status(400).json({success:false,message:"Invalid exam ID."});
    try{const n=await Exam.deleteExam(id);if(!n)return res.status(404).json({success:false,message:"Exam not found."});res.json({success:true,message:"Exam archived successfully. Linked schedules, marks, settings and results have been preserved."});}
    catch(error){console.error(error);res.status(409).json({success:false,message:"Cannot delete an examination linked to schedules or results."});}
};
const publication = status => async (req,res) => {
    const examId=Number(req.params.id), classId=Number(req.body?.class_id ?? req.query?.class_id);
    if(!validId(examId)||!validId(classId))return res.status(400).json({success:false,message:"Valid exam and class IDs are required."});
    try{const n=await Exam.setClassPublication(examId,classId,status);if(!n)return res.status(404).json({success:false,message:"Exam is not assigned to this class."});res.json({success:true,message:status==="published"?"Class result published successfully.":"Class result unpublished successfully."});}
    catch(error){console.error(error);res.status(400).json({success:false,message:error.message||"Publication action failed."});}
};
module.exports={getAllExams,getExamById,createExam,updateExam,deleteExam,publishExamResult:publication("published"),unpublishExamResult:publication("draft")};
