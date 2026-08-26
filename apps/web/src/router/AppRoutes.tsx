import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/layouts/AppShell";
import { RequireAnonymous, RequireAuth } from "./guards";
import { LoginPage } from "@/pages/LoginPage";
import { SignupPage } from "@/pages/SignupPage";
import { EquipmentListPage } from "@/pages/EquipmentListPage";
import { EquipmentDetailPage } from "@/pages/EquipmentDetailPage";
import { NotFoundPage } from "@/pages/NotFoundPage";

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<RequireAnonymous />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          {/* Equipment is the only section, so it is also the home page. */}
          <Route index element={<Navigate to="/equipment" replace />} />
          <Route path="equipment" element={<EquipmentListPage />} />
          <Route path="equipment/:id" element={<EquipmentDetailPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
