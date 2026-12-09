import { useEffect, useMemo, useState } from 'react'
import API from '../api/axios'
import './ExamModules.css'

export default function GradeGPA() {
  const [exams, setExams] = useState([])
  const [classes, setClasses] = useState([])
  const [results, setResults] = useState([])
  const [examId, setExamId] = useState('')
  const [classId, setClassId] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    Promise.all([API.get('/exams'), API.get('/classes')])
      .then(([examResponse, classResponse]) => {
        setExams(examResponse.data.data || [])
        setClasses(classResponse.data.data || [])
      })
      .catch(error => setMessage(error.response?.data?.message || 'Failed to load examination data.'))
  }, [])

  const selectedExam = exams.find(item => String(item.exam_id) === String(examId))
  const assignedIds = useMemo(() => {
    if (!selectedExam) return []
    const raw = Array.isArray(selectedExam.class_ids)
      ? selectedExam.class_ids
      : typeof selectedExam.class_ids === 'string'
        ? selectedExam.class_ids.split(',')
        : selectedExam.class_id != null ? [selectedExam.class_id] : []
    return [...new Set(raw.map(Number).filter(id => Number.isInteger(id) && id > 0))]
  }, [selectedExam])
  const assignedClasses = classes.filter(item => assignedIds.includes(Number(item.class_id)))

  const studentSummaries = useMemo(() => {
    const grouped = new Map()
    results.forEach(item => {
      const key = String(item.student_id)
      if (!grouped.has(key)) grouped.set(key, {
        student_id: item.student_id,
        full_name: item.full_name,
        roll_number: item.roll_number,
        total_points: 0,
        subject_count: 0,
        failed: false
      })
      const row = grouped.get(key)
      if (item.grade_point !== null && item.grade_point !== undefined) {
        row.total_points += Number(item.grade_point)
        row.subject_count += 1
      }
      if (String(item.grade || '').toUpperCase() === 'F' || String(item.remarks || '').toLowerCase() === 'fail') {
        row.failed = true
      }
    })
    return [...grouped.values()].map(row => ({
      ...row,
      gpa: row.subject_count ? (row.total_points / row.subject_count).toFixed(2) : 'N/A'
    }))
  }, [results])

  const loadResults = async () => {
    if (!examId || !classId) {
      setMessage('Please select an examination and class.')
      return
    }
    setLoading(true)
    setMessage('')
    try {
      const response = await API.get(`/results/exam/${examId}`, { params: { class_id: classId } })
      setResults(response.data.data || [])
      if (!(response.data.data || []).length) setMessage('No results found for this examination and class.')
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to load results.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="dashboard-content">
      <div className="dashboard-section-heading">
        <div><h2>Grade & GPA Report</h2><p>View grades calculated from each class's configured grading scale.</p></div>
      </div>
      {message && <p role="status">{message}</p>}
      <div className="dashboard-card" style={{ padding: 24 }}>
        <h3>Select Examination</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 16 }}>
          <label>Examination
            <select value={examId} onChange={event => { setExamId(event.target.value); setClassId(''); setResults([]) }}>
              <option value="">Select Examination</option>
              {exams.map(exam => <option key={exam.exam_id} value={exam.exam_id}>{exam.exam_name} — {exam.academic_year || ''}</option>)}
            </select>
          </label>
          <label>Class
            <select value={classId} onChange={event => { setClassId(event.target.value); setResults([]) }} disabled={!examId}>
              <option value="">Select Class</option>
              {assignedClasses.map(item => <option key={item.class_id} value={item.class_id}>{item.class_name}</option>)}
            </select>
          </label>
        </div>
        <button type="button" onClick={loadResults} disabled={loading || !examId || !classId} style={{ marginTop: 16 }}>
          {loading ? 'Loading...' : 'Load Grade & GPA'}
        </button>
      </div>

      {results.length > 0 && <>
        <div className="dashboard-card" style={{ padding: 24, marginTop: 20 }}>
          <h3>Student GPA Summary</h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%' }}>
              <thead><tr><th>Student</th><th>Roll</th><th>Subjects Graded</th><th>GPA (Average)</th><th>Status</th></tr></thead>
              <tbody>{studentSummaries.map(student => <tr key={student.student_id}>
                <td>{student.full_name}</td><td>{student.roll_number ?? '-'}</td><td>{student.subject_count}</td><td>{student.gpa}</td><td>{student.failed ? 'Fail' : 'Pass'}</td>
              </tr>)}</tbody>
            </table>
          </div>
          <p><small>GPA shown here is the arithmetic average of the saved subject grade points for this exam. A student with any F grade is marked Fail.</small></p>
        </div>
        <div className="dashboard-card" style={{ padding: 24, marginTop: 20 }}>
          <h3>Subject-wise Grade Sheet</h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%' }}>
              <thead><tr><th>Student</th><th>Roll</th><th>Subject</th><th>Marks</th><th>Grade</th><th>Grade Point</th><th>Remarks</th></tr></thead>
              <tbody>{results.map(item => <tr key={item.result_id}>
                <td>{item.full_name}</td><td>{item.roll_number ?? '-'}</td><td>{item.subject_name}</td><td>{item.marks}</td><td>{item.grade || '-'}</td><td>{item.grade_point == null ? '-' : Number(item.grade_point).toFixed(2)}</td><td>{item.remarks || '-'}</td>
              </tr>)}</tbody>
            </table>
          </div>
        </div>
      </>}
    </div>
  )
}
