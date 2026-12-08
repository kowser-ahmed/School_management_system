
import { useState } from "react";
import API from "../api/axios";
import "./Accessories.css";

const documentTypes = [
    { value: "student_id", label: "Student ID Card" },
    { value: "teacher_id", label: "Teacher ID Card" },
    { value: "staff_id", label: "Staff ID Card" },
    { value: "certificate", label: "Student Certificate" },
    { value: "admit_card", label: "Student Admit Card" }
];

function formatDate(value) {
    if (!value) return "N/A";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleDateString();
}

function Accessories() {
    const [documentType, setDocumentType] = useState("student_id");
    const [studentId, setStudentId] = useState("");
    const [teacherId, setTeacherId] = useState("");
    const [staffId, setStaffId] = useState("");
    const [examId, setExamId] = useState("");

    const [documentData, setDocumentData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const getEndpoint = () => {
        switch (documentType) {
            case "student_id":
                return `/accessories/student-id/${studentId}`;

            case "teacher_id":
                return `/accessories/teacher-id/${teacherId}`;

            case "staff_id":
                return `/accessories/staff-id/${staffId}`;

            case "certificate":
                return `/accessories/certificate/${studentId}`;

            case "admit_card":
                return `/accessories/admit-card/${studentId}/${examId}`;

            default:
                return null;
        }
    };

    const handleGenerate = async (e) => {
        e.preventDefault();

        setError("");
        setDocumentData(null);

        const endpoint = getEndpoint();

        if (!endpoint) {
            setError("Please select a valid document type.");
            return;
        }

        setLoading(true);

        try {
            const response = await API.get(endpoint);

            if (response.data.success) {
                setDocumentData(response.data.data);
            } else {
                setError(
                    response.data.message || "Unable to generate document."
                );
            }
        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.response?.data?.errors?.join(", ") ||
                "Failed to generate document. Please check the information and try again."
            );
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = () => {
        window.print();
    };

    const renderInstituteHeader = (data) => (
        <div className="accessory-institute-header">
            {data.logo_path && (
                <img
                    src={`http://localhost:5000/${data.logo_path}`}
                    alt="Institute Logo"
                    className="accessory-logo"
                />
            )}

            <div>
                <h2>{data.institute_name || "School Name"}</h2>

                {data.eiin && <p>EIIN: {data.eiin}</p>}

                {data.institute_address && (
                    <p>{data.institute_address}</p>
                )}

                {data.institute_phone && (
                    <p>Phone: {data.institute_phone}</p>
                )}

                {data.institute_email && (
                    <p>Email: {data.institute_email}</p>
                )}
            </div>
        </div>
    );

    const renderStudentIdCard = (data) => (
        <div className="accessory-id-card">
            {renderInstituteHeader(data)}

            <h3 className="accessory-document-title">STUDENT ID CARD</h3>

            <div className="accessory-id-content">
                <div className="accessory-photo-placeholder">
                    {data.full_name?.charAt(0) || "S"}
                </div>

                <div className="accessory-details">
                    <p><strong>Name:</strong> {data.full_name}</p>
                    <p><strong>Student ID:</strong> {data.student_code}</p>
                    <p><strong>Class:</strong> {data.class_name || "N/A"}</p>
                    <p><strong>Section:</strong> {data.section_name || "N/A"}</p>
                    <p><strong>Roll:</strong> {data.roll_number || "N/A"}</p>
                    <p><strong>Blood Group:</strong> {data.blood_group || "N/A"}</p>
                    <p><strong>Phone:</strong> {data.phone || "N/A"}</p>
                </div>
            </div>

            <div className="accessory-card-footer">
                <span>Academic Year: {data.academic_year || "N/A"}</span>
                <span>Authorized Signature</span>
            </div>
        </div>
    );

    const renderEmployeeIdCard = (data, title) => (
        <div className="accessory-id-card">
            {renderInstituteHeader(data)}

            <h3 className="accessory-document-title">{title}</h3>

            <div className="accessory-id-content">
                <div className="accessory-photo-placeholder">
                    {data.full_name?.charAt(0) || "E"}
                </div>

                <div className="accessory-details">
                    <p><strong>Name:</strong> {data.full_name}</p>
                    <p><strong>Employee ID:</strong> {data.employee_code}</p>
                    <p><strong>Designation:</strong> {data.designation || "N/A"}</p>
                    <p><strong>Phone:</strong> {data.phone || "N/A"}</p>
                    <p><strong>Email:</strong> {data.email || "N/A"}</p>
                    <p><strong>Joining Date:</strong> {formatDate(data.joining_date)}</p>
                    <p><strong>Status:</strong> {data.status || "N/A"}</p>
                </div>
            </div>

            <div className="accessory-card-footer">
                <span>{data.website || ""}</span>
                <span>Authorized Signature</span>
            </div>
        </div>
    );

    const renderCertificate = (data) => (
        <div className="accessory-certificate">
            {renderInstituteHeader(data)}

            <h1 className="accessory-certificate-title">
                CERTIFICATE
            </h1>

            <p className="accessory-certificate-subtitle">
                TO WHOM IT MAY CONCERN
            </p>

            <div className="accessory-certificate-body">
                <p>
                    This is to certify that <strong>{data.full_name}</strong>,
                    bearing student ID <strong>{data.student_code}</strong>,
                    is a student of <strong>{data.class_name || "N/A"}</strong>
                    {data.section_name
                        ? `, Section ${data.section_name}`
                        : ""}.
                </p>

                <p>
                    The student was admitted on{" "}
                    <strong>{formatDate(data.admission_date)}</strong>.
                </p>

                <p>
                    Date of Birth: <strong>{formatDate(data.date_of_birth)}</strong>
                </p>

                <p>
                    This certificate is issued upon request for official purposes.
                </p>
            </div>

            <div className="accessory-certificate-footer">
                <div>
                    <p>______________________</p>
                    <strong>Principal</strong>
                </div>

                <div>
                    <p>______________________</p>
                    <strong>Authorized Signature</strong>
                </div>
            </div>
        </div>
    );

    const renderAdmitCard = (rows) => {
        const data = rows[0];

        return (
            <div className="accessory-admit-card">
                {renderInstituteHeader(data)}

                <h2 className="accessory-document-title">
                    EXAMINATION ADMIT CARD
                </h2>

                <div className="accessory-admit-details">
                    <p><strong>Student Name:</strong> {data.student_name}</p>
                    <p><strong>Student ID:</strong> {data.student_code}</p>
                    <p><strong>Class:</strong> {data.class_name}</p>
                    <p><strong>Section:</strong> {data.section_name || "N/A"}</p>
                    <p><strong>Roll Number:</strong> {data.roll_number || "N/A"}</p>
                    <p><strong>Examination:</strong> {data.exam_name}</p>
                    <p><strong>Academic Year:</strong> {data.academic_year}</p>
                </div>

                <h3>Examination Schedule</h3>

                <table className="accessory-schedule-table">
                    <thead>
                        <tr>
                            <th>Subject</th>
                            <th>Date</th>
                            <th>Start Time</th>
                            <th>End Time</th>
                            <th>Room</th>
                        </tr>
                    </thead>

                    <tbody>
                        {rows.map((item, index) => (
                            <tr key={item.schedule_id || index}>
                                <td>{item.subject_name}</td>
                                <td>{formatDate(item.exam_date)}</td>
                                <td>{item.start_time}</td>
                                <td>{item.end_time}</td>
                                <td>{item.room || "N/A"}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                <div className="accessory-card-footer">
                    <span>Student Signature: __________________</span>
                    <span>Principal Signature: __________________</span>
                </div>
            </div>
        );
    };

    const renderDocument = () => {
        if (!documentData) return null;

        switch (documentType) {
            case "student_id":
                return renderStudentIdCard(documentData);

            case "teacher_id":
                return renderEmployeeIdCard(
                    documentData,
                    "TEACHER ID CARD"
                );

            case "staff_id":
                return renderEmployeeIdCard(
                    documentData,
                    "STAFF ID CARD"
                );

            case "certificate":
                return renderCertificate(documentData);

            case "admit_card":
                return renderAdmitCard(documentData);

            default:
                return null;
        }
    };

    return (
        <div className="accessories-page">
            <div className="accessories-header no-print">
                <div>
                    <h2>Accessories Management</h2>
                    <p>Generate and print school documents.</p>
                </div>
            </div>

            <div className="accessories-form-card no-print">
                <form onSubmit={handleGenerate}>
                    <div className="accessories-form-group">
                        <label>Document Type</label>

                        <select
                            value={documentType}
                            onChange={(e) => {
                                setDocumentType(e.target.value);
                                setDocumentData(null);
                                setError("");
                            }}
                        >
                            {documentTypes.map((item) => (
                                <option key={item.value} value={item.value}>
                                    {item.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {[
                        "student_id",
                        "certificate",
                        "admit_card"
                    ].includes(documentType) && (
                        <div className="accessories-form-group">
                            <label>Student ID</label>
                            <input
                                type="number"
                                min="1"
                                value={studentId}
                                onChange={(e) => setStudentId(e.target.value)}
                                placeholder="Enter student ID"
                                required
                            />
                        </div>
                    )}

                    {documentType === "teacher_id" && (
                        <div className="accessories-form-group">
                            <label>Teacher ID</label>
                            <input
                                type="number"
                                min="1"
                                value={teacherId}
                                onChange={(e) => setTeacherId(e.target.value)}
                                placeholder="Enter teacher ID"
                                required
                            />
                        </div>
                    )}

                    {documentType === "staff_id" && (
                        <div className="accessories-form-group">
                            <label>Staff ID</label>
                            <input
                                type="number"
                                min="1"
                                value={staffId}
                                onChange={(e) => setStaffId(e.target.value)}
                                placeholder="Enter staff ID"
                                required
                            />
                        </div>
                    )}

                    {documentType === "admit_card" && (
                        <div className="accessories-form-group">
                            <label>Exam ID</label>
                            <input
                                type="number"
                                min="1"
                                value={examId}
                                onChange={(e) => setExamId(e.target.value)}
                                placeholder="Enter exam ID"
                                required
                            />
                        </div>
                    )}

                    {error && (
                        <div className="accessories-error">
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="accessories-generate-btn"
                        disabled={loading}
                    >
                        {loading ? "Generating..." : "Generate Document"}
                    </button>
                </form>
            </div>

            {documentData && (
                <div className="accessories-preview-section">
                    <div className="accessories-preview-header no-print">
                        <h3>Document Preview</h3>

                        <button
                            type="button"
                            onClick={handlePrint}
                            className="accessories-print-btn"
                        >
                            Print Document
                        </button>
                    </div>

                    <div className="accessories-print-area">
                        {renderDocument()}
                    </div>
                </div>
            )}
        </div>
    );
}

export default Accessories;
