import React,{useEffect,useState} from 'react'
import API from '../api/axios'
import './Examinations.css'
import './ExamModules.css'
const initialForm=()=>({exam_name:'',class_ids:[],academic_year:new Date().getFullYear().toString(),start_date:'',end_date:'',status:'scheduled'})
export default function Examinations(){
 const [exams,setExams]=useState([]),[classes,setClasses]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[message,setMessage]=useState(''),[submitting,setSubmitting]=useState(false),[selectedExistingId,setSelectedExistingId]=useState(''),[form,setForm]=useState(initialForm)
 const loadData=async()=>{try{setLoading(true);setError('');const [a,b]=await Promise.all([API.get('/exams'),API.get('/classes')]);setExams(a.data.data||[]);setClasses(b.data.data||[]);}catch(e){setError(e.response?.data?.message||'Failed to load examinations.')}finally{setLoading(false)}}
 useEffect(()=>{loadData()},[])
 const change=e=>setForm(p=>({...p,[e.target.name]:e.target.value}))
 const toggle=id=>setForm(p=>({...p,class_ids:p.class_ids.includes(id)?p.class_ids.filter(x=>x!==id):[...p.class_ids,id]}))
 const chooseExisting=id=>{setSelectedExistingId(id);const exam=exams.find(item=>String(item.exam_id)===String(id));if(!exam){setForm(initialForm());return;}setForm({exam_name:exam.exam_name||'',class_ids:(exam.class_ids||[]).map(Number),academic_year:String(exam.academic_year||new Date().getFullYear()),start_date:exam.start_date?.slice(0,10)||'',end_date:exam.end_date?.slice(0,10)||'',status:exam.status||'scheduled'});setMessage('Existing exam selected. Add any additional classes, then save to reuse this exam.');setError('')}
 const submit=async e=>{e.preventDefault();setError('');setMessage('');if(!form.class_ids.length){setError('Please select at least one class.');return;}setSubmitting(true);try{const r=await API.post('/exams',{...form,class_ids:form.class_ids,class_id:form.class_ids[0]});setMessage(r.data.message||'Examination created or updated successfully.');setForm(initialForm());setSelectedExistingId('');await loadData();}catch(err){setError(err.response?.data?.message||'Failed to create examination.')}finally{setSubmitting(false)}}
 const remove=async id=>{if(!window.confirm('Archive this examination? It will be hidden from active lists, while schedules, marks, settings and results are preserved.'))return;try{const response=await API.delete(`/exams/${id}`);setMessage(response.data.message||'Examination archived successfully.');await loadData();}catch(e){setError(e.response?.data?.message||'Failed to delete examination.')}}
 return <div className="examinations-page">
  <div className="exam-page-header"><h2>Examinations Management</h2><p>Create one examination and assign it to multiple classes.</p></div>
  {message&&<div className="exam-alert success">{message}</div>}{error&&<div className="exam-alert error">{error}</div>}
  <div className="exam-card"><h3>Create New or Reuse Examination</h3><form onSubmit={submit}>
   <div className="exam-form-grid">
    <div className="exam-form-group"><label>Use Existing Exam (optional)</label><select value={selectedExistingId} onChange={e=>chooseExisting(e.target.value)}><option value="">Create a new exam</option>{exams.map(exam=><option key={exam.exam_id} value={exam.exam_id}>{exam.exam_name} — {exam.academic_year}</option>)}</select><small>Select an existing exam to add classes without creating a duplicate.</small></div>
    <div className="exam-form-group"><label>Exam Name *</label><input name="exam_name" value={form.exam_name} onChange={change} placeholder="Enter exam name" required/></div>
    <div className="exam-form-group"><label>Classes * (select one or more)</label><div className="exam-class-checkboxes">{classes.map(c=><label key={c.class_id} className="exam-class-option"><input type="checkbox" checked={form.class_ids.includes(Number(c.class_id))} disabled={Boolean(selectedExistingId && (exams.find(item=>String(item.exam_id)===String(selectedExistingId))?.class_ids||[]).map(Number).includes(Number(c.class_id)))} onChange={()=>toggle(Number(c.class_id))}/>{c.class_name}</label>)}</div></div>
    <div className="exam-form-group"><label>Academic Year *</label><input name="academic_year" value={form.academic_year} onChange={change} required/></div>
    <div className="exam-form-group"><label>Start Date</label><input type="date" name="start_date" value={form.start_date} onChange={change}/></div>
    <div className="exam-form-group"><label>End Date</label><input type="date" name="end_date" value={form.end_date} onChange={change} min={form.start_date||undefined}/></div>
    <div className="exam-form-group"><label>Status</label><select name="status" value={form.status} onChange={change}><option value="scheduled">Scheduled</option><option value="ongoing">Ongoing</option><option value="completed">Completed</option></select></div>
   </div><button type="submit" className="exam-primary-btn" disabled={submitting}>{submitting?'Saving...':selectedExistingId?'Add Classes to Existing Exam':'+ Create Examination'}</button>
  </form></div>
  <div className="exam-list-header"><h3>Examination List</h3></div>
  {loading?<div className="exam-loading">Loading examinations...</div>:!exams.length?<div className="exam-empty">No examinations found.</div>:<div className="exam-table-wrapper"><table className="exam-table"><thead><tr><th>ID</th><th>Exam Name</th><th>Classes</th><th>Academic Year</th><th>Start Date</th><th>End Date</th><th>Status</th><th>Action</th></tr></thead><tbody>{exams.map(e=><tr key={e.exam_id}><td>{e.exam_id}</td><td>{e.exam_name}</td><td>{e.class_names||e.class_name||e.class_id}</td><td>{e.academic_year}</td><td>{e.start_date?.slice(0,10)||'-'}</td><td>{e.end_date?.slice(0,10)||'-'}</td><td><span className={`exam-status ${e.status}`}>{e.status}</span></td><td><button className="exam-delete-btn" onClick={()=>remove(e.exam_id)}>Delete</button></td></tr>)}</tbody></table></div>}
 </div>
}
