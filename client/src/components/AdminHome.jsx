import { useEffect, useState } from "react";
import {
  Container, Row, Col, Card, CardBody, Button,
  Modal, ModalHeader, ModalBody, ModalFooter,
  Badge, Alert
} from "reactstrap";
import axios from "axios";
import { useSelector } from "react-redux";
import Footer from "./Footer";
import AdminHeader from "./AdminHeader";

const API = "http://localhost:3002";

const AdminHome = () => {
  const admin = useSelector((state) => state.user.user);
  const [language, setLanguage] = useState(() => localStorage.getItem("medimindLanguage") || "en");
  const [theme, setTheme] = useState(() => localStorage.getItem("medimind-theme") || "light");
  const isArabic = language === "ar";
  const isDark = theme === "dark";
  const t = (en, ar) => (isArabic ? ar : en);

  const [users, setUsers] = useState([]);
  const [deletionRequests, setDeletionRequests] = useState([]);
  const [loadingDeletionRequests, setLoadingDeletionRequests] = useState(true);
  const [summary, setSummary] = useState({ totalUsers: 0, patients: 0, caregivers: 0 });
  const [loading, setLoading] = useState(true);
  const [selectedDeletionRequest, setSelectedDeletionRequest] = useState(null);
  const [adminPassword, setAdminPassword] = useState("");
  const [deletionAction, setDeletionAction] = useState("");
  const [processingDeletion, setProcessingDeletion] = useState(false);
  const [deletionError, setDeletionError] = useState("");
  const [selectedCaregiver, setSelectedCaregiver] = useState(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [pageError, setPageError] = useState("");
  const [replacementRequests, setReplacementRequests] = useState([]);
const [replacementPassword, setReplacementPassword] = useState("");
const [replacementLoading, setReplacementLoading] = useState(false);
const [replacementError, setReplacementError] = useState("");
const [replacementLoaded, setReplacementLoaded] = useState(false);
const [selectedReplacement, setSelectedReplacement] = useState(null);
const [reviewStatus, setReviewStatus] = useState("Under Review");
const [reviewRemarks, setReviewRemarks] = useState("");
const [reviewPassword, setReviewPassword] = useState("");
const [reviewError, setReviewError] = useState("");
const [reviewSaving, setReviewSaving] = useState(false);
const [replacementSuccess, setReplacementSuccess] = useState("");

const [feedbackList, setFeedbackList] = useState([]);
const [feedbackPassword, setFeedbackPassword] = useState("");
const [feedbackLoading, setFeedbackLoading] = useState(false);
const [feedbackError, setFeedbackError] = useState("");
const [feedbackLoaded, setFeedbackLoaded] = useState(false);

const [selectedFeedback, setSelectedFeedback] = useState(null);
const [feedbackReviewStatus, setFeedbackReviewStatus] = useState("New");
const [feedbackReviewRemarks, setFeedbackReviewRemarks] = useState("");
const [feedbackReviewPassword, setFeedbackReviewPassword] = useState("");
const [feedbackReviewSaving, setFeedbackReviewSaving] = useState(false);
const [feedbackReviewError, setFeedbackReviewError] = useState("");
const [feedbackSuccess, setFeedbackSuccess] = useState("");

const [proposalRequest, setProposalRequest] = useState(null);
const [proposedCaregiverEmail, setProposedCaregiverEmail] =
  useState("");
const [proposalPassword, setProposalPassword] = useState("");
const [proposalError, setProposalError] = useState("");
const [proposalSaving, setProposalSaving] = useState(false);

const [completionRequest, setCompletionRequest] = useState(null);
const [completionPassword, setCompletionPassword] = useState("");
const [completionError, setCompletionError] = useState("");
const [completionSaving, setCompletionSaving] = useState(false);

  useEffect(() => {
    const sync = () => {
      setLanguage(localStorage.getItem("medimindLanguage") || "en");
      setTheme(localStorage.getItem("medimind-theme") || "light");
    };
    const events = ["storage", "medimind-language-change", "medimindLanguageChanged", "medimind-theme-change", "medimindThemeChanged"];
    events.forEach((event) => window.addEventListener(event, sync));
    return () => events.forEach((event) => window.removeEventListener(event, sync));
  }, []);


const submitDisconnectionCompletion = async () => {
  if (!completionRequest || completionSaving) return;

  if (
    completionRequest.requestType !== "Disconnection" ||
    completionRequest.requestedBy !== "patient" ||
    !["Pending", "Under Review"].includes(
      completionRequest.status
    )
  ) {
    setCompletionError(
      t(
        "This request is not eligible for disconnection.",
        "هذا الطلب غير مؤهل لإنهاء الارتباط."
      )
    );
    return;
  }

  if (!completionPassword.trim()) {
    setCompletionError(
      t(
        "Please enter your administrator password.",
        "يرجى إدخال كلمة مرور المسؤول."
      )
    );
    return;
  }

  try {
    setCompletionSaving(true);
    setCompletionError("");

    await axios.put(
      `${API}/admin/caregiver-replacement-requests/${completionRequest._id}/complete-disconnection`,
      {
        adminEmail: admin.email,
        adminPassword: completionPassword,
      }
    );

    setReplacementRequests((previous) =>
      previous.map((request) =>
        request._id === completionRequest._id
          ? { ...request, status: "Completed" }
          : request
      )
    );

    setCompletionRequest(null);
    setCompletionPassword("");

    setReplacementSuccess(
      t(
        "Caregiver disconnected successfully. Patient medication records are preserved.",
        "تم إنهاء ارتباط مقدم الرعاية بنجاح مع الاحتفاظ بسجلات أدوية المريض."
      )
    );
  } catch (error) {
    setCompletionError(
      error.response?.data?.message ||
        t(
          "Unable to complete disconnection.",
          "تعذر إكمال إنهاء الارتباط."
        )
    );
  } finally {
    setCompletionSaving(false);
  }
};


const openReplacementCompletion = (request) => {
  setCompletionRequest(request);
  setCompletionPassword("");
  setCompletionError("");
};

const closeReplacementCompletion = () => {
  if (completionSaving) return;

  setCompletionRequest(null);
  setCompletionPassword("");
  setCompletionError("");
};

const submitReplacementCompletion = async () => {
  if (!completionRequest || completionSaving) return;

  if (
    completionRequest.status !== "Approved" ||
    completionRequest.patientConsent !== "Accepted" ||
    completionRequest.proposedCaregiverConsent !== "Accepted"
  ) {
    setCompletionError(
      t(
        "Both the patient and proposed caregiver must approve the replacement.",
        "يجب أن يوافق المريض ومقدم الرعاية البديل على الاستبدال."
      )
    );
    return;
  }

  if (!completionPassword.trim()) {
    setCompletionError(
      t(
        "Please enter your administrator password.",
        "يرجى إدخال كلمة مرور المسؤول."
      )
    );
    return;
  }

  try {
    setCompletionSaving(true);
    setCompletionError("");

    await axios.put(
      `${API}/admin/caregiver-replacement-requests/${completionRequest._id}/complete`,
      {
        adminEmail: admin.email,
        adminPassword: completionPassword,
      }
    );

    setReplacementRequests((previous) =>
      previous.map((request) =>
        request._id === completionRequest._id
          ? {
              ...request,
              status: "Completed",
              completedAt: new Date().toISOString(),
            }
          : request
      )
    );

    setCompletionRequest(null);
    setCompletionPassword("");

    setReplacementSuccess(
      t(
        "Caregiver replacement completed successfully. The new caregiver is connected.",
        "اكتمل استبدال مقدم الرعاية بنجاح وتم ربط مقدم الرعاية الجديد."
      )
    );
  } catch (error) {
    setCompletionError(
      error.response?.data?.message ||
        t(
          "Unable to complete the replacement.",
          "تعذر إكمال استبدال مقدم الرعاية."
        )
    );
  } finally {
    setCompletionSaving(false);
  }
};

const openCaregiverProposal = (request) => {
  setProposalRequest(request);
  setProposedCaregiverEmail("");
  setProposalPassword("");
  setProposalError("");
  setReplacementSuccess("");
};

const closeCaregiverProposal = () => {
  if (proposalSaving) return;

  setProposalRequest(null);
  setProposedCaregiverEmail("");
  setProposalPassword("");
  setProposalError("");
};

const submitCaregiverProposal = async () => {
  if (!proposalRequest || proposalSaving) return;

  if (!proposedCaregiverEmail) {
    setProposalError(
      t(
        "Please select a replacement caregiver.",
        "يرجى اختيار مقدم رعاية بديل."
      )
    );
    return;
  }

  if (!proposalPassword.trim()) {
    setProposalError(
      t(
        "Please enter your administrator password.",
        "يرجى إدخال كلمة مرور المسؤول."
      )
    );
    return;
  }

  try {
    setProposalSaving(true);
    setProposalError("");

    const response = await axios.put(
      `${API}/admin/caregiver-replacement-requests/${proposalRequest._id}/propose`,
      {
        adminEmail: admin.email,
        adminPassword: proposalPassword,
        proposedCaregiverEmail,
      }
    );

    const updatedRequest = response.data.request;

    setReplacementRequests((previous) =>
      previous.map((request) =>
        request._id === updatedRequest._id
          ? updatedRequest
          : request
      )
    );

    setProposalRequest(null);
    setProposedCaregiverEmail("");
    setProposalPassword("");

    setReplacementSuccess(
      t(
        "Replacement caregiver proposed successfully. Awaiting their response.",
        "تم ترشيح مقدم الرعاية البديل بنجاح. بانتظار رده."
      )
    );
  } catch (error) {
    setProposalError(
      error.response?.data?.message ||
        t(
          "Unable to propose the caregiver.",
          "تعذر ترشيح مقدم الرعاية."
        )
    );
  } finally {
    setProposalSaving(false);
  }
};

const openReplacementReview = (request) => {
  setSelectedReplacement(request);
  setReviewStatus(
    request.status === "Awaiting Replacement"
      ? "Awaiting Replacement"
      : "Under Review"
  );
  setReviewRemarks(request.adminRemarks || "");
  setReviewPassword("");
  setReviewError("");
};

const closeReplacementReview = () => {
  if (reviewSaving) return;

  setSelectedReplacement(null);
  setReviewPassword("");
  setReviewError("");
};

const submitReplacementReview = async () => {
  if (!selectedReplacement || reviewSaving) return;

  if (!reviewPassword.trim()) {
    setReviewError(
      t(
        "Please enter your administrator password.",
        "يرجى إدخال كلمة مرور المسؤول."
      )
    );
    return;
  }

  if (reviewStatus === "Rejected" && !reviewRemarks.trim()) {
    setReviewError(
      t(
        "Please provide a reason for rejection.",
        "يرجى توضيح سبب رفض الطلب."
      )
    );
    return;
  }

  try {
    setReviewSaving(true);
    setReviewError("");

    const response = await axios.put(
      `${API}/admin/caregiver-replacement-requests/${selectedReplacement._id}/review`,
      {
        adminEmail: admin.email,
        adminPassword: reviewPassword,
        status: reviewStatus,
        adminRemarks: reviewRemarks.trim(),
      }
    );

    const updatedRequest = response.data.request;

    setReplacementRequests((previous) =>
      previous.map((request) =>
        request._id === updatedRequest._id
          ? updatedRequest
          : request
      )
    );

    setSelectedReplacement(null);
    setReviewPassword("");

    setReplacementSuccess(
      t(
        "Replacement request reviewed successfully.",
        "تمت مراجعة طلب الاستبدال بنجاح."
      )
    );
  } catch (error) {
    setReviewError(
      error.response?.data?.message ||
        t(
          "Unable to review the request.",
          "تعذرت مراجعة الطلب."
        )
    );
  } finally {
    setReviewSaving(false);
  }
};


const openFeedbackReview = (item) => {
  setSelectedFeedback(item);
  setFeedbackReviewStatus(item.status || "New");
  setFeedbackReviewRemarks(item.adminRemarks || "");
  setFeedbackReviewPassword("");
  setFeedbackReviewError("");
};

const closeFeedbackReview = () => {
  if (feedbackReviewSaving) return;

  setSelectedFeedback(null);
  setFeedbackReviewPassword("");
  setFeedbackReviewError("");
};

const submitFeedbackReview = async () => {
  if (!selectedFeedback || feedbackReviewSaving) return;

  if (!feedbackReviewPassword.trim()) {
    setFeedbackReviewError(
      t(
        "Please enter your administrator password.",
        "يرجى إدخال كلمة مرور المسؤول."
      )
    );
    return;
  }

  try {
    setFeedbackReviewSaving(true);
    setFeedbackReviewError("");

    const response = await axios.put(
      `${API}/admin/feedback/${selectedFeedback._id}/status`,
      {
        adminEmail: admin.email,
        adminPassword: feedbackReviewPassword,
        status: feedbackReviewStatus,
        adminRemarks: feedbackReviewRemarks.trim(),
      }
    );

    const updated = response.data.feedback;

    setFeedbackList((previous) =>
      previous.map((item) =>
        item._id === updated._id ? updated : item
      )
    );

    setSelectedFeedback(null);
    setFeedbackReviewPassword("");

    setFeedbackSuccess(
      t(
        "Feedback updated successfully.",
        "تم تحديث الملاحظات بنجاح."
      )
    );
  } catch (error) {
    setFeedbackReviewError(
      error.response?.data?.message ||
        t(
          "Unable to update feedback.",
          "تعذر تحديث الملاحظات."
        )
    );
  } finally {
    setFeedbackReviewSaving(false);
  }
};


const loadAdminFeedback = async () => {
  if (!admin?.email || !feedbackPassword.trim() || feedbackLoading) {
    setFeedbackError(
      t(
        "Please enter your administrator password.",
        "يرجى إدخال كلمة مرور المسؤول."
      )
    );
    return;
  }

  try {
    setFeedbackLoading(true);
    setFeedbackError("");

    const response = await axios.post(
      `${API}/admin/feedback/list`,
      {
        adminEmail: admin.email,
        adminPassword: feedbackPassword,
      }
    );

    setFeedbackList(response.data.feedbacks || []);
    setFeedbackLoaded(true);
    setFeedbackPassword("");
  } catch (error) {
    setFeedbackLoaded(false);
    setFeedbackList([]);
    setFeedbackError(
      error.response?.data?.message ||
        t(
          "Unable to load feedback.",
          "تعذر تحميل الملاحظات."
        )
    );
  } finally {
    setFeedbackLoading(false);
  }
};

const loadReplacementRequests = async () => {
  if (!admin?.email || !replacementPassword.trim()) {
    setReplacementError(
      t(
        "Please enter your administrator password.",
        "يرجى إدخال كلمة مرور المسؤول."
      )
    );
    return;
  }

  try {
    setReplacementLoading(true);
    setReplacementError("");
    setReplacementLoaded(false);
    setReplacementRequests([]);

    const response = await axios.post(
      `${API}/admin/caregiver-replacement-requests`,
      {
        adminEmail: admin.email,
        adminPassword: replacementPassword,
      }
    );

    setReplacementRequests(response.data.requests || []);
    setReplacementLoaded(true);
    setReplacementPassword("");
  } catch (error) {
    setReplacementError(
      error.response?.status === 403
        ? t(
            "Incorrect administrator credentials.",
            "بيانات اعتماد المسؤول غير صحيحة."
          )
        : t(
            "Unable to load replacement requests.",
            "تعذر تحميل طلبات استبدال مقدمي الرعاية."
          )
    );
  } finally {
    setReplacementLoading(false);
  }
};


  const loadUsers = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API}/admin/users`);
      setUsers(response.data?.users || []);
      setSummary(response.data?.summary || { totalUsers: 0, patients: 0, caregivers: 0 });
    } catch (error) {
      console.error("Admin dashboard error:", error);
      setPageError(t("Unable to load users.", "تعذر تحميل المستخدمين."));
    } finally {
      setLoading(false);
    }
  };

  const loadDeletionRequests = async () => {
    try {
      setLoadingDeletionRequests(true);
      const response = await axios.get(`${API}/admin/deletion-requests`);
      setDeletionRequests(response.data?.requests || []);
    } catch (error) {
      console.error("Failed to load deletion requests:", error);
      setPageError(t("Unable to load deletion requests.", "تعذر تحميل طلبات حذف الحسابات."));
    } finally {
      setLoadingDeletionRequests(false);
    }
  };

  useEffect(() => {
    loadUsers();
    loadDeletionRequests();
    // Load on mount; language/theme changes don't need to refetch server data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openDeletionDecision = (request, action) => {
    setSelectedDeletionRequest(request);
    setDeletionAction(action);
    setAdminPassword("");
    setDeletionError("");
  };

  const closeDeletionDecision = () => {
    if (processingDeletion) return;
    setSelectedDeletionRequest(null);
    setAdminPassword("");
    setDeletionAction("");
    setDeletionError("");
  };

  const handleDeletionDecision = async () => {
    if (!selectedDeletionRequest || processingDeletion || !["approve", "reject"].includes(deletionAction)) return;
    if (!admin?.email || !adminPassword.trim()) {
      setDeletionError(t("Administrator credentials are required.", "بيانات اعتماد المسؤول مطلوبة."));
      return;
    }
    const action = deletionAction;
    try {
      setProcessingDeletion(true);
      setDeletionError("");
      const url = `${API}/admin/deletion-requests/${selectedDeletionRequest._id}`;
      if (action === "approve") {
        await axios.delete(`${url}/approve`, { data: { adminEmail: admin.email, adminPassword } });
      } else {
        await axios.put(`${url}/reject`, { adminEmail: admin.email, adminPassword });
      }
      closeDeletionDecisionAfterSuccess();
      await Promise.all([loadDeletionRequests(), loadUsers()]);
      alert(action === "approve" ? t("Account permanently deleted.", "تم حذف الحساب نهائيًا.") : t("Deletion request rejected.", "تم رفض طلب حذف الحساب."));
    } catch (error) {
      setDeletionError(error.response?.data?.message || t("Unable to process deletion request.", "تعذرت معالجة طلب حذف الحساب."));
    } finally {
      setProcessingDeletion(false);
    }
  };

  const closeDeletionDecisionAfterSuccess = () => {
    setSelectedDeletionRequest(null);
    setAdminPassword("");
    setDeletionAction("");
    setDeletionError("");
  };

  const openReview = (caregiver) => {
    setSelectedCaregiver(caregiver);
    setReviewOpen(true);
  };
  const closeReview = () => {
    if (updating) return;
    setReviewOpen(false);
    setSelectedCaregiver(null);
  };
  const updateVerification = async (status) => {
    if (!selectedCaregiver?._id || updating) return;
    try {
      setUpdating(true);
      const response = await axios.put(`${API}/admin/caregivers/${selectedCaregiver._id}/verification`, { status });
      if (response.data?.success) {
        await loadUsers();
        setReviewOpen(false);
        setSelectedCaregiver(null);
        alert(t("Verification status updated successfully.", "تم تحديث حالة التحقق بنجاح."));
      } else {
        alert(response.data?.message || t("Unable to update caregiver verification.", "تعذر تحديث التحقق من مقدم الرعاية."));
      }
    } catch (error) {
      console.error("Verification update error:", error);
      alert(error.response?.data?.message || t("Unable to update caregiver verification.", "تعذر تحديث التحقق من مقدم الرعاية."));
    } finally {
      setUpdating(false);
    }
  };

  const getCaregiverStatus = (user) => user.role !== "caregiver" ? "Active" : (user.professionalVerificationStatus || "Not Submitted");
  const getStatusColor = (status) => ({ Verified: "success", Pending: "warning", Rejected: "danger", Active: "success" }[status] || "secondary");
  const statusLabel = (status) => ({
    Verified: t("Verified", "تم التحقق"),
    Pending: t("Pending", "قيد المراجعة"),
    Rejected: t("Rejected", "مرفوض"),
    Active: t("Active", "نشط"),
    "Not Submitted": t("Not Submitted", "لم يُقدَّم"),
    Requested: t("Requested", "تم الطلب"),
  }[status] || status || t("Unknown", "غير معروف"));
  const roleLabel = (role) => ({
    patient: t("Patient", "مريض"),
    caregiver: t("Caregiver", "مقدم رعاية"),
    admin: t("Admin", "مسؤول"),
  }[role] || role || "—");

  return (
    <Container fluid className={`dashboard-page admin-home-page ${isDark ? "admin-home-dark" : ""}`} dir={isArabic ? "rtl" : "ltr"}>
      <style>{`
        .admin-home-page { min-height: 100vh; background: transparent; color: #1f2937; padding-inline: 0 !important; }
        .admin-home-page .admin-home-main { padding: 24px; }
        .admin-home-page .dashboard-card { border: 1px solid #e2e8f0; border-radius: 14px; background: #fff; color: inherit; height: 100%; box-shadow: 0 3px 12px rgba(15,23,42,.05); }
        .admin-home-page .dashboard-card .card-body { padding: 20px; }
        .admin-home-page .dashboard-table { width: 100%; border-collapse: collapse; }
        .admin-home-page .dashboard-table th, .admin-home-page .dashboard-table td { padding: 12px; text-align: start; border-bottom: 1px solid #e2e8f0; vertical-align: middle; }
        .admin-home-page:not(.admin-home-dark) .dashboard-table th {
  background-color: #edf3fc !important;
  color: #1e3a8a !important;
  font-weight: 700;
  white-space: nowrap;
}
        .admin-home-page .admin-table-scroll { overflow-x: auto; }
        .admin-home-page .admin-summary-note { color: #64748b; margin-bottom: 0; }
        .admin-home-page .admin-home-title { color: #1e3a8a; }
        .admin-home-dark { background: transparent; color: #e5e7eb; }
        .admin-home-dark .dashboard-card { background: #1c2940; border-color: #334155; color: #e5e7eb; }
       .admin-home-page.admin-home-dark .dashboard-table th {
  background-color: #293a55 !important;
  color: #f1f5f9 !important;
  font-weight: 700;
}
        .admin-home-dark .dashboard-table td, .admin-home-dark .dashboard-table th { border-color: #40516a; }
        .admin-home-dark .admin-summary-note { color: #cbd5e1; }
        .admin-home-dark .admin-home-title { color: #b8d0ff; }
        .admin-home-page .admin-action-buttons { display: flex; flex-wrap: wrap; gap: 8px; }
        @media(max-width: 767px) { .admin-home-page .admin-home-main { padding: 15px; } .admin-home-page .dashboard-card .card-body { padding: 16px; } }
      `}</style>
      <AdminHeader />
      <div className="admin-home-main">
        <Row className="mb-3"><Col>
          <h2 className="admin-home-title">{t("Admin Dashboard", "لوحة تحكم المسؤول")}</h2>
          <p>{t("Manage users, roles, and professional verification.", "إدارة المستخدمين والأدوار والتحقق من المؤهلات المهنية.")}</p>
          {pageError && <p className="text-danger" role="alert">{pageError}</p>}
        </Col></Row>

        <Row className="g-3 mb-4">
          {[
            { label: t("Total Users", "إجمالي المستخدمين"), value: summary.totalUsers, note: t("Registered accounts", "الحسابات المسجلة") },
            { label: t("Patients", "المرضى"), value: summary.patients, note: t("Registered patients", "المرضى المسجلون") },
            { label: t("Caregivers", "مقدمو الرعاية"), value: summary.caregivers, note: t("Registered caregivers", "مقدمو الرعاية المسجلون") },
            { label: t("Pending Reviews", "طلبات التحقق المعلقة"), value: users.filter((u) => u.role === "caregiver" && u.professionalVerificationStatus === "Pending").length, note: t("Professional verification", "التحقق من المؤهلات المهنية") },
          ].map((item) => <Col xs="12" sm="6" lg="3" key={item.label}><Card className="dashboard-card"><CardBody>
            <h5>{item.label}</h5><h2>{item.value}</h2><p className="admin-summary-note">{item.note}</p>
          </CardBody></Card></Col>)}
        </Row>

        <Row className="mb-4"><Col><Card className="dashboard-card"><CardBody>
          <h4>{t("User Management", "إدارة المستخدمين")}</h4>
          <div className="admin-table-scroll"><table className="dashboard-table"><thead><tr>
            <th>{t("Name", "الاسم")}</th><th>{t("Email", "البريد الإلكتروني")}</th><th>{t("Role", "الدور")}</th><th>{t("Status", "الحالة")}</th><th>{t("Action", "الإجراء")}</th>
          </tr></thead><tbody>
              {loading ? <tr><td colSpan="5" className="text-center">{t("Loading users...", "جارٍ تحميل المستخدمين...")}</td></tr>
                : users.length ? users.map((person) => {
                  const status = getCaregiverStatus(person);
                  return <tr key={person._id}><td>{person.name}</td><td>{person.email}</td><td>{roleLabel(person.role)}</td>
                    <td><Badge color={getStatusColor(status)}>{statusLabel(status)}</Badge></td>
                    <td>{person.role === "caregiver" ? <Button color="primary" size="sm" onClick={() => openReview(person)}>{t("Review", "مراجعة")}</Button> : "—"}</td>
                  </tr>;
                }) : <tr><td colSpan="5" className="text-center">{t("No users found.", "لم يتم العثور على مستخدمين.")}</td></tr>}
            </tbody></table></div>
        </CardBody></Card></Col></Row>

        <Row><Col><Card className="dashboard-card"><CardBody>
          <h4>{t("Account Deletion Requests", "طلبات حذف الحسابات")}</h4>
          <div className="admin-table-scroll"><table className="dashboard-table"><thead><tr>
            <th>{t("Name", "الاسم")}</th><th>{t("Email", "البريد الإلكتروني")}</th><th>{t("Role", "الدور")}</th><th>{t("Status", "الحالة")}</th><th>{t("Action", "الإجراء")}</th>
          </tr></thead><tbody>
              {loadingDeletionRequests ? <tr><td colSpan="5" className="text-center">{t("Loading requests...", "جارٍ تحميل الطلبات...")}</td></tr>
                : deletionRequests.length === 0 ? <tr><td colSpan="5" className="text-center">{t("No pending deletion requests.", "لا توجد طلبات حذف معلقة.")}</td></tr>
                  : deletionRequests.map((request) => <tr key={request._id}>
                    <td>{request.name}</td><td>{request.email}</td><td>{roleLabel(request.role)}</td>
                    <td><Badge color="warning">{statusLabel(request.accountDeletionStatus)}</Badge></td>
                    <td><div className="admin-action-buttons">
                      <Button color="success" size="sm" disabled={processingDeletion} onClick={() => openDeletionDecision(request, "approve")}>{t("Approve", "موافقة")}</Button>
                      <Button color="danger" outline size="sm" disabled={processingDeletion} onClick={() => openDeletionDecision(request, "reject")}>{t("Reject", "رفض")}</Button>
                    </div></td>
                  </tr>)}
            </tbody></table></div>
        </CardBody></Card></Col></Row>

<Row className="mt-4">
  <Col>
    <Card className="dashboard-card">
      <CardBody>
        <h4 className="mb-2">
          {t(
            "Caregiver Replacement Requests",
            "طلبات استبدال مقدمي الرعاية"
          )}
        </h4>
        {replacementSuccess && (
  <div className="alert alert-success" role="status">
    {replacementSuccess}
  </div>
)}

        <p className="admin-summary-note mb-3">
          {t(
            "Review caregiver replacement requests and coordinate patient care.",
            "راجع طلبات استبدال مقدمي الرعاية ونسّق رعاية المرضى."
          )}
        </p>

        <div className="d-flex flex-wrap align-items-end gap-2 mb-3">
          <div style={{ flex: "1 1 230px", maxWidth: "340px" }}>
            <label className="form-label">
              {t(
                "Administrator Password",
                "كلمة مرور المسؤول"
              )}
            </label>

            <input
              type="password"
              className="form-control"
              autoComplete="current-password"
              value={replacementPassword}
              onChange={(e) =>
                setReplacementPassword(e.target.value)
              }
              placeholder={t(
                "Enter password to view requests",
                "أدخل كلمة المرور لعرض الطلبات"
              )}
            />
          </div>

          <Button
            color="primary"
            disabled={
              replacementLoading || !replacementPassword.trim()
            }
            onClick={loadReplacementRequests}
          >
            {replacementLoading
              ? t("Loading...", "جارٍ التحميل...")
              : t("View Requests", "عرض الطلبات")}
          </Button>
        </div>

        {replacementError && (
          <p className="text-danger" role="alert">
            {replacementError}
          </p>
        )}

        {replacementLoaded && (
          replacementRequests.length === 0 ? (
            <p className="text-muted">
              {t(
                "No caregiver replacement requests found.",
                "لم يتم العثور على طلبات استبدال مقدمي الرعاية."
              )}
            </p>
          ) : (
            <div className="admin-table-scroll">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>{t("Patient", "المريض")}</th>
                    <th>{t("Current Caregiver", "مقدم الرعاية الحالي")}</th>
                    <th>{t("Requested By", "مقدم الطلب")}</th>
                    <th>{t("Reason", "السبب")}</th>
                    <th>{t("Status", "الحالة")}</th>
                    <th>{t("Date", "التاريخ")}</th>
                    <th>{t("Action", "الإجراء")}</th>
                  </tr>
                </thead>

                <tbody>
                  {replacementRequests.map((request) => (
                    <tr key={request._id}>
                      <td>{request.patientEmail}</td>

                      <td>{request.currentCaregiverEmail}</td>

                      <td>
                        {request.requestedBy === "patient"
                          ? t("Patient", "المريض")
                          : t("Caregiver", "مقدم الرعاية")}
                      </td>

                      <td
                        style={{
                          maxWidth: "250px",
                          overflowWrap: "anywhere",
                        }}
                      >
                        {request.reason}
                      </td>

                      <td>
                        <Badge
                          color={
                            request.status === "Completed"
                              ? "success"
                              : request.status === "Rejected"
                              ? "danger"
                              : "warning"
                          }
                        >
                          {request.status}
                        </Badge>
                      </td>

                      <td>
                        {request.createdAt
                          ? new Date(
                              request.createdAt
                            ).toLocaleDateString(
                              isArabic ? "ar-OM" : "en-GB"
                            )
                          : "—"}
                      </td>



<td>
  <div className="d-flex flex-wrap gap-2">

    {/* Disconnection without replacement */}
    {request.requestType === "Disconnection" &&
    request.requestedBy === "patient" &&
    ["Pending", "Under Review"].includes(request.status) ? (
      <Button
        color="danger"
        size="sm"
        onClick={() => openReplacementCompletion(request)}
      >
        {t(
          "Complete Disconnection",
          "إكمال إنهاء الارتباط"
        )}
      </Button>
    ) : ["Pending", "Under Review", "Awaiting Replacement"].includes(
      request.status
    ) ? (
      <>
        <Button
          color="primary"
          outline
          size="sm"
          onClick={() => openReplacementReview(request)}
        >
          {t("Review", "مراجعة")}
        </Button>

        {request.requestType !== "Disconnection" && (
          <Button
            color="success"
            size="sm"
            onClick={() => openCaregiverProposal(request)}
          >
            {t("Propose Caregiver", "ترشيح مقدم رعاية")}
          </Button>
        )}
      </>
    ) : request.status === "Approved" &&
      request.requestType !== "Disconnection" &&
      request.patientConsent === "Accepted" &&
      request.proposedCaregiverConsent === "Accepted" ? (
      <Button
        color="success"
        size="sm"
        onClick={() => openReplacementCompletion(request)}
      >
        {t(
          "Complete Replacement",
          "إكمال الاستبدال"
        )}
      </Button>
    ) : (
      <span className="text-muted">
        {request.status === "Completed"
          ? t("Completed", "مكتمل")
          : t("Awaiting Response", "بانتظار الرد")}
      </span>
    )}

  </div>
</td>



                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </CardBody>
    </Card>
  </Col>
</Row>


<Card className="mb-4">
  <CardBody>
    <h4 className="fw-bold mb-2">
      {t("Feedback Management", "إدارة الملاحظات")}
    </h4>
    {feedbackSuccess && (
  <Alert color="success" role="status">
    {feedbackSuccess}
  </Alert>
)}

    <p className="text-muted">
      {t(
        "Review feedback, suggestions, reminder ratings, and reported issues.",
        "راجع الملاحظات والاقتراحات وتقييمات التذكيرات والمشكلات المبلغ عنها."
      )}
    </p>

    <div className="d-flex flex-wrap gap-2 mb-3">
      <input
        type="password"
        className="form-control"
        style={{ maxWidth: "280px" }}
        value={feedbackPassword}
        onChange={(e) => setFeedbackPassword(e.target.value)}
        placeholder={t(
          "Administrator Password",
          "كلمة مرور المسؤول"
        )}
        autoComplete="current-password"
      />

      <Button
        color="primary"
        disabled={feedbackLoading || !feedbackPassword.trim()}
        onClick={loadAdminFeedback}
      >
        {feedbackLoading
          ? t("Loading...", "جارٍ التحميل...")
          : t("Load Feedback", "عرض الملاحظات")}
      </Button>
    </div>

    {feedbackError && (
      <Alert color="danger">{feedbackError}</Alert>
    )}

    {feedbackLoaded && feedbackList.length === 0 && (
      <p className="text-muted">
        {t(
          "No feedback submitted yet.",
          "لا توجد ملاحظات مرسلة حتى الآن."
        )}
      </p>
    )}

    {feedbackLoaded && feedbackList.length > 0 && (
      <div className="table-responsive">
        <table className="table table-bordered align-middle">
          <thead>
            <tr>
              <th>{t("User", "المستخدم")}</th>
              <th>{t("Role", "الدور")}</th>
              <th>{t("Category", "النوع")}</th>
              <th>{t("Message", "الملاحظات")}</th>
              <th>{t("Rating", "التقييم")}</th>
              <th>{t("Status", "الحالة")}</th>
              <th>{t("Date", "التاريخ")}</th>
              <th>{t("Action", "الإجراء")}</th>
            </tr>
          </thead>

          <tbody>
            {feedbackList.map((item) => (
              <tr key={item._id}>
                <td>
                  <strong>{item.userName}</strong>
                  <div className="small text-muted">
                    {item.userEmail}
                  </div>
                </td>

                <td>
                  {item.userRole === "patient"
                    ? t("Patient", "المريض")
                    : t("Caregiver", "مقدم الرعاية")}
                </td>

                <td>
                  {({
                    "General Feedback": t("General Feedback", "ملاحظات عامة"),
                    Suggestion: t("Suggestion", "اقتراح"),
                    "Reminder Effectiveness": t(
                      "Reminder Effectiveness",
                      "فعالية التذكيرات"
                    ),
                    "Report Issue": t("Report Issue", "الإبلاغ عن مشكلة"),
                  })[item.category] || item.category}
                </td>

                <td style={{ whiteSpace: "pre-wrap", minWidth: "180px" }}>
                  {item.message}
                </td>

                <td style={{ color: "#D4A017", whiteSpace: "nowrap" }}>
                  {item.rating
                    ? "★".repeat(item.rating) +
                      "☆".repeat(5 - item.rating)
                    : "—"}
                </td>

                <td>
                  <span
                    className={`badge ${
                      item.status === "Resolved"
                        ? "bg-success"
                        : item.status === "Under Review"
                        ? "bg-warning text-dark"
                        : "bg-primary"
                    }`}
                  >
                    {({
                      New: t("New", "جديد"),
                      "Under Review": t("Under Review", "قيد المراجعة"),
                      Resolved: t("Resolved", "تم الحل"),
                    })[item.status] || item.status}
                  </span>
                </td>

                <td>
                  {item.createdAt
                    ? new Date(item.createdAt).toLocaleDateString(
                        isArabic ? "ar-OM" : "en-GB"
                      )
                    : "—"}
                </td>


<td>
  <Button
    color="primary"
    outline
    size="sm"
    onClick={() => openFeedbackReview(item)}
  >
    {t("Review", "مراجعة")}
  </Button>
</td>

              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </CardBody>
</Card>

      </div>

      <Modal isOpen={!!selectedDeletionRequest} toggle={closeDeletionDecision} centered contentClassName={isDark ? "admin-modal-dark" : ""}>
        <ModalHeader toggle={closeDeletionDecision}>{deletionAction === "approve" ? t("Approve Account Deletion", "الموافقة على حذف الحساب") : t("Reject Account Deletion", "رفض حذف الحساب")}</ModalHeader>
        <ModalBody dir={isArabic ? "rtl" : "ltr"}>
          <p><strong>{t("User:", "المستخدم:")}</strong> {selectedDeletionRequest?.name}</p>
          <p><strong>{t("Email:", "البريد الإلكتروني:")}</strong> {selectedDeletionRequest?.email}</p>
          {deletionAction === "approve" && <p className="text-danger">{t("Warning: Approval will permanently delete this account and its associated data. This cannot be undone.", "تحذير: ستؤدي الموافقة إلى حذف هذا الحساب والبيانات المرتبطة به نهائيًا، ولا يمكن التراجع عن ذلك.")}</p>}
          <label htmlFor="admin-deletion-password">{t("Enter your Admin password:", "أدخل كلمة مرور المسؤول:")}</label>
          <input id="admin-deletion-password" type="password" className="form-control" autoComplete="current-password" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} placeholder={t("Admin password", "كلمة مرور المسؤول")} />
          {deletionError && <p className="text-danger mt-2" role="alert">{deletionError}</p>}
        </ModalBody>
        <ModalFooter>
          <Button color="secondary" outline disabled={processingDeletion} onClick={closeDeletionDecision}>{t("Cancel", "إلغاء")}</Button>
          <Button color={deletionAction === "approve" ? "danger" : "primary"} disabled={!adminPassword.trim() || processingDeletion} onClick={handleDeletionDecision}>
            {processingDeletion ? t("Processing...", "جارٍ المعالجة...") : deletionAction === "approve" ? t("Confirm Permanent Deletion", "تأكيد الحذف النهائي") : t("Confirm Rejection", "تأكيد الرفض")}
          </Button>
        </ModalFooter>
      </Modal>

      <Modal isOpen={reviewOpen} toggle={closeReview} size="lg" centered contentClassName={isDark ? "admin-modal-dark" : ""}>
        <ModalHeader toggle={closeReview}>{t("Professional Verification", "التحقق من المؤهلات المهنية")}</ModalHeader>
        <ModalBody dir={isArabic ? "rtl" : "ltr"}>
          {selectedCaregiver && <>
            <Row><Col md="6"><p><strong>{t("Name:", "الاسم:")}</strong> {selectedCaregiver.name}</p></Col>
              <Col md="6"><p><strong>{t("Email:", "البريد الإلكتروني:")}</strong> {selectedCaregiver.email}</p></Col></Row>
            <Row><Col md="6"><p><strong>{t("Degree:", "المؤهل العلمي:")}</strong> {selectedCaregiver.degree || t("Not provided", "غير متوفر")}</p></Col>
              <Col md="6"><p><strong>{t("Experience:", "الخبرة:")}</strong> {selectedCaregiver.experience !== undefined && selectedCaregiver.experience !== null ? `${selectedCaregiver.experience} ${t("years", "سنوات")}` : t("Not provided", "غير متوفر")}</p></Col></Row>
            <Row><Col md="6"><p><strong>{t("Location:", "الموقع:")}</strong> {selectedCaregiver.location || t("Not provided", "غير متوفر")}</p></Col>
              <Col md="6"><p><strong>{t("Current Status:", "الحالة الحالية:")}</strong> <Badge color={getStatusColor(getCaregiverStatus(selectedCaregiver))}>{statusLabel(getCaregiverStatus(selectedCaregiver))}</Badge></p></Col></Row>
            <hr />
            <h5>{t("Professional Certificates", "الشهادات المهنية")}</h5>
            {selectedCaregiver.certificates?.length ? selectedCaregiver.certificates.map((certificate, index) => <Card className="mb-2" key={certificate.certificateFile || index}><CardBody className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
              <strong>{certificate.certificateName}</strong>
              <Button color="info" size="sm" onClick={() => window.open(`${API}${certificate.certificateFile}`, "_blank", "noopener,noreferrer")}>{t("View File", "عرض الملف")}</Button>
            </CardBody></Card>) : <p>{t("No professional certificates submitted.", "لم تُقدَّم أي شهادات مهنية.")}</p>}
          </>}
        </ModalBody>
        <ModalFooter>
          <Button color="danger" disabled={updating || !selectedCaregiver?.certificates?.length} onClick={() => updateVerification("Rejected")}>{updating ? t("Updating...", "جارٍ التحديث...") : t("Reject", "رفض")}</Button>
          <Button color="success" disabled={updating || !selectedCaregiver?.certificates?.length} onClick={() => updateVerification("Verified")}>{updating ? t("Updating...", "جارٍ التحديث...") : t("Verify", "تحقق")}</Button>
          <Button color="secondary" disabled={updating} onClick={closeReview}>{t("Close", "إغلاق")}</Button>
        </ModalFooter>
      </Modal>
      <style>{`
        .admin-modal-dark { background: #1c2940; color: #e5e7eb; border: 1px solid #334155; }
        .admin-modal-dark .modal-header, .admin-modal-dark .modal-footer { border-color: #40516a; }
        .admin-modal-dark .btn-close { filter: invert(1); }
        .admin-modal-dark .card { background: #25344d; color: #e5e7eb; border-color: #40516a; }
        .admin-modal-dark .form-control { background: #111b2b; color: #f8fafc; border-color: #475569; }
        .admin-modal-dark .form-control::placeholder { color: #94a3b8; }
      `}</style>


<Modal
  isOpen={Boolean(selectedReplacement)}
  toggle={closeReplacementReview}
  centered
  contentClassName={isDark ? "admin-modal-dark" : ""}
>
  <ModalHeader toggle={closeReplacementReview}>
    {t(
      "Review Caregiver Replacement",
      "مراجعة طلب استبدال مقدم الرعاية"
    )}
  </ModalHeader>

  <ModalBody dir={isArabic ? "rtl" : "ltr"}>
    <p>
      <strong>{t("Patient:", "المريض:")}</strong>{" "}
      {users.find(
        (person) => person.email === selectedReplacement?.patientEmail
      )?.name || selectedReplacement?.patientEmail}
    </p>

    <p>
      <strong>
        {t("Current Caregiver:", "مقدم الرعاية الحالي:")}
      </strong>{" "}
      {users.find(
        (person) =>
          person.email === selectedReplacement?.currentCaregiverEmail
      )?.name || selectedReplacement?.currentCaregiverEmail}
    </p>

<p>
  <strong>{t("Request Type:", "نوع الطلب:")}</strong>{" "}
  {selectedReplacement?.requestType === "Disconnection"
    ? t("Disconnection without replacement", "إنهاء الارتباط دون بديل")
    : t("Caregiver Replacement", "استبدال مقدم الرعاية")}
</p>
    <p>
      <strong>{t("Request Reason:", "سبب الطلب:")}</strong>
    </p>

    <p>{selectedReplacement?.reason}</p>
    {selectedReplacement?.patientRemarks && (
  <Alert color="info">
    <strong>
      {t("Patient's Response:", "رد المريض:")}
    </strong>
    <p className="mb-0 mt-1">
      {selectedReplacement.patientRemarks}
    </p>
  </Alert>

  
)}

{selectedReplacement?.proposedCaregiverRemarks && (
  <Alert color="warning">
    <strong>
      {t(
        "Proposed Caregiver's Response:",
        "رد مقدم الرعاية المقترح:"
      )}
    </strong>
    <p className="mb-0 mt-1">
      {selectedReplacement.proposedCaregiverRemarks}
    </p>
  </Alert>
)}



{selectedReplacement?.requestType === "Replacement" && (
  <div
    className="rounded p-3 mt-3 mb-3"
    style={{
      background: isDark ? "#263852" : "#F0F6FF",
      border: isDark
        ? "1px solid #405675"
        : "1px solid #D4E5FA",
      color: isDark ? "#F1F5F9" : "#203A60",
    }}
  >
    <h6 className="fw-bold mb-3">
      {t(
        "Patient's Caregiver Preferences",
        "تفضيلات المريض لمقدم الرعاية"
      )}
    </h6>

    <p>
      <strong>{t("Preferred Gender:", "الجنس المفضل:")}</strong>{" "}
      {selectedReplacement.patientPreferences?.preferredGender === "Female"
        ? t("Female", "أنثى")
        : selectedReplacement.patientPreferences?.preferredGender === "Male"
        ? t("Male", "ذكر")
        : t("No Preference", "لا يوجد تفضيل")}
    </p>

    <p>
      <strong>{t("Preferred Language:", "اللغة المفضلة:")}</strong>{" "}
      {selectedReplacement.patientPreferences?.preferredLanguage ||
        t("No Preference", "لا يوجد تفضيل")}
    </p>

    <p>
      <strong>{t("Preferred Relationship:", "العلاقة المفضلة:")}</strong>{" "}
      {selectedReplacement.patientPreferences?.preferredRelationship ===
      "Family Member"
        ? t("Family Member", "أحد أفراد العائلة")
        : selectedReplacement.patientPreferences?.preferredRelationship ===
          "Professional Caregiver"
        ? t("Professional Caregiver", "مقدم رعاية محترف")
        : t("No Preference", "لا يوجد تفضيل")}
    </p>

    <p className="mb-0">
      <strong>{t("Additional Requirements:", "متطلبات إضافية:")}</strong>{" "}
      {selectedReplacement.patientPreferences?.additionalRequirements ||
        t("None provided", "لا توجد متطلبات إضافية")}
    </p>
  </div>
)}


    <hr />

    <label className="form-label fw-semibold">
      {t("Review Decision", "قرار المراجعة")}
    </label>

    <select
      className="form-select mb-3"
      value={reviewStatus}
      onChange={(event) => setReviewStatus(event.target.value)}
    >
      <option value="Under Review">
        {t("Under Review", "قيد المراجعة")}
      </option>

      <option value="Awaiting Replacement">
        {t("Awaiting Replacement", "بانتظار بديل")}
      </option>

      <option value="Rejected">
        {t("Reject Request", "رفض الطلب")}
      </option>
    </select>

    <label className="form-label fw-semibold">
      {t("Administrator Remarks", "ملاحظات المسؤول")}
      {reviewStatus === "Rejected" ? " *" : ""}
    </label>

    <textarea
      className="form-control mb-3"
      rows={3}
      maxLength={1000}
      value={reviewRemarks}
      onChange={(event) => setReviewRemarks(event.target.value)}
      placeholder={t(
        "Explain your decision...",
        "اشرح سبب القرار..."
      )}
    />

    <label className="form-label fw-semibold">
      {t("Administrator Password", "كلمة مرور المسؤول")}
    </label>

    <input
      type="password"
      className="form-control"
      autoComplete="current-password"
      value={reviewPassword}
      onChange={(event) => setReviewPassword(event.target.value)}
    />

    {reviewError && (
      <p className="text-danger mt-3" role="alert">
        {reviewError}
      </p>
    )}
  </ModalBody>

  <ModalFooter>
    <Button
      color="secondary"
      outline
      disabled={reviewSaving}
      onClick={closeReplacementReview}
    >
      {t("Cancel", "إلغاء")}
    </Button>

    <Button
      color={reviewStatus === "Rejected" ? "danger" : "primary"}
      disabled={
        reviewSaving ||
        !reviewPassword.trim() ||
        (reviewStatus === "Rejected" && !reviewRemarks.trim())
      }
      onClick={submitReplacementReview}
    >
      {reviewSaving
        ? t("Saving...", "جارٍ الحفظ...")
        : t("Save Decision", "حفظ القرار")}
    </Button>
  </ModalFooter>
</Modal>


<Modal
  isOpen={Boolean(proposalRequest)}
  toggle={closeCaregiverProposal}
  centered
  size="lg"
  contentClassName={isDark ? "admin-modal-dark" : ""}
>
  <ModalHeader toggle={closeCaregiverProposal}>
    {t(
      "Propose Replacement Caregiver",
      "ترشيح مقدم رعاية بديل"
    )}
  </ModalHeader>

  <ModalBody dir={isArabic ? "rtl" : "ltr"}>
    <p>
      <strong>{t("Patient:", "المريض:")}</strong>{" "}
      {users.find(
        (person) => person.email === proposalRequest?.patientEmail
      )?.name || proposalRequest?.patientEmail}
    </p>

    <p>
      <strong>
        {t("Current Caregiver:", "مقدم الرعاية الحالي:")}
      </strong>{" "}
      {users.find(
        (person) =>
          person.email === proposalRequest?.currentCaregiverEmail
      )?.name || proposalRequest?.currentCaregiverEmail}
    </p>

    <p>
      <strong>{t("Reason:", "السبب:")}</strong>{" "}
      {proposalRequest?.reason}
    </p>

    <hr />

    <div
      className="rounded p-3 mb-3"
      style={{
        background: isDark ? "#263852" : "#F0F6FF",
        border: "1px solid #D4E5FA",
        color: isDark ? "#F1F5F9" : "#203A60",
      }}
    >
      <h6 className="fw-bold">
        {t(
          "Patient's Preferences",
          "تفضيلات المريض"
        )}
      </h6>

      <p className="mb-2">
        <strong>{t("Gender:", "الجنس:")}</strong>{" "}
        {proposalRequest?.patientPreferences?.preferredGender === "Female"
          ? t("Female", "أنثى")
          : proposalRequest?.patientPreferences?.preferredGender === "Male"
          ? t("Male", "ذكر")
          : t("No Preference", "لا يوجد تفضيل")}
      </p>

      <p className="mb-2">
        <strong>{t("Language:", "اللغة:")}</strong>{" "}
        {proposalRequest?.patientPreferences?.preferredLanguage ||
          t("No Preference", "لا يوجد تفضيل")}
      </p>

      <p className="mb-2">
        <strong>{t("Relationship:", "العلاقة:")}</strong>{" "}
        {proposalRequest?.patientPreferences?.preferredRelationship ===
        "Family Member"
          ? t("Family Member", "أحد أفراد العائلة")
          : proposalRequest?.patientPreferences?.preferredRelationship ===
            "Professional Caregiver"
          ? t("Professional Caregiver", "مقدم رعاية محترف")
          : t("No Preference", "لا يوجد تفضيل")}
      </p>

      <p className="mb-0">
        <strong>{t("Other Requirements:", "متطلبات أخرى:")}</strong>{" "}
        {proposalRequest?.patientPreferences?.additionalRequirements ||
          t("None provided", "لا توجد متطلبات إضافية")}
      </p>
    </div>

    <label className="form-label fw-semibold">
      {t(
        "Select a Registered Caregiver",
        "اختر مقدم رعاية مسجل"
      )}
    </label>

    <select
      className="form-select mb-3"
      value={proposedCaregiverEmail}
      onChange={(event) =>
        setProposedCaregiverEmail(event.target.value)
      }
    >
      <option value="">
        {t(
          "-- Select Caregiver --",
          "-- اختر مقدم الرعاية --"
        )}
      </option>

      {users
        .filter(
          (person) =>
            person.role === "caregiver" &&
            person.email?.toLowerCase() !==
              proposalRequest?.currentCaregiverEmail?.toLowerCase()
        )
        .map((person) => (
          <option key={person._id} value={person.email}>
            {person.name} — {person.email}
          </option>
        ))}
    </select>

    <p className="small text-muted">
      {t(
        "Check the caregiver's suitability and availability before proposing. They must accept the request before the patient can confirm.",
        "تحقق من ملاءمة مقدم الرعاية وتوفره قبل الترشيح. يجب أن يقبل الطلب قبل أن يؤكد المريض موافقته."
      )}
    </p>

    <label className="form-label fw-semibold">
      {t(
        "Administrator Password",
        "كلمة مرور المسؤول"
      )}
    </label>

    <input
      type="password"
      className="form-control"
      autoComplete="current-password"
      value={proposalPassword}
      onChange={(event) =>
        setProposalPassword(event.target.value)
      }
    />

    {proposalError && (
      <p className="text-danger mt-3" role="alert">
        {proposalError}
      </p>
    )}
  </ModalBody>

  <ModalFooter>
    <Button
      color="secondary"
      outline
      disabled={proposalSaving}
      onClick={closeCaregiverProposal}
    >
      {t("Cancel", "إلغاء")}
    </Button>

    <Button
      color="primary"
      disabled={
        proposalSaving ||
        !proposedCaregiverEmail ||
        !proposalPassword.trim()
      }
      onClick={submitCaregiverProposal}
    >
      {proposalSaving
        ? t("Submitting...", "جارٍ الإرسال...")
        : t("Send Proposal", "إرسال الترشيح")}
    </Button>
  </ModalFooter>
</Modal>


<Modal
  isOpen={Boolean(completionRequest)}
  toggle={closeReplacementCompletion}
  centered
  contentClassName={isDark ? "admin-modal-dark" : ""}
>

<ModalHeader toggle={closeReplacementCompletion}>
  {completionRequest?.requestType === "Disconnection"
    ? t(
        "Complete Caregiver Disconnection",
        "إكمال إنهاء ارتباط مقدم الرعاية"
      )
    : t(
        "Complete Caregiver Replacement",
        "إكمال استبدال مقدم الرعاية"
      )}
</ModalHeader>


  <ModalBody dir={isArabic ? "rtl" : "ltr"}>
    <p>
      <strong>{t("Patient:", "المريض:")}</strong>{" "}
      {users.find(
        (person) =>
          person.email === completionRequest?.patientEmail
      )?.name || completionRequest?.patientEmail}
    </p>

    <p>
      <strong>
        {t("Current Caregiver:", "مقدم الرعاية الحالي:")}
      </strong>{" "}
      {users.find(
        (person) =>
          person.email === completionRequest?.currentCaregiverEmail
      )?.name || completionRequest?.currentCaregiverEmail}
    </p>


{completionRequest?.requestType !== "Disconnection" && (
  <>
    <p>
      <strong>
        {t("New Caregiver:", "مقدم الرعاية الجديد:")}
      </strong>{" "}
      {users.find(
        (person) =>
          person.email === completionRequest?.proposedCaregiverEmail
      )?.name || completionRequest?.proposedCaregiverEmail}
    </p>

    <div
      className="rounded p-3 mb-3"
      style={{
        background: isDark ? "#263852" : "#EEF8F1",
        color: isDark ? "#F1F5F9" : "#225B3B",
        border: "1px solid #A8D7BB",
      }}
    >
      <p className="mb-2">
        ✓ {t(
          "Proposed caregiver accepted",
          "وافق مقدم الرعاية البديل"
        )}
      </p>

      <p className="mb-0">
        ✓ {t(
          "Patient approved the replacement",
          "وافق المريض على الاستبدال"
        )}
      </p>
    </div>
  </>
)}



<Alert color="warning">
  {completionRequest?.requestType === "Disconnection"
    ? t(
        "This will end the current caregiver's access without assigning a replacement. The patient's medication records and reminders will remain available.",
        "سيؤدي هذا إلى إنهاء وصول مقدم الرعاية الحالي دون تعيين بديل. ستبقى سجلات أدوية المريض وتذكيراته متاحة."
      )
    : t(
        "This will connect the new caregiver and remove the previous caregiver's access. Medication records will remain unchanged.",
        "سيتم ربط مقدم الرعاية الجديد وإزالة وصول مقدم الرعاية السابق، مع الحفاظ على سجلات الأدوية."
      )}
</Alert>


    <label className="form-label fw-semibold">
      {t(
        "Confirm Administrator Password",
        "تأكيد كلمة مرور المسؤول"
      )}
    </label>

    <input
      type="password"
      className="form-control"
      autoComplete="current-password"
      value={completionPassword}
      onChange={(event) =>
        setCompletionPassword(event.target.value)
      }
    />

    {completionError && (
      <Alert color="danger" className="mt-3 mb-0">
        {completionError}
      </Alert>
    )}
  </ModalBody>

  <ModalFooter>
    <Button
      color="secondary"
      outline
      disabled={completionSaving}
      onClick={closeReplacementCompletion}
    >
      {t("Cancel", "إلغاء")}
    </Button>

    
<Button
  color={
    completionRequest?.requestType === "Disconnection"
      ? "danger"
      : "success"
  }
  disabled={completionSaving || !completionPassword.trim()}
  onClick={
    completionRequest?.requestType === "Disconnection"
      ? submitDisconnectionCompletion
      : submitReplacementCompletion
  }
>
  {completionSaving
    ? t("Processing...", "جارٍ التنفيذ...")
    : completionRequest?.requestType === "Disconnection"
    ? t("Confirm Disconnection", "تأكيد إنهاء الارتباط")
    : t("Confirm Replacement", "تأكيد الاستبدال")}
</Button>

  </ModalFooter>
</Modal>


<Modal
  isOpen={Boolean(selectedFeedback)}
  toggle={closeFeedbackReview}
  centered
  size="lg"
  contentClassName={isDark ? "admin-modal-dark" : ""}
>
  <ModalHeader toggle={closeFeedbackReview}>
    {t("Review Feedback", "مراجعة الملاحظات")}
  </ModalHeader>

  <ModalBody dir={isArabic ? "rtl" : "ltr"}>
    <p>
      <strong>{t("Submitted By:", "مقدم الملاحظات:")}</strong>{" "}
      {selectedFeedback?.userName}
    </p>

    <p>
      <strong>{t("Email:", "البريد الإلكتروني:")}</strong>{" "}
      {selectedFeedback?.userEmail}
    </p>

    <p>
      <strong>{t("Role:", "الدور:")}</strong>{" "}
      {selectedFeedback?.userRole === "patient"
        ? t("Patient", "مريض")
        : t("Caregiver", "مقدم رعاية")}
    </p>

    <p>
      <strong>{t("Category:", "النوع:")}</strong>{" "}
      {({
        "General Feedback": t("General Feedback", "ملاحظات عامة"),
        Suggestion: t("Suggestion", "اقتراح"),
        "Reminder Effectiveness": t(
          "Reminder Effectiveness",
          "فعالية التذكيرات"
        ),
        "Report Issue": t("Report Issue", "الإبلاغ عن مشكلة"),
      })[selectedFeedback?.category] || selectedFeedback?.category}
    </p>

    {selectedFeedback?.rating != null && (
      <p>
        <strong>{t("Rating:", "التقييم:")}</strong>{" "}
        <span style={{ color: "#D4A017", fontSize: "22px" }}>
          {"★".repeat(selectedFeedback.rating)}
          {"☆".repeat(5 - selectedFeedback.rating)}
        </span>
      </p>
    )}

    <div
      className="rounded p-3 mb-3"
      style={{
        background: isDark ? "#263852" : "#F0F6FF",
        color: isDark ? "#F1F5F9" : "#203A60",
        border: "1px solid #D4E5FA",
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
      }}
    >
      <strong>{t("Feedback Message:", "نص الملاحظات:")}</strong>
      <p className="mt-2 mb-0">
        {selectedFeedback?.message}
      </p>
    </div>

    <label className="form-label fw-semibold">
      {t("Feedback Status", "حالة الملاحظات")}
    </label>

    <select
      className="form-select mb-3"
      value={feedbackReviewStatus}
      onChange={(event) =>
        setFeedbackReviewStatus(event.target.value)
      }
    >
      <option value="New">
        {t("New", "جديد")}
      </option>
      <option value="Under Review">
        {t("Under Review", "قيد المراجعة")}
      </option>
      <option value="Resolved">
        {t("Resolved", "تم الحل")}
      </option>
    </select>

    <label className="form-label fw-semibold">
      {t("Administrator Remarks", "ملاحظات المسؤول")}
    </label>

    <textarea
      className="form-control mb-3"
      rows={4}
      maxLength={1000}
      value={feedbackReviewRemarks}
      onChange={(event) =>
        setFeedbackReviewRemarks(event.target.value)
      }
      placeholder={t(
        "Add notes about this feedback...",
        "أضف ملاحظات حول هذا البلاغ..."
      )}
    />

    <label className="form-label fw-semibold">
      {t("Administrator Password", "كلمة مرور المسؤول")}
    </label>

    <input
      type="password"
      className="form-control"
      autoComplete="current-password"
      value={feedbackReviewPassword}
      onChange={(event) =>
        setFeedbackReviewPassword(event.target.value)
      }
    />

    {feedbackReviewError && (
      <Alert color="danger" className="mt-3">
        {feedbackReviewError}
      </Alert>
    )}
  </ModalBody>

  <ModalFooter>
    <Button
      color="secondary"
      outline
      disabled={feedbackReviewSaving}
      onClick={closeFeedbackReview}
    >
      {t("Cancel", "إلغاء")}
    </Button>

    <Button
      color="primary"
      disabled={
        feedbackReviewSaving ||
        !feedbackReviewPassword.trim()
      }
      onClick={submitFeedbackReview}
    >
      {feedbackReviewSaving
        ? t("Saving...", "جارٍ الحفظ...")
        : t("Save Changes", "حفظ التغييرات")}
    </Button>
  </ModalFooter>
</Modal>


      <Footer />
    </Container>
  );
};

export default AdminHome;
