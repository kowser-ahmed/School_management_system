import { useEffect, useMemo, useState } from 'react'
import API from '../api/axios'
import './ExamModules.css'

function GradeGPA() {
  const [exams,setExams]=useState([])
  const [classes,setClasses]=useState([])
  const [results,setResults]=useState([])
  const [examId,setExamId]=useState('')
  const [classId,setClassId]=useState('')
  const [message,setMessage]=useState('')
  const [loading,setLoading]=useState(false)
  const [saving,setSaving]=useState(false)
  const selectedExam=exams.find(item=>String(item.exam_id)===examId)
  const assignedClasses=useMemo(()=>classes.filter(item=>(selectedExam?.class_ids||[]).map(Number).includes(Number(item.class_id))),[classes,selectedExam])

  useEffect(()=>{
    Promise.all([API.get('/exams'),API.get('/classes')])
      .then(([e,c])=>{setExams(e.data.data||[]);setClasses(c.data.data||[])})
      .catch(error=>setMessage(error.response?.data?.message||'Failed to load examinations.'))
  },[])

  const loadResults=async()=>{
    if(!examId||!classId)return setMessage('Please select an examination and class.')
    try{
      setLoading(true);setMessage('')
      const response=await API.get(`/results/exam/${examId}`,{params:{class_id:classId}})
      const rows=response.data.data||[]
      const subjectIds=[...new Set(rows.map(row=>Number(row.subject_id)))]
      const settingEntries=await Promise.all(subjectIds.map(async subjectId=>{
        const r=await API.get(`/exam-settings/${examId}`,{params:{subject_id:subjectId,class_id:classId}})
        return [subjectId,r.data.data]
      }))
      const settings=new Map(settingEntries)
      setResults(rows.map(row=>{
        const setting=settings.get(Number(row.subject_id))
        const maxMarks=Number(setting?.subject?.max_marks||100)
        const percentage=maxMarks>0?Number(row.marks)/maxMarks*100:0
        const grade=(setting?.grade_scales||[]).find(item=>percentage>=Number(item.min_percentage)&&percentage<=Number(item.max_percentage))
        return {...row,calculated_grade:grade?.grade_label||row.grade||'N/A',calculated_point:grade?Number(grade.grade_point):Number(row.grade_point||0),calculated_remarks:percentage<Number(setting?.subject?.pass_marks||0)/maxMarks*100?'Fail':'Pass'}
      }))
    }catch(error){setMessage(error.response?.data?.message||'Failed to load class results and grading scales.')}
    finally{setLoading(false)}
  }

  const saveGrades=async()=>{
    try{
      setSaving(true)
      for(const item of results){
        await API.put(`/results/${item.result_id}`,{
          exam_id:item.exam_id,student_id:item.student_id,subject_id:item.subject_id,
          marks:item.marks,grade:item.calculated_grade,grade_point:item.calculated_point,
          remarks:item.calculated_remarks
        })
      }
      setMessage('Class grades and grade points saved successfully.')
      await loadResults()
    }catch(error){setMessage(error.response?.data?.message||'Failed to save grades.')}
    finally{setSaving(false)}
  }

  const studentGpa=useMemo(()=>{
    const map=new Map()
    for(const item of results){if(!map.has(item.student_id))map.set(item.student_id,{name:item.full_name,roll:item.roll_number,points:[]});map.get(item.student_id).points.push(Number(item.calculated_point)||0)}
    return [...map.entries()].map(([id,item])=>({id,...item,gpa:item.points.length?item.points.reduce((a,b)=>a+b,0)/item.points.length:0}))
  },[results])

  return <div className="dashboard-content">
    <div className="dashboard-section-heading"><div><h2>Grade & GPA Calculation</h2><p>Calculate grades using the selected class's configured grading scale.</p></div></div>
    {message&&<p role="status">{message}</p>}
    <div className="dashboard-card" style={{padding:24}}>
      <h3>Select Examination & Class</h3>
      <div style={{display:'flex',gap:12,flexWrap:'wrap'}}>
        <select value={examId} onChange={e=>{setExamId(e.target.value);setClassId('');setResults([])}}><option value="">Select Examination</option>{exams.map(e=><option key={e.exam_id} value={e.exam_id}>{e.exam_name} ({e.academic_year||'—'})</option>)}</select>
        <select value={classId} onChange={e=>{setClassId(e.target.value);setResults([])}} disabled={!examId}><option value="">Select Class</option>{assignedClasses.map(c=><option key={c.class_id} value={c.class_id}>{c.class_name}</option>)}</select>
        <button onClick={loadResults} disabled={loading}>{loading?'Loading...':'Load Results'}</button>
      </div>
    </div>
    <div className="dashboard-card" style={{padding:24,marginTop:24}}>
      <h3>Student Grade Sheet</h3>
      <div style={{overflowX:'auto'}}><table style={{width:'100%'}}><thead><tr><th>Student</th><th>Roll</th><th>Subject</th><th>Marks</th><th>Grade</th><th>Grade Point</th></tr></thead>
        <tbody>{!results.length?<tr><td colSpan="6">No results loaded.</td></tr>:results.map(item=><tr key={item.result_id}><td>{item.full_name}</td><td>{item.roll_number}</td><td>{item.subject_name}</td><td>{item.marks}</td><td>{item.calculated_grade}</td><td>{Number(item.calculated_point).toFixed(2)}</td></tr>)}</tbody>
      </table></div>
      <button onClick={saveGrades} disabled={!results.length||saving} style={{marginTop:20}}>{saving?'Saving...':'Save Grades & GPA'}</button>
    </div>
    {studentGpa.length>0&&<div className="dashboard-card" style={{padding:24,marginTop:24}}><h3>Class GPA Summary</h3><div style={{overflowX:'auto'}}><table style={{width:'100%'}}><thead><tr><th>Student</th><th>Roll</th><th>GPA</th></tr></thead><tbody>{studentGpa.map(item=><tr key={item.id}><td>{item.name}</td><td>{item.roll??'-'}</td><td>{item.gpa.toFixed(2)}</td></tr>)}</tbody></table></div></div>}
  </div>
}
export default GradeGPA
