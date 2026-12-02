import { Navigate, Outlet } from "react-router-dom";
import { getSession, getHomePath } from "../services/sessionService";

export default function ProtectedRoute({ allowedRoles }) {
  const session = getSession();

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(session.user.role)) {
    return <Navigate to={getHomePath(session.user.role)} replace />;
  }

  return <Outlet />;
}