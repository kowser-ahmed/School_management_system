import { useEffect, useState } from 'react'
import API from '../api/axios'

function ParentStudentLinks() {
  const [data, setData] = useState({ parents: [], students: [], links: [] })
  const [parentId, setParentId] = useState('')
  const [studentId, setStudentId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const load = async () => {
    try {
      setLoading(true)
      const response = await API.get('/parent-students')
      setData(response.data.data || { parents: [], students: [], links: [] })
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to load parent-student links.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const linkStudent = async (event) => {
    event.preventDefault()
    if (!parentId || !studentId) {
      setMessage('Please select both a parent and a student.')
      return
    }
    try {
      setSaving(true)
      await API.post('/parent-students', { parent_user_id: Number(parentId), student_id: Number(studentId) })
      setMessage('Parent and student linked successfully.')
      setParentId('')
      setStudentId('')
      await load()
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to create link.')
    } finally {
      setSaving(false)
    }
  }

  const removeLink = async (id) => {
    if (!window.confirm('Remove this parent-student relationship?')) return
    try {
      await API.delete(`/parent-students/${id}`)
      setMessage('Link removed successfully.')
      await load()
    } catch (error) {
      setMessage(error.response?.data?.message || 'Unable to remove link.')
    }
  }

  return (
    <div className="dashboard-content">
      <div className="dashboard-section-heading">
        <div><h2>Parent–Student Linking</h2><p>Connect verified parent accounts with their children.</p></div>
      </div>
      {message && <div className="dashboard-card" style={{ padding: 14, marginBottom: 16 }}>{message}</div>}
      <div className="dashboard-card" style={{ padding: 22, marginBottom: 20 }}>
        <h3>Create a relationship</h3>
        <form onSubmit={linkStudent} style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
          <label style={{ display: 'grid', gap: 6 }}>Parent account
            <select value={parentId} onChange={e => setParentId(e.target.value)} required>
              <option value="">Select parent</option>
              {data.parents.map(parent => <option key={parent.user_id} value={parent.user_id}>{parent.full_name} {parent.email ? `(${parent.email})` : ''}</option>)}
            </select>
          </label>
          <label style={{ display: 'grid', gap: 6 }}>Student
            <select value={studentId} onChange={e => setStudentId(e.target.value)} required>
              <option value="">Select student</option>
              {data.students.map(student => <option key={student.student_id} value={student.student_id}>{student.full_name} · ID {student.student_id}{student.student_code ? ` · ${student.student_code}` : ''}</option>)}
            </select>
          </label>
          <button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Link Parent & Student'}</button>
        </form>
      </div>
      <div className="dashboard-card" style={{ padding: 22 }}>
        <h3>Existing links ({data.links.length})</h3>
        {loading ? <p>Loading...</p> : data.links.length === 0 ? <p>No parent-student links have been created.</p> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%' }}>
              <thead><tr><th>Parent</th><th>Student</th><th>Student Code</th><th>Action</th></tr></thead>
              <tbody>{data.links.map(link => <tr key={link.id}><td>{link.parent_name}</td><td>{link.student_name}</td><td>{link.student_code || '—'}</td><td><button type="button" onClick={() => removeLink(link.id)}>Remove</button></td></tr>)}</tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default ParentStudentLinks
