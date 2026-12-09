import { useEffect, useState } from 'react'
import API from '../api/axios'
import './ExamModules.css'

function StudentResult({ userRole = 'student' }) {
  const [students, setStudents] = useState([])
  const [studentId, setStudentId] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [results, setResults] = useState([])
  const [loadingStudents, setLoadingStudents] = useState(true)
  const [loadingResults, setLoadingResults] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    const loadLinkedStudents = async () => {
      try {
        setLoadingStudents(true)
        const response = await API.get('/students')
        const rows = response.data.data || []
        if (!active) return
        setStudents(rows)
        if (rows.length === 1) setStudentId(String(rows[0].student_id))
        if (rows.length === 0) setMessage(
          userRole === 'parent'
            ? 'No student is linked to this parent account yet. Please contact the administrator.'
            : 'Your student profile is not linked to this login. Please contact the administrator.'
        )
      } catch (error) {
        if (active) setMessage(error.response?.data?.message || 'Unable to load your student profile.')
      } finally {
        if (active) setLoadingStudents(false)
      }
    }
    loadLinkedStudents()
    return () => { active = false }
  }, [userRole])

  useEffect(() => {
    if (!studentId) {
      setResults([])
      return
    }
    let active = true
    const loadResults = async () => {
      try {
        setLoadingResults(true)
        setMessage('')
        const response = await API.get(`/results/student/${studentId}`)
        if (!active) return
        const rows = response.data.data || []
        const published = rows.filter(item => item.result_status === 'published')
        setResults(published)
        if (published.length === 0) setMessage('No published results are available for this student yet.')
      } catch (error) {
        if (active) setMessage(error.response?.data?.message || 'Failed to load published results.')
      } finally {
        if (active) setLoadingResults(false)
      }
    }
    loadResults()
    return () => { active = false }
  }, [studentId])

  const selectedStudent = students.find(item => String(item.student_id) === studentId)

  const handleStudentSearch = event => {
    event.preventDefault()
    const value = searchInput.trim()
    if (!/^\\d+$/.test(value)) {
      setMessage('Enter a valid Student ID.')
      setResults([])
      return
    }
    setStudentId(value)
  }

  if (loadingStudents) return <div className="exam-module-page"><p>Loading student profile...</p></div>

  return (
    <div className="exam-module-page">
      <h2>{userRole === 'parent' ? "Child's Results" : userRole === 'teacher' ? "Assigned Students' Results" : 'My Results'}</h2>
      <p>Only published results for students available to your account are displayed.</p>
      {userRole === 'admin' && (
        <form onSubmit={handleStudentSearch} style={{ display: 'flex', gap: 10, alignItems: 'end', flexWrap: 'wrap', margin: '16px 0' }}>
          <div>
            <label htmlFor="student-result-id">Student ID</label>
            <input id="student-result-id" type="text" inputMode="numeric" value={searchInput} onChange={event => setSearchInput(event.target.value)} placeholder="Enter Student ID" required />
          </div>
          <button type="submit" disabled={loadingResults}>Search Published Results</button>
        </form>
      )}
      {students.length > 1 && userRole !== 'admin' && (
        <div style={{ margin: '16px 0' }}>
          <label htmlFor="result-student">Select Student: </label>
          <select id="result-student" value={studentId} onChange={event => setStudentId(event.target.value)}>
            <option value="">Choose a student</option>
            {students.map(student => (
              <option key={student.student_id} value={student.student_id}>
                {student.full_name} {student.roll_number ? `(Roll: ${student.roll_number})` : ''}
              </option>
            ))}
          </select>
        </div>
      )}
      {selectedStudent && (
        <div className="dashboard-card" style={{ padding: '14px 18px', margin: '12px 0' }}>
          <strong>{selectedStudent.full_name}</strong>
          <span> · Roll: {selectedStudent.roll_number ?? 'N/A'}</span>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {loadingResults && <p>Loading published results...</p>}
      {!loadingResults && results.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead><tr><th>Exam</th><th>Subject</th><th>Marks</th><th>Grade</th><th>Grade Point</th></tr></thead>
            <tbody>
              {results.map(result => (
                <tr key={result.result_id}>
                  <td>{result.exam_name}</td><td>{result.subject_name}</td><td>{result.marks}</td>
                  <td>{result.grade || 'Not calculated'}</td><td>{result.grade_point ?? 'Not calculated'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default StudentResult
