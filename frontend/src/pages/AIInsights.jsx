import { useEffect, useState } from 'react'
import API from '../api/axios'
import './AIInsights.css'

const statusLabel = (status) => ({
  low: 'Low risk',
  medium: 'Medium risk',
  high: 'High risk',
  normal: 'No anomaly detected',
  anomaly: 'Anomaly detected',
  insufficient_data: 'Insufficient data',
  available: 'Available'
}[status] || status || 'Not available')

function InsightCard({ title, status, children }) {
  return (
    <section className="ai-insight-card">
      <div className="ai-insight-card-head">
        <h3>{title}</h3>
        <span className={'ai-status ' + (status || '')}>{statusLabel(status)}</span>
      </div>
      {children}
    </section>
  )
}

function AIInsights({ userRole = '' }) {
  const role = String(userRole).toLowerCase()
  const [studentId, setStudentId] = useState('')
  const [students, setStudents] = useState([])
  const [studentsLoading, setStudentsLoading] = useState(false)
  const [chatInput, setChatInput] = useState('')
  const [chatAnswer, setChatAnswer] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [loading, setLoading] = useState(role === 'student')
  const [error, setError] = useState('')
  const [insights, setInsights] = useState(null)
  const canSelectStudent = ['admin', 'teacher', 'parent'].includes(role)
  const hasSelectedStudent = !canSelectStudent || Boolean(studentId.trim())

  const loadInsights = async () => {
    if (!hasSelectedStudent) return
    setLoading(true)
    setError('')
    try {
      const response = await API.get('/ai/insights', {
        params: canSelectStudent && studentId ? { student_id: studentId } : {}
      })
      setInsights({
        ...response.data.data,
        generated_at: response.data.generated_at
      })
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load AI insights.')
      setInsights(null)
    } finally {
      setLoading(false)
    }
  }

  // Load only students visible to the signed-in role. The API scopes this list
  // for teachers and parents; the AI endpoint independently rechecks access.
  useEffect(() => {
    if (!['admin', 'teacher', 'parent'].includes(role)) return undefined
    let isMounted = true
    setStudentsLoading(true)
    API.get('/students')
      .then((response) => {
        if (!isMounted) return
        const rows = response.data?.data || []
        setStudents(rows)
        if (rows.length === 1) setStudentId(String(rows[0].student_id))
      })
      .catch((err) => {
        if (isMounted) setError(err.response?.data?.message || 'Could not load permitted students.')
      })
      .finally(() => {
        if (isMounted) setStudentsLoading(false)
      })
    return () => { isMounted = false }
  }, [role])

  // Student accounts can view their own insights without entering a student ID.
  // Start the request asynchronously so the effect does not synchronously update state.
  useEffect(() => {
    if (role !== 'student') return undefined

    let isMounted = true

    API.get('/ai/insights')
      .then((response) => {
        if (!isMounted) return
        setInsights({
          ...response.data.data,
          generated_at: response.data.generated_at
        })
        setError('')
      })
      .catch((err) => {
        if (!isMounted) return
        setError(err.response?.data?.message || 'Could not load AI insights.')
        setInsights(null)
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [role])

  const askChatbot = async (event) => {
    event.preventDefault()
    if (!chatInput.trim() || !hasSelectedStudent) return
    setChatLoading(true)
    setChatAnswer('')
    try {
      const response = await API.post('/ai/chat', {
        message: chatInput,
        ...(canSelectStudent && studentId ? { student_id: Number(studentId) } : {})
      })
      setChatAnswer(response.data.answer)
    } catch (err) {
      setChatAnswer(err.response?.data?.message || 'Chatbot could not answer right now.')
    } finally {
      setChatLoading(false)
    }
  }

  return (
    <div className="ai-insights-page">
      <div className="ai-page-heading">
        <div>
          <h2>AI Student Insights</h2>
          <p>Analysis based on actual school attendance and published exam records.</p>
        </div>
        <button onClick={loadInsights} disabled={loading || !hasSelectedStudent}>
          {loading ? 'Refreshing...' : 'Refresh analysis'}
        </button>
      </div>

      {canSelectStudent && (
        <form className="ai-student-select" onSubmit={(event) => { event.preventDefault(); loadInsights() }}>
          <label htmlFor="ai-student-id">Select student</label>
          <select
            id="ai-student-id"
            value={studentId}
            onChange={(event) => setStudentId(event.target.value)}
            required
            disabled={studentsLoading || students.length === 0}
          >
            <option value="">
              {studentsLoading ? 'Loading permitted students...' : 'Choose a student'}
            </option>
            {students.map((student) => (
              <option key={student.student_id} value={student.student_id}>
                {student.full_name} — ID {student.student_id}
              </option>
            ))}
          </select>
          <button type="submit" disabled={loading || studentsLoading || !studentId}>Load student</button>
        </form>
      )}

      {error && <div className="ai-error">{error}</div>}
      {loading && <p className="ai-muted">Analyzing current database records...</p>}

      {insights && (
        <>
          <div className="ai-student-banner">
            <strong>{insights.progressReport?.student_name || 'Student academic profile'}</strong>
            <span>Attendance records: {insights.attendance.total_records}</span>
            <span>
              Generated: {insights.generated_at
                ? new Date(insights.generated_at).toLocaleString()
                : 'Not available'}
            </span>
          </div>

          <div className="ai-insight-grid">
            <InsightCard title="Student Performance Risk" status={insights.performanceRisk.status}>
              <p>{insights.performanceRisk.message}</p>
              {insights.performanceRisk.overall_grade_point != null && (
                <p><b>Overall grade point:</b> {insights.performanceRisk.overall_grade_point}</p>
              )}
              {insights.performanceRisk.latest_exam_grade_point != null && (
                <p><b>Latest exam grade point:</b> {insights.performanceRisk.latest_exam_grade_point}</p>
              )}
              {insights.performanceRisk.risk_factors?.length > 0 && (
                <div className="ai-risk-factors">
                  <b>Risk factors:</b>
                  <ul>
                    {insights.performanceRisk.risk_factors.map((factor, index) => (
                      <li key={index}>{factor}</li>
                    ))}
                  </ul>
                </div>
              )}
            </InsightCard>

            <InsightCard title="Attendance Anomaly Detection" status={insights.attendanceAnomaly.status}>
              <p>{insights.attendanceAnomaly.message}</p>
              <p>
                <b>Recorded attendance:</b>{' '}
                {insights.attendance.attendance_percentage == null
                  ? 'No records'
                  : insights.attendance.attendance_percentage + '%'}
              </p>
              <p>
                <b>Records:</b> {insights.attendance.total_records}
                {' · '}Present: {insights.attendance.present_records ?? 0}
                {' · '}Absent: {insights.attendance.absent_records ?? 0}
                {' · '}Late: {insights.attendance.late_records ?? 0}
              </p>
              {insights.attendanceAnomaly.status === 'insufficient_data' && (
                <p><b>More records needed:</b> {insights.attendanceAnomaly.records_needed}</p>
              )}
              {insights.attendanceAnomaly.recent_attendance != null && (
                <p><b>Recent attendance:</b> {insights.attendanceAnomaly.recent_attendance}%</p>
              )}
            </InsightCard>

            <InsightCard title="Automatic Progress Report" status={insights.progressReport.status}>
              <p>{insights.progressReport.summary}</p>
              {insights.progressReport.average_percentage != null && (
                <p><b>Average percentage:</b> {insights.progressReport.average_percentage}%</p>
              )}
              <p><b>Recommendation:</b> {insights.progressReport.recommendation}</p>
              {insights.progressReport.subject_averages?.length > 0 && (
                <p>
                  <b>Subject average marks:</b>{' '}
                  {insights.progressReport.subject_averages
                    .map((item) => item.subject_name + ' (' + item.average_marks + ' marks' + (item.average_percentage == null ? '' : ', ' + item.average_percentage + '%') + ')')
                    .join(', ')}
                </p>
              )}
            </InsightCard>
          </div>
        </>
      )}

      <section className="ai-chat-card">
        <h3>School Academic Assistant</h3>
        <p>Ask about attendance, published results, progress, fees, or class routine for the selected student.</p>
        <form onSubmit={askChatbot}>
          <input
            value={chatInput}
            onChange={(event) => setChatInput(event.target.value)}
            placeholder="e.g. What is the attendance percentage?"
            maxLength={500}
          />
          <button type="submit" disabled={chatLoading || !chatInput.trim() || !hasSelectedStudent}>
            {chatLoading ? 'Thinking...' : 'Ask'}
          </button>
        </form>
        {chatAnswer && <div className="ai-chat-answer">{chatAnswer}</div>}
      </section>

      <p className="ai-disclaimer">
        These are transparent rule-based indicators, not a validated machine-learning prediction.
        Results are limited to records currently available in the school database.
      </p>
    </div>
  )
}

export default AIInsights
