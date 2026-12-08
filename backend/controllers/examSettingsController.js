const Settings = require("../models/examSettingsModel");
const validId = value => Number.isInteger(Number(value)) && Number(value) > 0;
const getExamSettings = async (req,res) => {
 const examId=Number(req.params.examId), subjectId=Number(req.query.subject_id), classId=Number(req.query.class_id);
 if(!validId(examId)||!validId(subjectId)||!validId(classId))return res.status(400).json({success:false,message:"Valid exam, class and subject IDs are required."});
 try{return res.json({success:true,data:await Settings.getExamSettings(examId,subjectId,classId)});}
 catch(error){console.error(error);return res.status(400).json({success:false,message:error.message||"Failed to load exam settings."});}
};
const saveExamSettings = async(req,res)=>{
 const examId=Number(req.params.examId), body=req.body||{}, subjectId=Number(body.subject_id), classId=Number(body.class_id);
 const maxMarks=Number(body.max_marks), passMarks=Number(body.pass_marks), components=body.components, grades=body.grade_scales||[];
 if(!validId(examId)||!validId(classId)||!validId(subjectId))return res.status(400).json({success:false,message:"Valid exam, class and subject IDs are required."});
 if(!Number.isFinite(maxMarks)||maxMarks<=0||!Number.isFinite(passMarks)||passMarks<0||passMarks>maxMarks)return res.status(400).json({success:false,message:"Pass marks must be between zero and the subject maximum."});
 if(!Array.isArray(components)||!components.length)return res.status(400).json({success:false,message:"At least one mark component is required."});
 const names=new Set();let total=0;
 for(const item of components){const name=String(item.component_name||"").trim(), value=Number(item.max_marks);if(!name||name.length>80||names.has(name.toLowerCase())||!Number.isFinite(value)||value<=0)return res.status(400).json({success:false,message:"Each component needs a unique name and a positive maximum mark."});names.add(name.toLowerCase());total+=value;}
 if(Math.abs(total-maxMarks)>.001)return res.status(400).json({success:false,message:"The sum of component maximum marks must equal the subject maximum."});
 if(!Array.isArray(grades)||!grades.length)return res.status(400).json({success:false,message:"At least one grade range is required."});
 const sorted=[...grades].sort((a,b)=>Number(a.min_percentage)-Number(b.min_percentage));
 for(let i=0;i<sorted.length;i++){const g=sorted[i];if(!String(g.grade_label||"").trim()||!Number.isFinite(Number(g.min_percentage))||!Number.isFinite(Number(g.max_percentage))||!Number.isFinite(Number(g.grade_point))||Number(g.min_percentage)<0||Number(g.max_percentage)>100||Number(g.min_percentage)>Number(g.max_percentage)||Number(g.grade_point)<0||(i>0&&Number(g.min_percentage)<=Number(sorted[i-1].max_percentage)))return res.status(400).json({success:false,message:"Grade ranges must be valid, non-overlapping percentages from 0 to 100."});}
 try{const data=await Settings.saveExamSettings(examId,{class_id:classId,subject_id:subjectId,max_marks:maxMarks,pass_marks:passMarks,components,grade_scales:grades});return res.json({success:true,message:"Class exam settings saved successfully.",data});}
 catch(error){console.error(error);return res.status(400).json({success:false,message:error.message||"Failed to save exam settings."});}
};
module.exports={getExamSettings,saveExamSettings};
