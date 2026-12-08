
import { useState, useEffect } from 'react'
import API from '../api/axios'
import './ExamModules.css'
function GradeGPA() {
  const [exams, setExams] = useState([])
  const [classes, setClasses] = useState([])
  const [classId, setClassId] = useState('')
  const [results, setResults] = useState([])
  const [examId, setExamId] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    loadExams()
    API.get('/classes').then(response => setClasses(response.data.data || [])).catch(() => {})
  }, [])

  const loadExams = async () => {
    try {
      const response = await API.get('/exams')
      setExams(response.data.data || [])
    } catch (error) {
      console.error(error)
      setMessage('Failed to load examinations.')
    }
  }

  const loadResults = async () => {
    if (!examId || !classId) {
      setMessage('Please select an examination and class.')
      return
    }

    try {
      const response = await API.get(`/results/exam/${examId}`, { params: { class_id: classId } })
      const data = response.data.data || []

      setResults(data.map(item => ({
        ...item,
        calculated_grade: item.grade,
        calculated_point: item.grade_point == null ? null : Number(item.grade_point)
      })))
      setMessage('')
    } catch (error) {
      console.error(error)
      setMessage('Failed to load results.')
    }
  }

  const saveGrades = async () => {
    try {
      for (const item of results) {
        await API.put(`/results/${item.result_id}`, {
          exam_id: item.exam_id,
          student_id: item.student_id,
          subject_id: item.subject_id,
          marks: item.marks,
          grade: item.calculated_grade,
          grade_point: item.calculated_point,
          remarks: item.remarks
        })
      }

      setMessage('Grades and GPA saved successfully.')
      loadResults()
    } catch (error) {
      console.error(error)
      setMessage(
        error.response?.data?.message || 'Failed to save grades.'
      )
    }
  }

  return (
    <div className="dashboard-content">
      <div className="dashboard-section-heading">
        <div>
          <h2>Grade & GPA Calculation</h2>
          <p>Calculate and manage student grades.</p>
        </div>
      </div>

      {message && <p>{message}</p>}

      <div className="dashboard-card" style={{ padding: '24px' }}>
        <h3>Select Examination & Class</h3>

        <select
          value={examId}
          onChange={e => setExamId(e.target.value)}
        >
          <option value="">Select Examination</option>

          {exams.map(exam => (
            <option key={exam.exam_id} value={exam.exam_id}>
              {exam.exam_name}
            </option>
          ))}
        </select>
        <select value={classId} onChange={e => setClassId(e.target.value)} disabled={!examId}>
          <option value="">Select Class</option>
          {classes.filter(item => (exams.find(exam => String(exam.exam_id) === examId)?.class_ids || []).map(Number).includes(Number(item.class_id))).map(item => <option key={item.class_id} value={item.class_id}>{item.class_name}</option>)}
        </select>
        <button onClick={loadResults} style={{ marginLeft: '12px' }}>
          Load Results
        </button>
      </div>

      <div
        className="dashboard-card"
        style={{ padding: '24px', marginTop: '24px' }}
      >
        <h3>Student Grade Sheet</h3>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%' }}>
            <thead>
              <tr>
                <th>Student Name</th>
                <th>Roll</th>
                <th>Subject</th>
                <th>Marks</th>
                <th>Grade</th>
                <th>Grade Point</th>
              </tr>
            </thead>

            <tbody>
              {results.length === 0 ? (
                <tr>
                  <td colSpan="6">No results loaded.</td>
                </tr>
              ) : (
                results.map(item => (
                  <tr key={item.result_id}>
                    <td>{item.full_name}</td>
                    <td>{item.roll_number}</td>
                    <td>{item.subject_name}</td>
                    <td>{item.marks}</td>
                    <td>{item.calculated_grade || '-'}</td>
                    <td>{item.calculated_point == null ? '-' : item.calculated_point.toFixed(2)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <button
          onClick={saveGrades}
          disabled={results.length === 0}
          style={{ marginTop: '20px' }}
        >
          Save Grades & GPA
        </button>
      </div>
    </div>
  )
}

export default GradeGPA
