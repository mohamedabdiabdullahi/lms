import { Navigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const HOME_BY_ROLE = {
  SUPER_ADMIN: "/dashboard/admin/overview",
  ADMIN: "/dashboard/admin/overview",
  INSTRUCTOR: "/dashboard/instructor/courses",
  PARTICIPANT: "/dashboard/student/learning",
};

export default function DashboardHome() {
  const { user } = useAuth();
  return <Navigate to={HOME_BY_ROLE[user?.role] || "/"} replace />;
}
