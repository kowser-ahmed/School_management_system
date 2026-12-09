const Settings = require("../models/examSettingsModel");
const saveMarksBatch = async(req,res)=>{
 const examId=Number(req.params.examId),subjectId=Number(req.params.subjectId),classId=Number(req.body?.class_id),sectionId=Number(req.body?.section_id),entries=req.body?.entries;
 if(![examId,subjectId,classId,sectionId].every(v=>Number.isInteger(v)&&v>0)||!Array.isArray(entries)||!entries.length)return res.status(400).json({success:false,message:"Valid exam, class, subject, section and non-empty entries are required."});
 try{const result=await Settings.saveMarksBatch({examId,classId,subjectId,sectionId,entries});return res.json({success:true,message:"Student marks saved successfully.",data:result});}
 catch(error){console.error(error);return res.status(400).json({success:false,message:error.message||"Failed to save marks."});}
};
module.exports={saveMarksBatch};
