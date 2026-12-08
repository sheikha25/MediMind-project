import { useEffect, useState, useRef } from "react";
import omanMedications from "../data/omanmedications.json";
import { Container, Row, Col, Card, CardBody, Button, Modal, ModalHeader, ModalBody, ModalFooter, Alert, Progress, Input} from "reactstrap";

import { useSelector, } from "react-redux";

import { useNavigate, useLocation, } from "react-router-dom";
import Footer from "./Footer";
import axios from "axios";
import { createPortal } from "react-dom";
import CaregiverHeader from "./CaregiverHeader";
import { FiEdit2, FiTrash2 } from "react-icons/fi";
import lightBackground from "../assets/medimind-bg-light.png";
import darkBackground from "../assets/medimind-bg-dark.png";
import CaregiverChat from "./CaregiverChat";
import useUnreadMessages from "./useUnreadMessages";
import { createWorker } from "tesseract.js";
import { parsePrescription } from "../utils/prescriptionParser";

const caregiverMessages = [
  {
    text: "Your care makes a meaningful difference every day.",
    ar: "رعايتك تصنع فرقًا حقيقيًا في حياة الآخرين كل يوم.",
  },
  {
    text: "Small acts of care can change someone's entire day.",
    ar: "قد يكون اهتمامك البسيط سببًا في جعل يوم أحدهم أجمل.",
  },
  {
    text: "Every dose given on time is another step toward healing.",
    ar: "كل جرعة تُؤخذ في موعدها هي خطوة أخرى نحو التعافي.",
  },
  {

    text: "Behind every reminder is someone who depends on you.",
    ar: "خلف كل تذكير شخص يعتمد على اهتمامك ورعايتك.",
  },
  {
    text: "A few moments of your time can bring someone peace of mind.",
    ar: "بضع لحظات من وقتك قد تمنح أحدهم راحة البال.",
  },
  {
    text: "Kindness is a form of medicine that costs nothing.",
    ar: "اللطف دواء لا يكلّف شيئًا، لكنه يترك أثرًا عميقًا.",
  },
  {
    text: "Compassion is at the heart of every great caregiver.",
    ar: "الرحمة هي جوهر كل رعاية عظيمة.",
  },
  {
    text: "Healing begins with someone who cares.",
    ar: "يبدأ التعافي حين يجد الإنسان من يهتم لأمره.",
  },
  {
    text: "Your patience and compassion make every day better for your patients.",
    ar: "صبرك ورحمتك يجعلان أيام مرضاك أفضل.",
  },
  {
    text: '"Is the reward for goodness anything but goodness?" — Qur\'an 55:60',
    ar: "﴿هَلْ جَزَاءُ الْإِحْسَانِ إِلَّا الْإِحْسَانُ﴾ — سورة الرحمن، الآية ٦٠",
  },
];


const getTimeGreeting = () => {
  const hour =
    new Date().getHours();

  if (hour < 12) {
    return "Good morning";
  }

  if (hour < 18) {
    return "Good afternoon";
  }

  return "Good evening";
};



const normalizeMedicineName = (value) =>
  String(value || "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

const caregiverMedicationOptions = omanMedications.filter(
  (medication) =>
    typeof medication.tradeName === "string" &&
    medication.tradeName.trim() !== ""
);

const caregiverOcrMedicationOptions =
  caregiverMedicationOptions.map((medication) => ({
    id: medication.id,
    name: medication.tradeName.trim(),
    strength: medication.medicationStrength,
    form: medication.dosageForm,
    activeIngredient1: medication.activeIngredient1 || "",
    activeIngredient2: medication.activeIngredient2 || "",
    needsReview: medication.dataQualityNeedsReview,
  }));

const caregiverDosageUnits = {
  Tablet: ["tablet", "tablets", "mg", "mcg", "IU"],
  Capsule: ["capsule", "capsules", "mg", "mcg", "IU"],
  Injection: ["units", "ml", "mg", "mcg"],
  "Cream/Ointment": ["g", "mg", "application", "applications"],
  Inhaler: ["puff", "puffs"],
  "Eye Drops": ["drop", "drops"],
  "Ear Drops": ["drop", "drops"],
  "Liquid/Syrup": ["ml", "mg"],
  Patch: ["patch", "patches"],
  Suppository: ["suppository", "suppositories"],
  Other: [
    "mg", "g", "mcg", "ml", "units",
    "tablet", "tablets",
    "capsule", "capsules",
    "drop", "drops",
    "puff", "puffs",
    "patch", "patches",
    "application", "applications",
    "suppository", "suppositories"
  ],
};

const detectCaregiverMedicationForm = (medication) => {
  const form = String(
    medication?.dosageForm || medication?.form || ""
  ).toLowerCase();

  if (form.includes("ophthalmic") || form.includes("eye drop")) return "Eye Drops";
  if (form.includes("otic") || form.includes("ear drop")) return "Ear Drops";
  if (form.includes("tablet")) return "Tablet";
  if (form.includes("capsule")) return "Capsule";
  if (form.includes("injection") || form.includes("injectable")) return "Injection";
  if (form.includes("cream") || form.includes("ointment")) return "Cream/Ointment";
  if (form.includes("inhaler")) return "Inhaler";
  if (form.includes("syrup") || form.includes("oral solution")) return "Liquid/Syrup";
  if (form.includes("patch")) return "Patch";
  if (form.includes("suppository")) return "Suppository";

  return "";
};

const caregiverRequiredTimes = (frequency) => ({
  "Once daily": 1,
  "Twice daily": 2,
  "Three times daily": 3,
  "Every 6 hours": 4,
  "Every 8 hours": 3,
  "Every 12 hours": 2,
  Weekly: 1,
  "As needed": 0,
}[frequency] ?? 0);

const CaregiverHome = () => {
  const [language, setLanguage] = useState(
    () => localStorage.getItem("medimindLanguage") || "en"
  );

  const [theme, setTheme] = useState(() => localStorage.getItem("medimind-theme") === "dark" ? "dark" : "light");
  const isArabic = language === "ar";

  const [appAlert, setAppAlert] = useState(null);

const showAlert = (message, color = "warning") => {
  setAppAlert({ message, color });
};

  useEffect(() => {
    const syncTheme = () => setTheme(localStorage.getItem("medimind-theme") === "dark" ? "dark" : "light");
    window.addEventListener("medimind-theme-change", syncTheme);
    window.addEventListener("medimindThemeChanged", syncTheme);
    window.addEventListener("storage", syncTheme);
    return () => {
      window.removeEventListener("medimind-theme-change", syncTheme);
      window.removeEventListener("medimindThemeChanged", syncTheme);
      window.removeEventListener("storage", syncTheme);
    };
  }, []);

  const t = (english, arabic) =>
    isArabic ? arabic : english;

  useEffect(() => {
    const updateLanguage = () => {
      setLanguage(localStorage.getItem("medimindLanguage") || "en");
    };

    window.addEventListener("medimind-language-change", updateLanguage);
    window.addEventListener("medimindLanguageChanged", updateLanguage);
    window.addEventListener("storage", updateLanguage);

    return () => {
      window.removeEventListener("medimind-language-change", updateLanguage);
      window.removeEventListener("medimindLanguageChanged", updateLanguage);
      window.removeEventListener("storage", updateLanguage);
    };
  }, []);

  const user = useSelector(
    (state) => state.user.user
  );

  const navigate = useNavigate();
  const location = useLocation();

  const [
    patients,
    setPatients,
  ] = useState([]);

  const [
    dashboardPatientEmail,
    setDashboardPatientEmail,
  ] = useState("");

  const [
    isLoadingPatients,
    setIsLoadingPatients,
  ] = useState(false);

  const [
    patientsMessage,
    setPatientsMessage,
  ] = useState("");

  const [
    selectedPatient,
    setSelectedPatient,
  ] = useState(null);

  const [
    isPatientModalOpen,
    setIsPatientModalOpen,
  ] = useState(false);

  const [
    patientMedications,
    setPatientMedications,
  ] = useState([]);

  const [
    isMedicationModalOpen,
    setIsMedicationModalOpen,
  ] = useState(false);

  const [
    isLoadingMedications,
    setIsLoadingMedications,
  ] = useState(false);

  const [
    medicationMessage,
    setMedicationMessage,
  ] = useState("");

  const [
    dashboardSummary,
    setDashboardSummary,
  ] = useState({
    upcomingCount: 0,
    missedCount: 0,
    adherenceRate: 0,
  });

  const [
    dashboardDoses,
    setDashboardDoses,
  ] = useState([]);

  const [weeklyDoses, setWeeklyDoses] = useState([]);
const [weekDates, setWeekDates] = useState([]);
const [selectedOverviewDate, setSelectedOverviewDate] = useState("");

  const [
    isLoadingDashboardData,
    setIsLoadingDashboardData,
  ] = useState(false);

  const [
    dashboardDataMessage,
    setDashboardDataMessage,
  ] = useState("");
const [replacementPatient, setReplacementPatient] = useState(null);
const [replacementReason, setReplacementReason] = useState("");
const [replacementSubmitting, setReplacementSubmitting] = useState(false);
const [replacementMessage, setReplacementMessage] = useState("");
  const [caregiverChangeRequests, setCaregiverChangeRequests] =
  useState([]);

const [loadingCaregiverChanges, setLoadingCaregiverChanges] =
  useState(false);

const [caregiverChangesError, setCaregiverChangesError] =
  useState("");


const [replacementInvitations, setReplacementInvitations] =
  useState([]);

const [loadingInvitations, setLoadingInvitations] =
  useState(false);

const [invitationError, setInvitationError] = useState("");
const [invitationNotice, setInvitationNotice] = useState("");

const [invitationToRespond, setInvitationToRespond] =
  useState(null);

const [invitationDecision, setInvitationDecision] =
  useState("Accepted");

const [invitationRemarks, setInvitationRemarks] =
  useState("");

const [invitationSaving, setInvitationSaving] =
  useState(false);

const [invitationResponseError, setInvitationResponseError] =
  useState("");

const [editMedication, setEditMedication] = useState(null);
  const [editMedicationOpen, setEditMedicationOpen] = useState(false);
const [caregiverMedicationToDelete, setCaregiverMedicationToDelete] =
  useState(null);

const [caregiverDeleteError, setCaregiverDeleteError] =
  useState("");

const [caregiverDeleting, setCaregiverDeleting] =
  useState(false);
  const [addMedicationOpen, setAddMedicationOpen] = useState(false);

  const [prescriptionFile, setPrescriptionFile] =
  useState(null);

const [ocrLoading, setOcrLoading] =
  useState(false);

const [ocrText, setOcrText] =
  useState("");

const [ocrError, setOcrError] =
  useState("");

const [ocrMedications, setOcrMedications] =
  useState([]);

const [prescriptionReviewed, setPrescriptionReviewed] =
  useState(false);

const [ocrApplied, setOcrApplied] =
  useState(false);

  const ocrRequestRef = useRef(0);

  const [chatPatient, setChatPatient] = useState(null);
  const { getUnreadCount } = useUnreadMessages(
  user?.email,
  "caregiverNotificationSound"
);

  const [newMedication, setNewMedication] = useState({
    medicationName: "",
    medicationForm: "",
    dosage: "",
    topicalDosage: "",
    frequency: "Once daily",
    weeklyDay: "",
   timing: "At a Specific Time",
    timingOffsetMinutes: 0,
    reminderTimes: ["08:00"],
    startDate: new Date().toISOString().split("T")[0],
    endDate: "",
    instructions: "",
  });

  useEffect(() => {
  setPrescriptionReviewed(false);
}, [newMedication, prescriptionFile]);

  const [
    caregiverMessage,
  ] = useState(() => {
    const index =
      Math.floor(
        Math.random() *
        caregiverMessages.length
      );

    return caregiverMessages[
      index
    ];
  });

  const greeting =
    getTimeGreeting();

  const formatTime = (
    time
  ) => {
    if (!time) {
      return t("Not scheduled", "غير مجدول");
    }

    const [
      hours,
      minutes,
    ] = time
      .split(":")
      .map(Number);

    const date =
      new Date();

    date.setHours(
      hours,
      minutes,
      0,
      0
    );

    return date.toLocaleTimeString(
      isArabic ? "ar-OM" : "en-GB",
      {
        hour: "2-digit",
        minute: "2-digit",
      }
    );
  };

  const fetchLinkedPatients =
    async () => {
      if (!user?.email) {
        return;
      }

      try {
        setIsLoadingPatients(
          true
        );

        setPatientsMessage(
          ""
        );

        const response = await axios.get(
          `http://localhost:3002/caregiver/my-patients/${encodeURIComponent(
            user.email
          )}`
        );
        console.log("MY PATIENTS API:", response.data);
       const latestPatients = response.data?.patients || [];

setPatients(latestPatients);

setSelectedPatient((currentPatient) => {
  if (!currentPatient) return null;

  return (
    latestPatients.find(
      (patient) =>
        patient.patientEmail === currentPatient.patientEmail
    ) || null
  );
});
      } catch (error) {
        console.error(
          "Fetch linked patients error:",
          error
        );

        setPatientsMessage(
          error.response?.data
            ?.message ||
          t("Unable to load linked patients.", "تعذّر تحميل المرضى المرتبطين.")
        );
      } finally {
        setIsLoadingPatients(
          false
        );
      }
    };


const loadReplacementInvitations = async () => {
  if (!user?.email) return;

  try {
    setLoadingInvitations(true);
    setInvitationError("");

    const response = await axios.get(
      `http://localhost:3002/caregiver/replacement-invitations/${encodeURIComponent(user.email)}`
    );

    setReplacementInvitations(
      response.data?.invitations || []
    );
  } catch (error) {
    console.error("Load replacement invitations:", error);

    setInvitationError(
      t(
        "Unable to load replacement invitations.",
        "تعذر تحميل دعوات استبدال مقدم الرعاية."
      )
    );
  } finally {
    setLoadingInvitations(false);
  }
};

const openInvitationResponse = (invitation, decision) => {
  setInvitationToRespond(invitation);
  setInvitationDecision(decision);
  setInvitationRemarks("");
  setInvitationResponseError("");
};

const closeInvitationResponse = () => {
  if (invitationSaving) return;

  setInvitationToRespond(null);
  setInvitationRemarks("");
  setInvitationResponseError("");
};

const submitInvitationResponse = async () => {
  if (!invitationToRespond || invitationSaving) return;

  if (
    invitationDecision === "Rejected" &&
    !invitationRemarks.trim()
  ) {
    setInvitationResponseError(
      t(
        "Please provide a reason for rejection.",
        "يرجى توضيح سبب رفض الدعوة."
      )
    );
    return;
  }

  try {
    setInvitationSaving(true);
    setInvitationResponseError("");

    await axios.put(
      `http://localhost:3002/caregiver/replacement-invitations/${invitationToRespond._id}/respond`,
      {
        caregiverEmail: user.email,
        decision: invitationDecision,
        remarks: invitationRemarks.trim(),
      }
    );

    setInvitationToRespond(null);
    setInvitationRemarks("");

    setInvitationNotice(
      invitationDecision === "Accepted"
        ? t(
            "Invitation accepted. Waiting for the patient's confirmation.",
            "تم قبول الدعوة. بانتظار موافقة المريض."
          )
        : t(
            "Invitation declined. Your reason has been recorded.",
            "تم رفض الدعوة وتسجيل سبب الرفض."
          )
    );

    await Promise.all([
      loadReplacementInvitations(),
      loadCaregiverChangeRequests(),
    ]);
  } catch (error) {
    setInvitationResponseError(
      error.response?.data?.message ||
        t(
          "Unable to respond to this invitation.",
          "تعذر الرد على هذه الدعوة."
        )
    );
  } finally {
    setInvitationSaving(false);
  }
};


const loadCaregiverChangeRequests = async () => {
  if (!user?.email) return;

  try {
    setLoadingCaregiverChanges(true);
    setCaregiverChangesError("");

    const response = await axios.get(
      `http://localhost:3002/caregiver/caregiver-change-requests/${encodeURIComponent(user.email)}`
    );

    setCaregiverChangeRequests(response.data?.requests || []);
  } catch (error) {
    console.error("Caregiver change requests error:", error);

    setCaregiverChangesError(
      t(
        "Unable to load caregiver change requests.",
        "تعذر تحميل طلبات تغيير مقدم الرعاية."
      )
    );
  } finally {
    setLoadingCaregiverChanges(false);
  }
};


  const fetchDashboardData =
    async () => {
      if (!user?.email) {
        return;
      }

      try {
        setIsLoadingDashboardData(
          true
        );

        setDashboardDataMessage(
          ""
        );

        const response = await axios.get(
          `http://localhost:3002/caregiver/dashboard-data/${encodeURIComponent(user.email)}`
        );

        setDashboardSummary({
          upcomingCount:
            response.data
              ?.summary
              ?.upcomingCount ||
            0,

          missedCount:
            response.data
              ?.summary
              ?.missedCount ||
            0,

          adherenceRate:
            response.data
              ?.summary
              ?.adherenceRate ||
            0,
        });

        setDashboardDoses(
          response.data
            ?.doses ||
          []
        );

        setWeeklyDoses(response.data?.weeklyDoses || []);
setWeekDates(response.data?.weekDates || []);
      } catch (error) {
        console.error(
          "Fetch caregiver dashboard data error:",
          error
        );

        setDashboardDataMessage(
          error.response?.data
            ?.message ||
          t("Unable to load medication activity.", "تعذّر تحميل نشاط الأدوية.")
        );
      } finally {
        setIsLoadingDashboardData(
          false
        );
      }
    };

  useEffect(() => {
    fetchLinkedPatients();
    fetchDashboardData();

    const interval = setInterval(() => {
      fetchDashboardData();
    }, 30000);

    return () => clearInterval(interval);
  }, [user?.email]);



useEffect(() => {
  if (!user?.email) {
    setCaregiverChangeRequests([]);
    setReplacementInvitations([]);
    return;
  }

  loadCaregiverChangeRequests();
  loadReplacementInvitations();

  const interval = setInterval(() => {
    loadCaregiverChangeRequests();
    loadReplacementInvitations();
  }, 30000);

  return () => clearInterval(interval);
}, [user?.email]);



  useEffect(() => {
    const patientEmail =
      location.state?.openPatientEmail;

    if (!patientEmail || patients.length === 0) {
      return;
    }

    const patient = patients.find(
      (item) =>
        item.patientEmail === patientEmail
    );

    if (patient) {
      setSelectedPatient(patient);
      setIsPatientModalOpen(true);

      navigate("/caregiver-home", {
        replace: true,
        state: {},
      });
    }
  }, [
    location.state,
    patients,
    navigate,
  ]);

  useEffect(() => {
    if (
      location.state &&
      Object.prototype.hasOwnProperty.call(
        location.state,
        "dashboardPatientEmail"
      )
    ) {
      setDashboardPatientEmail(
        location.state.dashboardPatientEmail || ""
      );
    }
  }, [location.state]);

  const handleOpenPatient = (
    patient
  ) => {
    setSelectedPatient(
      patient
    );

    setIsPatientModalOpen(
      true
    );
  };

  const handleClosePatient =
    () => {
      setIsPatientModalOpen(
        false
      );

      setSelectedPatient(
        null
      );
    };

  const handleOpenMedications =
    async (patient) => {
      if (
        !user?.email ||
        !patient?.patientEmail
      ) {
        return;
      }

      setSelectedPatient(
        patient
      );

      setPatientMedications(
        []
      );

      setMedicationMessage(
        ""
      );

      setIsMedicationModalOpen(
        true
      );

      try {
        setIsLoadingMedications(
          true
        );

        const response = await axios.get(
          `http://localhost:3002/caregiver/patient-medications/${encodeURIComponent(
            user.email
          )}/${encodeURIComponent(
            patient.patientEmail
          )}`
        );

        setPatientMedications(
          response.data
            ?.medications ||
          []
        );
      } catch (error) {
        console.error(
          "Fetch patient medications error:",
          error
        );

        setMedicationMessage(
          error.response?.data
            ?.message ||
          t("Unable to load patient medications.", "تعذّر تحميل أدوية المريض.")
        );
      } finally {
        setIsLoadingMedications(
          false
        );
      }
    };

  const handleCloseMedications =
    () => {
      setIsMedicationModalOpen(
        false
      );

      setPatientMedications(
        []
      );

      setMedicationMessage(
        ""
      );
    };

  const handleDisconnectPatient = async (patient) => {
    if (!user?.email || !patient?.patientEmail) return;

    const confirmed = window.confirm(
      isArabic ? `هل تريد إلغاء ربط ${patient.patientName || "هذا المريض"}؟ ستفقد إمكانية الوصول إلى معلومات أدويته.` : `Disconnect from ${patient.patientName || "this patient"}? You will lose access to their medication information.`
    );

    if (!confirmed) return;

    try {

      await axios.delete(
        "http://localhost:3002/caregiver-links/disconnect",
        {
          data: {
            caregiverEmail: user.email,
            patientEmail: patient.patientEmail,
          },
        }
      );

      setPatients((current) =>
        current.filter(
          (item) => item.patientEmail !== patient.patientEmail
        )
      );

      setDashboardPatientEmail((current) =>
        current === patient.patientEmail ? "" : current
      );

      setDashboardDoses((current) =>
        current.filter(
          (dose) => dose.userEmail !== patient.patientEmail
        )
      );

      setSelectedPatient(null);
      setIsPatientModalOpen(false);
      setIsMedicationModalOpen(false);
      setPatientMedications([]);

      await fetchDashboardData();

      showAlert(t("Patient disconnected successfully.", "تم إلغاء ربط المريض بنجاح."));
    } catch (error) {
      console.error("Disconnect patient error:", error);

      showAlert(
        error.response?.data?.message ||
        t("Unable to disconnect patient.", "تعذّر إلغاء ربط المريض.")
      );
    }
  };


const handleSubmitReplacementRequest = async () => {
  if (!replacementPatient || replacementSubmitting) return;

  if (!replacementReason.trim()) {
    setReplacementMessage(
      t(
        "Please explain why you need a replacement.",
        "يرجى توضيح سبب طلب استبدال مقدم الرعاية."
      )
    );
    return;
  }

  try {
    setReplacementSubmitting(true);
    setReplacementMessage("");

    await axios.post(
      "http://localhost:3002/caregiver-replacement/request",
      {
        patientEmail: replacementPatient.patientEmail,
        currentCaregiverEmail: user.email,
        requestedBy: "caregiver",
        reason: replacementReason.trim(),
      }
    );

    setReplacementPatient(null);
    setReplacementReason("");
    loadCaregiverChangeRequests();

    setPatientsMessage(
      t(
        "Replacement request submitted. Your current patient connection remains active until the replacement process is completed.",
        "تم إرسال طلب الاستبدال. سيبقى ارتباطك بالمريض قائمًا حتى اكتمال إجراءات الاستبدال."
      )
    );
  } catch (error) {
    setReplacementMessage(
      error.response?.status === 409
        ? t(
            "A replacement request is already in progress for this patient.",
            "يوجد بالفعل طلب استبدال قيد المعالجة لهذا المريض."
          )
        : t(
            "Unable to submit the request. Please try again.",
            "تعذر إرسال الطلب. يرجى المحاولة مرة أخرى."
          )
    );
  } finally {
    setReplacementSubmitting(false);
  }
};


  const handleOpenReports = (
    patient
  ) => {
    if (
      !patient?.patientEmail
    ) {
      return;
    }

    navigate(
      `/caregiver-reports?patient=${encodeURIComponent(
        patient.patientEmail
      )}`
    );
  };

  const getPatientName = (
    email
  ) => {
    const patient =
      patients.find(
        (item) =>
          item.patientEmail ===
          email
      );

    return (
      patient?.patientName ||
      email ||
      "Patient"
    );
  };

  const getStatusBadgeClass =
    (status) => {
      if (
        status === "Taken"
      ) {
        return "badge bg-success";
      }

      if (
        status === "Missed"
      ) {
        return "badge bg-danger";
      }

      if (
        status === "Skipped"
      ) {
        return "badge bg-secondary";
      }

      return "badge bg-warning text-dark";
    };


  const selectedDashboardPatient = patients.find(
    (patient) => patient.patientEmail === dashboardPatientEmail
  );

  const selectedPatientDoses = dashboardDoses.filter(
    (dose) => dose.userEmail === dashboardPatientEmail
  );

  const selectedPatientTaken = selectedPatientDoses.filter(
    (dose) => dose.status === "Taken"
  ).length;

  const selectedPatientMissed = selectedPatientDoses.filter(
    (dose) => dose.status === "Missed"
  ).length;

  const selectedPatientUpcoming = selectedPatientDoses.filter(
    (dose) => dose.status === "Upcoming"
  ).length;

  const selectedPatientCompleted =
    selectedPatientTaken + selectedPatientMissed;

  const selectedPatientAdherence =
    selectedPatientCompleted > 0
      ? Math.round(
        (selectedPatientTaken / selectedPatientCompleted) * 100
      )
      : 0;

  const visibleDashboardDoses = dashboardPatientEmail
    ? selectedPatientDoses
    : dashboardDoses;

    const todayOverviewDate = new Date()
  .toISOString()
  .slice(0, 10);

const activeOverviewDate = weekDates.includes(selectedOverviewDate)
  ? selectedOverviewDate
  : todayOverviewDate;

const visibleOverviewDoses = weeklyDoses.filter(
  (dose) =>
    dose.scheduledDate === activeOverviewDate &&
    (
      !dashboardPatientEmail ||
      dose.userEmail === dashboardPatientEmail
    )
);

  const visibleMissedDoseAlerts = visibleDashboardDoses.filter(
    (dose) => dose.status === "Missed"
  );

  const visibleUpcomingDoseAlerts = visibleDashboardDoses.filter(
    (dose) => dose.status === "Upcoming"
  );


 
const handleCaregiverDeleteMedication = async () => {
  const medication = caregiverMedicationToDelete;

  if (!medication || caregiverDeleting) return;

  if (!selectedPatient?.medicationManagementPermission) {
    setCaregiverDeleteError(
      t(
        "The patient has not allowed medication management.",
        "المريض لم يسمح بإدارة أدويته."
      )
    );
    return;
  }

  if (medication.isActive !== false) {
    setCaregiverDeleteError(
      t(
        "This medication is active. Please deactivate it in Edit Medication first.",
        "هذا الدواء نشط. يرجى إلغاء تنشيطه من صفحة تعديل الدواء أولًا."
      )
    );
    return;
  }

  try {
    setCaregiverDeleting(true);
    setCaregiverDeleteError("");

    await axios.delete(
      `http://localhost:3002/caregiver/patient-medications/${encodeURIComponent(
        user.email
      )}/${encodeURIComponent(
        selectedPatient.patientEmail
      )}/${medication._id}`
    );

    setPatientMedications((current) =>
      current.filter((item) => item._id !== medication._id)
    );

    setCaregiverMedicationToDelete(null);

    setMedicationMessage(
      t(
        "Medication deleted successfully. Previous dose history is preserved.",
        "تم حذف الدواء بنجاح مع الاحتفاظ بسجل الجرعات السابقة."
      )
    );
  } catch (error) {
    setCaregiverDeleteError(
      error.response?.status === 409
        ? t(
            "Cannot delete an active medication. Please deactivate it first.",
            "لا يمكن حذف دواء نشط. يرجى إلغاء تنشيطه أولًا."
          )
        : t(
            "Unable to delete medication.",
            "تعذر حذف الدواء."
          )
    );
  } finally {
    setCaregiverDeleting(false);
  }
};



  const handleCaregiverUpdateMedication = async () => {
    if (!editMedication) return;

    try {

      const response = await axios.put(
        `http://localhost:3002/caregiver/patient-medications/${encodeURIComponent(
          user.email
        )}/${encodeURIComponent(
          selectedPatient.patientEmail
        )}/${editMedication._id}`,
        {
          medicationName: editMedication.medicationName,
          dosage: editMedication.dosage,
          frequency: editMedication.frequency,
          timing: editMedication.timing,
          mealType: editMedication.mealType || "",
          timingOffsetMinutes:
            editMedication.timingOffsetMinutes || 0,
          reminderTimes:
            editMedication.reminderTimes || [],
          startDate: editMedication.startDate,
          isActive: editMedication.isActive,
          instructions:
            editMedication.instructions || "",
          prescriptionImage:
            editMedication.prescriptionImage || "",
        }
      );

      setPatientMedications((current) =>
        current.map((medication) =>
          medication._id === editMedication._id
            ? response.data.medication
            : medication
        )
      );

      setEditMedicationOpen(false);
      setEditMedication(null);

      showAlert(t("Medication updated successfully.", "تم تحديث الدواء بنجاح."));
    } catch (error) {
      showAlert(
        error.response?.data?.message ||
        t("Unable to update medication.", "تعذّر تحديث الدواء.")
      );
    }
  };

  const applyOcrMedication = (medication) => {
  if (
    !medication ||
    !selectedPatient?.patientEmail ||
    selectedPatient.medicationManagementPermission !== true
  ) {
    return;
  }

  const supportedFrequencies = [
    "Once daily",
    "Twice daily",
    "Three times daily",
    "Every 6 hours",
    "Every 8 hours",
    "Every 12 hours",
    "Weekly",
    "As needed",
  ];

  const frequency = supportedFrequencies.includes(
    medication.frequency
  )
    ? medication.frequency
    : "";

  const medicationForm =
    caregiverDosageUnits[medication.medicationForm]
      ? medication.medicationForm
      : "";

  const dosageUnit = (
    caregiverDosageUnits[medicationForm] || []
  ).find(
    (unit) =>
      unit.toLowerCase() ===
      String(medication.dosageUnit || "").toLowerCase()
  );

  const dosage =
    Number(medication.dosageAmount) > 0 && dosageUnit
      ? `${medication.dosageAmount} ${dosageUnit}`
      : "";

  const requiredCount = caregiverRequiredTimes(frequency);

  const reminderTimes = Array.from(
    { length: requiredCount },
    (_, index) => medication.reminderTimes?.[index] || ""
  );

  setNewMedication({
    medicationName: medication.medicationName || "",
    medicationForm,
    dosage,
    topicalDosage: "",
    frequency,
    weeklyDay: "",
    timing: "",
    timingOffsetMinutes: 0,
    reminderTimes,
    startDate: medication.startDate || "",
    endDate: medication.endDate || "",
    instructions: "",
  });

  setOcrApplied(true);
  setPrescriptionReviewed(false);
};

  const handleReadPrescription = async () => {
  if (
    !prescriptionFile ||
    ocrLoading ||
    !selectedPatient?.patientEmail ||
    selectedPatient.medicationManagementPermission !== true
  ) {
    return;
  }

  setOcrError("");
  setOcrText("");
  setOcrMedications([]);
  setPrescriptionReviewed(false);

  if (
    !["image/jpeg", "image/png"].includes(
      prescriptionFile.type
    )
  ) {
    setOcrError(
      t(
        "Please select a JPG or PNG prescription image.",
        "يرجى اختيار صورة وصفة طبية بصيغة JPG أو PNG."
      )
    );
    return;
  }

  const requestId = ++ocrRequestRef.current;

  setOcrLoading(true);

  let worker = null;

  try {
    worker = await createWorker("eng");

    const result = await worker.recognize(
      prescriptionFile
    );

    if (requestId !== ocrRequestRef.current) return;

    const extractedText =
      result.data.text?.trim() || "";

    if (!extractedText) {
      setOcrError(
        t(
          "No readable text was found. Try a clearer image.",
          "لم يتم العثور على نص واضح. جرّب صورة أوضح."
        )
      );
      return;
    }

    setOcrText(extractedText);

    const parsedMedications = parsePrescription(
      extractedText,
      caregiverOcrMedicationOptions
    );

    setOcrMedications(parsedMedications);

  } catch (error) {
    if (requestId !== ocrRequestRef.current) return;

    setOcrError(
      t(
        "Unable to read the prescription.",
        "تعذرت قراءة الوصفة الطبية."
      )
    );

    console.error("Caregiver OCR error:", error);

  } finally {
    try {
      if (worker) await worker.terminate();
    } finally {
      if (requestId === ocrRequestRef.current) {
        setOcrLoading(false);
      }
    }
  }
};

useEffect(() => {
  setPrescriptionFile(null);
  setOcrText("");
  setOcrMedications([]);
  setOcrError("");
  setOcrLoading(false);
  setPrescriptionReviewed(false);
  setOcrApplied(false);

  return () => {
    ocrRequestRef.current += 1;
  };
}, [
  addMedicationOpen,
  selectedPatient?.patientEmail,
  user?.email,
]);


  const handleCaregiverAddMedication = async () => {
    const fail = (english, arabic) => {
      showAlert(t(english, arabic));
    };

    if (!user?.email || !selectedPatient?.patientEmail) {
      return fail(
        "Please select a patient.",
        "يرجى اختيار المريض."
      );
    }

    if (!selectedPatient.medicationManagementPermission) {
      return fail(
        "Patient has not allowed medication management.",
        "المريض لم يسمح بإدارة أدويته."
      );
    }

    const medicationName = newMedication.medicationName.trim();
    const medicationForm = newMedication.medicationForm;
    const dosage = newMedication.dosage.trim();
    const frequency = newMedication.frequency;
    const reminderTimes =
      frequency === "As needed" ? [] : newMedication.reminderTimes;

    // Required fields
    if (
      !medicationName ||
      !medicationForm ||
      !dosage ||
      !frequency ||
      !newMedication.timing ||
      !newMedication.startDate ||
      !newMedication.endDate
    ) {
      return fail(
        "Please complete all required medication fields.",
        "يرجى إكمال جميع حقول الدواء المطلوبة."
      );
    }

    // Check medication form against Oman dataset
    const catalogMedicine = caregiverMedicationOptions.find(
      (medicine) =>
        normalizeMedicineName(medicine.tradeName) ===
        normalizeMedicineName(medicationName)
    );

    if (catalogMedicine) {
      const expectedForm =
        detectCaregiverMedicationForm(catalogMedicine);

      if (expectedForm && medicationForm !== expectedForm) {
        return fail(
          `Invalid medication form. Expected: ${expectedForm}.`,
          `الشكل الدوائي غير صحيح. الشكل المتوقع: ${expectedForm}.`
        );
      }
    }

    // Validate dosage amount and unit
    const dosageMatch = dosage.match(
      /^(\d+(?:\.\d+)?)\s+([a-zA-Z]+)$/
    );

    if (!dosageMatch) {
      return fail(
        "Please enter a valid dosage amount and unit.",
        "يرجى إدخال كمية جرعة ووحدة صحيحتين."
      );
    }

    const dosageAmount = Number(dosageMatch[1]);
    const dosageUnit = dosageMatch[2];

    if (!Number.isFinite(dosageAmount) || dosageAmount <= 0) {
      return fail(
        "Dosage must be greater than zero.",
        "يجب أن تكون الجرعة أكبر من صفر."
      );
    }

    if (
      !caregiverDosageUnits[medicationForm]?.includes(dosageUnit)
    ) {
      return fail(
        "Invalid dosage unit for this medication form.",
        "وحدة الجرعة غير مناسبة للشكل الدوائي."
      );
    }

    const requiresMealOffset =
  /^(Before|After) (Meal|Breakfast|Lunch|Dinner)$/.test(
    newMedication.timing
  );

if (
  requiresMealOffset &&
  (
    !Number.isInteger(Number(newMedication.timingOffsetMinutes)) ||
    Number(newMedication.timingOffsetMinutes) < 1 ||
    Number(newMedication.timingOffsetMinutes) > 720
  )
) {
  return fail(
    "Please enter a valid timing offset between 1 and 720 minutes.",
    "يرجى إدخال مدة صحيحة من 1 إلى 720 دقيقة."
  );
}
    // Validate dates
    const now = new Date();
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");

    if (newMedication.startDate < today) {
      return fail(
        "Start date cannot be in the past.",
        "لا يمكن أن يكون تاريخ البدء في الماضي."
      );
    }

    if (newMedication.endDate < newMedication.startDate) {
      return fail(
        "End date cannot be earlier than start date.",
        "لا يمكن أن يكون تاريخ الانتهاء قبل تاريخ البدء."
      );
    }

    // Weekly medication requires a weekday
    const weeklyDays = Array.isArray(newMedication.weeklyDay)
      ? newMedication.weeklyDay
      : newMedication.weeklyDay
        ? [newMedication.weeklyDay]
        : [];

    if (frequency === "Weekly" && weeklyDays.length === 0) {
      return fail(
        "Please select a day for weekly medication.",
        "يرجى اختيار يوم للدواء الأسبوعي."
      );
    }

    // Validate reminder count and times
    const requiredCount = caregiverRequiredTimes(frequency);

    if (reminderTimes.length !== requiredCount) {
      return fail(
        `This frequency requires ${requiredCount} reminder time(s).`,
        `هذا التكرار يتطلب ${requiredCount} وقت/أوقات للتذكير.`
      );
    }

    const validTime = /^([01]\d|2[0-3]):[0-5]\d$/;

    if (reminderTimes.some((time) => !validTime.test(time))) {
      return fail(
        "Please select all required reminder times.",
        "يرجى اختيار جميع أوقات التذكير."
      );
    }

    // Prevent repeated reminder times
    if (new Set(reminderTimes).size !== reminderTimes.length) {
      return fail(
        "Reminder times must be different.",
        "يجب أن تكون أوقات التذكير مختلفة."
      );
    }

    // Validate fixed hourly intervals
    const fixedIntervals = {
      "Every 6 hours": 6,
      "Every 8 hours": 8,
      "Every 12 hours": 12,
    };

    if (fixedIntervals[frequency]) {
      const requiredMinutes = fixedIntervals[frequency] * 60;

      const sortedTimes = reminderTimes
        .map((time) => {
          const [hours, minutes] = time.split(":").map(Number);
          return hours * 60 + minutes;
        })
        .sort((a, b) => a - b);

      for (let i = 0; i < sortedTimes.length; i++) {
        const currentTime = sortedTimes[i];
        const nextTime = sortedTimes[(i + 1) % sortedTimes.length];

        const difference =
          (nextTime - currentTime + 1440) % 1440;

        if (difference !== requiredMinutes) {
          return fail(
            `Reminders must be exactly ${fixedIntervals[frequency]} hours apart.`,
            `يجب أن تكون التذكيرات بفاصل ${fixedIntervals[frequency]} ساعات.`
          );
        }
      }
    }

    try {
      // Get this patient's current medications
      const existingResponse = await axios.get(
        `http://localhost:3002/caregiver/patient-medications/${encodeURIComponent(
          user.email
        )}/${encodeURIComponent(selectedPatient.patientEmail)}`
      );

      const existingMedications =
        existingResponse.data?.medications || [];

      // STRICT DUPLICATE NAME CHECK
      const duplicate = existingMedications.some(
        (medication) =>
          normalizeMedicineName(medication.medicationName) ===
          normalizeMedicineName(medicationName)
      );

      if (duplicate) {
        return fail(
          "This medication is already added. Please edit the existing medication instead.",
          "هذا الدواء موجود مسبقًا. يرجى تعديل الدواء الحالي بدلًا من إضافته مرة أخرى."
        );
      }

      // Add medication for the selected patient
      const response = await axios.post(
        `http://localhost:3002/caregiver/patient-medications/${encodeURIComponent(
          user.email
        )}/${encodeURIComponent(selectedPatient.patientEmail)}`,
        {
          ...newMedication,
          medicationName,
          dosage,
          reminderTimes,
          weeklyDay: frequency === "Weekly" ? weeklyDays : [],
        }
      );

      // Update the caregiver medication list
      if (response.data?.medication) {
        setPatientMedications((current) => [
          ...current,
          response.data.medication,
        ]);
      }

      setAddMedicationOpen(false);

      // Reset form
      setNewMedication({
        medicationName: "",
        medicationForm: "",
        dosage: "",
        topicalDosage: "",
        frequency: "Once daily",
        weeklyDay: "",
        timing: "Specific Time",
        timingOffsetMinutes: 0,
        reminderTimes: ["08:00"],
        startDate: today,
        endDate: "",
        instructions: "",
      });

      await fetchDashboardData();

      showAlert(
        t(
          "Medication added successfully.",
          "تمت إضافة الدواء بنجاح."
        )
      );
    } catch (error) {
      console.error("Caregiver Add Medication Error:", error);

      showAlert(
        error.response?.data?.message ||
        t(
          "Unable to add medication.",
          "تعذرت إضافة الدواء."
        )
      );
    }
  };




return (
  <Container
    fluid
    className={`dashboard-page mm-caregiver-home ${
      theme === "dark" ? "mm-ch-dark" : ""
    }`}
    dir={isArabic ? "rtl" : "ltr"}
    style={{
      minHeight: "100vh",
      backgroundImage: `url(${
        theme === "dark" ? darkBackground : lightBackground
      })`,
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundRepeat: "no-repeat",
      backgroundAttachment: "fixed",
    }}
  >

    {appAlert &&
  createPortal(
    <div
      dir={isArabic ? "rtl" : "ltr"}
      style={{
        position: "fixed",
        top: "20px",
        left: "50%",
        transform: "translateX(-50%)",
        width: "min(92vw, 480px)",
        zIndex: 2000,
      }}
    >
      <Alert
        color={appAlert.color}
        toggle={() => setAppAlert(null)}
        className="shadow rounded-3"
      >
        {appAlert.message}
      </Alert>
    </div>,
    document.body
  )}
      <style>{`
        .mm-caregiver-home { min-height:100vh; background:#f4f7fc; color:#20304a; }
        .mm-caregiver-home .dashboard-card { background:#fff; color:inherit; border:1px solid #e2e8f0; border-radius:14px; }
        .mm-caregiver-home .dashboard-table { width:100%; min-width:560px; }
        .mm-caregiver-home .dashboard-table th, .mm-caregiver-home .dashboard-table td { padding:10px; }
        .mm-caregiver-home .text-muted { color:#66758a !important; }
        .mm-caregiver-home.mm-ch-dark { background:#101827; color:#e8edf6; }
        .mm-caregiver-home.mm-ch-dark .dashboard-card { background:#1d293b; border-color:#35445b; }
        .mm-caregiver-home.mm-ch-dark .text-muted { color:#b5c2d5 !important; }
        .mm-caregiver-home.mm-ch-dark .dashboard-table, .mm-caregiver-home.mm-ch-dark .table { color:#e8edf6; }
        .mm-caregiver-home.mm-ch-dark .dashboard-table th, .mm-caregiver-home.mm-ch-dark .dashboard-table td, .mm-caregiver-home.mm-ch-dark .table th, .mm-caregiver-home.mm-ch-dark .table td { background:#1d293b; color:#e8edf6; border-color:#43516a; }
        .mm-caregiver-home.mm-ch-dark .badge.bg-light { background:#34445b !important; color:#fff !important; border-color:#5b6a81 !important; }
        .mm-caregiver-modal.mm-ch-dark .modal-content { background:#1d293b; color:#e8edf6; border-color:#43516a; }
        .mm-caregiver-modal.mm-ch-dark .modal-header, .mm-caregiver-modal.mm-ch-dark .modal-footer { border-color:#43516a; }
        .mm-caregiver-modal.mm-ch-dark .form-control, .mm-caregiver-modal.mm-ch-dark .form-select { background:#111b2b; color:#f1f5f9; border-color:#4b5c74; }
        .mm-caregiver-modal.mm-ch-dark .table { --bs-table-bg:#1d293b; --bs-table-color:#e8edf6; --bs-table-border-color:#43516a; }
        .mm-caregiver-modal.mm-ch-dark .text-muted { color:#b5c2d5 !important; }
        .mm-caregiver-modal.mm-ch-dark .btn-close { filter:invert(1); }
        @media(max-width:768px) { .mm-caregiver-home > .row { padding-left:12px !important; padding-right:12px !important; } .mm-caregiver-home h2 { font-size:1.45rem; } .mm-caregiver-modal .modal-dialog { margin:10px; } }

        
/* Fix caregiver dashboard empty-state text */

.mm-caregiver-home .cg-empty-state {
  background-color: #f8f9fa !important;
  color: #20334a !important;
  border: 1px dashed #ced4da;
  border-radius: 10px;
}

.mm-caregiver-home .cg-empty-state h5 {
  color: #20334a !important;
  font-weight: 600;
}

.mm-caregiver-home .cg-empty-state p,
.mm-caregiver-home.mm-ch-dark .cg-empty-state .text-muted {
  color: #526579 !important;
}

        
/* CAREGIVER DASHBOARD TEXT READABILITY */

/* Small descriptions under dashboard statistics */
.mm-caregiver-home .dashboard-card .text-muted {
  font-size: 15px !important;
  line-height: 1.8 !important;
  font-weight: 500 !important;
  color: #526579 !important;
}

/* Dark mode: brighter, more readable descriptions */
.mm-caregiver-home.mm-ch-dark .dashboard-card .text-muted {
  color: #d5e5ff !important;
}

/* Descriptions outside cards */
.mm-caregiver-home .row > .col .text-muted,
.mm-caregiver-home .row > [class*="col-"] .text-muted {
  font-size: 15px;
  line-height: 1.8;
}

/* Dark mode descriptions outside cards */
.mm-caregiver-home.mm-ch-dark .text-muted {
  color: #d5e5ff !important;
}

/* Keep light empty-state cards readable */
.mm-caregiver-home.mm-ch-dark .cg-empty-state .text-muted {
  color: #526579 !important;
}

/* Improve Arabic text readability */
.mm-caregiver-home[dir="rtl"] .dashboard-card .text-muted {
  font-size: 16px !important;
  line-height: 1.9 !important;
  font-weight: 500 !important;
}

/* My Patients section description */
.mm-caregiver-home[dir="rtl"] .text-muted {
  font-size: 16px;
  line-height: 1.9;
}


/* Keep caregiver dashboard dropdown above page content */
.mm-caregiver-header {
  position: relative !important;
  z-index: 9999 !important;
  overflow: visible !important;
}

.mm-caregiver-header .cg-inner,
.mm-caregiver-header .cg-main,
.mm-caregiver-header .cg-nav,
.mm-caregiver-header .cg-dashboard-wrapper {
  overflow: visible !important;
}

.mm-caregiver-header .cg-dashboard-wrapper {
  position: relative !important;
}

.mm-caregiver-header .cg-dashboard-menu {
  position: absolute !important;
  top: calc(100% + 8px) !important;
  inset-inline-start: 0 !important;
  z-index: 10000 !important;
  min-width: 230px;
  background: #ffffff !important;
  color: #233e64 !important;
  border: 1px solid #dbe4ee !important;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.18);
}

.mm-caregiver-header .cg-dashboard-item {
  color: #233e64 !important;
}

.mm-caregiver-home .summary-card .card-body {
  padding: 20px;
}

.mm-caregiver-home .summary-card h5,
.mm-caregiver-home .summary-card p {
  word-break: normal;
  overflow-wrap: normal;
  white-space: normal;
}

.mm-caregiver-home .summary-card h5 {
  font-size: clamp(16px, 1.3vw, 20px);
  line-height: 1.4;
}

.mm-caregiver-home .cg-patient-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
}

.mm-caregiver-home .cg-patient-actions .btn {
  width: 100%;
  min-width: 0;
  height: auto !important;
  min-height: 44px;
  margin: 0 !important;
  padding: 10px 8px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.4;
  white-space: normal;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.mm-caregiver-home .cg-patient-actions .btn:last-child {
  grid-column: 1 / -1;
}

@media (max-width: 575px) {
  .mm-caregiver-home .cg-patient-actions {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 575px) {
  .mm-caregiver-home .cg-patient-actions {
    grid-template-columns: 1fr;
  }
}



      `}</style>
      <CaregiverHeader />

      <Row className="p-4">
        <Col>
          <h2 className="mb-2">
            {isArabic
              ? ({
                "Good morning": "صباح الخير",
                "Good afternoon": "مساء الخير",
                "Good evening": "مساء الخير"
              }[greeting] || greeting)
              : greeting}
            {isArabic ? "، " : ", "}
            {user?.name || t("Caregiver", "مقدم الرعاية")}!
          </h2>

          <p

            className="mb-2"
            style={{
              color: theme === "dark" ? "#e0edff" : "#0b3d91",
              fontSize: isArabic ? "21px" : "20px",
              fontWeight: "700",
              lineHeight: "1.9",
            }}

          >
            <span
              style={{
                marginInlineEnd: "7px",
              }}
            >
              {
                caregiverMessage.icon
              }
            </span>

            {isArabic ? caregiverMessage.ar : caregiverMessage.text}
          </p>

          <p
            className="mb-0"
            style={{
              color: theme === "dark" ? "#d5e5ff" : "#405775",
              fontSize: isArabic ? "18px" : "17px",
              fontWeight: "500",
              lineHeight: "1.9",
            }}
          >
            {t(
              "Monitor your patients' medications and adherence.",
              "تابع أدوية مرضاك ومدى التزامهم بتناولها."
            )}
          </p>
          {dashboardPatientEmail && selectedDashboardPatient && (
            <div
              className="mt-3"
              style={{
                padding: "12px 16px",
                backgroundColor: theme === "dark" ? "#26354a" : "#eef5ff",
                borderRadius: "10px",
                border: "1px solid #d6e6ff",
              }}
            >
              <strong style={{
                color: theme === "dark" ? "#ffffff" : "#0b3d91",
                fontWeight: "700",
              }}>
                {isArabic
                  ? `أنت تعرض ملخص الأدوية وإحصائيات الالتزام للمريض: ${selectedDashboardPatient.patientName || "المريض"}`
                  : `Viewing medication summary and adherence statistics for ${selectedDashboardPatient.patientName || "Patient"}`}
              </strong>
            </div>
          )}
        </Col>
      </Row>

      {dashboardDataMessage && (
        <Row className="px-4">
          <Col>
            <Alert color="danger">
              {
                dashboardDataMessage
              }
            </Alert>
          </Col>
        </Row>
      )}

      <Row className="px-4">
        <Col xs="12" sm="6" xl="3" className="mb-3">
          <Card className="dashboard-card summary-card h-100">
            <CardBody>
              <h5>
                {dashboardPatientEmail ? t("Today's Doses", "جرعات اليوم") : t("Linked Patients", "مرضاك ")}
              </h5>

              <h2>
                {isLoadingPatients || isLoadingDashboardData
                  ? "..."
                  : dashboardPatientEmail
                    ? selectedPatientDoses.length
                    : patients.length}
              </h2>

              <p className="text-muted mb-0">
                {dashboardPatientEmail
                  ? selectedDashboardPatient?.patientName || t("Selected patient", "المريض المحدد")
                  : t("Accepted patient links", "طلبات الربط المقبولة")}
              </p>
            </CardBody>
          </Card>
        </Col>

       <Col xs="12" sm="6" xl="3" className="mb-3">
          <Card className="dashboard-card summary-card h-100">
            <CardBody>
              <h5>
                {t("Upcoming Medications", "الأدوية القادمة")}
              </h5>

              <h2>
                {isLoadingDashboardData
                  ? "..."
                  : dashboardPatientEmail
                    ? selectedPatientUpcoming
                    : dashboardSummary.upcomingCount}
              </h2>

              <p className="text-muted mb-0">
                {t("Remaining doses today", "الجرعات المتبقية اليوم")}
              </p>
            </CardBody>
          </Card>
        </Col>

        <Col xs="12" sm="6" xl="3" className="mb-3">
          <Card className="dashboard-card missed-card h-100">
            <CardBody>
              <h5>
                {t("Missed Doses", "الجرعات الفائتة")}
              </h5>

              <h2>
                {isLoadingDashboardData
                  ? "..."
                  : dashboardPatientEmail
                    ? selectedPatientMissed
                    : dashboardSummary.missedCount}
              </h2>

              <p className="text-muted mb-0">
                {dashboardPatientEmail
                  ? isArabic
                    ? `الجرعات التي فاتت ${selectedDashboardPatient?.patientName || "المريض"} اليوم`
                    : `Missed by ${selectedDashboardPatient?.patientName || "patient"} today`
                  : t(
                    "Missed across linked patients today",
                    "الجرعات الفائتة لجميع المرضى المرتبطين اليوم"
                  )}
              </p>
            </CardBody>
          </Card>
        </Col>

       <Col xs="12" sm="6" xl="3" className="mb-3">
          <Card className="dashboard-card adherence-card h-100">
            <CardBody>
              <h5>
                {t("Adherence Rate", "نسبة الالتزام")}
              </h5>

              <h2>
                {isLoadingDashboardData
                  ? "..."
                  : `${dashboardPatientEmail
                    ? selectedPatientAdherence
                    : dashboardSummary.adherenceRate
                  }%`}
              </h2>

              <Progress
                value={
                  dashboardPatientEmail
                    ? selectedPatientAdherence
                    : dashboardSummary.adherenceRate
                }
                className="mt-2"
              />

              <p className="text-muted mt-2 mb-0">
                {t(
                  "Based on completed doses today",
                  "بناءً على الجرعات المكتملة اليوم"
                )}
              </p>
            </CardBody>
          </Card>
        </Col>
      </Row>
      {!dashboardPatientEmail && (
        <Row className="px-4 pt-4">
          <Col md="12">
            <div className="mb-3">

              <h4
                className="mb-1"
                style={{
                  color: theme === "dark" ? "#ffffff" : "#20304a",
                  fontSize: isArabic ? "26px" : "25px",
                  fontWeight: "700",
                  lineHeight: "1.7",
                }}
              >
                {t("My Patients", "مرضاي")}
              </h4>

              <p
                className="mb-0"
                style={{
                  color: theme === "dark" ? "#d5e5ff" : "#405775",
                  fontSize: isArabic ? "18px" : "17px",
                  fontWeight: "500",
                  lineHeight: "1.9",
                }}
              >
                {t(
                  "View and manage your linked patients.",
                  "عرض وإدارة المرضى المرتبطين بحسابك."
                )}
              </p>

            </div>

            {isLoadingPatients && (
              <Alert color="info">
                {t("Loading linked patients...", "جارٍ تحميل المرضى المرتبطين...")}
              </Alert>
            )}

            {patientsMessage && (
              <Alert color="danger">
                {
                  patientsMessage
                }
              </Alert>
            )}

            {!isLoadingPatients &&
              !patientsMessage &&
              patients.length ===
              0 && (
                <Card className="dashboard-card">
                  <CardBody className="cg-empty-state text-center py-5">
                    <h5>
                      {t("No linked patients yet", "لا يوجد مرضى مرتبطون بعد")}
                    </h5>

                    <p className="text-muted mb-0">
                      {t("Accepted patients will appear here.", "سيظهر هنا المرضى الذين تم قبول طلبات ربطهم.")}
                    </p>
                  </CardBody>
                </Card>
              )}

            <Row>
              {patients.map(
                (patient) => (
                  <Col
                   xs="12"
lg="6"
                    className="mb-4"
                    key={
                      patient._id ||
                      patient.patientEmail
                    }
                  >
                    <Card
                      className="dashboard-card h-100"
                      style={{
                        borderRadius:
                          "14px",
                      }}
                    >
                      <CardBody>
                        <div className="d-flex align-items-center mb-3">
                          <img
                            src={
                              patient.patientProfilePicture
                                ? `http://localhost:3002${patient.patientProfilePicture}`
                                : "https://cdn-icons-png.flaticon.com/512/3135/3135715.png"
                            }
                            alt={
                              patient.patientName ||
                              "Patient"
                            }
                            style={{
                              width:
                                "64px",

                              height:
                                "64px",

                              borderRadius:
                                "50%",

                              objectFit:
                                "cover",

                              marginInlineEnd: "14px",

                              border:
                                "2px solid #dee2e6",
                            }}
                            onError={(
                              event
                            ) => {
                              event.currentTarget.src =
                                "https://cdn-icons-png.flaticon.com/512/3135/3135715.png";
                            }}
                          />

                          <div>
                            <h5 className="mb-1 fw-bold text-capitalize">
                              {patient.patientName ||
                                "Patient"}
                            </h5>

                            <p className="text-muted small mb-0">
                              {t("Patient", "مريض")}
                            </p>
                          </div>
                        </div>

                        <div className="mb-3">
                          <small
                            className="text-muted d-block mb-2"
                            style={{
                              fontWeight:
                                "600",
                            }}
                          >
                            {t("MEDICAL CONDITIONS", "الحالات الطبية")}
                          </small>

                          {patient
                            .medicalConditions
                            ?.length >
                            0 ? (
                            <div
                              style={{
                                display:
                                  "flex",

                                flexWrap:
                                  "wrap",

                                gap:
                                  "7px",
                              }}
                            >
                              {patient.medicalConditions.map(
                                (
                                  condition
                                ) => (
                                  <span
                                    key={
                                      condition
                                    }
                                    className="badge bg-light text-dark border"
                                    style={{
                                      padding:
                                        "7px 10px",
                                    }}
                                  >
                                    {
                                      condition
                                    }
                                  </span>
                                )
                              )}
                            </div>
                          ) : (
                            <p className="text-muted mb-0">
                              {t("Not provided", "غير محدد")}
                            </p>
                          )}
                        </div>

                        <div
                          className="pt-3"
                          style={{
                            borderTop:
                              "1px solid #e9ecef",
                          }}
                        >

                             


                          <div className="cg-patient-actions">

<Button
  type="button"
  color="outline-primary"
  className="cg-patient-action-btn"
  onClick={() => handleOpenPatient(patient)}
>
  {t("View Profile", "عرض الملف الشخصي")}
</Button>
                            <Button
                              type="button"
                              color="primary"
                              className="cg-patient-action-btn"
                              onClick={() => handleOpenMedications(patient)}
                            >
                              {t("Medications", "الأدوية")}
                            </Button>

                            <Button
  type="button"
  color="outline-primary"
  className="cg-patient-action-btn"
  onClick={() => setChatPatient(patient)}
  style={{ position: "relative" }}
>
  💬 {t("Messages", "الرسائل")}

  {getUnreadCount(patient.patientEmail) > 0 && (
    <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
      {getUnreadCount(patient.patientEmail)}
    </span>
  )}
</Button>


<Button
  type="button"
  color="outline-secondary"
  className="cg-patient-action-btn"
  onClick={() => {
    setReplacementPatient(patient);
    setReplacementReason("");
    setReplacementMessage("");
    setPatientsMessage("");
  }}
>
  {t("Request Replacement", "طلب استبدال مقدم الرعاية")}
</Button>

                            
                          </div>

                        </div>
                      </CardBody>
                    </Card>
                  </Col>
                )
              )}
            </Row>
          </Col>
        </Row>
      )}


<Row
  className="px-4 mb-4"
  style={{
    display:
      caregiverChangeRequests.length > 0 ||
      caregiverChangesError
        ? undefined
        : "none",
  }}
>
  <Col>
    <Card className="dashboard-card">
      <CardBody>
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <h4 className="fw-bold mb-1">
              {t(
                "Caregiver Change Requests",
                "طلبات تغيير مقدم الرعاية"
              )}
            </h4>

            <p className="text-muted mb-0">
              {t(
                "Track patient requests and administrator responses.",
                "تابع طلبات المرضى وردود المسؤول."
              )}
            </p>
          </div>

          <Button
            color="primary"
            outline
            size="sm"
            disabled={loadingCaregiverChanges}
            onClick={loadCaregiverChangeRequests}
          >
            {t("Refresh", "تحديث")}
          </Button>
        </div>

        {loadingCaregiverChanges && (
          <div className="py-3">
            {t("Loading requests...", "جارٍ تحميل الطلبات...")}
          </div>
        )}

        {caregiverChangesError && (
          <Alert color="danger">
            {caregiverChangesError}
          </Alert>
        )}

        {!loadingCaregiverChanges &&
          !caregiverChangesError &&
          caregiverChangeRequests.length === 0 && (
            <p className="text-muted mb-0">
              {t(
                "No caregiver change requests yet.",
                "لا توجد طلبات تغيير مقدم رعاية حتى الآن."
              )}
            </p>
          )}

        {!loadingCaregiverChanges &&
          caregiverChangeRequests.map((request) => (
            <div
              key={request._id}
              className="rounded p-3 mb-3"
              style={{
                border: "1px solid #BBD5F3",
                background:
                  theme === "dark"
                    ? "#263852"
                    : "#F0F6FF",
                color:
                  theme === "dark"
                    ? "#F1F5F9"
                    : "#203A60",
              }}
            >
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <strong>
                  {request.requestType === "Disconnection"
                    ? t(
                        "Disconnection Request",
                        "طلب إنهاء الارتباط"
                      )
                    : t(
                        "Caregiver Replacement",
                        "طلب استبدال مقدم الرعاية"
                      )}
                </strong>

                <span
                  className={`badge ${
                    request.status === "Completed"
                      ? "bg-success"
                      : request.status === "Rejected"
                      ? "bg-danger"
                      : "bg-warning text-dark"
                  }`}
                >
                  {({
                    Pending: t("Pending", "قيد الانتظار"),
                    "Under Review": t("Under Review", "قيد المراجعة"),
                    "Awaiting Replacement": t(
                      "Awaiting Replacement",
                      "بانتظار بديل"
                    ),
                    "Awaiting Caregiver Response": t(
                      "Awaiting Caregiver Response",
                      "بانتظار رد مقدم الرعاية"
                    ),
                    "Awaiting Patient Confirmation": t(
                      "Awaiting Patient Confirmation",
                      "بانتظار موافقة المريض"
                    ),
                    Approved: t("Approved", "تمت الموافقة"),
                    Rejected: t("Rejected", "مرفوض"),
                    Completed: t("Completed", "مكتمل"),
                  })[request.status] || request.status}
                </span>
              </div>

              <p className="mb-2">
                <strong>{t("Patient:", "المريض:")}</strong>{" "}
                {getPatientName(request.patientEmail)}
              </p>

              <p className="mb-2">
                <strong>{t("Requested By:", "مقدم الطلب:")}</strong>{" "}
                {request.requestedBy === "patient"
                  ? t("Patient", "المريض")
                  : t("Caregiver", "مقدم الرعاية")}
              </p>

              <p className="mb-2">
                <strong>{t("Reason:", "السبب:")}</strong>{" "}
                {request.reason}
              </p>

              {request.createdAt && (
                <p className="small mb-2">
                  {t("Submitted:", "تاريخ الإرسال:")}{" "}
                  {new Date(request.createdAt).toLocaleDateString(
                    isArabic ? "ar-OM" : "en-GB"
                  )}
                </p>
              )}

              {request.adminRemarks && (
                <Alert color="info" className="mt-3 mb-0">
                  <strong>
                    {t(
                      "Administrator's Message:",
                      "رسالة المسؤول:"
                    )}
                  </strong>

                  <div className="mt-1">
                    {request.adminRemarks}
                  </div>
                </Alert>
              )}

              {request.status === "Awaiting Replacement" && (
                <p className="small mt-3 mb-0">
                  {t(
                    "A replacement caregiver has not been confirmed yet.",
                    "لم يتم تأكيد مقدم رعاية بديل بعد."
                  )}
                </p>
              )}
            </div>
          ))}
      </CardBody>
    </Card>
  </Col>
</Row>


<Row
  className="px-4 mb-4"
  style={{
    display:
      replacementInvitations.length > 0 ||
      invitationError ||
      invitationNotice
        ? undefined
        : "none",
  }}
>
  <Col>
    <Card className="dashboard-card">
      <CardBody>
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <h4 className="fw-bold mb-1">
              {t(
                "Replacement Caregiver Invitations",
                "دعوات استبدال مقدم الرعاية"
              )}
            </h4>

            <p className="text-muted mb-0">
              {t(
                "Review invitations from the administrator.",
                "راجع الدعوات المرسلة من المسؤول."
              )}
            </p>
          </div>

          <Button
            color="primary"
            outline
            size="sm"
            disabled={loadingInvitations}
            onClick={loadReplacementInvitations}
          >
            {t("Refresh", "تحديث")}
          </Button>
        </div>

        {invitationNotice && (
          <Alert color="success">
            {invitationNotice}
          </Alert>
        )}

        {invitationError && (
          <Alert color="danger">
            {invitationError}
          </Alert>
        )}

        {loadingInvitations && (
          <p className="text-muted">
            {t(
              "Loading invitations...",
              "جارٍ تحميل الدعوات..."
            )}
          </p>
        )}

        {!loadingInvitations &&
          !invitationError &&
          replacementInvitations.length === 0 && (
            <p className="text-muted mb-0">
              {t(
                "No pending replacement invitations.",
                "لا توجد دعوات استبدال معلقة."
              )}
            </p>
          )}

        {!loadingInvitations &&
          replacementInvitations.map((invitation) => (
            <div
              key={invitation._id}
              className="rounded p-3 mb-3"
              style={{
                background:
                  theme === "dark"
                    ? "#263852"
                    : "#F0F6FF",
                color:
                  theme === "dark"
                    ? "#F1F5F9"
                    : "#203A60",
                border: "1px solid #BBD5F3",
              }}
            >
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <strong>
                  {t(
                    "New Caregiver Invitation",
                    "دعوة جديدة لتقديم الرعاية"
                  )}
                </strong>

                <span className="badge bg-warning text-dark">
                  {t(
                    "Awaiting Your Response",
                    "بانتظار ردك"
                  )}
                </span>
              </div>

              <p>
                <strong>
                  {t("Patient:", "المريض:")}
                </strong>{" "}
                {getPatientName(invitation.patientEmail)}
              </p>

              <p className="mb-3">
                {t(
                  "The administrator has proposed you as a replacement caregiver. Please confirm whether you are available and willing to provide care.",
                  "رشحك المسؤول لتكون مقدم الرعاية البديل. يرجى تأكيد توفرك واستعدادك لتقديم الرعاية."
                )}
              </p>

              <div className="d-flex flex-wrap gap-2">
                <Button
                  color="success"
                  onClick={() =>
                    openInvitationResponse(
                      invitation,
                      "Accepted"
                    )
                  }
                >
                  {t("Accept", "قبول")}
                </Button>

                <Button
                  color="danger"
                  outline
                  onClick={() =>
                    openInvitationResponse(
                      invitation,
                      "Rejected"
                    )
                  }
                >
                  {t("Reject", "رفض")}
                </Button>
              </div>
            </div>
          ))}
      </CardBody>
    </Card>
  </Col>
</Row>

      <Row className="px-4 pb-4">
        <Col
          md="8"
          className="mb-4 mb-md-0"
        >
          <Card className="dashboard-card summary-card h-100">
            <CardBody>



              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <h4 className="mb-0">
                  {t("Patient Medication Overview", "نظرة عامة على أدوية المريض")}
                </h4>

                {dashboardPatientEmail && (
  <Button
    color="primary"
    type="button"
    disabled={
      !selectedDashboardPatient ||
      selectedDashboardPatient.medicationManagementPermission !== true
    }
    title={
      selectedDashboardPatient?.medicationManagementPermission === true
        ? t("Add Medication", "إضافة دواء")
        : t(
            "Patient permission required",
            "يتطلب إذن المريض"
          )
    }
    onClick={() => {
      setSelectedPatient(selectedDashboardPatient);
      setAddMedicationOpen(true);
    }}
  >
    {t("+ Add Medication", "+ إضافة دواء")}
  </Button>
)}
              </div>


<div
  className="mb-3"
  style={{
    display: "grid",
    gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
    gap: "6px",
  }}
>
  {weekDates.map((date) => {
    const isSelected = activeOverviewDate === date;
    const isToday = todayOverviewDate === date;
    const calendarDate = new Date(`${date}T12:00:00Z`);

    return (
      <button
        key={date}
        type="button"
        aria-pressed={isSelected}
        onClick={() => setSelectedOverviewDate(date)}
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "4px",
          padding: "12px 2px",
          minHeight: "85px",
          borderRadius: "12px",
          border: isSelected
            ? "1px solid #2459a6"
            : theme === "dark"
              ? "1px solid #43516a"
              : "1px solid #e0e8f5",
          backgroundColor: isSelected
            ? "#2459a6"
            : theme === "dark"
              ? "#26354a"
              : "#f0f5fc",
          color: isSelected
            ? "#ffffff"
            : theme === "dark"
              ? "#e0edff"
              : "#234675",
          cursor: "pointer",
          transition: "all 0.2s ease",
        }}
      >
        <span
          style={{
            fontSize: "12px",
            fontWeight: "500",
          }}
        >
          {calendarDate.toLocaleDateString(
            isArabic ? "ar-OM" : "en-GB",
            {
              weekday: "short",
              timeZone: "UTC",
            }
          )}
        </span>

        <strong style={{ fontSize: "22px" }}>
          {calendarDate.getUTCDate()}
        </strong>

        <span
          style={{
            width: "5px",
            height: "5px",
            borderRadius: "50%",
            backgroundColor: isToday
              ? isSelected
                ? "#ffffff"
                : "#3b82f6"
              : "transparent",
          }}
        />
      </button>
    );
  })}
</div>

<p className="text-muted mb-3">
  {new Date(
    `${activeOverviewDate}T12:00:00Z`
  ).toLocaleDateString(
    isArabic ? "ar-OM" : "en-GB",
    {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }
  )}
</p>


              {isLoadingDashboardData && (
                <Alert color="info">
                  Loading
                  medication
                  activity...
                </Alert>
              )}

              {!isLoadingDashboardData &&
                visibleOverviewDoses.length === 0 && (
                  <div
                    className="cg-empty-state text-center py-5"
                    style={{
                      border:
                        "1px dashed #ced4da",

                      borderRadius:
                        "10px",

                      backgroundColor:
                        "#f8f9fa",

                      paddingLeft:
                        "20px",

                      paddingRight:
                        "20px",
                    }}
                  >

                    <h5 className="mb-2">
                      {t(
                       "No medication activity available for this day",
"لا يوجد نشاط للأدوية في هذا اليوم"
                      )}
                    </h5>

                    <p className="text-muted mb-0">
                      {t(
                        "Dose activity will appear here after linked patients have scheduled medications.",
                        "سيظهر نشاط الجرعات هنا بعد أن يقوم المرضى المرتبطون بجدولة أدويتهم."
                      )}
                    </p>

                  </div>
                )}

              {!isLoadingDashboardData &&
                visibleOverviewDoses.length > 0 && (
                  <div
                    style={{
                      overflowX:
                        "auto",
                    }}
                  >
                    <table className="dashboard-table">
                      <thead>
                        <tr>
                          <th>
                            {t("Patient", 'المريض')}
                          </th>

                          <th>
                            {t("Medication", 'الدواء')}
                          </th>

                          <th>
                            {t("Dosage", 'الجرعة')}
                          </th>

                          <th>
                            {t("Time", 'الوقت')}
                          </th>

                          <th>
                            {t("Status", 'الحالة')}
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {visibleOverviewDoses.map(
                          (
                            dose
                          ) => (
                            <tr
                              key={
                                dose._id
                              }
                            >
                              <td>
                                {getPatientName(
                                  dose.userEmail
                                )}
                              </td>

                              <td>
                                {
                                  dose.medicationName
                                }
                              </td>

                              <td>
                                {
                                  dose.dosage
                                }
                              </td>

                              <td>
                                {formatTime(
                                  dose.scheduledTime
                                )}
                              </td>

                              <td>
                                <span
                                  className={getStatusBadgeClass(dose.status)}
                                >
                                  {
                                    (isArabic ? ({
  Taken: "تم تناولها",
  Missed: "فائتة",
  Skipped: "تم تخطيها",
  Upcoming: "قادمة",
  Scheduled: "مجدولة"
}[dose.status] || dose.status) : dose.status)
                                  }
                                </span>
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
            </CardBody>
          </Card>
        </Col>

        <Col md="4">
          <Card className="dashboard-card summary-card h-100">
            <CardBody>
              <h4 className="mb-3">
                {t("Caregiver Alerts", 'تنبيهات مقدم الرعاية')}
              </h4>

              {isLoadingDashboardData && (
                <Alert color="info">
                  {t("Loading alerts...", 'جارٍ تحميل التنبيهات...')}
                </Alert>
              )}

              {!isLoadingDashboardData &&
                visibleMissedDoseAlerts.length ===
                0 &&
                visibleUpcomingDoseAlerts.length ===
                0 && (
                  <div
                    className="cg-empty-state text-center py-5"
                    style={{
                      border:
                        "1px dashed #ced4da",

                      borderRadius:
                        "10px",

                      backgroundColor:
                        "#f8f9fa",

                      paddingLeft:
                        "15px",

                      paddingRight:
                        "15px",
                    }}
                  >

                    <h5 className="mb-2">
                      {t(
                        "No alerts at the moment",
                        "لا توجد تنبيهات في الوقت الحالي"
                      )}
                    </h5>

                    <p className="text-muted mb-0">
                      {t(
                        "Missed-dose and upcoming reminder alerts will appear here.",
                        "ستظهر هنا تنبيهات الجرعات الفائتة والتذكيرات القادمة."
                      )}
                    </p>

                  </div>
                )}

              {visibleMissedDoseAlerts
                .slice(0, 3)
                .map(
                  (dose) => (
                    <Alert
                      color="danger"
                      key={
                        dose._id
                      }
                    >
                      <strong>
                        {t("Missed Dose", 'جرعة فائتة')}
                      </strong>

                      <div className="mt-1">
                        {getPatientName(
                          dose.userEmail
                        )}{" "}
                        {t("missed", "فاتته جرعة من")} {" "}
                        {
                          dose.medicationName
                        }{" "}
                        {t("at", "الساعة")} {" "}
                        {formatTime(
                          dose.scheduledTime
                        )}
                        .
                      </div>
                    </Alert>
                  )
                )}

              {visibleUpcomingDoseAlerts
                .slice(0, 3)
                .map(
                  (dose) => (
                    <Alert
                      color="warning"
                      key={
                        dose._id
                      }
                    >
                      <strong>
                        {t("Upcoming Medication", "دواء قادم")}
                      </strong>

                      <div className="mt-1">
                        {getPatientName(
                          dose.userEmail
                        )}{" "}
                        {t("should take", "ينبغي أن يتناول")} {" "}
                        {
                          dose.medicationName
                        }{" "}
                        {t("at", "الساعة")} {" "}
                        {formatTime(
                          dose.scheduledTime
                        )}
                        .
                      </div>
                    </Alert>
                  )
                )}
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Modal dir={isArabic ? "rtl" : "ltr"} className={`mm-caregiver-modal ${theme === "dark" ? "mm-ch-dark" : ""}`}
        isOpen={
          isPatientModalOpen
        }
        toggle={
          handleClosePatient
        }
        centered
        size="lg"
      >
        <ModalHeader
          toggle={
            handleClosePatient
          }
        >
          {t("Patient Profile", 'ملف المريض')}
        </ModalHeader>

        <ModalBody>
          {selectedPatient && (
            <>
              <div className="text-center mb-4">
                <img
                  src={
                    selectedPatient.patientProfilePicture
                      ? `http://localhost:3002${selectedPatient.patientProfilePicture}`
                      : "https://cdn-icons-png.flaticon.com/512/3135/3135715.png"
                  }
                  alt={
                    selectedPatient.patientName ||
                    "Patient"
                  }
                  style={{
                    width:
                      "105px",

                    height:
                      "105px",

                    borderRadius:
                      "50%",

                    objectFit:
                      "cover",

                    border:
                      "3px solid #dee2e6",

                    marginBottom:
                      "12px",
                  }}
                  onError={(
                    event
                  ) => {
                    event.currentTarget.src =
                      "https://cdn-icons-png.flaticon.com/512/3135/3135715.png";
                  }}
                />

                <h4 className="mb-1">
                  {selectedPatient.patientName ||
                    "Patient"}
                </h4>

                <p className="text-muted mb-0">
                  {t("Relationship:", "العلاقة:")}{" "}
                  {selectedPatient.relationship ||
                    t("Not provided", "غير محدد")}
                </p>
              </div>

              <hr />

              <Row>
                <Col
                  md="6"
                  className="mb-3"
                >
                  <strong>
                    {t("Phone Number", 'رقم الهاتف')}
                  </strong>

                  <p className="text-muted mb-0">
                    {selectedPatient.patientPhoneNumber ||
                      t("Not provided", "غير محدد")}
                  </p>
                </Col>

                <Col
                  md="6"
                  className="mb-3"
                >
                  <strong>
                    {t("Age", 'العمر')}
                  </strong>

                  <p className="text-muted mb-0">
                    {selectedPatient.age ||
                      t("Not provided", "غير محدد")}
                  </p>
                </Col>

                <Col
                  md="6"
                  className="mb-3"
                >
                  <strong>
                    {t("Height", 'الطول')}
                  </strong>

                  <p className="text-muted mb-0">
                    {selectedPatient.height
                      ? `${selectedPatient.height} cm`
                      : t("Not provided", "غير محدد")}
                  </p>
                </Col>

                <Col
                  md="6"
                  className="mb-3"
                >
                  <strong>
                    {t("Weight", 'الوزن')}
                  </strong>

                  <p className="text-muted mb-0">
                    {selectedPatient.weight
                      ? `${selectedPatient.weight} kg`
                      : t("Not provided", "غير محدد")}
                  </p>
                </Col>

                <Col
                  md="6"
                  className="mb-3"
                >
                  <strong>
                    {t("Blood Type", 'فصيلة الدم')}
                  </strong>

                  <p className="text-muted mb-0">
                    {selectedPatient.bloodType ||
                      t("Not provided", "غير محدد")}
                  </p>
                </Col>

                <Col
                  md="6"
                  className="mb-3"
                >
                  <strong>
                    Emergency
                    Contact
                  </strong>

                  <p className="text-muted mb-0">
                    {selectedPatient.emergencyContact ||
                      t("Not provided", "غير محدد")}
                  </p>
                </Col>
              </Row>

              <div className="mb-3">
                <strong>
                  Medical
                  Conditions
                </strong>

                {selectedPatient
                  .medicalConditions
                  ?.length >
                  0 ? (
                  <div
                    className="mt-2"
                    style={{
                      display:
                        "flex",

                      flexWrap:
                        "wrap",

                      gap:
                        "8px",
                    }}
                  >
                    {selectedPatient.medicalConditions.map(
                      (
                        condition
                      ) => (
                        <span
                          key={
                            condition
                          }
                          className="badge bg-light text-dark border"
                        >
                          {
                            condition
                          }
                        </span>
                      )
                    )}
                  </div>
                ) : (
                  <p className="text-muted mt-2 mb-0">
                    {t("Not provided", "غير محدد")}
                  </p>
                )}
              </div>

              <div>
                <strong>
                  {t("Allergies", 'الحساسية')}
                </strong>

                {selectedPatient
                  .allergies
                  ?.length >
                  0 ? (
                  <div
                    className="mt-2"
                    style={{
                      display:
                        "flex",

                      flexWrap:
                        "wrap",

                      gap:
                        "8px",
                    }}
                  >
                    {selectedPatient.allergies.map(
                      (
                        allergy
                      ) => (
                        <span
                          key={
                            allergy
                          }
                          className="badge bg-warning text-dark"
                        >
                          {
                            allergy
                          }
                        </span>
                      )
                    )}
                  </div>
                ) : (
                  <p className="text-muted mt-2 mb-0">
                    {t("Not provided", "غير محدد")}
                  </p>
                )}
              </div>
            </>
          )}
        </ModalBody>

        <ModalFooter>
          <Button
            color="secondary"
            onClick={
              handleClosePatient
            }
          >
            {t("Close", 'إغلاق')}
          </Button>
        </ModalFooter>
      </Modal>

      <Modal dir={isArabic ? "rtl" : "ltr"} className={`mm-caregiver-modal ${theme === "dark" ? "mm-ch-dark" : ""}`}
        isOpen={
          isMedicationModalOpen
        }
        toggle={
          handleCloseMedications
        }
        centered
        size="lg"
      >
        <ModalHeader
          toggle={
            handleCloseMedications
          }
        >
          {isArabic ? `أدوية ${selectedPatient?.patientName || "المريض"}` : `${selectedPatient?.patientName || "Patient"}'s Medications`}
        </ModalHeader>

        <ModalBody>
          {isLoadingMedications && (
            <Alert color="info">
              {t("Loading medications...", "جارٍ تحميل الأدوية...")}
            </Alert>
          )}

          {medicationMessage && (
            <Alert color="danger">
              {
                medicationMessage
              }
            </Alert>
          )}

          <div className="d-flex justify-content-end flex-wrap gap-2 mb-3">
  <Button
    type="button"
    color="secondary"
    outline
    onClick={fetchLinkedPatients}
    disabled={isLoadingPatients}
  >
    {t("Refresh Permissions", "تحديث الصلاحيات")}
  </Button>

  <Button
    type="button"
    color="primary"
    disabled={
      selectedPatient?.medicationManagementPermission !== true
    }
    onClick={() => setAddMedicationOpen(true)}
  >
    {t("+ Add Medication", "+ إضافة دواء")}
  </Button>
</div>

{selectedPatient &&
  selectedPatient.medicationManagementPermission !== true && (
    <Alert color="warning">
      {t(
        "The patient must allow medication management before you can add, edit, or delete medications.",
        "يجب أن يسمح المريض بإدارة الأدوية قبل الإضافة أو التعديل أو الحذف."
      )}
    </Alert>
  )}

          {!isLoadingMedications &&
            !medicationMessage &&
            patientMedications.length ===
            0 && (
              <div className="text-center py-5">
                <h5>
                  {t("No medications found", 'لا توجد أدوية')}
                </h5>

                <p className="text-muted mb-0">
                  This patient has
                  not added any
                  medications yet.
                </p>
              </div>
            )}

          <div style={{ overflowX: "auto" }}>
            <table className="table table-hover align-middle">
              <thead style={{ backgroundColor: "#eef5ff" }}>
                <tr>
                  <th>{t("Medication", 'الدواء')}</th>
                  <th>{t("Dosage", 'الجرعة')}</th>
                  <th>{t("Frequency", 'التكرار')}</th>
                  <th>{t("Timing", 'التوقيت')}</th>
                  <th>{t("Reminder", 'التذكير')}</th>
                  <th>{t("Instructions", 'التعليمات')}</th>
                  <th>{t("Prescription", 'الوصفة الطبية')}</th>
                  <th>{t("Actions", 'الإجراءات')}</th>
                </tr>
              </thead>

              <tbody>
                {patientMedications.map((medication) => (
                  <tr key={medication._id}>
                    <td>
                      <strong>{medication.medicationName}</strong>
                    </td>

                    <td>{medication.dosage}</td>

                    <td>{isArabic ? ({ "Once daily": "مرة يوميًا", "Twice daily": "مرتين يوميًا", "Three times daily": "ثلاث مرات يوميًا", "Weekly": "أسبوعيًا", "As needed": "عند الحاجة" }[medication.frequency] || medication.frequency) : medication.frequency}</td>

                    <td>{isArabic ? ({ "Specific Time": "وقت محدد", "Before Meal": "قبل الأكل", "After Meal": "بعد الأكل" }[medication.timing] || medication.timing) : medication.timing}</td>

                    <td>
                      {medication.reminderTimes?.length > 0
                        ? medication.reminderTimes.map(formatTime).join(", ")
                        : t("Not provided", "غير محدد")}
                    </td>

                    <td style={{ minWidth: "140px" }}>
                      {medication.instructions || "—"}
                    </td>

                    <td>
                      {medication.prescriptionImage ? (
                        <a
                          href={`http://localhost:3002${medication.prescriptionImage}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {t("View", 'عرض')}
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>

                    <td>
  <div className="d-flex align-items-center gap-2">
    <button
      type="button"
      className="btn btn-link p-1"
      disabled={
        selectedPatient?.medicationManagementPermission !== true
      }
      title={t("Edit Medication", "تعديل الدواء")}
      aria-label={t("Edit Medication", "تعديل الدواء")}
      onClick={() => {
        setEditMedication({
          ...medication,
          startDate: medication.startDate
            ? medication.startDate.split("T")[0]
            : "",
        });

        setEditMedicationOpen(true);
      }}
    >
      <FiEdit2 size={19} color="#8b5cf6" />
    </button>

    <button
      type="button"
      className="btn btn-link p-1"
      disabled={
        selectedPatient?.medicationManagementPermission !== true
      }
      title={t("Delete Medication", "حذف الدواء")}
      aria-label={t("Delete Medication", "حذف الدواء")}
      
onClick={() => {
  setCaregiverMedicationToDelete(medication);
  setCaregiverDeleteError("");
}}

    >
      <FiTrash2 size={19} color="#ef4444" />
    </button>
  </div>
</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ModalBody>

        <ModalFooter>
          <Button
            color="secondary"
            onClick={
              handleCloseMedications
            }
          >
            {t("Close", 'إغلاق')}
          </Button>
        </ModalFooter>
      </Modal>

      <Modal dir={isArabic ? "rtl" : "ltr"} className={`mm-caregiver-modal ${theme === "dark" ? "mm-ch-dark" : ""}`}
        isOpen={editMedicationOpen}
        toggle={() => setEditMedicationOpen(false)}
      >
        <ModalHeader
          toggle={() => setEditMedicationOpen(false)}
        >
          {t("Edit Medication", 'تعديل الدواء')}
        </ModalHeader>

        <ModalBody>
          {editMedication && (
            <>
              <label className="mb-1">{t("Medication Name", 'اسم الدواء')}</label>
              <input
                className="form-control mb-3"
                value={editMedication.medicationName || ""}
                onChange={(e) =>
                  setEditMedication({
                    ...editMedication,
                    medicationName: e.target.value,
                  })
                }
              />

              <label className="mb-1">{t("Dosage", 'الجرعة')}</label>
              <input
                className="form-control mb-3"
                value={editMedication.dosage || ""}
                onChange={(e) =>
                  setEditMedication({
                    ...editMedication,
                    dosage: e.target.value,
                  })
                }
              />
              <label className="mb-1">{t("Instructions", 'التعليمات')}</label>
              <textarea
                className="form-control"
                value={editMedication.instructions || ""}
                onChange={(e) =>
                  setEditMedication({
                    ...editMedication,
                    instructions: e.target.value,
                  })
                }
              />

<label className="mb-1 mt-3">
  {t("Medication Status", "حالة الدواء")}
</label>

<select
  className="form-select mb-3"
  value={editMedication.isActive === false ? "inactive" : "active"}
  onChange={(e) =>
    setEditMedication({
      ...editMedication,
      isActive: e.target.value === "active",
    })
  }
>
  <option value="active">
    {t("Active", "نشط")}
  </option>

  <option value="inactive">
    {t("Inactive", "غير نشط")}
  </option>
</select>

<small className="text-muted">
  {t(
    "Deactivate a medication to stop future reminders before deleting it.",
    "ألغِ تنشيط الدواء لإيقاف التذكيرات المستقبلية قبل حذفه."
  )}
</small>

            </>
          )}
        </ModalBody>



        <ModalFooter>
          <Button
            color="primary"
            onClick={handleCaregiverUpdateMedication}
          >
            {t("Save Changes", 'حفظ التغييرات')}
          </Button>

          <Button
            color="secondary"
            onClick={() => setEditMedicationOpen(false)}
          >
            {t("Cancel", 'إلغاء')}
          </Button>
        </ModalFooter>
      </Modal>
      <Modal dir={isArabic ? "rtl" : "ltr"} className={`mm-caregiver-modal ${theme === "dark" ? "mm-ch-dark" : ""}`}
        isOpen={addMedicationOpen}
        toggle={() => setAddMedicationOpen(false)}
      >
        <ModalHeader
          toggle={() => setAddMedicationOpen(false)}
        >
          {t("Add Medication", 'إضافة دواء')}
        </ModalHeader>

        <ModalBody>

          <label className="mb-1">
            {t("Medication Name", "اسم الدواء")} *
          </label>

          <input
            type="text"
            list="caregiver-medicine-list"
            className="form-control mb-2"
            placeholder={t(
              "Search medication name...",
              "ابحث عن اسم الدواء..."
            )}
            autoComplete="off"
            value={newMedication.medicationName}
            onChange={(e) => {
              const name = e.target.value;

              const matchingMedicine = caregiverMedicationOptions.find(
                (medicine) =>
                  normalizeMedicineName(medicine.tradeName) ===
                  normalizeMedicineName(name)
              );

              const detectedForm = matchingMedicine
                ? detectCaregiverMedicationForm(matchingMedicine)
                : "";

              setNewMedication((current) => ({
                ...current,
                medicationName: name,
                medicationForm: matchingMedicine
                  ? detectedForm
                  : current.medicationForm,
                dosage: matchingMedicine ? "" : current.dosage,
              }));
            }}
          />

          <datalist id="caregiver-medicine-list">
            {[...new Set(
              caregiverMedicationOptions.map((medicine) => medicine.tradeName)
            )].map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>

          <small className="text-muted d-block mb-3">
            {t(
              "Select a medication from the Oman dataset or enter it manually.",
              "اختر دواء من قاعدة بيانات الأدوية العُمانية أو أدخله يدويًا."
            )}
          </small>

          <label className="mb-1">{t("Medication Form", "شكل الدواء")}</label>
          <select className="form-select mb-3" value={newMedication.medicationForm}
            onChange={(e) => setNewMedication({ ...newMedication, medicationForm: e.target.value, dosage: "" })}>
            <option value="">{t("Select medication form", "اختر شكل الدواء")}</option>
            {[
              ["Tablet", "قرص"], ["Capsule", "كبسولة"], ["Injection", "حقنة"],
              ["Cream/Ointment", "كريم / مرهم"], ["Inhaler", "بخاخ"],
              ["Eye Drops", "قطرة عين"], ["Ear Drops", "قطرة أذن"],
              ["Liquid/Syrup", "شراب"], ["Patch", "لصقة"],
              ["Suppository", "تحميلة"], ["Other", "أخرى"]
            ].map(([value, ar]) => <option key={value} value={value}>{isArabic ? ar : value}</option>)}
          </select>


          <label className="mb-1">{t("Dosage Amount", 'كمية الجرعة')}</label>
          <div className="d-flex gap-2 mb-3">
            <input
              type="number"
              className="form-control"
              placeholder={t("Amount", "الكمية")}
              min="0.01"
              step="any"
              value={newMedication.dosage.split(" ")[0] || ""}
              onChange={(e) =>
                setNewMedication({
                  ...newMedication,
                  dosage: `${e.target.value} ${newMedication.dosage.split(" ")[1] || ""
                    }`.trim(),
                })
              }
            />

            <select
              className="form-select"
              value={newMedication.dosage.split(" ")[1] || ""}
              onChange={(e) =>
                setNewMedication({
                  ...newMedication,
                  dosage: `${newMedication.dosage.split(" ")[0] || ""
                    } ${e.target.value}`.trim(),
                })
              }
            >
              <option value="">{t("Unit", "الوحدة")}</option>
                {(caregiverDosageUnits[newMedication.medicationForm] || []).map(
  (unit) => (
    <option key={unit} value={unit}>
      {unit}
    </option>
  )
)}
            </select>
          </div>


          <label className="mb-1">
            {t("Frequency", "التكرار")}
          </label>

          <select
            className="form-select mb-3"
            value={newMedication.frequency}
            onChange={(e) => {
              const selectedFrequency = e.target.value;
              const requiredCount = caregiverRequiredTimes(selectedFrequency);

              setNewMedication((current) => ({
                ...current,
                frequency: selectedFrequency,
                weeklyDay: "",
                reminderTimes: Array(requiredCount).fill(""),
              }));
            }}
          >

            <option value="">
  {t("Select frequency", "حدد معدل تناول الدواء")}
</option>

            <option value="Once daily">
              {t("Once daily", "مرة يوميًا")}
            </option>

            <option value="Twice daily">
              {t("Twice daily", "مرتين يوميًا")}
            </option>

            <option value="Three times daily">
              {t("Three times daily", "ثلاث مرات يوميًا")}
            </option>

            <option value="Every 6 hours">
              {t("Every 6 hours", "كل 6 ساعات")}
            </option>

            <option value="Every 8 hours">
              {t("Every 8 hours", "كل 8 ساعات")}
            </option>

            <option value="Every 12 hours">
              {t("Every 12 hours", "كل 12 ساعة")}
            </option>

            <option value="Weekly">
              {t("Weekly", "أسبوعيًا")}
            </option>

            <option value="As needed">
              {t("As needed", "عند الحاجة")}
            </option>
          </select>

          {newMedication.frequency === "Weekly" && (
            <>
              <label className="mb-1">{t("Day of the Week", 'يوم الأسبوع')}</label>
              <select
                className="form-select mb-3"
                value={newMedication.weeklyDay}
                onChange={(e) =>
                  setNewMedication({
                    ...newMedication,
                    weeklyDay: e.target.value,
                  })
                }
                required
              >
                <option value="">{t("Select a day", "اختر يومًا")}</option>
                {[
                  "Sunday",
                  "Monday",
                  "Tuesday",
                  "Wednesday",
                  "Thursday",
                  "Friday",
                  "Saturday",
                ].map((day) => (
                  <option key={day} value={day}>
                    {isArabic ? ({ Sunday: "الأحد", Monday: "الاثنين", Tuesday: "الثلاثاء", Wednesday: "الأربعاء", Thursday: "الخميس", Friday: "الجمعة", Saturday: "السبت" }[day] || day) : day}
                  </option>
                ))}
              </select>
            </>
          )}


<label className="mb-1">
  {t("Medication Timing", "توقيت تناول الدواء")}
</label>

<select
  className="form-select mb-3"
  value={newMedication.timing}
  onChange={(e) =>
    setNewMedication((current) => ({
      ...current,
      timing: e.target.value,
      timingOffsetMinutes: 0,
    }))
  }
>
  <option value="">
  {t("Select medication timing", "حدد توقيت تناول الدواء")}
</option>
  {[
    ["At a Specific Time", "وقت محدد"],
    ["Before Meal", "قبل الوجبة"],
    ["With Meal", "مع الوجبة"],
    ["After Meal", "بعد الوجبة"],
    ["Before Breakfast", "قبل الإفطار"],
    ["With Breakfast", "مع الإفطار"],
    ["After Breakfast", "بعد الإفطار"],
    ["Before Lunch", "قبل الغداء"],
    ["With Lunch", "مع الغداء"],
    ["After Lunch", "بعد الغداء"],
    ["Before Dinner", "قبل العشاء"],
    ["With Dinner", "مع العشاء"],
    ["After Dinner", "بعد العشاء"],
    ["Morning", "الصباح"],
    ["At Wake Time", "عند الاستيقاظ"],
    ["Before Sleep", "قبل النوم"],
  ].map(([value, arabic]) => (
    <option key={value} value={value}>
      {isArabic ? arabic : value}
    </option>
  ))}
</select>

{/^(Before|After) (Meal|Breakfast|Lunch|Dinner)$/.test(
  newMedication.timing
) && (
  <>
    <label className="mb-1">
      {t(
        "Minutes Before/After Meal",
        "عدد الدقائق قبل أو بعد الوجبة"
      )}
    </label>

    <input
      type="number"
      className="form-control mb-3"
      min="1"
      max="720"
      step="1"
      value={newMedication.timingOffsetMinutes || ""}
      onChange={(e) =>
        setNewMedication((current) => ({
          ...current,
          timingOffsetMinutes: e.target.value,
        }))
      }
    />
  </>
)}



          {newMedication.frequency !== "As needed" && (
            <>
              <label className="mb-1">
                {t("Reminder Times", "أوقات التذكير")}
              </label>

              {newMedication.reminderTimes.map((time, index) => (
                <div key={index} className="mb-2">
                  <label className="small">
                    {t("Dose", "الجرعة")} {index + 1}
                  </label>

                  <input
                    type="time"
                    className="form-control"
                    value={time}
                    onChange={(e) => {
                      setNewMedication((current) => {
                        const updatedTimes = [...current.reminderTimes];
                        updatedTimes[index] = e.target.value;

                        return {
                          ...current,
                          reminderTimes: updatedTimes,
                        };
                      });
                    }}
                  />
                </div>
              ))}
            </>
          )}


          <label className="mb-1">{t("Start Date", 'تاريخ البدء')}</label>
          <Input
  type="date"
  value={newMedication.startDate}
  min={`${new Date().getFullYear()}-${String(
    new Date().getMonth() + 1
  ).padStart(2, "0")}-${String(
    new Date().getDate()
  ).padStart(2, "0")}`}
  onChange={(e) => {
    const newStartDate = e.target.value;

    setNewMedication((prev) => ({
      ...prev,
      startDate: newStartDate,
      endDate:
        prev.endDate && prev.endDate < newStartDate
          ? ""
          : prev.endDate,
    }));
  }}
  required
/>
          <label className="mb-1">{t("End Date", "تاريخ الانتهاء")}</label>
          <Input
  type="date"
  value={newMedication.endDate}
  min={newMedication.startDate}
  disabled={!newMedication.startDate}
  onChange={(e) => {
    setNewMedication((prev) => ({
      ...prev,
      endDate: e.target.value,
    }));
  }}
  required
/>


          <label className="mb-1">{t("Instructions", 'التعليمات')}</label>
          <textarea
            className="form-control"
            placeholder={t("Optional", "اختياري")}
            value={newMedication.instructions}
            onChange={(e) =>
              setNewMedication({
                ...newMedication,
                instructions: e.target.value,
              })
            }
          />

          <div
  className="rounded p-3 mb-4"
  style={{
    background: "rgba(59, 130, 246, 0.07)",
    border: "1px dashed rgba(59, 130, 246, 0.4)",
  }}
>
  <h6 className="fw-bold mb-2">
    {t("Scan Prescription", "مسح الوصفة الطبية")}
  </h6>

  <p className="text-muted small mb-3">
    {t(
      "Upload a prescription image to automatically extract medication details.",
      "ارفع صورة الوصفة الطبية لاستخراج بيانات الدواء تلقائيًا."
    )}
  </p>

  <Input
    type="file"
    accept="image/jpeg,image/png"
    disabled={ocrLoading}
    onChange={(e) => {
      ocrRequestRef.current += 1;
      setPrescriptionFile(e.target.files?.[0] || null);
      setOcrText("");
      setOcrMedications([]);
      setOcrError("");
      setPrescriptionReviewed(false);
    }}
  />

  {prescriptionFile && (
    <Button
      color="primary"
      outline
      className="w-100 mt-3"
      disabled={ocrLoading}
      onClick={handleReadPrescription}
    >
      {ocrLoading
        ? t(
            "Reading Prescription...",
            "جارٍ قراءة الوصفة الطبية..."
          )
        : t(
            "Read Prescription with OCR",
            "قراءة الوصفة باستخدام OCR"
          )}
    </Button>
  )}

  {ocrError && (
    <Alert color="warning" className="mt-3 mb-0">
      {ocrError}
    </Alert>
  )}

  {ocrMedications.length > 0 && (
    <div className="mt-3">
      <h6>
        {t("Detected Medications", "الأدوية المستخرجة")}
      </h6>

      {ocrMedications.map((medication, index) => (
        <div
          key={medication.id || index}
          className="border rounded p-3 mb-2"
        >
          <strong>
            {medication.medicationName ||
              t("Unidentified medication", "دواء غير محدد")}
          </strong>

          <div className="mt-2">
            {t("Strength:", "التركيز:")}{" "}
            {medication.strength || "—"}
          </div>

          <div>
            {t("Dosage:", "الجرعة:")}{" "}
            {medication.dosageAmount}{" "}
            {medication.dosageUnit}
          </div>

          <div>
            {t("Frequency:", "التكرار:")}{" "}
            {medication.frequency || "—"}
          </div>

          <div>
            {t("Duration:", "مدة العلاج:")}{" "}
            {medication.duration || "—"}
          </div>

          <Button
            color="primary"
            size="sm"
            className="mt-3"
            disabled={ocrLoading}
            onClick={() => applyOcrMedication(medication)}
          >
            {t("Use Medication Details", "استخدام بيانات الدواء")}
          </Button>
        </div>
      ))}
    </div>
  )}

  {ocrText && (
    <details className="mt-3">
      <summary style={{ cursor: "pointer" }}>
        {t("View extracted text", "عرض النص المستخرج")}
      </summary>

      <div
        className="border rounded p-2 mt-2"
        style={{
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
          maxHeight: "200px",
          overflowY: "auto",
        }}
      >
        {ocrText}
      </div>
    </details>
  )}

  {ocrApplied && (
  <Alert color="warning" className="mt-3 mb-0">
    <div className="small mb-2">
      {t(
        "Please review the extracted medication details against the original prescription before saving.",
        "يرجى مراجعة بيانات الدواء المستخرجة ومقارنتها بالوصفة الطبية الأصلية قبل الحفظ."
      )}
    </div>

    <label className="d-flex align-items-center gap-2">
      <input
        type="checkbox"
        checked={prescriptionReviewed}
        onChange={(e) =>
          setPrescriptionReviewed(e.target.checked)
        }
      />
      {t("I have reviewed the details.", "لقد راجعت البيانات.")}
    </label>
  </Alert>
)}
</div>
        </ModalBody>

        <ModalFooter>
          <Button
            color="primary"
            onClick={handleCaregiverAddMedication}
            disabled={ocrLoading || (ocrApplied && !prescriptionReviewed)}
          >
            {t("Add Medication", 'إضافة دواء')}
          </Button>

          <Button
            color="secondary"
            onClick={() => setAddMedicationOpen(false)}
          >
            {t("Cancel", 'إلغاء')}
          </Button>
        </ModalFooter>
      </Modal>


<Modal
  isOpen={Boolean(caregiverMedicationToDelete)}
  toggle={() => {
    if (!caregiverDeleting) {
      setCaregiverMedicationToDelete(null);
    }
  }}
  centered
  className={`mm-caregiver-modal ${
    theme === "dark" ? "mm-ch-dark" : ""
  }`}
>
  <ModalHeader
    toggle={() => {
      if (!caregiverDeleting) {
        setCaregiverMedicationToDelete(null);
      }
    }}
  >
    {caregiverMedicationToDelete?.isActive === false
      ? t("Delete Medication", "حذف الدواء")
      : t("Cannot Delete Medication", "لا يمكن حذف الدواء")}
  </ModalHeader>

  <ModalBody>
    <strong>
      {caregiverMedicationToDelete?.medicationName}
    </strong>

    <p className="mt-3">
      {caregiverMedicationToDelete?.isActive === false
        ? t(
            "Are you sure you want to delete this medication? Previous dose history will be preserved.",
            "هل أنت متأكد من حذف هذا الدواء؟ سيتم الاحتفاظ بسجل الجرعات السابقة."
          )
        : t(
            "This medication is active. Deactivate it in Edit Medication before deleting.",
            "هذا الدواء نشط. ألغِ تنشيطه من صفحة تعديل الدواء قبل حذفه."
          )}
    </p>

    {caregiverDeleteError && (
      <Alert color="danger">{caregiverDeleteError}</Alert>
    )}
  </ModalBody>

  <ModalFooter>
    <Button
      color="secondary"
      disabled={caregiverDeleting}
      onClick={() => setCaregiverMedicationToDelete(null)}
    >
      {t("Cancel", "إلغاء")}
    </Button>

    {caregiverMedicationToDelete?.isActive === false && (
      <Button
        color="danger"
        disabled={caregiverDeleting}
        onClick={handleCaregiverDeleteMedication}
      >
        {caregiverDeleting
          ? t("Deleting...", "جارٍ الحذف...")
          : t("Delete", "حذف")}
      </Button>
    )}
  </ModalFooter>
</Modal>


<Modal
  isOpen={Boolean(replacementPatient)}
  toggle={() => {
    if (!replacementSubmitting) setReplacementPatient(null);
  }}
  centered
  className={`mm-caregiver-modal ${
    theme === "dark" ? "mm-ch-dark" : ""
  }`}
  dir={isArabic ? "rtl" : "ltr"}
>
  <ModalHeader
    toggle={() => {
      if (!replacementSubmitting) setReplacementPatient(null);
    }}
  >
    {t("Request Caregiver Replacement", "طلب استبدال مقدم الرعاية")}
  </ModalHeader>

  <ModalBody>
    <div className="mb-3">
      <strong>{t("Patient", "المريض")}: </strong>
      {replacementPatient?.patientName ||
        replacementPatient?.patientEmail}
    </div>

    <Alert color="info">
      {t(
        "This request will be reviewed by the administrator. Submitting it will not disconnect you from the patient.",
        "سيراجع المسؤول هذا الطلب. ولن يؤدي إرساله إلى إلغاء ارتباطك بالمريض."
      )}
    </Alert>

    <label className="form-label fw-semibold">
      {t("Reason for replacement", "سبب طلب الاستبدال")}
      {" *"}
    </label>

    <textarea
      className="form-control"
      rows={4}
      maxLength={1000}
      value={replacementReason}
      onChange={(event) =>
        setReplacementReason(event.target.value)
      }
      placeholder={t(
        "Explain why you can no longer provide care, or why a replacement is needed...",
        "اشرح سبب عدم قدرتك على الاستمرار في تقديم الرعاية أو سبب الحاجة إلى بديل..."
      )}
    />

    <small className="text-muted">
      {replacementReason.length}/1000
    </small>

    {replacementMessage && (
      <Alert color="danger" className="mt-3 mb-0">
        {replacementMessage}
      </Alert>
    )}
  </ModalBody>

  <ModalFooter>
    <Button
      color="secondary"
      disabled={replacementSubmitting}
      onClick={() => setReplacementPatient(null)}
    >
      {t("Cancel", "إلغاء")}
    </Button>

    <Button
      color="primary"
      disabled={
        replacementSubmitting || !replacementReason.trim()
      }
      onClick={handleSubmitReplacementRequest}
    >
      {replacementSubmitting
        ? t("Submitting...", "جارٍ الإرسال...")
        : t("Submit Request", "إرسال الطلب")}
    </Button>
  </ModalFooter>
</Modal>


<Modal
  isOpen={Boolean(invitationToRespond)}
  toggle={closeInvitationResponse}
  centered
  className={`mm-caregiver-modal ${
    theme === "dark" ? "mm-ch-dark" : ""
  }`}
  dir={isArabic ? "rtl" : "ltr"}
>
  <ModalHeader toggle={closeInvitationResponse}>
    {invitationDecision === "Accepted"
      ? t(
          "Accept Caregiver Invitation",
          "قبول دعوة تقديم الرعاية"
        )
      : t(
          "Reject Caregiver Invitation",
          "رفض دعوة تقديم الرعاية"
        )}
  </ModalHeader>

  <ModalBody>
    <p>
      <strong>{t("Patient:", "المريض:")}</strong>{" "}
      {invitationToRespond
        ? getPatientName(invitationToRespond.patientEmail)
        : ""}
    </p>

    {invitationDecision === "Accepted" ? (
      <Alert color="info">
        {t(
          "Accepting means you are willing to become this patient's caregiver. The connection will only change after the patient confirms.",
          "تعني الموافقة أنك مستعد لتصبح مقدم رعاية لهذا المريض. لن يتغير الارتباط إلا بعد موافقة المريض."
        )}
      </Alert>
    ) : (
      <>
        <p>
          {t(
            "Please explain why you cannot accept this invitation.",
            "يرجى توضيح سبب عدم قدرتك على قبول هذه الدعوة."
          )}
        </p>

        <label className="form-label fw-semibold">
          {t("Reason for Rejection", "سبب الرفض")} *
        </label>

        <textarea
          className="form-control"
          rows={4}
          maxLength={1000}
          value={invitationRemarks}
          onChange={(event) =>
            setInvitationRemarks(event.target.value)
          }
        />

        <small className="text-muted">
          {invitationRemarks.length}/1000
        </small>
      </>
    )}

    {invitationResponseError && (
      <Alert color="danger" className="mt-3">
        {invitationResponseError}
      </Alert>
    )}
  </ModalBody>

  <ModalFooter>
    <Button
      color="secondary"
      outline
      disabled={invitationSaving}
      onClick={closeInvitationResponse}
    >
      {t("Cancel", "إلغاء")}
    </Button>

    <Button
      color={
        invitationDecision === "Accepted"
          ? "success"
          : "danger"
      }
      disabled={
        invitationSaving ||
        (invitationDecision === "Rejected" &&
          !invitationRemarks.trim())
      }
      onClick={submitInvitationResponse}
    >
      {invitationSaving
        ? t("Submitting...", "جارٍ الإرسال...")
        : invitationDecision === "Accepted"
        ? t("Confirm Acceptance", "تأكيد القبول")
        : t("Confirm Rejection", "تأكيد الرفض")}
    </Button>
  </ModalFooter>
</Modal>


      <Footer />

      <CaregiverChat
  isOpen={Boolean(chatPatient)}
  toggle={() => setChatPatient(null)}
  userEmail={user?.email}
  otherEmail={chatPatient?.patientEmail}
  otherName={chatPatient?.patientName}
  isArabic={isArabic}
  theme={theme}
/>

    </Container>
  );
};

export default CaregiverHome;
