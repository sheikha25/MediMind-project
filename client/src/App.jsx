import "./App.css";
import { useEffect } from "react";
import Login from "./components/Login";
import PatientRegister from "./components/PatientRegister";
import CaregiverRegister from "./components/CaregiverRegister";
import Home from "./components/Home";
import Medication from "./components/Medication";
import Addmedication from "./components/Addmedication";
import Reports from "./components/Reports";
import Analytics from "./components/Analytics";
import Forgotpass from "./components/Forgotpass";
import ResetPassword from "./components/ResetPassword";
import Caregiver from "./components/Caregiver";
import CaregiverProfileSettings from "./components/CaregiverProfileSettings";
import CaregiverHome from "./components/CaregiverHome";
import CaregiverReports from "./components/CaregiverReports";
import CaregiverSettings from "./components/CaregiverSettings";
import AnalyticsCaregiver from "./components/AnalyticsCaregiver";
import AdminHome from "./components/AdminHome";
import AdminSettings from "./components/AdminSettings";
import Splashscreen from "./components/Splashscreen";
import ProfileSettings from "./components/ProfileSettings";
import NotificationSettings from "./components/NotificationSettings";
import LanguageSettings from "./components/LanguageSettings";
import ThemeSettings from "./components/ThemeSettings";
import SecuritySettings from "./components/SecuritySettings";
import AboutSettings from "./components/AboutSettings";
import FeedbackSettings from "./components/FeedbackSettings";
import AchievementPreferences from "./components/AchievementPreferences";
import AchievementJourney from "./components/AchievementJourney";
import EditMedication from "./components/EditMedication";
import CaregiverLinkPatient from "./components/CaregiverLinkPatient";
import LinkPatient from "./components/LinkPatient";
import PatientCaregiver from "./components/PatientCaregiver";
import DailyRoutineSetup from "./components/DailyRoutineSetup";
import DailyRoutineSettings from "./components/DailyRoutineSettings";
import Settings from "./components/Settings";
import CaregiverNotificationSettings from "./components/CaregiverNotificationSettings";
import { Navigate } from "react-router-dom";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Container } from "reactstrap";
import FloatingChatbot from "./components/FloatingChatbot";
import { useLocation } from "react-router-dom";
import AchievementWatcher from "./components/AchievementWatcher";
import { useSelector } from "react-redux";


const PatientFloatingChatbot = () => {
  const { pathname } = useLocation();

  const user = useSelector(
    (state) => state.user.user
  );

  const allowedPages = [
    // Patient pages
    "/home",
    "/medications",
    "/reports",
    "/analytics",
    "/achievements",
    "/settings",
    "/caregiver",

    // Caregiver pages
    "/caregiver-home",
    "/caregiver-reports",
    "/caregiver-analytics",
    "/caregiver-settings",
    "/caregiver-link-patient",
  ];

  const isAllowedUser =
    Boolean(user?._id) &&
    ["patient", "caregiver"].includes(user?.role);

  const shouldShow =
    isAllowedUser &&
    allowedPages.some(
      (path) =>
        pathname === path ||
        pathname.startsWith(`${path}/`)
    );

  return shouldShow ? (
    <FloatingChatbot key={String(user._id)} />
  ) : null;
};


function App() {
  useEffect(() => {
    const savedTheme = localStorage.getItem("medimind-theme") || "light";

    if (savedTheme === "dark") {
      document.body.classList.add("dark-theme");
    } else {
      document.body.classList.remove("dark-theme");
    }
  }, []);

  return (
    <Container fluid>
      <BrowserRouter>
      <AchievementWatcher />
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/Splashscreen" element={<Splashscreen />}/>
          <Route path="/forgot-password" element={<Forgotpass />}/>
          <Route path="/reset-password" element={<ResetPassword />}/>
          <Route path="/register/patient" element={<PatientRegister />}/>
          <Route path="/register/caregiver" element={<CaregiverRegister />}/>
          <Route path="/home" element={<Home />} />
          <Route path="/daily-routine-setup" element={<DailyRoutineSetup />}/>
          <Route path="/medications" element={<Medication />}/>
          <Route path="/medications/add" element={<Addmedication />}/>
          <Route path="/reports" element={<Reports />} />
          <Route path="/analytics" element={<Analytics />}/>
          <Route
  path="/achievements"
  element={<AchievementJourney />}
/>
          <Route path="/caregiver" element={<PatientCaregiver />}/>
          
          <Route path="/caregiver-home" element={<CaregiverHome />}/>
          <Route path="/caregiver-reports" element={<CaregiverReports />}/>
          <Route path="/caregiver-analytics" element={<AnalyticsCaregiver />}/>
          
          
{/* Caregiver Settings Layout */}
<Route
  path="/caregiver-settings"
  element={<CaregiverSettings />}
>
  <Route
    index
    element={<CaregiverProfileSettings />}
  />

  <Route
    path="notifications"
    element={<CaregiverNotificationSettings />}
  />

  <Route
    path="language"
    element={<LanguageSettings />}
  />

  <Route
    path="theme"
    element={<ThemeSettings />}
  />

  <Route
    path="security"
    element={<SecuritySettings />}
  />

  <Route
    path="about"
    element={<AboutSettings />}
  />

  <Route
    path="feedback"
    element={<FeedbackSettings />}
  />
</Route>

{/* Redirecting the old notification URL */}
<Route
  path="/caregiver-notifications"
  element={
    <Navigate
      to="/caregiver-settings/notifications"
      replace
    />
  }
/>


{/* Caregiver Settings Old URL Redirects */}
<Route
  path="/caregiver-language"
  element={<Navigate to="/caregiver-settings/language" replace />}
/>

<Route
  path="/caregiver-theme"
  element={<Navigate to="/caregiver-settings/theme" replace />}
/>

<Route
  path="/caregiver-security"
  element={<Navigate to="/caregiver-settings/security" replace />}
/>

<Route
  path="/caregiver-about"
  element={<Navigate to="/caregiver-settings/about" replace />}
/>

<Route
  path="/caregiver-feedback"
  element={<Navigate to="/caregiver-settings/feedback" replace />}

/>
          <Route path="/admin-home" element={<AdminHome />}/>
          <Route path="/admin-settings" element={<AdminSettings />}/>  
  <Route path="/settings" element={<Settings />}>
  <Route index element={<Navigate to="profile" replace />}/>
  <Route path="profile" element={<ProfileSettings />} />
  <Route path="notification" element={<NotificationSettings />} />
  <Route path="daily-routine" element={<DailyRoutineSettings />} />
  <Route path="language" element={<LanguageSettings />} />
  <Route path="theme" element={<ThemeSettings />} />
  <Route path="achievement-preferences" element={<AchievementPreferences />}/>
  <Route path="security" element={<SecuritySettings />} />
  <Route path="about" element={<AboutSettings />} />
  <Route path="feedback" element={<FeedbackSettings />} />
</Route>

          <Route path="/medications/edit/:id" element={<EditMedication />}/>
          <Route path="/caregiver/link-patient" element={<CaregiverLinkPatient />}/>
          <Route path="/caregiver-link-patient" element={<LinkPatient />}/>
          <Route path="/caregiver" element={<PatientCaregiver />}/>
          </Routes>

          <PatientFloatingChatbot />
      </BrowserRouter>
    </Container>
  );
}

export default App;