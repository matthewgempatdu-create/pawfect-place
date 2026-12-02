import { Navigate } from "react-router-dom";
import { getSession, getHomePath } from "../services/sessionService";

export default function GuestRoute({ children }) {
  const session = getSession();

  if (session) {
    return <Navigate to={getHomePath(session.user.role)} replace />;
  }

  return children;
}