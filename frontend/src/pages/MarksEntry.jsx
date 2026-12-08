import {useState,useEffect} from 'react'
import API from '../api/axios'
import './ExamModules.css'
export default function MarksEntry(){
 const [exams,setExams]=useState([]),[classes,setClasses]=useState([]),[sections,setSections]=useState([]),[subjects,setSubjects]=useState([]),[students,setStudents]=useState([]),[marks,setMarks]=useState({}),[message,setMessage]=useState('')
 const [filters,setFilters]=useState({exam_id:'',class_id:'',section_id:'',subject_id:''})
 useEffect(()=>{loadDropdowns()},[])
 const loadDropdowns=async()=>{try{const [a,b,c,d]=await Promise.all([API.get('/exams'),API.get('/classes'),API.get('/sections'),API.get('/subjects')]);setExams(a.data.data||[]);setClasses(b.data.data||[]);setSections(c.data.data||[]);setSubjects(d.data.data||[])}catch(e){console.error(e);setMessage('Failed to load dropdown data.')}}
 const selectedExam=exams.find(e=>String(e.exam_id)===filters.exam_id)
 const assignedIds=(selectedExam?.class_ids||[]).map(Number)
 const filteredClasses=classes.filter(c=>assignedIds.includes(Number(c.class_id)))
 const filteredSections=sections.filter(s=>String(s.class_id)===filters.class_id)
 const filteredSubjects=subjects.filter(s=>String(s.class_id)===filters.class_id)
 const change=e=>{const {name,value}=e.target;setFilters(p=>({...p,[name]:value,...(name==='exam_id'?{class_id:'',section_id:'',subject_id:''}:{}),...(name==='class_id'?{section_id:'',subject_id:''}:{}),...(name==='section_id'?{subject_id:''}:{})}));setStudents([]);setMarks({})}
 const loadStudents=async()=>{if(!filters.exam_id||!filters.class_id||!filters.section_id||!filters.subject_id){setMessage('Please select examination, class, section and subject.');return}try{const r=await API.get('/students',{params:{class_id:filters.class_id,section_id:filters.section_id}});const list=r.data.data||[];setStudents(list);const initial={};list.forEach(s=>{initial[s.student_id]={written_marks:'',mcq_marks:'',practical_marks:''}});setMarks(initial);setMessage(list.length?'':'No students found for this class and section.')}catch(e){console.error(e);setMessage(e.response?.data?.message||'Failed to load students.')}}
 const markChange=(id,field,value)=>setMarks(p=>({...p,[id]:{...p[id],[field]:value}}))
 const total=id=>{const m=marks[id]||{};return Number(m.written_marks||0)+Number(m.mcq_marks||0)+Number(m.practical_marks||0)}
 const save=async()=>{for(const s of students){if(total(s.student_id)>100){setMessage(`${s.full_name} এর মোট নম্বর 100-এর বেশি হতে পারবে না।`);return}}
 if(!students.length){setMessage('No students available.');return}
 try{for(const s of students){const m=marks[s.student_id]||{};await API.post('/results',{exam_id:Number(filters.exam_id),student_id:s.student_id,subject_id:Number(filters.subject_id),marks:total(s.student_id),grade:null,grade_point:null,remarks:null})}setMessage('Marks saved successfully.')}catch(e){console.error(e);setMessage(e.response?.data?.message||'Failed to save marks. Existing marks may already be saved for some students; reload before retrying.')}}
 return <div className="dashboard-content"><div className="dashboard-section-heading"><div><h2>Subject-wise Marks Entry</h2><p>Enter and manage student examination marks.</p></div></div>{message&&<p>{message}</p>}
 <div className="dashboard-card" style={{padding:24}}><h3>Select Examination Details</h3><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:16}}>
 <div><label>Examination</label><select name="exam_id" value={filters.exam_id} onChange={change}><option value="">Select Examination</option>{exams.map(e=><option key={e.exam_id} value={e.exam_id}>{e.exam_name}</option>)}</select></div>
 <div><label>Class</label><select name="class_id" value={filters.class_id} onChange={change} disabled={!filters.exam_id}><option value="">Select Class</option>{filteredClasses.map(c=><option key={c.class_id} value={c.class_id}>{c.class_name}</option>)}</select></div>
 <div><label>Section</label><select name="section_id" value={filters.section_id} onChange={change} disabled={!filters.class_id}><option value="">Select Section</option>{filteredSections.map(s=><option key={s.section_id} value={s.section_id}>{s.section_name}</option>)}</select></div>
 <div><label>Subject</label><select name="subject_id" value={filters.subject_id} onChange={change} disabled={!filters.class_id}><option value="">Select Subject</option>{filteredSubjects.map(s=><option key={s.subject_id} value={s.subject_id}>{s.subject_name}</option>)}</select></div>
 </div><button onClick={loadStudents} style={{marginTop:20}}>Load Students</button></div>
 <div className="dashboard-card" style={{padding:24,marginTop:24}}><h3>Student Marks List</h3><div style={{overflowX:'auto'}}><table style={{width:'100%'}}><thead><tr><th>Student ID</th><th>Student Name</th><th>Written</th><th>MCQ</th><th>Practical</th><th>Total</th></tr></thead><tbody>{!students.length?<tr><td colSpan="6">No students loaded.</td></tr>:students.map(s=><tr key={s.student_id}><td>{s.student_id}</td><td>{s.full_name}</td>{['written_marks','mcq_marks','practical_marks'].map(field=><td key={field}><input type="number" min="0" value={marks[s.student_id]?.[field]??''} onChange={e=>markChange(s.student_id,field,e.target.value)}/></td>)}<td>{total(s.student_id)}</td></tr>)}</tbody></table></div><button onClick={save} disabled={!students.length} style={{marginTop:20}}>Save Marks</button></div>
 </div>
}
