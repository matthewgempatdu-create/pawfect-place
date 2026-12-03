import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/loginPage";
import Home from "./pages/homePage";
import AdoptionGuide from "./pages/adoptionGuidePage";
import {
  Animals,
  AnimalDetail,
  AnimalApply,
  MyApplications,
} from "./pages/adopterPage";
import {
  AdminAnimals,
  AdminAnimalForm,
  AdminApplications,
  AdminApplicationDetail,
} from "./pages/adminPage";
import {
  AdminMedicalRecords,
  AdminMedicalRecordForm,
} from "./pages/medicalPage";
import { AdminReports } from "./pages/adminReportPage";
import { AdminDashboard } from "./pages/adminDashboardPage";
import { AdopterDashboard } from "./pages/adopterDashboardPage";
import { AdopterProfile } from "./pages/profilePage";
import Favorites from "./pages/favoritesPage";
import MessagesPage from "./pages/messagePage";
import ComingSoon from "./pages/upcomingPage";
import PublicLayout from "./layouts/publicLayout";
import AdminLayout from "./layouts/adminLayout";
import ProtectedRoute from "./components/protectedRouteComponent";
import GuestRoute from "./components/guestRouteComponent";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/animals" element={<Animals />} />
          <Route path="/animals/:id" element={<AnimalDetail />} />
          <Route path="/adoption-guide" element={<AdoptionGuide />} />

          <Route element={<ProtectedRoute allowedRoles={["adopter"]} />}>
            <Route path="/dashboard" element={<AdopterDashboard />} />
            <Route path="/profile" element={<AdopterProfile />} />
            <Route path="/animals/:id/apply" element={<AnimalApply />} />
            <Route path="/my-applications" element={<MyApplications />} />
            <Route path="/favorites" element={<Favorites />} />
            <Route path="/messages" element={<MessagesPage />} />
          </Route>
        </Route>

        <Route
          path="/login"
          element={
            <GuestRoute>
              <Login />
            </GuestRoute>
          }
        />

        <Route element={<ProtectedRoute allowedRoles={["admin", "staff"]} />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/animals" element={<AdminAnimals />} />
            <Route
              path="/admin/animals/new"
              element={<AdminAnimalForm key="new" />}
            />
            <Route
              path="/admin/animals/:id/edit"
              element={<AdminAnimalForm key="edit" />}
            />
            <Route path="/admin/applications" element={<AdminApplications />} />
            <Route
              path="/admin/applications/:id"
              element={<AdminApplicationDetail />}
            />
            <Route path="/admin/messages" element={<MessagesPage />} />
            <Route
              path="/admin/medical-records"
              element={<AdminMedicalRecords />}
            />
            <Route
              path="/admin/medical-records/new"
              element={<AdminMedicalRecordForm key="new" />}
            />
            <Route
              path="/admin/medical-records/:id/edit"
              element={<AdminMedicalRecordForm key="edit" />}
            />
            <Route path="/admin/reports" element={<AdminReports />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;