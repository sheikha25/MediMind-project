import { useEffect, useState } from "react";
import {Button,Card,CardBody,Col,Container,FormGroup,Label,Row,} from "reactstrap";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import { yupResolver } from "@hookform/resolvers/yup";
import { FaEye, FaEyeSlash, FaPlus, FaTimes } from "react-icons/fa";

import medimindlogo from "../assets/medimind-symbol.png";
import { RegisterValidation } from "../validations/RegisterValidation";
import {addUser,clearUserMessage,} from "../features/UserSlice";
import Footer from "./Footer";


// Same simple English/Arabic approach used across MediMind: no i18n library.
const translations = {
  en: {
    goBack: "Go Back", registration: "Patient Registration",
    subtitle: "Begin your journey to better medication adherence.",
    fullName: "Full Name", enterName: "Enter Full Name",
    email: "Email", enterEmail: "Enter Email",
    phone: "Phone Number", enterPhone: "Enter Phone Number",
    medicalCondition: "Medical Condition", selectCondition: "Select Condition",
    diabetes: "Diabetes", hypertension: "Hypertension", asthma: "Asthma",
    heartDisease: "Heart Disease", other: "Other", enterCondition: "Enter Medical Condition",
    addCondition: "Add Condition", addedConditions: "Added Conditions",
    selectOrEnter: "Please select or enter a condition",
    duplicate: "Condition already added",
    atLeastOne: "Please select or add at least one medical condition",
    remove: "Remove", password: "Password", enterPassword: "Enter Password",
    confirmPassword: "Confirm Password", showPassword: "Show password",
    hidePassword: "Hide password", showConfirm: "Show confirm password",
    hideConfirm: "Hide confirm password", create: "Create Account",
    already: "Already have an account?", login: "Login",
  },
  ar: {
    goBack: "رجوع", registration: "تسجيل المريض",
    subtitle: "ابدأ رحلتك نحو الالتزام الأفضل بمواعيد أدويتك.",
    fullName: "الاسم الكامل", enterName: "أدخل الاسم الكامل",
    email: "البريد الإلكتروني", enterEmail: "أدخل البريد الإلكتروني",
    phone: "رقم الهاتف", enterPhone: "أدخل رقم الهاتف",
    medicalCondition: "الحالة الصحية", selectCondition: "اختر الحالة الصحية",
    diabetes: "السكري", hypertension: "ارتفاع ضغط الدم", asthma: "الربو",
    heartDisease: "أمراض القلب", other: "أخرى", enterCondition: "أدخل الحالة الصحية",
    addCondition: "إضافة الحالة", addedConditions: "الحالات المضافة",
    selectOrEnter: "يرجى اختيار حالة صحية أو إدخالها",
    duplicate: "تمت إضافة هذه الحالة مسبقًا",
    atLeastOne: "يرجى اختيار أو إضافة حالة صحية واحدة على الأقل",
    remove: "إزالة", password: "كلمة المرور", enterPassword: "أدخل كلمة المرور",
    confirmPassword: "تأكيد كلمة المرور", showPassword: "إظهار كلمة المرور",
    hidePassword: "إخفاء كلمة المرور", showConfirm: "إظهار تأكيد كلمة المرور",
    hideConfirm: "إخفاء تأكيد كلمة المرور", create: "إنشاء حساب",
    already: "لديك حساب بالفعل؟", login: "تسجيل الدخول",
  },
};

const conditionLabels = {
  Diabetes: "diabetes", Hypertension: "hypertension", Asthma: "asthma",
  "Heart Disease": "heartDisease", Other: "other",
};

const PatientRegister = () => {
  const [language, setLanguage] = useState(() =>
    localStorage.getItem("language") === "ar" ? "ar" : "en"
  );
  const isArabic = language === "ar";
  const t = (key) => translations[language][key] || key;

  // Sync with other parts of the app if the selected language changes elsewhere.
  useEffect(() => {
    const syncLanguage = () => {
      setLanguage(localStorage.getItem("language") === "ar" ? "ar" : "en");
    };
    window.addEventListener("storage", syncLanguage);
    window.addEventListener("languageChanged", syncLanguage);
    return () => {
      window.removeEventListener("storage", syncLanguage);
      window.removeEventListener("languageChanged", syncLanguage);
    };
  }, []);

  const displayCondition = (condition) =>
    conditionLabels[condition] ? t(conditionLabels[condition]) : condition;

  // Display commonly used yup validation messages in Arabic without changing the schema.
  const displayError = (error) => {
    const raw = error?.message;
    if (!raw || !isArabic) return raw;
    const translated = {
      "Full Name is required": "الاسم الكامل مطلوب",
      "Name is required": "الاسم مطلوب",
      "Email is required": "البريد الإلكتروني مطلوب",
      "Invalid email": "البريد الإلكتروني غير صالح",
      "Please enter a valid email": "يرجى إدخال بريد إلكتروني صحيح",
      "Phone Number is required": "رقم الهاتف مطلوب",
      "Password is required": "كلمة المرور مطلوبة",
      "Confirm Password is required": "تأكيد كلمة المرور مطلوب",
      "Passwords must match": "كلمتا المرور غير متطابقتين",
    };
    if (translated[raw]) return translated[raw];
    if (/required/i.test(raw)) return "هذا الحقل مطلوب";
    if (/must match|passwords.*match/i.test(raw)) return "كلمتا المرور غير متطابقتين";
    if (/valid email|invalid email/i.test(raw)) return "البريد الإلكتروني غير صالح";
    return raw; // Unrecognized custom validation stays as written in RegisterValidation.
  };

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const message = useSelector((state) => state.user.message);
  const isSuccess = useSelector((state) => state.user.isSuccess);

  const [selectedCondition, setSelectedCondition] = useState("");
  const [otherCondition, setOtherCondition] = useState("");
  const [conditions, setConditions] = useState([]);
  const [conditionMsg, setConditionMsg] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
  register,
  handleSubmit,
  reset,
  formState: { errors },
} = useForm({
  resolver: yupResolver(RegisterValidation),
  defaultValues: {
    name: "",
    email: "",
    phoneNumber: "",
    password: "",
    confirmPassword: "",
  },
});

  const addCondition = () => {
    const conditionToAdd =
      selectedCondition === "Other"
        ? otherCondition.trim()
        : selectedCondition;

    if (!conditionToAdd) {
      setConditionMsg("selectOrEnter");
      return;
    }

    const conditionAlreadyExists = conditions.some(
      (condition) =>
        condition.toLowerCase() === conditionToAdd.toLowerCase()
    );

    if (conditionAlreadyExists) {
      setConditionMsg("duplicate");
      return;
    }

    setConditions((previousConditions) => [
      ...previousConditions,
      conditionToAdd,
    ]);

    setSelectedCondition("");
    setOtherCondition("");
    setConditionMsg("");
  };

  const removeCondition = (conditionToRemove) => {
    setConditions((previousConditions) =>
      previousConditions.filter(
        (condition) => condition !== conditionToRemove
      )
    );

    setConditionMsg("");
  };

  const onSubmit = (data) => {
    const finalConditions = [...conditions];

    const conditionToAdd =
      selectedCondition === "Other"
        ? otherCondition.trim()
        : selectedCondition;

    const conditionAlreadyExists = conditionToAdd
      ? finalConditions.some(
          (condition) =>
            condition.toLowerCase() === conditionToAdd.toLowerCase()
        )
      : false;

    if (conditionToAdd && !conditionAlreadyExists) {
      finalConditions.push(conditionToAdd);
    }

    if (finalConditions.length === 0) {
      setConditionMsg("atLeastOne");
      return;
    }

    const userData = {
      name: data.name,
      email: data.email,
      phoneNumber: data.phoneNumber,
      password: data.password,
      role: "patient",
      medicalCondition: finalConditions,
    };

    dispatch(addUser(userData));
  };


  useEffect(() => {
  dispatch(clearUserMessage());

  reset({
    name: "",
    email: "",
    phoneNumber: "",
    password: "",
    confirmPassword: "",
  });

  setSelectedCondition("");
  setOtherCondition("");
  setConditions([]);
  setConditionMsg("");
  setShowPassword(false);
  setShowConfirmPassword(false);
}, [dispatch, reset]);

  useEffect(() => {
    if (isSuccess && message?.includes("Successful")) {
      navigate("/");
    }
  }, [isSuccess, message, navigate]);

  const passwordIconButtonStyle = {
    position: "absolute",
    top: "50%",
    [isArabic ? "left" : "right"]: "14px",
    transform: "translateY(-50%)",
    border: "none",
    background: "transparent",
    cursor: "pointer",
    padding: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  };

  return (
    <Container fluid dir={isArabic ? "rtl" : "ltr"} lang={language}>
      <Row className="login-row">
        <Col className="login-col">
          <Card>
            <CardBody>
              <div className="d-flex justify-content-between align-items-center" style={{ marginBottom: "15px" }}>
              <Button
                color="light"
                type="button"
                style={{
                  border: "1px solid #d1d5db",
                  fontWeight: "500",
                }}
                onClick={() => navigate("/Splashscreen")}
              >
                {t("goBack")}
              </Button>
              </div>

              <div className="patient-register-brand">
  <img
    src={medimindlogo}
    alt="MediMind symbol"
    className="patient-register-logo"
  />
  <div className="patient-register-brand-name">
    MEDIMIND
  </div>
</div>

              <h2 className="text-center">
                {t("registration")}
              </h2>

              <p className="text-center">
                {t("subtitle")}
              </p>

             <form
  onSubmit={handleSubmit(onSubmit)}
  autoComplete="off"
>
                <FormGroup>
                  <Label>{t("fullName")}</Label>

                  <input
                    type="text"
                    placeholder={t("enterName")}
                    className="form-control"
                    {...register("name")}
                  />

                  <p style={{ color: "red" }}>
                    {displayError(errors.name)}
                  </p>
                </FormGroup>

                <FormGroup>
                  <Label>{t("email")}</Label>

                  <input
                    type="email"
                    placeholder={t("enterEmail")}
                    className="form-control"
                    autoComplete="new-email"
                    {...register("email")}
                  />

                  <p style={{ color: "red" }}>
                    {displayError(errors.email)}
                  </p>
                </FormGroup>

                <FormGroup>
                  <Label>{t("phone")}</Label>

                  <input
                    type="text"
                    placeholder={t("enterPhone")}
                    className="form-control"
                    {...register("phoneNumber")}
                  />

                  <p style={{ color: "red" }}>
                    {displayError(errors.phoneNumber)}
                  </p>
                </FormGroup>

                <FormGroup>
                  <Label>{t("medicalCondition")}</Label>

                  <select
                    className="form-control mb-2"
                    value={selectedCondition}
                    onChange={(event) => {
                      setSelectedCondition(event.target.value);
                      setOtherCondition("");
                      setConditionMsg("");
                    }}
                  >
                    <option value="">
                      {t("selectCondition")}
                    </option>

                    <option value="Diabetes">
                      {t("diabetes")}
                    </option>

                    <option value="Hypertension">
                      {t("hypertension")}
                    </option>

                    <option value="Asthma">
                      {t("asthma")}
                    </option>

                    <option value="Heart Disease">
                      {t("heartDisease")}
                    </option>

                    <option value="Other">
                      {t("other")}
                    </option>
                  </select>

                  {selectedCondition === "Other" && (
                    <input
                      type="text"
                      placeholder={t("enterCondition")}
                      className="form-control mb-2"
                      value={otherCondition}
                      onChange={(event) => {
                        setOtherCondition(event.target.value);
                        setConditionMsg("");
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          addCondition();
                        }
                      }}
                    />
                  )}

                  <Button
                    color="secondary"
                    type="button"
                    onClick={addCondition}
                    className="d-flex align-items-center"
                  >
                    <FaPlus
                      size={12}
                      style={{ marginRight: "7px" }}
                    />
                    {t("addCondition")}
                  </Button>

                  {conditionMsg && (
                    <p
                      style={{
                        color: "red",
                        marginTop: "8px",
                        marginBottom: 0,
                      }}
                    >
                      {t(conditionMsg)}
                    </p>
                  )}

                  {conditions.length > 0 && (
                    <div className="mt-3">
                      <Label>{t("addedConditions")}</Label>

                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "10px",
                          marginTop: "8px",
                        }}
                      >
                        {conditions.map((condition) => (
                          <div
                            key={condition}
                            style={{
                              backgroundColor: "#eef4ff",
                              color: "#1e3a8a",
                              border: "1px solid #c8d8ff",
                              borderRadius: "20px",
                              padding: "7px 12px",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "8px",
                              fontWeight: "500",
                            }}
                          >
                            <span>{displayCondition(condition)}</span>

                            <button
                              type="button"
                              onClick={() =>
                                removeCondition(condition)
                              }
                              aria-label={`${t("remove")} ${displayCondition(condition)}`}
                              title={`${t("remove")} ${displayCondition(condition)}`}
                              style={{
                                border: "none",
                                background: "transparent",
                                color: "#dc3545",
                                cursor: "pointer",
                                padding: 0,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <FaTimes size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </FormGroup>

                <FormGroup>
                  <Label>{t("password")}</Label>

                  <div style={{ position: "relative" }}>
                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder={t("enterPassword")}
                      className="form-control"
                      autoComplete="new-password"
                      style={isArabic ? { paddingLeft: "45px" } : { paddingRight: "45px" }}
                      {...register("password")}
                    />

                    <button className="patient-password-toggle"
                      type="button"
                      onClick={() =>
                        setShowPassword(
                          (previous) => !previous
                        )
                      }
                      aria-label={
                        showPassword
                          ? t("hidePassword")
                          : t("showPassword")
                      }
                      title={
                        showPassword
                          ? t("hidePassword")
                          : t("showPassword")
                      }
                      style={passwordIconButtonStyle}
                    >
                      {showPassword ? (
                        <FaEyeSlash size={20} />
                      ) : (
                        <FaEye size={20} />
                      )}
                    </button>
                  </div>

                  <p style={{ color: "red" }}>
                    {displayError(errors.password)}
                  </p>
                </FormGroup>

                <FormGroup>
                  <Label>{t("confirmPassword")}</Label>

                  <div style={{ position: "relative" }}>
                    <input
                      type={
                        showConfirmPassword
                          ? "text"
                          : "password"
                      }
                      placeholder={t("confirmPassword")}
                      className="form-control"
                      autoComplete="new-password"
                      style={isArabic ? { paddingLeft: "45px" } : { paddingRight: "45px" }}
                      {...register("confirmPassword")}
                    />

                    <button className="patient-password-toggle"
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword(
                          (previous) => !previous
                        )
                      }
                      aria-label={
                        showConfirmPassword
                          ? t("hideConfirm")
                          : t("showConfirm")
                      }
                      title={
                        showConfirmPassword
                          ? t("hideConfirm")
                          : t("showConfirm")
                      }
                      style={passwordIconButtonStyle}
                    >
                      {showConfirmPassword ? (
                        <FaEyeSlash size={20} />
                      ) : (
                        <FaEye size={20} />
                      )}
                    </button>
                  </div>

                  <p style={{ color: "red" }}>
                    {displayError(errors.confirmPassword)}
                  </p>
                </FormGroup>

                <FormGroup>
                  <Button
                    color="primary"
                    type="submit"
                    className="w-100"
                  >
                    {t("create")}
                  </Button>
                </FormGroup>

                {message && (
                  <FormGroup>
                    <h5
                      className="text-center"
                      style={{
                        color: message.includes("Successful")
                          ? "green"
                          : "red",
                      }}
                    >
                      {isArabic && message?.includes("Successful")
                        ? "تم إنشاء الحساب بنجاح"
                        : message}
                    </h5>
                  </FormGroup>
                )}

                <FormGroup className="text-center">
                  {t("already")}{" "}
                  <Link to="/">{t("login")}</Link>
                </FormGroup>
              </form>
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Footer />
    </Container>
  );
};

export default PatientRegister;