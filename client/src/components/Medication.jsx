import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Container,
  Row,
  Col,
  Card,
  CardBody,
  Alert,
  Spinner,
  Modal,
ModalHeader,
ModalBody,
ModalFooter,
} from "reactstrap";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  FaEdit,
  FaTrash,
  FaPlus,
  FaSearch,
  FaFileExport,
  FaUtensils,
} from "react-icons/fa";

import Header from "./Header";
import Footer from "./Footer";
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
const formatMedicationDate = (dateValue) => {
  if (!dateValue) return "—";

  const datePart = String(dateValue).slice(0, 10);
  const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) return "—";

  return `${match[3]}/${match[2]}/${match[1]}`;
};

const Medication = () => {
  const navigate = useNavigate();
  const user = useSelector((state) => state.user.user);

  const [language, setLanguage] = useState(
  () => localStorage.getItem("medimindLanguage") || "en"
);

const isArabic = language === "ar";

const t = (english, arabic) =>
  isArabic ? arabic : english;

useEffect(() => {
  const handleLanguageChange = () => {
    setLanguage(
      localStorage.getItem("medimindLanguage") || "en"
    );
  };

  window.addEventListener(
    "medimind-language-change",
    handleLanguageChange
  );

  return () => {
    window.removeEventListener(
      "medimind-language-change",
      handleLanguageChange
    );
  };
}, []);

  const [medications, setMedications] = useState([]);
  const [searchText, setSearchText] = useState("");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("danger");
  const [isLoading, setIsLoading] = useState(true);
  const [hoveredRow, setHoveredRow] = useState(null);
  const [medicationToDelete, setMedicationToDelete] = useState(null);
const [deleteError, setDeleteError] = useState("");
const [showHistory, setShowHistory] = useState(false);
const [doseHistory, setDoseHistory] = useState([]);
const [historyLoading, setHistoryLoading] = useState(false);
const [historyError, setHistoryError] = useState("");
const [historyStatus, setHistoryStatus] = useState("");
const [historyFrom, setHistoryFrom] = useState("");
const [historyTo, setHistoryTo] = useState("");
const [showExportMenu, setShowExportMenu] = useState(false);
  const fetchMedications = async () => {
    if (!user?.email) {
      setMessage(
  t("Please log in to view your medications.","يرجى تسجيل الدخول لعرض أدويتك.")
);
      setMessageType("danger");
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setMessage("");

      const response = await axios.get(
        `http://localhost:3002/medications/${encodeURIComponent(
          user.email
        )}`
      );

      setMedications(response.data.medications || []);
    } catch (error) {
      console.error("Medication fetch error:", error);

      setMessage(
  t(
    "An error occurred while loading medications.",
    "حدث خطأ أثناء تحميل الأدوية."
  )
);

      setMessageType("danger");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMedications();
  }, [user?.email]);

  const filteredMedications = useMemo(() => {
    const normalizedSearch = searchText.trim().toLowerCase();

    if (!normalizedSearch) {
      return medications;
    }

    return medications.filter((medication) =>
      medication.medicationName
        ?.toLowerCase()
        .includes(normalizedSearch)
    );
  }, [medications, searchText]);

 
const deleteMedication = async () => {
  if (!medicationToDelete) return;

  if (medicationToDelete.isActive !== false) {
    setDeleteError(
      t(
        "This medication is active. Please deactivate it in Edit Medication before deleting it.",
        "هذا الدواء نشط. يرجى إلغاء تنشيطه من صفحة تعديل الدواء قبل حذفه."
      )
    );
    return;
  }

  try {
    setDeleteError("");

    const response = await axios.delete(
      `http://localhost:3002/medications/${medicationToDelete._id}`
    );

    if (response.data.success) {
      setMedications((previous) =>
        previous.filter(
          (med) => med._id !== medicationToDelete._id
        )
      );

      setMedicationToDelete(null);

      setMessage(
        t(
          "Medication deleted successfully.",
          "تم حذف الدواء بنجاح."
        )
      );
      setMessageType("success");
    }
  } catch (error) {
    setDeleteError(
      error.response?.status === 409
        ? t(
            "This medication is active. Deactivate it before deleting.",
            "هذا الدواء نشط. ألغِ تنشيطه قبل الحذف."
          )
        : t(
            "Unable to delete medication. Please try again.",
            "تعذر حذف الدواء. يرجى المحاولة مرة أخرى."
          )
    );
  }
};



const fetchMedicationHistory = async () => {
  if (!user?.email) return;

  try {
    setHistoryLoading(true);
    setHistoryError("");

    const response = await axios.get(
      `http://localhost:3002/patient/medication-history/${encodeURIComponent(user.email)}`
    );

    setDoseHistory(response.data.history || []);
  } catch (error) {
    console.error("Medication history error:", error);

    setHistoryError(
      t(
        "Unable to load medication history.",
        "تعذر تحميل سجل الأدوية."
      )
    );
  } finally {
    setHistoryLoading(false);
  }
};

const filteredHistory = useMemo(() => {
  return doseHistory.filter((dose) => {
    const matchesName = (dose.medicationName || "")
      .toLowerCase()
      .includes(searchText.trim().toLowerCase());


const medication = medications.find(
  (item) =>
    String(item._id) === String(dose.medicationId)
);

const medicationStatus = medication
  ? medication.isActive === false
    ? "Inactive"
    : "Active"
  : "Unavailable";

const matchesStatus =
  !historyStatus ||
  dose.status === historyStatus ||
  medicationStatus === historyStatus;


    const matchesFrom =
      !historyFrom || dose.scheduledDate >= historyFrom;

    const matchesTo =
      !historyTo || dose.scheduledDate <= historyTo;

    return (
      matchesName &&
      matchesStatus &&
      matchesFrom &&
      matchesTo
    );
  });
}, [
  doseHistory,
  medications,
 searchText,
  historyStatus,
  historyFrom,
  historyTo,
]);

const exportMedicationsPDF = () => {
  if (medications.length === 0) {
    setMessage(
      t(
        "There are no medications to export.",
        "لا توجد أدوية لتصديرها."
      )
    );
    setMessageType("danger");
    return;
  }

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  doc.setFontSize(24);
  doc.setTextColor(30, 58, 138);
  doc.text("MediMind", 14, 18);

  doc.setFontSize(14);
  doc.setTextColor(60, 60, 60);
  doc.text("Medication List", 14, 28);

  doc.setFontSize(10);
  doc.text(
    `Export date: ${new Date().toLocaleDateString("en-GB", {
      timeZone: "Asia/Muscat",
    })}`,
    14,
    36
  );

  autoTable(doc, {
    startY: 43,

    head: [[
      "Medication",
      "Dosage",
      "Frequency",
      "Timing",
      "Start Date",
      "End Date",
      "Status",
      "Instructions",
    ]],

    body: medications.map((medication) => [
      medication.medicationName || "-",
      medication.dosage || "-",
      medication.frequency || "-",
      medication.timing || "-",
      formatMedicationDate(medication.startDate),
      formatMedicationDate(medication.endDate),
      medication.isActive === false ? "Inactive" : "Active",
      medication.instructions || "-",
    ]),

    theme: "grid",

    headStyles: {
      fillColor: [30, 58, 138],
      textColor: 255,
      fontStyle: "bold",
    },

    styles: {
      fontSize: 10,
      cellPadding: 4,
      overflow: "linebreak",
      valign: "middle",
    },

    alternateRowStyles: {
      fillColor: [240, 246, 255],
    },
  });

  doc.save("MediMind-Medications.pdf");
};

  const exportMedications = () => {
    if (medications.length === 0) {
      setMessage(
  t(
    "There are no medications to export.",
    "لا توجد أدوية لتصديرها."
  )
);
      setMessageType("danger");
      return;
    }

    const header = [
  "Name",
  "Dosage",
  "Frequency",
  "Timing",
  "Start Date",
  "End Date",
  "Instructions",
];

   const rows = medications.map((medication) => [
  medication.medicationName || "",
  medication.dosage || "",
  medication.frequency || "",
  medication.timing || "",
  formatMedicationDate(medication.startDate),
  formatMedicationDate(medication.endDate),
  medication.instructions || "",
]);

    const csvContent = [header, ...rows]
      .map((row) =>
        row
          .map(
            (value) =>
              `"${String(value).replace(/"/g, '""')}"`
          )
          .join(",")
      )
      .join("\n");

    const csvBlob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const downloadUrl = URL.createObjectURL(csvBlob);
    const link = document.createElement("a");

    link.href = downloadUrl;
    link.download = "medications.csv";
    link.click();

    URL.revokeObjectURL(downloadUrl);
  };

  return (
    <Container fluid className="dashboard-page medications-page"  dir={isArabic ? "rtl" : "ltr"}>
      <Header />

      <Row className="p-4 align-items-center">
        <Col md="6">
         <h2
  className="medications-title"
  style={{
    fontWeight: "700",
    marginBottom: "4px",
  }}
>
            {t("My Medications", "أدويتي")}
          </h2>

         <p
  className="medications-description"
  style={{ marginBottom: 0 }}
>
           {t(
    "Manage all your medications in one place.",
    "إدارة جميع أدويتك في مكان واحد."
  )}
          </p>
        </Col>

        
<Col
  md="6"
  className="mt-3 mt-md-0"
>
  <div className="medications-actions">
    <div style={{ position: "relative" }}>
  <button
    type="button"
    className="btn btn-primary"
    onClick={() => setShowExportMenu(!showExportMenu)}
    aria-expanded={showExportMenu}
  >
    <FaFileExport size={17} />
    <span>{t("Export", "تصدير")} ▾</span>
  </button>

  {showExportMenu && (
    <div
      className="reports-export-menu"
      style={{
        position: "absolute",
        insetInlineEnd: 0,
        top: "calc(100% + 6px)",
        minWidth: "155px",
        backgroundColor: "#ffffff",
        borderRadius: "10px",
        overflow: "hidden",
        boxShadow: "0 10px 25px rgba(30, 58, 138, 0.16)",
        zIndex: 30,
      }}
    >
      <button
        type="button"
        className="dropdown-item p-3"
        onClick={() => {
          setShowExportMenu(false);
          exportMedicationsPDF();
        }}
      >
        {t("Export as PDF", "تصدير بصيغة PDF")}
      </button>

      <button
        type="button"
        className="dropdown-item p-3"
        onClick={() => {
          setShowExportMenu(false);
          exportMedications();
        }}
      >
        {t("Export as CSV", "تصدير بصيغة CSV")}
      </button>
    </div>
  )}
</div>

    <button
      type="button"
      className="btn btn-success"
      onClick={() => navigate("/medications/add")}
    >
      <FaPlus size={17} />
      <span>{t("Add Medication", "إضافة دواء")}</span>
    </button>
  </div>
</Col>

      </Row>

      <Row className="px-4">
        <Col>
          <Card
className="dashboard-card medications-card"
            style={{
              borderRadius: "14px",
              border: "1px solid #e5e7eb",
              boxShadow:
                "0 5px 18px rgba(30, 58, 138, 0.06)",
            }}
          >
            <CardBody style={{ padding: "24px" }}>
              {message && (
                <Alert color={messageType}>
                  {message}
                </Alert>
              )}

              <div
  className="mb-4 medications-search"
  style={{
    position: "relative",
    width: "100%",
    maxWidth: "420px",
    marginInlineStart: "auto",
  }}
>
                <input
                  type="text"
                  className="form-control"
                 placeholder={t(
  "Search medication name...",
  "ابحث عن اسم الدواء بالإنجليزية..."
)}
                  value={searchText}
                  onChange={(event) =>
                    setSearchText(event.target.value)
                  }
                  style={{
                    paddingInlineStart: "42px",
                    minHeight: "42px",
                    borderRadius: "9px",
                  }}
                />

                <FaSearch
                  size={15}
                  color="#6b7280"
                  style={{
                    position: "absolute",
                    insetInlineStart: "14px",
                    top: "50%",
                    transform: "translateY(-50%)",
                  }}
                />
              </div>

              {isLoading ? (
                <div className="text-center py-5">
                  <Spinner color="primary" />

                  <p
                    style={{
                      color: "#6b7280",
                      marginTop: "12px",
                    }}
                  >
                   {t("Loading medications...", "جارٍ تحميل الأدوية...")}
                  </p>
                </div>
              ) : filteredMedications.length === 0 ? (
                <div className="text-center py-5">
                  <h5 style={{ color: "#1e3a8a" }}>
                    {searchText
  ? t("No matching medication found", "لم يتم العثور على دواء مطابق")
  : t("No medications yet", "لا توجد أدوية حتى الآن")}
                  </h5>

                  <p style={{ color: "#6b7280" }}>
                    {searchText
  ? t("Try another medication name.", "جرّب البحث باسم دواء آخر.")
  : t(
      "Add your first medication to get started.",
      "أضف دواءك الأول للبدء."
    )}
                  </p>

                  {!searchText && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() =>
                        navigate("/medications/add")
                      }
                    >
                     {t("Add Medication", "إضافة دواء")}
                    </button>
                  )}
                </div>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table
                  className="medications-table"
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                    }}
                  >
                    <thead>
                      <tr>
                       
{[
  t("Name", "اسم الدواء"),
  t("Dosage", "الجرعة"),
  t("Frequency", "التكرار"),
  t("Timing", "وقت التناول"),
  t("Reminder Time", "وقت التذكير"),
  t("Start Date", "تاريخ البدء"),
  t("End Date", "تاريخ الانتهاء"),
  t("Instructions", "التعليمات"),
  t("Status", "الحالة"),
  t("Actions", "الإجراءات"),
].map((heading) => (

                          <th
                            key={heading}
                            style={{
                              backgroundColor: "#1e3a8a",
                              color: "white",
                              padding: "13px 14px",
                              textAlign: "left",
                              fontSize: "17px",
                            }}
                          >
                            {heading}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {filteredMedications.map(
                        (medication) => {
                          const isHovered =
                            hoveredRow === medication._id;

                            
const translateWeekday = (day) => {
  if (!isArabic || !day) return day;

  const days = {
    Monday: "الاثنين",
    Tuesday: "الثلاثاء",
    Wednesday: "الأربعاء",
    Thursday: "الخميس",
    Friday: "الجمعة",
    Saturday: "السبت",
    Sunday: "الأحد",
  };

  return days[day] || day;
};

const translateFrequency = (frequency, weeklyDay) => {
  if (!frequency) return "—";

  if (!isArabic) {
    return frequency === "Weekly" && weeklyDay
      ? `Weekly (${weeklyDay})`
      : frequency;
  }

  const translations = {
    "Once daily": "مرة واحدة يوميًا",
    "Twice daily": "مرتين يوميًا",
    "Three times daily": "ثلاث مرات يوميًا",
    "Four times daily": "أربع مرات يوميًا",
    Daily: "يوميًا",
    Weekly: "أسبوعيًا",
    "Once weekly": "مرة واحدة أسبوعيًا",
    "As needed": "عند الحاجة",
    PRN: "عند الحاجة",
    "Custom interval": "فاصل زمني مخصص",
  };

  const hourlyMatch = frequency.match(
    /^Every\s+(\d+)\s+hours?$/i
  );

  if (hourlyMatch) {
    const hours = Number(hourlyMatch[1]);

    if (hours === 1) return "كل ساعة";
    if (hours === 2) return "كل ساعتين";
    if (hours >= 3 && hours <= 10) {
      return `كل ${hours} ساعات`;
    }
    return `كل ${hours} ساعة`;
  }

  if (frequency === "Weekly" && weeklyDay) {
    return `أسبوعيًا (${translateWeekday(weeklyDay)})`;
  }

  return translations[frequency] || frequency;
};


const translateTiming = (timing) => {
  if (!timing) return "—";
  if (!isArabic) return timing;

  const translations = {
    Breakfast: "الإفطار",
    Lunch: "الغداء",
    Dinner: "العشاء",
    "Before Breakfast": "قبل الإفطار",
    "After Breakfast": "بعد الإفطار",
    "Before Lunch": "قبل الغداء",
    "After Lunch": "بعد الغداء",
    "Before Dinner": "قبل العشاء",
    "After Dinner": "بعد العشاء",
    "Before Meal": "قبل الطعام",
    "After Meal": "بعد الطعام",
    "With Meal": "مع الطعام",
    "With Food": "مع الطعام",
    "Without Food": "بدون طعام",
    "Any Time": "في أي وقت",
    Morning: "الصباح",
    Afternoon: "بعد الظهر",
    Evening: "المساء",
    Night: "الليل",
    Bedtime: "وقت النوم",
  };

  return translations[timing] || timing;
};


const translateDosage = (dosage) => {
  if (!dosage || !isArabic) return dosage || "—";

  const units = {
    tablets: "أقراص",
    tablet: "قرص",
    capsules: "كبسولات",
    capsule: "كبسولة",
    drops: "قطرات",
    drop: "قطرة",
    puffs: "بخات",
    puff: "بخة",
    pills: "حبوب",
    pill: "حبة",
    teaspoons: "ملاعق صغيرة",
    teaspoon: "ملعقة صغيرة",
    tablespoons: "ملاعق كبيرة",
    tablespoon: "ملعقة كبيرة",
    ml: "مل",
    mg: "ملغ",
    mcg: "ميكروغرام",
    g: "غرام",
    units: "وحدات",
    unit: "وحدة",
  };

  return String(dosage).replace(
    /\b(tablets|tablet|capsules|capsule|drops|drop|puffs|puff|pills|pill|teaspoons|teaspoon|tablespoons|tablespoon|mcg|mg|ml|g|units|unit)\b/gi,
    (match) => units[match.toLowerCase()] || match
  );
};




                          return (
                            <tr
                              key={medication._id}
                              onMouseEnter={() =>
                                setHoveredRow(
                                  medication._id
                                )
                              }
                              onMouseLeave={() =>
                                setHoveredRow(null)
                              }
                              style={{
                                backgroundColor: isHovered
                                  ? "#f8fbff"
                                  : "white",
                                transition:
                                  "background-color 0.2s ease",
                              }}
                            >
                              <td
                                style={{
                                  padding: "16px 14px",
                                  borderBottom:
                                    "1px solid #e5e7eb",
                                  color: "#1e3a8a",
                                  fontWeight: "700",
                                  textTransform: "capitalize",
                                }}
                              >
                                {medication.medicationName}
                              </td>

                              <td
                                style={{
                                  padding: "16px 14px",
                                  borderBottom:
                                    "1px solid #e5e7eb",
                                }}
                              >
                                {translateDosage(medication.dosage)}
                              </td>

                              <td
                                style={{
                                  padding: "16px 14px",
                                  borderBottom:
                                    "1px solid #e5e7eb",
                                }}
                              >
                              {translateFrequency(
  medication.frequency,
  medication.weeklyDay
)}
                              </td>

                              <td
                                style={{
                                  padding: "16px 14px",
                                  borderBottom:
                                    "1px solid #e5e7eb",
                                }}
                              >
                                <span
                                  style={{
                                    backgroundColor: "#eef4ff",
                                    color: "#1e3a8a",
                                    padding: "6px 10px",
                                    borderRadius: "14px",
                                    fontSize: "13px",
                                    fontWeight: "600",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "6px",
                                  }}
                                >
                                  <FaUtensils size={11} />
                                  {translateTiming(medication.timing)}
                                </span>
                              </td>

                              <td
  style={{
    padding: "16px 14px",
    borderBottom: "1px solid #e5e7eb",
    whiteSpace: "nowrap",
  }}
>
  {Array.isArray(medication.reminderTimes)
    ? medication.reminderTimes.join(", ") || "—"
    : "—"}
</td>

<td
  style={{
    padding: "16px 14px",
    borderBottom: "1px solid #e5e7eb",
    whiteSpace: "nowrap",
  }}
>
  {formatMedicationDate(medication.startDate)}
</td>

<td
  style={{
    padding: "16px 14px",
    borderBottom: "1px solid #e5e7eb",
    whiteSpace: "nowrap",
  }}
>
  {formatMedicationDate(medication.endDate)}
</td>
                              <td
                                style={{
                                  padding: "16px 14px",
                                  borderBottom:
                                    "1px solid #e5e7eb",
                                }}
                              >
                                {medication.instructions || "—"}
                              </td>

                              <td
                                style={{
                                  padding: "16px 14px",
                                  borderBottom:
                                    "1px solid #e5e7eb",
                                }}
                              >
                                <span
                                  style={{
                                   backgroundColor:
  medication.isActive === false ? "#f3f4f6" : "#e8f7ee",
color:
  medication.isActive === false ? "#6b7280" : "#198754",
                                    padding: "6px 11px",
                                    borderRadius: "15px",
                                    fontWeight: "700",
                                    fontSize: "13px",
                                  }}
                                >
                                {medication.isActive === false
  ? t("● Inactive", "● غير نشط")
  : t("● Active", "● نشط")}
                                </span>
                              </td>

                              <td
                                style={{
                                  padding: "16px 14px",
                                  borderBottom:
                                    "1px solid #e5e7eb",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    navigate(
                                      `/medications/edit/${medication._id}`
                                    )
                                  }
                                  aria-label={t(
  `Edit ${medication.medicationName}`,
  `تعديل ${medication.medicationName}`
)}
title={t("Edit medication", "تعديل الدواء")}
                                  style={{
                                    border: "none",
                                    background:
                                      "transparent",
                                    color: "#198754",
                                    cursor: "pointer",
                                    marginRight: "14px",
                                    padding: "4px",
                                  }}
                                >
                                  <FaEdit size={18} />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
  setMedicationToDelete(medication);
  setDeleteError("");
}}
                                  aria-label={t(
  `Delete ${medication.medicationName}`,
  `حذف ${medication.medicationName}`
)}
title={t("Delete medication", "حذف الدواء")}
                                  style={{
                                    border: "none",
                                    background:
                                      "transparent",
                                    color: "#dc3545",
                                    cursor: "pointer",
                                    padding: "4px",
                                  }}
                                >
                                  <FaTrash size={17} />
                                </button>
                              </td>
                            </tr>
                          );
                        }
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>

<Row className="px-4 mb-4">
  <Col>
    <Card
      className="dashboard-card"
      style={{
        borderRadius: "16px",
        border: "1px solid #dbe7f5",
        boxShadow: "0 5px 18px rgba(30,58,138,0.06)",
      }}
    >
      <CardBody style={{ padding: "24px" }}>
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <h4 style={{ fontWeight: 700, marginBottom: "5px" }}>
              {t("Medication History", "سجل الأدوية")}
            </h4>

            <p className="mb-0" style={{ opacity: 0.75 }}>
              {t(
                "Review your previous medication doses.",
                "راجع سجل جرعات أدويتك السابقة."
              )}
            </p>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (!showHistory) {
                fetchMedicationHistory();
              }

              setShowHistory(!showHistory);
            }}
          >
            {showHistory
              ? t("Hide History", "إخفاء السجل")
              : t("View History", "عرض السجل")}
          </button>
        </div>

        {showHistory && (
          <div style={{ marginTop: "25px" }}>
            <div
              className="d-flex flex-wrap gap-3 mb-4"
              style={{ alignItems: "end" }}
            >
             

              <div style={{ flex: "1 1 150px" }}>
                <label className="form-label">
                  {t("Status", "الحالة")}
                </label>
                <select
                  className="form-select"
                  value={historyStatus}
                  onChange={(e) =>
                    setHistoryStatus(e.target.value)
                  }
                >
                  <option value="">
                    {t("All Statuses", "جميع الحالات")}
                  </option>
                  <option value="Taken">
                    {t("Taken", "تم التناول")}
                  </option>
                  <option value="Missed">
                    {t("Missed", "فائتة")}
                  </option>
                  <option value="Skipped">
                    {t("Skipped", "تم التخطي")}
                  </option>
                  <option value="Active">
  {t("Active", "نشط")}
</option>
<option value="Inactive">
  {t("Inactive", "غير نشط")}
</option>
                </select>
              </div>

              <div style={{ flex: "1 1 150px" }}>
                <label className="form-label">
                  {t("From Date", "من تاريخ")}
                </label>
                <input
                  type="date"
                  className="form-control"
                  value={historyFrom}
                  onChange={(e) =>
                    setHistoryFrom(e.target.value)
                  }
                />
              </div>

              <div style={{ flex: "1 1 150px" }}>
                <label className="form-label">
                  {t("To Date", "إلى تاريخ")}
                </label>
                <input
                  type="date"
                  className="form-control"
                  value={historyTo}
                  min={historyFrom || undefined}
                  onChange={(e) =>
                    setHistoryTo(e.target.value)
                  }
                />
              </div>
            </div>

            {historyError && (
              <Alert color="danger">{historyError}</Alert>
            )}

            {historyLoading ? (
              <div className="text-center py-4">
                <Spinner color="primary" />
                <p className="mt-2">
                  {t(
                    "Loading medication history...",
                    "جارٍ تحميل سجل الأدوية..."
                  )}
                </p>
              </div>
            ) : filteredHistory.length === 0 ? (
              <p className="text-center py-4" style={{ opacity: 0.7 }}>
                {t(
                  "No medication history found.",
                  "لم يتم العثور على سجل للأدوية."
                )}
              </p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table
                  className="table table-hover align-middle"
                  style={{ minWidth: "620px" }}
                >
                  <thead>
                    <tr>
                      <th>{t("Medication", "الدواء")}</th>
                      <th>{t("Dosage", "الجرعة")}</th>
                      <th>{t("Date", "التاريخ")}</th>
                      <th>{t("Time", "الوقت")}</th>
<th>{t("Dose Status", "حالة الجرعة")}</th>
<th>{t("Medication Status", "حالة الدواء")}</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredHistory.map((dose) => (
                      <tr key={dose._id}>
                        <td style={{ fontWeight: 600 }}>
                          {dose.medicationName || "—"}
                        </td>
                        <td>{dose.dosage || "—"}</td>
                        <td>
                          {formatMedicationDate(
                            dose.scheduledDate
                          )}
                        </td>
                        <td>{dose.scheduledTime || "—"}</td>
                        <td>
                          <span
                            className={`badge ${
                              dose.status === "Taken"
                                ? "bg-success"
                                : dose.status === "Missed"
                                ? "bg-danger"
                                : "bg-warning text-dark"
                            }`}
                          >
                            {dose.status === "Taken"
                              ? t("Taken", "تم التناول")
                              : dose.status === "Missed"
                              ? t("Missed", "فائتة")
                              : t("Skipped", "تم التخطي")}
                          </span>
                        </td>

<td>
  {(() => {
    const medication = medications.find(
      (item) =>
        String(item._id) === String(dose.medicationId)
    );

    
if (!medication) {
  return (
    <span className="badge bg-secondary">
      {t("Deleted", "محذوف")}
    </span>
  );
}


    return (
      <span
        className={`badge ${
          medication.isActive === false
            ? "bg-secondary"
            : "bg-success"
        }`}
      >
        {medication.isActive === false
          ? t("Inactive", "غير نشط")
          : t("Active", "نشط")}
      </span>
    );
  })()}
</td>

                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!historyLoading && !historyError && (
              <p
                className="mt-3 mb-0"
                style={{ fontSize: "13px", opacity: 0.7 }}
              >
                {t("Records shown", "السجلات المعروضة")}:{" "}
                {filteredHistory.length}
              </p>
            )}
          </div>
        )}
      </CardBody>
    </Card>
  </Col>
</Row>


<Modal
  isOpen={Boolean(medicationToDelete)}
  toggle={() => setMedicationToDelete(null)}
  centered
>
  <ModalHeader
    toggle={() => setMedicationToDelete(null)}
  >
    {medicationToDelete?.isActive === false
      ? t("Delete Medication", "حذف الدواء")
      : t("Cannot Delete Medication", "لا يمكن حذف الدواء")}
  </ModalHeader>

  <ModalBody>
    <strong>{medicationToDelete?.medicationName}</strong>

    <p className="mt-3">
      {medicationToDelete?.isActive === false
        ? t(
            "Are you sure you want to delete this medication? Its previous dose history will be preserved.",
            "هل أنت متأكد من حذف هذا الدواء؟ سيتم الاحتفاظ بسجل جرعاته السابقة."
          )
        : t(
            "This medication is currently active. Please deactivate it in Edit Medication before deleting it.",
            "هذا الدواء نشط حاليًا. يرجى إلغاء تنشيطه من صفحة تعديل الدواء قبل حذفه."
          )}
    </p>

    {deleteError && (
      <Alert color="danger">{deleteError}</Alert>
    )}
  </ModalBody>

  <ModalFooter>
    <button
      type="button"
      className="btn btn-secondary"
      onClick={() => setMedicationToDelete(null)}
    >
      {t("Cancel", "إلغاء")}
    </button>

    {medicationToDelete?.isActive === false ? (
      <button
        type="button"
        className="btn btn-danger"
        onClick={deleteMedication}
      >
        {t("Delete", "حذف")}
      </button>
    ) : (
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => setMedicationToDelete(null)}
      >
        {t("Understood", "فهمت")}
      </button>
    )}
  </ModalFooter>
</Modal>

      <Footer />
    </Container>
  );
};

export default Medication;