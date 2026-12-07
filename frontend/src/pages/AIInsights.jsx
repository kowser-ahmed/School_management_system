import { useEffect, useState } from 'react'
import API from '../api/axios'
import './AIInsights.css'

function AIInsights() {
  const role = (sessionStorage.getItem('role') || '').toLowerCase()
  const [studentId, setStudentId] = useState('')
  const [message, setMessage] = useState('')
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [insights, setInsights] = useState(null)
  const canSelectStudent = ['admin', 'teacher', 'parent'].includes(role)

  const loadInsights = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await API.get('/ai/insights', {
        params: canSelectStudent && studentId ? { student_id: studentId } : {}
      })
      setInsights(response.data.data)
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load AI insights.')
      setInsights(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!canSelectStudent) loadInsights()
  }, [])

  const askChatbot = async (event) => {
    event.preventDefault()
    if (!chatInput.trim()) return
    setChatLoading(true)
    setMessage('')
    try {
      const response = await API.post('/ai/chat', {
        message: chatInput,
        ...(canSelectStudent && studentId ? { student_id: Number(studentId) } : {})
      })
      setMessage(response.data.answer)
    } catch (err) {
      setMessage(err.response?.data?.message || 'Chatbot could not answer right now.')
    } finally {
      setChatLoading(false)
    }
  }

  const statusLabel = (status) => ({
    low: 'Low risk', medium: 'Medium risk', high: 'High risk',
    normal: 'No anomaly detected', anomaly: 'Anomaly detected',
    insufficient_data: 'Insufficient data', available: 'Available'
  }[status] || status || 'Not available')

  const Card = ({ title, status, children }) => (
    <section className="ai-insight-card">
      <div className="ai-insight-card-head">
        <h3>{title}</h3>
        <span className={'ai-status ' + (status || '')}>{statusLabel(status)}</span>
      </div>
      {children}
    </section>
  )

  return (
    <div className="ai-insights-page">
      <div className="ai-page-heading">
        <div>
          <h2>AI Student Insights</h2>
          <p>Analysis based on actual school attendance and published exam records.</p>
        </div>
        <button onClick={loadInsights} disabled={loading}>{loading ? 'Refreshing...' : 'Refresh analysis'}</button>
      </div>

      {canSelectStudent && (
        <form className="ai-student-select" onSubmit={(e) => { e.preventDefault(); loadInsights() }}>
          <label htmlFor="ai-student-id">Student ID</label>
          <input id="ai-student-id" value={studentId} onChange={(e) => setStudentId(e.target.value)} placeholder="Enter student ID" required />
          <button type="submit" disabled={loading}>Load student</button>
        </form>
      )}

      {error && <div className="ai-error">{error}</div>}
      {loading && <p className="ai-muted">Analyzing current database records...</p>}

      {insights && (
        <>
          <div className="ai-student-banner">
            <strong>{insights.progressReport?.student_name || 'Student academic profile'}</strong>
            <span>Attendance records: {insights.attendance.total_records}</span>
            <span>Generated: {new Date(insights.generated_at || Date.now()).toLocaleString()}</span>
          </div>

          <div className="ai-insight-grid">
            <Card title="Student Performance Risk" status={insights.performanceRisk.status}>
              <p>{insights.performanceRisk.message}</p>
              {insights.performanceRisk.overall_average != null && <p><b>Overall published average:</b> {insights.performanceRisk.overall_average}%</p>}
              {insights.performanceRisk.latest_exam_average != null && <p><b>Latest exam average:</b> {insights.performanceRisk.latest_exam_average}%</p>}
            </Card>
            <Card title="Attendance Anomaly Detection" status={insights.attendanceAnomaly.status}>
              <p>{insights.attendanceAnomaly.message}</p>
              <p><b>Recorded attendance:</b> {insights.attendance.attendance_percentage == null ? 'No records' : insights.attendance.attendance_percentage + '%'}</p>
              {insights.attendanceAnomaly.recent_attendance != null && <p><b>Recent attendance:</b> {insights.attendanceAnomaly.recent_attendance}%</p>}
            </Card>
            <Card title="Automatic Progress Report" status={insights.progressReport.status}>
              <p>{insights.progressReport.summary}</p>
              <p><b>Recommendation:</b> {insights.progressReport.recommendation}</p>
              {insights.progressReport.strongest_subjects?.length > 0 && <p><b>Stronger subjects:</b> {insights.progressReport.strongest_subjects.map(x => x.subject_name).join(', ')}</p>}
              {insights.progressReport.subjects_needing_support?.length > 0 && <p><b>Needs support:</b> {insights.progressReport.subjects_needing_support.map(x => x.subject_name).join(', ')}</p>}
            </Card>
          </div>
        </>
      )}

      <section className="ai-chat-card">
        <h3>School Academic Assistant</h3>
        <p>Ask about the selected student's attendance, published results, or progress report.</p>
        <form onSubmit={askChatbot}>
          <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="e.g. What is the attendance percentage?" maxLength={500} />
          <button type="submit" disabled={chatLoading || !chatInput.trim()}>{chatLoading ? 'Thinking...' : 'Ask'}</button>
        </form>
        {message && <div className="ai-chat-answer">{message}</div>}
      </section>

      <p className="ai-disclaimer">These are transparent rule-based indicators, not a clinically or statistically validated machine-learning prediction. Results are limited to records currently available in the school database.</p>
    </div>
  )
}

export default AIInsights
