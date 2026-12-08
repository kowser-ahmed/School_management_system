import {useState,useEffect} from 'react'
import API from '../api/axios'
import './ExamModules.css'
export default function ExamSchedule(){
 const [exams,setExams]=useState([]),[classes,setClasses]=useState([]),[sections,setSections]=useState([]),[subjects,setSubjects]=useState([]),[schedules,setSchedules]=useState([]),[message,setMessage]=useState('')
 const empty=()=>({exam_id:'',class_id:'',section_id:'',subject_id:'',exam_date:'',start_time:'',end_time:'',room:''})
 const [form,setForm]=useState(empty)
 useEffect(()=>{loadDropdowns();loadSchedules()},[])
 const loadDropdowns=async()=>{try{const [a,b,c,d]=await Promise.all([API.get('/exams'),API.get('/classes'),API.get('/sections'),API.get('/subjects')]);setExams(a.data.data||[]);setClasses(b.data.data||[]);setSections(c.data.data||[]);setSubjects(d.data.data||[])}catch(e){console.error(e);setMessage('Failed to load dropdown data.')}}
 const loadSchedules=async()=>{try{const r=await API.get('/exam-schedules');setSchedules(r.data.data||[])}catch(e){console.error(e)}}
 const change=e=>{const {name,value}=e.target;setForm(p=>({...p,[name]:value,...(name==='exam_id'?{class_id:'',section_id:'',subject_id:''}:{}),...(name==='class_id'?{section_id:'',subject_id:''}:{})}))}
 const assignedClassIds=exams.find(e=>String(e.exam_id)===form.exam_id)?.class_ids||[]
 const filteredClasses=classes.filter(c=>assignedClassIds.map(Number).includes(Number(c.class_id)))
 const filteredSections=sections.filter(s=>String(s.class_id)===form.class_id)
 const filteredSubjects=subjects.filter(s=>String(s.class_id)===form.class_id||s.class_id==null)
 const submit=async e=>{e.preventDefault();setMessage('');try{await API.post('/exam-schedules',form);setMessage('Exam schedule created successfully.');setForm(empty());await loadSchedules()}catch(e){setMessage(e.response?.data?.message||'Failed to create exam schedule.')}}
 const remove=async id=>{if(!window.confirm('Delete this schedule?'))return;try{await API.delete(`/exam-schedules/${id}`);setMessage('Schedule deleted successfully.');await loadSchedules()}catch(e){setMessage(e.response?.data?.message||'Failed to delete schedule.')}}
 return <div className="dashboard-content"><div className="dashboard-section-heading"><div><h2>Exam Schedule Management</h2><p>Create class-wise examination schedules.</p></div></div>{message&&<p>{message}</p>}
 <div className="dashboard-card" style={{padding:24}}><h3>Create Exam Schedule</h3><form onSubmit={submit}><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:16}}>
 <div><label>Examination</label><select name="exam_id" value={form.exam_id} onChange={change} required><option value="">Select Examination</option>{exams.map(e=><option key={e.exam_id} value={e.exam_id}>{e.exam_name}</option>)}</select></div>
 <div><label>Class</label><select name="class_id" value={form.class_id} onChange={change} required disabled={!form.exam_id}><option value="">Select Class</option>{filteredClasses.map(c=><option key={c.class_id} value={c.class_id}>{c.class_name}</option>)}</select></div>
 <div><label>Section</label><select name="section_id" value={form.section_id} onChange={change} required disabled={!form.class_id}><option value="">Select Section</option>{filteredSections.map(s=><option key={s.section_id} value={s.section_id}>{s.section_name}</option>)}</select></div>
 <div><label>Subject</label><select name="subject_id" value={form.subject_id} onChange={change} required disabled={!form.class_id}><option value="">Select Subject</option>{filteredSubjects.map(s=><option key={s.subject_id} value={s.subject_id}>{s.subject_name}</option>)}</select></div>
 <div><label>Exam Date</label><input type="date" name="exam_date" value={form.exam_date} onChange={change} required/></div><div><label>Start Time</label><input type="time" name="start_time" value={form.start_time} onChange={change} required/></div><div><label>End Time</label><input type="time" name="end_time" value={form.end_time} onChange={change} required/></div><div><label>Room Number</label><input name="room" value={form.room} onChange={change} placeholder="Enter room number"/></div>
 </div><button type="submit" style={{marginTop:20}}>Create Schedule</button></form></div>
 <div className="dashboard-card" style={{padding:24,marginTop:24}}><h3>Exam Schedule List</h3><div style={{overflowX:'auto'}}><table style={{width:'100%'}}><thead><tr><th>Examination</th><th>Class</th><th>Section</th><th>Subject</th><th>Date</th><th>Start Time</th><th>End Time</th><th>Room</th><th>Action</th></tr></thead><tbody>{!schedules.length?<tr><td colSpan="9">No exam schedules found.</td></tr>:schedules.map(s=><tr key={s.schedule_id}><td>{s.exam_name}</td><td>{s.class_name}</td><td>{s.section_name||'-'}</td><td>{s.subject_name}</td><td>{s.exam_date?.slice(0,10)}</td><td>{s.start_time}</td><td>{s.end_time}</td><td>{s.room}</td><td><button onClick={()=>remove(s.schedule_id)}>Delete</button></td></tr>)}</tbody></table></div></div>
 </div>
}
