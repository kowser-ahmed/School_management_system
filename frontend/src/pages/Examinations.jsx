import React, { useEffect, useState } from 'react'
import API from '../api/axios'
import './Examinations.css'
import './ExamModules.css'

const initialForm = () => ({
  exam_name: '',
  class_ids: [],
  academic_year: new Date().getFullYear().toString(),
  start_date: '',
  end_date: '',
  status: 'scheduled',
})

const Examinations = () => {
  const [exams, setExams] = useState([])
  const [classes, setClasses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState(initialForm)

  const loadData = async () => {
    try {
      setLoading(true)
      setError('')
      const [examResponse, classResponse] = await Promise.all([API.get('/exams'), API.get('/classes')])
      setExams(examResponse.data.data || [])
      setClasses(classResponse.data.data || [])
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load examinations. Please check API permissions.')
    } finally { setLoading(false) }
  }

  useEffect(() => { loadData() }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setMessage('')
    setError('')
    if (!form.class_ids.length) return setError('Select at least one class.')
    setSubmitting(true)
    try {
      const response = await API.post('/exams', form)
      setMessage(response.data.message || 'Shared examination created successfully!')
      setForm(initialForm())
      await loadData()
    } catch (err) { setError(err.response?.data?.message || 'Failed to create examination.') }
    finally { setSubmitting(false) }
  }

  const toggleClass = (classId) => {
    setForm(previous => ({
      ...previous,
      class_ids: previous.class_ids.includes(Number(classId))
        ? previous.class_ids.filter(id => id !== Number(classId))
        : [...previous.class_ids, Number(classId)]
    }))
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this examination?')) return
    setMessage(''); setError('')
    try { await API.delete(`/exams/${id}`); setMessage('Examination deleted successfully!'); await loadData() }
    catch (err) { setError(err.response?.data?.message || 'Failed to delete examination.') }
  }

  return (
    <div className="examinations-page">
      <div className="exam-page-header"><h2>Examinations Management</h2><p>Create one shared examination for multiple classes.</p></div>
      {message && <div className="exam-alert success">{message}</div>}
      {error && <div className="exam-alert error">{error}</div>}
      <div className="exam-card">
        <h3>Create New Examination</h3>
        <form onSubmit={handleSubmit}>
          <div className="exam-form-grid">
            <div className="exam-form-group">
              <label>Exam Name *</label>
              <input type="text" value={form.exam_name} onChange={e => setForm({...form, exam_name:e.target.value})} placeholder="Enter exam name" required />
            </div>
            <div className="exam-form-group">
              <label>Academic Year *</label>
              <input type="text" value={form.academic_year} onChange={e => setForm({...form, academic_year:e.target.value})} placeholder="Example: 2026" required />
            </div>
            <div className="exam-form-group">
              <label>Start Date</label>
              <input type="date" value={form.start_date} onChange={e => setForm({...form,start_date:e.target.value})} />
            </div>
            <div className="exam-form-group">
              <label>End Date</label>
              <input type="date" value={form.end_date} min={form.start_date || undefined} onChange={e => setForm({...form,end_date:e.target.value})} />
            </div>
            <div className="exam-form-group">
              <label>Status</label>
              <select value={form.status} onChange={e => setForm({...form,status:e.target.value})}>
                <option value="scheduled">Scheduled</option><option value="ongoing">Ongoing</option><option value="completed">Completed</option>
              </select>
            </div>
          </div>
          <div className="exam-form-group" style={{marginTop:16}}>
            <label>Assign Classes * (select one or more)</label>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))',gap:10,marginTop:8}}>
              {classes.map(item => <label key={item.class_id} style={{display:'flex',alignItems:'center',gap:8}}>
                <input type="checkbox" checked={form.class_ids.includes(Number(item.class_id))} onChange={()=>toggleClass(item.class_id)} />
                {item.class_name}
              </label>)}
            </div>
          </div>
          <button type="submit" className="exam-primary-btn" disabled={submitting}>{submitting ? 'Creating...' : '+ Create Shared Examination'}</button>
        </form>
      </div>
      <div className="exam-list-header"><h3>Examination List</h3></div>
      {loading ? <div className="exam-loading">Loading examinations...</div> : exams.length===0 ? <div className="exam-empty">No examinations found. Create your first examination above.</div> : (
        <div className="exam-table-wrapper"><table className="exam-table">
          <thead><tr><th>ID</th><th>Exam Name</th><th>Assigned Classes</th><th>Academic Year</th><th>Start Date</th><th>End Date</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>{exams.map(exam=><tr key={exam.exam_id}>
            <td>{exam.exam_id}</td><td>{exam.exam_name}</td><td>{exam.class_names || '-'}</td><td>{exam.academic_year || '-'}</td>
            <td>{exam.start_date ? new Date(exam.start_date).toLocaleDateString() : '-'}</td><td>{exam.end_date ? new Date(exam.end_date).toLocaleDateString() : '-'}</td><td>{exam.status}</td>
            <td><button onClick={()=>handleDelete(exam.exam_id)}>Delete</button></td>
          </tr>)}</tbody>
        </table></div>
      )}
    </div>
  )
}
export default Examinations
