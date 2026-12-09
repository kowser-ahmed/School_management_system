
import { useEffect, useState } from 'react'
import API from '../api/axios'
import './ExamModules.css'

function ResultPublication() {
  const [exams, setExams] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')

  const fetchExams = async () => {
    try {
      const response = await API.get('/exams')
      setExams(response.data.data || [])
    } catch (error) {
      setMessage(
        error.response?.data?.message || 'Failed to load exams.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchExams()
  }, [])

  const examRows = exams.flatMap(exam => (exam.class_details || []).map(detail => ({ ...exam, ...detail })))

  const handlePublication = async (examId, classId, action) => {
    const actionText = action === 'publish' ? 'publish' : 'unpublish'

    if (!window.confirm(`Are you sure you want to ${actionText} this result?`)) {
      return
    }

    try {
      setMessage('')

      await API.put(`/exams/${examId}/${action}`, { class_id: classId })

      setMessage(
        action === 'publish'
          ? 'Result published successfully.'
          : 'Result unpublished successfully.'
      )

      await fetchExams()
    } catch (error) {
      setMessage(
        error.response?.data?.message || 'Publication action failed.'
      )
    }
  }

  const handleDeleteResults = async (examId, classId, examName, className) => {
    if (!window.confirm(`Delete all recorded results for ${examName} — ${className}? This cannot be undone.`)) return
    try {
      setMessage('')
      await API.delete(`/results/exam/${examId}/class`, { data: { class_id: classId } })
      setMessage('Class results deleted successfully.')
      await fetchExams()
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to delete class results.')
    }
  }

  if (loading) {
    return <p>Loading exams...</p>
  }

  return (
  <div className="exam-module-page">
      <h2>Result Publication</h2>

      {message && <p>{message}</p>}

      {examRows.length === 0 ? (
        <p>No exams found.</p>
      ) : (
        <table border="1" cellPadding="10" cellSpacing="0">
          <thead>
            <tr>
              <th>Exam Name</th>
              <th>Class</th>
              <th>Academic Year</th>
              <th>Result Status</th>
              <th>Published At</th>
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {examRows.map((exam) => (
              <tr key={`${exam.exam_id}-${exam.class_id}`}>
                <td>{exam.exam_name}</td>
                <td>{exam.class_name || exam.class_id}</td>
                <td>{exam.academic_year}</td>

                <td>
                  {exam.result_status || 'draft'}
                </td>

                <td>
                  {exam.published_at
                    ? new Date(exam.published_at).toLocaleString()
                    : 'Not published'}
                </td>

                <td>
                  {exam.result_status === 'published' ? (
                    <button
                      onClick={() =>
                        handlePublication(exam.exam_id, exam.class_id, 'unpublish')
                      }
                    >
                      Unpublish
                    </button>
                  ) : (
                    <button
                      onClick={() =>
                        handlePublication(exam.exam_id, exam.class_id, 'publish')
                      }
                    >
                      Publish
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteResults(exam.exam_id, exam.class_id, exam.exam_name, exam.class_name || `Class ${exam.class_id}`)}
                    style={{ marginLeft: 8 }}
                  >
                    Delete Results
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

export default ResultPublication
