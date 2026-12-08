import { useEffect, useMemo, useState } from 'react'
import API from '../api/axios'
import './ExamModules.css'

const list = value => Array.isArray(value) ? value : []
const emptyMarks = () => ({ written_marks: '', mcq_marks: '', practical_marks: '' })

export default function MarksEntry() {
  const [exams,setExams]=useState([])
  const [classes,setClasses]=useState([])
  const [sections,setSections]=useState([])
  const [subjects,setSubjects]=useState([])
  const [students,setStudents]=useState([])
  const [marks,setMarks]=useState({})
  const [message,setMessage]=useState('')
  const [loading,setLoading]=useState(true)
  const [loadingStudents,setLoadingStudents]=useState(false)
  const [saving,setSaving]=useState(false)
  const [filters,setFilters]=useState({exam_id:'',class_id:'',section_id:'',subject_id:''})

  const loadDropdowns=async()=>{
    setLoading(true)
    const responses=await Promise.allSettled([API.get('/exams'),API.get('/classes'),API.get('/sections'),API.get('/subjects')])
    const setters=[setExams,setClasses,setSections,setSubjects]
    const labels=['examinations','classes','sections','subjects']
    const failed=[]
    responses.forEach((response,index)=>{
      if(response.status==='fulfilled') setters[index](list(response.value.data?.data))
      else {console.error('Failed to load '+labels[index],response.reason);failed.push(labels[index])}
    })
    if(failed.length)setMessage('Could not load '+failed.join(', ')+'. Refresh and try again.')
    setLoading(false)
  }

  useEffect(()=>{loadDropdowns()},[])

  const selectedExam=exams.find(exam=>String(exam.exam_id)===String(filters.exam_id))
  const assignedIds=useMemo(()=>{
    if(!selectedExam)return []
    const raw=Array.isArray(selectedExam.class_ids)?selectedExam.class_ids:
      typeof selectedExam.class_ids==='string'?selectedExam.class_ids.split(','):
      selectedExam.class_id!=null?[selectedExam.class_id]:[]
    return [...new Set(raw.map(Number).filter(id=>Number.isInteger(id)&&id>0))]
  },[selectedExam])
  const filteredClasses=useMemo(()=>classes.filter(item=>assignedIds.includes(Number(item.class_id))),[classes,assignedIds])
  const filteredSections=useMemo(()=>sections.filter(item=>Number(item.class_id)===Number(filters.class_id)),[sections,filters.class_id])
  const filteredSubjects=useMemo(()=>subjects.filter(item=>item.class_id==null||Number(item.class_id)===Number(filters.class_id)),[subjects,filters.class_id])

  const change=event=>{
    const {name,value}=event.target
    setFilters(previous=>({...previous,[name]:value,
      ...(name==='exam_id'?{class_id:'',section_id:'',subject_id:''}:{}),
      ...(name==='class_id'?{section_id:'',subject_id:''}:{}),
      ...(name==='section_id'?{subject_id:''}:{})
    }))
    setStudents([])
    setMarks({})
    setMessage('')
  }

  const loadStudents=async()=>{
    if(!filters.exam_id||!filters.class_id||!filters.section_id||!filters.subject_id){
      setMessage('Please select examination, class, section and subject.')
      return
    }
    if(!assignedIds.includes(Number(filters.class_id))){
      setMessage('The selected class is not assigned to this examination.')
      return
    }
    setLoadingStudents(true)
    setMessage('')
    try{
      const response=await API.get('/students',{params:{class_id:filters.class_id,section_id:filters.section_id}})
      const rows=list(response.data?.data)
      setStudents(rows)
      const initial={}
      rows.forEach(student=>{initial[student.student_id]={...emptyMarks()}})
      setMarks(initial)
      setMessage(rows.length?'Students loaded.':'No students found for this class and section.')
    }catch(error){
      console.error(error)
      setMessage(error.response?.data?.message||'Failed to load students.')
    }finally{setLoadingStudents(false)}
  }

  const markChange=(studentId,field,value)=>setMarks(previous=>({...previous,[studentId]:{...previous[studentId],[field]:value}}))
  const total=studentId=>{
    const current=marks[studentId]||{}
    return Number(current.written_marks||0)+Number(current.mcq_marks||0)+Number(current.practical_marks||0)
  }

  const save=async()=>{
    if(!students.length){setMessage('Load students before saving marks.');return}
    for(const student of students){
      const current=marks[student.student_id]||emptyMarks()
      const values=[current.written_marks,current.mcq_marks,current.practical_marks]
      if(values.some(value=>value!==''&&(!Number.isFinite(Number(value))||Number(value)<0))){
        setMessage('Marks must be valid non-negative numbers.')
        return
      }
      if(total(student.student_id)>100){
        setMessage(student.full_name+' এর মোট নম্বর 100-এর বেশি হতে পারবে না।')
        return
      }
    }
    setSaving(true)
    setMessage('')
    let saved=0
    try{
      for(const student of students){
        const current=marks[student.student_id]||emptyMarks()
        await API.post('/results',{
          exam_id:Number(filters.exam_id),
          student_id:Number(student.student_id),
          subject_id:Number(filters.subject_id),
          marks:total(student.student_id),
          grade:null,
          grade_point:null,
          remarks:null
        })
        saved++
      }
      setMessage('Successfully saved marks for '+saved+' students.')
    }catch(error){
      console.error(error)
      setMessage((error.response?.data?.message||'Failed to save marks.')+' Saved '+saved+' of '+students.length+' students. Do not submit again until you check the existing results.')
    }finally{setSaving(false)}
  }

  return <div className="dashboard-content">
    <div className="dashboard-section-heading"><div><h2>Subject-wise Marks Entry</h2><p>Enter and manage student examination marks.</p></div><button type="button" onClick={loadDropdowns}>Refresh</button></div>
    {message&&<p role="status">{message}</p>}
    <div className="dashboard-card" style={{padding:24}}>
      <h3>Select Examination Details</h3>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:16}}>
        <div><label htmlFor="marks-exam">Examination</label><select id="marks-exam" name="exam_id" value={filters.exam_id} onChange={change} disabled={loading}><option value="">Select Examination</option>{exams.map(exam=><option key={exam.exam_id} value={exam.exam_id}>{exam.exam_name} — {exam.academic_year||'Year N/A'}{exam.class_names?' ('+exam.class_names+')':''}</option>)}</select></div>
        <div><label htmlFor="marks-class">Class</label><select id="marks-class" name="class_id" value={filters.class_id} onChange={change} disabled={!filters.exam_id||loading||!filteredClasses.length}><option value="">{!filters.exam_id?'Select examination first':filteredClasses.length?'Select Class':'No class assigned to this exam'}</option>{filteredClasses.map(item=><option key={item.class_id} value={item.class_id}>{item.class_name}</option>)}</select></div>
        <div><label htmlFor="marks-section">Section</label><select id="marks-section" name="section_id" value={filters.section_id} onChange={change} disabled={!filters.class_id}><option value="">Select Section</option>{filteredSections.map(item=><option key={item.section_id} value={item.section_id}>{item.section_name}</option>)}</select></div>
        <div><label htmlFor="marks-subject">Subject</label><select id="marks-subject" name="subject_id" value={filters.subject_id} onChange={change} disabled={!filters.class_id}><option value="">Select Subject</option>{filteredSubjects.map(item=><option key={item.subject_id} value={item.subject_id}>{item.subject_name}</option>)}</select></div>
      </div>
      <button type="button" onClick={loadStudents} disabled={loading||loadingStudents||!filters.subject_id} style={{marginTop:20}}>{loadingStudents?'Loading...':'Load Students'}</button>
    </div>
    <div className="dashboard-card" style={{padding:24,marginTop:24}}>
      <h3>Student Marks List</h3>
      <div style={{overflowX:'auto'}}>
        <table style={{width:'100%'}}><thead><tr><th>Student ID</th><th>Student Name</th><th>Written</th><th>MCQ</th><th>Practical</th><th>Total</th></tr></thead>
          <tbody>{!students.length?<tr><td colSpan="6">No students loaded.</td></tr>:students.map(student=><tr key={student.student_id}><td>{student.student_id}</td><td>{student.full_name}</td>{['written_marks','mcq_marks','practical_marks'].map(field=><td key={field}><input type="number" min="0" max="100" value={marks[student.student_id]?.[field]??''} onChange={event=>markChange(student.student_id,field,event.target.value)}/></td>)}<td>{total(student.student_id)}</td></tr>)}</tbody>
        </table>
      </div>
      <button type="button" onClick={save} disabled={!students.length||saving} style={{marginTop:20}}>{saving?'Saving marks...':'Save Marks'}</button>
    </div>
  </div>
}
