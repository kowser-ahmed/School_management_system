import { useEffect, useMemo, useState } from 'react'
import API from '../api/axios'
import './ExamModules.css'

const emptyForm = { exam_id: '', class_id: '', section_id: '', subject_id: '', exam_date: '', start_time: '', end_time: '', room_number: '' }

function ExamSchedule() {
  const [exams, setExams] = useState([])
  const [classes, setClasses] = useState([])
  const [sections, setSections] = useState([])
  const [subjects, setSubjects] = useState([])
  const [schedules, setSchedules] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  const selectedExam = exams.find(item => String(item.exam_id) === form.exam_id)
  const availableSections = useMemo(() => sections.filter(item => String(item.class_id) === form.class_id), [sections, form.class_id])
  const availableSubjects = useMemo(() => subjects.filter(item => !item.class_id || String(item.class_id) === form.class_id), [subjects, form.class_id])

  const loadSchedules = async () => {
    try {
      const response = await API.get('/exam-schedules')
      setSchedules(response.data.data || [])
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to load exam schedules.')
    }
  }

  useEffect(() => {
    Promise.all([API.get('/exams'), API.get('/classes'), API.get('/sections'), API.get('/subjects')])
      .then(([examRes, classRes, sectionRes, subjectRes]) => {
        setExams(examRes.data.data || [])
        setClasses(classRes.data.data || [])
        setSections(sectionRes.data.data || [])
        setSubjects(subjectRes.data.data || [])
      })
      .catch(error => setMessage(error.response?.data?.message || 'Failed to load dropdown data.'))
    loadSchedules()
  }, [])

  const change = event => {
    const { name, value } = event.target
    setForm(previous => ({
      ...previous,
      [name]: value,
      ...(name === 'exam_id' ? {
        class_id: String(exams.find(item => String(item.exam_id) === value)?.class_id || ''),
        section_id: '',
        subject_id: '',
      } : {}),
      ...(name === 'class_id' ? { section_id: '', subject_id: '' } : {}),
    }))
  }

  const submit = async event => {
    event.preventDefault()
    if (form.end_time <= form.start_time) {
      setMessage('End time must be later than start time.')
      return
    }
    try {
      setSaving(true)
      await API.post('/exam-schedules', {
        exam_id: Number(form.exam_id),
        section_id: Number(form.section_id),
        subject_id: Number(form.subject_id),
        exam_date: form.exam_date,
        start_time: form.start_time,
        end_time: form.end_time,
        room_number: form.room_number,
      })
      setMessage('Exam schedule created successfully.')
      setForm({ ...emptyForm })
      await loadSchedules()
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to create exam schedule.')
    } finally {
      setSaving(false)
    }
  }

  const remove = async id => {
    if (!window.confirm('Are you sure you want to delete this schedule?')) return
    try {
      await API.delete(`/exam-schedules/${id}`)
      setMessage('Schedule deleted successfully.')
      await loadSchedules()
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to delete schedule.')
    }
  }

  return (
    <div className="dashboard-content">
      <div className="dashboard-section-heading"><div><h2>Exam Schedule Management</h2><p>Create and manage examination schedules by class and section.</p></div></div>
      {message && <p role="status">{message}</p>}
      <div className="dashboard-card" style={{ padding: 24 }}>
        <h3>Create Exam Schedule</h3>
        <form onSubmit={submit}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
            <label>Examination<select name="exam_id" value={form.exam_id} onChange={change} required><option value="">Select Examination</option>{exams.map(item => <option key={item.exam_id} value={item.exam_id}>{item.exam_name}</option>)}</select></label>
            <label>Class<select name="class_id" value={form.class_id} onChange={change} required disabled={!form.exam_id}><option value="">Select Class</option>{classes.filter(item => !selectedExam || String(item.class_id) === String(selectedExam.class_id)).map(item => <option key={item.class_id} value={item.class_id}>{item.class_name}</option>)}</select></label>
            <label>Section<select name="section_id" value={form.section_id} onChange={change} required disabled={!form.class_id}><option value="">Select Section</option>{availableSections.map(item => <option key={item.section_id} value={item.section_id}>{item.section_name}</option>)}</select></label>
            <label>Subject<select name="subject_id" value={form.subject_id} onChange={change} required disabled={!form.class_id}><option value="">Select Subject</option>{availableSubjects.map(item => <option key={item.subject_id} value={item.subject_id}>{item.subject_name}</option>)}</select></label>
            <label>Exam Date<input type="date" name="exam_date" value={form.exam_date} onChange={change} required /></label>
            <label>Start Time<input type="time" name="start_time" value={form.start_time} onChange={change} required /></label>
            <label>End Time<input type="time" name="end_time" value={form.end_time} onChange={change} required /></label>
            <label>Room Number<input name="room_number" value={form.room_number} onChange={change} placeholder="Enter room number" /></label>
          </div>
          <button type="submit" disabled={saving} style={{ marginTop: 20 }}>{saving ? 'Saving...' : 'Create Schedule'}</button>
        </form>
      </div>
      <div className="dashboard-card" style={{ padding: 24, marginTop: 24 }}>
        <h3>Exam Schedule List</h3>
        <div style={{ overflowX: 'auto' }}><table style={{ width: '100%' }}><thead><tr><th>Examination</th><th>Class</th><th>Section</th><th>Subject</th><th>Date</th><th>Start</th><th>End</th><th>Room</th><th>Action</th></tr></thead>
          <tbody>{schedules.length === 0 ? <tr><td colSpan="9">No exam schedules found.</td></tr> : schedules.map(item => <tr key={item.schedule_id}>
            <td>{item.exam_name}</td><td>{item.class_name}</td><td>{item.section_name || 'All sections'}</td><td>{item.subject_name}</td><td>{item.exam_date?.slice(0, 10)}</td><td>{item.start_time}</td><td>{item.end_time}</td><td>{item.room_number || item.room || '-'}</td><td><button onClick={() => remove(item.schedule_id)}>Delete</button></td>
          </tr>)}</tbody>
        </table></div>
      </div>
    </div>
  )
}

export default ExamSchedule
