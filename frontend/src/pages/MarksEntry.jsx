import { useEffect, useMemo, useState } from 'react'
import API from '../api/axios'
import './ExamModules.css'

const defaultGrades = [
  { grade_label: 'A+', min_percentage: 80, max_percentage: 100, grade_point: 5 },
  { grade_label: 'A', min_percentage: 70, max_percentage: 79.99, grade_point: 4 },
  { grade_label: 'A-', min_percentage: 60, max_percentage: 69.99, grade_point: 3.5 },
  { grade_label: 'B', min_percentage: 50, max_percentage: 59.99, grade_point: 3 },
  { grade_label: 'C', min_percentage: 40, max_percentage: 49.99, grade_point: 2 },
  { grade_label: 'D', min_percentage: 33, max_percentage: 39.99, grade_point: 1 },
  { grade_label: 'F', min_percentage: 0, max_percentage: 32.99, grade_point: 0 },
]

function MarksEntry() {
  const [exams, setExams] = useState([])
  const [classes, setClasses] = useState([])
  const [sections, setSections] = useState([])
  const [subjects, setSubjects] = useState([])
  const [students, setStudents] = useState([])
  const [marks, setMarks] = useState({})
  const [components, setComponents] = useState([{ component_name: 'Written', max_marks: 70 }, { component_name: 'MCQ', max_marks: 30 }])
  const [gradeScales, setGradeScales] = useState(defaultGrades)
  const [maxMarks, setMaxMarks] = useState('100')
  const [passMarks, setPassMarks] = useState('33')
  const [settingsLoaded, setSettingsLoaded] = useState(false)
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [filters, setFilters] = useState({ exam_id: '', class_id: '', section_id: '', subject_id: '' })

  useEffect(() => {
    Promise.all([API.get('/exams'), API.get('/classes'), API.get('/sections'), API.get('/subjects')])
      .then(([e, c, s, sub]) => {
        setExams(e.data.data || [])
        setClasses(c.data.data || [])
        setSections(s.data.data || [])
        setSubjects(sub.data.data || [])
      })
      .catch(error => setMessage(error.response?.data?.message || 'Failed to load dropdown data.'))
  }, [])

  const filteredSections = useMemo(() => sections.filter(item => String(item.class_id) === filters.class_id), [sections, filters.class_id])
  const filteredSubjects = useMemo(() => subjects.filter(item => !item.class_id || String(item.class_id) === filters.class_id), [subjects, filters.class_id])
  const selectedExam = exams.find(item => String(item.exam_id) === filters.exam_id)
  const selectedClass = classes.find(item => String(item.class_id) === filters.class_id)

  const changeFilter = (event) => {
    const { name, value } = event.target
    setFilters(previous => ({
      ...previous,
      [name]: value,
      ...(name === 'class_id' ? { section_id: '', subject_id: '' } : {}),
      ...(name === 'exam_id' ? { class_id: '', section_id: '', subject_id: '' } : {}),
    }))
    setStudents([])
    setMarks({})
    setSettingsLoaded(false)
    setMessage('')
  }

  const loadSettings = async () => {
    if (!filters.exam_id || !filters.class_id || !filters.subject_id) return
    try {
      const response = await API.get(`/exam-settings/${filters.exam_id}`, { params: { subject_id: filters.subject_id, class_id: filters.class_id } })
      const data = response.data.data || {}
      if (data.subject) {
        setMaxMarks(String(data.subject.max_marks))
        setPassMarks(String(data.subject.pass_marks))
        setComponents(data.components.map(item => ({ component_id: item.component_id, component_name: item.component_name, max_marks: String(item.max_marks) })))
        setGradeScales(data.grade_scales.length ? data.grade_scales.map(item => ({ ...item })) : defaultGrades)
        setSettingsLoaded(true)
      } else {
        setSettingsLoaded(false)
        setMessage('No marks settings found for this exam and subject. Configure the settings below and select Save Marks Settings.')
      }
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to load marks settings. Apply the database migration first.')
    }
  }

  const saveSettings = async () => {
    const totalComponentMax = components.reduce((sum, item) => sum + Number(item.max_marks || 0), 0)
    if (!filters.exam_id || !filters.subject_id) return setMessage('Select exam and subject first.')
    if (selectedExam && !(selectedExam.class_ids || []).map(Number).includes(Number(filters.class_id))) return setMessage("Selected class is not assigned to this examination.")
    if (Math.abs(totalComponentMax - Number(maxMarks)) > 0.001) return setMessage('The sum of component maximum marks must equal the subject maximum marks.')
    try {
      setSaving(true)
      const response = await API.put(`/exam-settings/${filters.exam_id}`, {
        class_id: Number(filters.class_id),
        subject_id: Number(filters.subject_id),
        max_marks: Number(maxMarks),
        pass_marks: Number(passMarks),
        components: components.map((item, index) => ({ ...item, max_marks: Number(item.max_marks), sort_order: index })),
        grade_scales: gradeScales.map((item, index) => ({ ...item, min_percentage: Number(item.min_percentage), max_percentage: Number(item.max_percentage), grade_point: Number(item.grade_point), sort_order: index })),
      })
      setSettingsLoaded(true)
      setMessage(response.data.message || 'Settings saved.')
      await loadSettings()
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to save settings.')
    } finally {
      setSaving(false)
    }
  }

  const loadStudents = async () => {
    if (!filters.exam_id || !filters.class_id || !filters.section_id || !filters.subject_id) {
      setMessage('Please select an exam, class, section, and subject.')
      return
    }
    if (selectedExam && !(selectedExam.class_ids || []).map(Number).includes(Number(filters.class_id))) {
      setMessage("Selected class is not assigned to this examination.")
      return
    }
    if (!settingsLoaded) {
      setMessage('Select an exam and subject, then save or load the marks settings before loading students.')
      return
    }
    try {
      setMessage('')
      const [studentResponse, resultResponse] = await Promise.all([
        API.get('/students'),
        API.get(`/results/exam/${filters.exam_id}`, { params: { class_id: filters.class_id } }),
      ])
      const list = (studentResponse.data.data || []).filter(student =>
        String(student.class_id) === filters.class_id &&
        String(student.section_id) === filters.section_id &&
        student.status === 'active'
      )
      const existing = (resultResponse.data.data || []).filter(item => String(item.subject_id) === filters.subject_id)
      const resultByStudent = new Map(existing.map(item => [String(item.student_id), item]))
      setStudents(list)
      const initial = {}
      for (const student of list) {
        const result = resultByStudent.get(String(student.student_id))
        const componentValues = {}
        for (const component of components) {
          const saved = result?.components?.find(item => Number(item.component_id) === Number(component.component_id))
          componentValues[component.component_id ?? component.component_name] = saved ? String(saved.marks) : ''
        }
        initial[student.student_id] = { result_id: result?.result_id, componentValues }
      }
      setMarks(initial)
      if (!settingsLoaded) setMessage('Students loaded. Save the marks settings before entering marks.')
      else setMessage(`${list.length} students loaded. Existing marks were restored where available.`)
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to load students and existing marks.')
    }
  }

  const changeMark = (studentId, component, value) => {
    const key = component.component_id ?? component.component_name
    setMarks(previous => ({
      ...previous,
      [studentId]: {
        ...previous[studentId],
        componentValues: { ...previous[studentId]?.componentValues, [key]: value },
      },
    }))
  }

  const totalFor = studentId => components.reduce((sum, component) => {
    const key = component.component_id ?? component.component_name
    return sum + Number(marks[studentId]?.componentValues?.[key] || 0)
  }, 0)

  const saveMarks = async () => {
    if (!settingsLoaded) return setMessage('Please save the marks settings before saving marks.')
    for (const student of students) {
      const row = marks[student.student_id]?.componentValues || {}
      for (const component of components) {
        const key = component.component_id ?? component.component_name
        const value = row[key]
        if (value === '' || value === undefined || value === null || !Number.isFinite(Number(value)) || Number(value) < 0) {
          return setMessage(`${student.full_name}: ${component.component_name} marks are required. Blank marks cannot be saved as zero.`)
        }
        if (Number(value) > Number(component.max_marks)) return setMessage(`${student.full_name}: marks for ${component.component_name} cannot exceed the maximum.`)
      }
      if (totalFor(student.student_id) > Number(maxMarks)) return setMessage(`${student.full_name}: total marks cannot exceed the subject maximum.`)
    }
    if (!students.length) return setMessage('No students available.')
    try {
      setSaving(true)
      const entries = students.map(student => ({
        student_id: student.student_id,
        components: components.map(component => ({
          component_id: component.component_id,
          marks: marks[student.student_id].componentValues[component.component_id ?? component.component_name],
        })),
      }))
      await API.post(`/results/batch/${filters.exam_id}/subject/${filters.subject_id}`, {
        class_id: Number(filters.class_id),
        section_id: Number(filters.section_id),
        entries,
      })
      setMessage('All marks saved/updated successfully. Existing result rows were updated, not duplicated.')
      await loadStudents()
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to save marks.')
    } finally {
      setSaving(false)
    }
  }

  const updateComponent = (index, field, value) => setComponents(previous => previous.map((item, i) => i === index ? { ...item, [field]: value } : item))
  const updateGrade = (index, field, value) => setGradeScales(previous => previous.map((item, i) => i === index ? { ...item, [field]: value } : item))

  return (
    <div className="dashboard-content">
      <div className="dashboard-section-heading">
        <div><h2>Exam & Result Management</h2><p>Configure grading, enter component-wise marks and update results.</p></div>
      </div>
      {message && <p role="status">{message}</p>}
      <div className="dashboard-card" style={{ padding: 24 }}>
        <h3>1. Select Examination</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 16 }}>
          <label>Examination<select name="exam_id" value={filters.exam_id} onChange={changeFilter}><option value="">Select Exam</option>{exams.map(item => <option key={item.exam_id} value={item.exam_id}>{item.exam_name}</option>)}</select></label>
          <label>Class<select name="class_id" value={filters.class_id} onChange={changeFilter} disabled={!filters.exam_id}><option value="">Select Class</option>{(selectedExam ? classes.filter(item => (selectedExam.class_ids || []).map(Number).includes(Number(item.class_id))) : classes).map(item => <option key={item.class_id} value={item.class_id}>{item.class_name}</option>)}</select></label>
          <label>Section<select name="section_id" value={filters.section_id} onChange={changeFilter} disabled={!filters.class_id}><option value="">Select Section</option>{filteredSections.map(item => <option key={item.section_id} value={item.section_id}>{item.section_name}</option>)}</select></label>
          <label>Subject<select name="subject_id" value={filters.subject_id} onChange={changeFilter} disabled={!filters.class_id}><option value="">Select Subject</option>{filteredSubjects.map(item => <option key={item.subject_id} value={item.subject_id}>{item.subject_name}</option>)}</select></label>
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 16, flexWrap: 'wrap' }}>
          <button onClick={loadSettings}>Load Settings</button>
          <button onClick={loadStudents}>Load Students & Existing Marks</button>
        </div>
        {selectedClass && <p>Selected class: {selectedClass.class_name}</p>}
      </div>

      <div className="dashboard-card" style={{ padding: 24, marginTop: 20 }}>
        <h3>2. Marks Distribution & Grading Scale</h3>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <label>Subject Maximum Marks<input type="number" min="1" value={maxMarks} onChange={e => setMaxMarks(e.target.value)} /></label>
          <label>Subject Pass Marks<input type="number" min="0" value={passMarks} onChange={e => setPassMarks(e.target.value)} /></label>
        </div>
        <h4>Marks Components</h4>
        {components.map((item, index) => <div key={index} style={{ display: 'flex', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
          <input aria-label="Component name" value={item.component_name} onChange={e => updateComponent(index, 'component_name', e.target.value)} placeholder="e.g. Written / Viva" />
          <input aria-label="Component maximum marks" type="number" min="0.01" value={item.max_marks} onChange={e => updateComponent(index, 'max_marks', e.target.value)} />
          <button type="button" onClick={() => setComponents(previous => previous.filter((_, i) => i !== index))}>Remove</button>
        </div>)}
        <button type="button" onClick={() => setComponents(previous => [...previous, { component_name: '', max_marks: '0' }])}>+ Add Component</button>
        <p>Component total: {components.reduce((sum, item) => sum + Number(item.max_marks || 0), 0)} / {maxMarks}</p>
        <h4>Grade Scale (percentage ranges)</h4>
        <div style={{ overflowX: 'auto' }}><table style={{ width: '100%' }}><thead><tr><th>Grade</th><th>Min %</th><th>Max %</th><th>Grade Point</th><th>Action</th></tr></thead><tbody>
          {gradeScales.map((item, index) => <tr key={index}>
            <td><input value={item.grade_label} onChange={e => updateGrade(index, 'grade_label', e.target.value)} /></td>
            <td><input type="number" min="0" max="100" step="0.01" value={item.min_percentage} onChange={e => updateGrade(index, 'min_percentage', e.target.value)} /></td>
            <td><input type="number" min="0" max="100" step="0.01" value={item.max_percentage} onChange={e => updateGrade(index, 'max_percentage', e.target.value)} /></td>
            <td><input type="number" min="0" step="0.01" value={item.grade_point} onChange={e => updateGrade(index, 'grade_point', e.target.value)} /></td>
            <td><button type="button" onClick={() => setGradeScales(previous => previous.filter((_, i) => i !== index))}>Remove</button></td>
          </tr>)}
        </tbody></table></div>
        <button onClick={saveSettings} disabled={saving || !filters.exam_id || !filters.subject_id}>{saving ? 'Saving...' : 'Save Marks Settings'}</button>
      </div>

      <div className="dashboard-card" style={{ padding: 24, marginTop: 20 }}>
        <h3>3. Student Marks Entry</h3>
        <div style={{ overflowX: 'auto' }}><table style={{ width: '100%' }}><thead><tr><th>Student</th><th>Roll</th>{components.map((item, index) => <th key={item.component_id ?? index}>{item.component_name} ({item.max_marks})</th>)}<th>Total</th></tr></thead>
          <tbody>{students.length === 0 ? <tr><td colSpan={components.length + 3}>No students loaded.</td></tr> : students.map(student => <tr key={student.student_id}>
            <td>{student.full_name}</td><td>{student.roll_number ?? '-'}</td>
            {components.map((component, index) => {
              const key = component.component_id ?? component.component_name
              return <td key={key}><input aria-label={`${student.full_name} ${component.component_name}`} type="number" min="0" max={component.max_marks} step="0.01" value={marks[student.student_id]?.componentValues?.[key] ?? ''} onChange={e => changeMark(student.student_id, component, e.target.value)} /></td>
            })}
            <td>{totalFor(student.student_id).toFixed(2)} / {maxMarks}</td>
          </tr>)}</tbody>
        </table></div>
        <button onClick={saveMarks} disabled={saving || !students.length || !settingsLoaded} style={{ marginTop: 16 }}>{saving ? 'Saving...' : 'Save / Update All Marks'}</button>
      </div>
    </div>
  )
}

export default MarksEntry
