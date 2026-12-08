import { useEffect, useMemo, useState } from 'react'
import API from '../api/axios'
import './ExamModules.css'

const emptyForm = () => ({ exam_id: '', class_id: '', section_id: '', subject_id: '', exam_date: '', start_time: '', end_time: '', room: '' })
const list = value => Array.isArray(value) ? value : []

export default function ExamSchedule() {
  const [exams,setExams]=useState([]),[classes,setClasses]=useState([]),[sections,setSections]=useState([]),[subjects,setSubjects]=useState([]),[schedules,setSchedules]=useState([])
  const [message,setMessage]=useState(''),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[form,setForm]=useState(emptyForm)

  const loadDropdowns = async () => {
    setLoading(true)
    const results = await Promise.allSettled([API.get('/exams'),API.get('/classes'),API.get('/sections'),API.get('/subjects')])
    const setters = [setExams,setClasses,setSections,setSubjects]
    const names = ['examinations','classes','sections','subjects']
    const failed = []
    results.forEach((result,index) => {
      if(result.status==='fulfilled') setters[index](list(result.value.data?.data))
      else { console.error('Failed to load '+names[index],result.reason); failed.push(names[index]) }
    })
    if(failed.length) setMessage('Could not load '+failed.join(', ')+'. Refresh and try again.')
    setLoading(false)
  }
  const loadSchedules = async () => {
    try { const r=await API.get('/exam-schedules'); setSchedules(list(r.data?.data)) }
    catch(e) { console.error(e); setMessage(e.response?.data?.message||'Failed to load exam schedules.') }
  }
  useEffect(()=>{loadDropdowns();loadSchedules()},[])

  const selectedExam=exams.find(e=>String(e.exam_id)===String(form.exam_id))
  const assignedClassIds=useMemo(()=>{
    if(!selectedExam) return []
    const raw=Array.isArray(selectedExam.class_ids)?selectedExam.class_ids:
      typeof selectedExam.class_ids==='string'?selectedExam.class_ids.split(','):
      selectedExam.class_id!=null?[selectedExam.class_id]:[]
    return [...new Set(raw.map(Number).filter(id=>Number.isInteger(id)&&id>0))]
  },[selectedExam])
  const filteredClasses=useMemo(()=>classes.filter(c=>assignedClassIds.includes(Number(c.class_id))),[classes,assignedClassIds])
  const filteredSections=useMemo(()=>sections.filter(s=>Number(s.class_id)===Number(form.class_id)),[sections,form.class_id])
  const filteredSubjects=useMemo(()=>subjects.filter(s=>s.class_id==null||Number(s.class_id)===Number(form.class_id)),[subjects,form.class_id])

  const change=e=>{
    const {name,value}=e.target
    setForm(p=>({...p,[name]:value,...(name==='exam_id'?{class_id:'',section_id:'',subject_id:''}:{}),...(name==='class_id'?{section_id:'',subject_id:''}:{})}))
  }
  const submit=async e=>{
    e.preventDefault();setMessage('')
    if(!assignedClassIds.includes(Number(form.class_id))){setMessage('Select a class assigned to this examination.');return}
    if(form.start_time&&form.end_time&&form.start_time>=form.end_time){setMessage('End time must be later than start time.');return}
    setSaving(true)
    try {
      await API.post('/exam-schedules',{...form,exam_id:Number(form.exam_id),class_id:Number(form.class_id),section_id:Number(form.section_id),subject_id:Number(form.subject_id)})
      setMessage('Exam schedule created successfully.');setForm(emptyForm());await loadSchedules()
    } catch(e){setMessage(e.response?.data?.message||'Failed to create exam schedule.')}
    finally{setSaving(false)}
  }
  const remove=async id=>{
    if(!window.confirm('Delete this schedule?'))return
    try{await API.delete('/exam-schedules/'+id);setMessage('Schedule deleted successfully.');await loadSchedules()}
    catch(e){setMessage(e.response?.data?.message||'Failed to delete schedule.')}
  }

  return <div className="dashboard-content">
    <div className="dashboard-section-heading"><div><h2>Exam Schedule Management</h2><p>Create class-wise examination schedules.</p></div><button type="button" onClick={()=>{loadDropdowns();loadSchedules()}}>Refresh</button></div>
    {message&&<p role="status">{message}</p>}
    <div className="dashboard-card" style={{padding:24}}>
      <h3>Create Exam Schedule</h3>
      <form onSubmit={submit}>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:16}}>
          <div><label htmlFor="schedule-exam">Examination</label><select id="schedule-exam" name="exam_id" value={form.exam_id} onChange={change} required disabled={loading}><option value="">Select Examination</option>{exams.map(e=><option key={e.exam_id} value={e.exam_id}>{e.exam_name} — {e.academic_year||'Year N/A'}{e.class_names?' ('+e.class_names+')':''}</option>)}</select></div>
          <div><label htmlFor="schedule-class">Class</label><select id="schedule-class" name="class_id" value={form.class_id} onChange={change} required disabled={!form.exam_id||loading||!filteredClasses.length}><option value="">{!form.exam_id?'Select examination first':filteredClasses.length?'Select Class':'No class assigned to this exam'}</option>{filteredClasses.map(c=><option key={c.class_id} value={c.class_id}>{c.class_name}</option>)}</select></div>
          <div><label htmlFor="schedule-section">Section</label><select id="schedule-section" name="section_id" value={form.section_id} onChange={change} required disabled={!form.class_id}><option value="">Select Section</option>{filteredSections.map(s=><option key={s.section_id} value={s.section_id}>{s.section_name}</option>)}</select></div>
          <div><label htmlFor="schedule-subject">Subject</label><select id="schedule-subject" name="subject_id" value={form.subject_id} onChange={change} required disabled={!form.class_id}><option value="">Select Subject</option>{filteredSubjects.map(s=><option key={s.subject_id} value={s.subject_id}>{s.subject_name}</option>)}</select></div>
          <div><label htmlFor="schedule-date">Exam Date</label><input id="schedule-date" type="date" name="exam_date" value={form.exam_date} onChange={change} required/></div>
          <div><label htmlFor="schedule-start">Start Time</label><input id="schedule-start" type="time" name="start_time" value={form.start_time} onChange={change} required/></div>
          <div><label htmlFor="schedule-end">End Time</label><input id="schedule-end" type="time" name="end_time" value={form.end_time} onChange={change} required/></div>
          <div><label htmlFor="schedule-room">Room Number</label><input id="schedule-room" name="room" value={form.room} onChange={change} placeholder="Enter room number"/></div>
        </div>
        <button type="submit" style={{marginTop:20}} disabled={saving||loading||!filteredClasses.length}>{saving?'Saving...':'Create Schedule'}</button>
      </form>
    </div>
    <div className="dashboard-card" style={{padding:24,marginTop:24}}>
      <h3>Exam Schedule List</h3><div style={{overflowX:'auto'}}><table style={{width:'100%'}}><thead><tr><th>Examination</th><th>Class</th><th>Section</th><th>Subject</th><th>Date</th><th>Start Time</th><th>End Time</th><th>Room</th><th>Action</th></tr></thead>
      <tbody>{!schedules.length?<tr><td colSpan="9">No exam schedules found.</td></tr>:schedules.map(s=><tr key={s.schedule_id}><td>{s.exam_name}</td><td>{s.class_name}</td><td>{s.section_name||'-'}</td><td>{s.subject_name}</td><td>{s.exam_date?.slice(0,10)}</td><td>{s.start_time}</td><td>{s.end_time}</td><td>{s.room||'-'}</td><td><button type="button" onClick={()=>remove(s.schedule_id)}>Delete</button></td></tr>)}</tbody></table></div>
    </div>
  </div>
}
