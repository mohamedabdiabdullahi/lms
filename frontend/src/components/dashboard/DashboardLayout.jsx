import { NavLink, Outlet } from "react-router-dom";
import Logo from "../Logo";
import { useAuth } from "../../context/AuthContext";

const NAV_BY_ROLE = {
  SUPER_ADMIN: [
    { to: "/dashboard/admin/overview", label: "Overview", icon: "📊" },
    { to: "/dashboard/admin/programs", label: "Programs", icon: "🎯" },
    { to: "/dashboard/admin/courses", label: "Courses", icon: "📚" },
    { to: "/dashboard/admin/cohorts", label: "Cohorts", icon: "👥" },
    { to: "/dashboard/admin/enrollments", label: "Enrollments", icon: "📝" },
    { to: "/dashboard/admin/users", label: "Users", icon: "🧑‍💼" },
    { to: "/dashboard/admin/announcements", label: "Announcements", icon: "📣" },
  ],
  ADMIN: [
    { to: "/dashboard/admin/overview", label: "Overview", icon: "📊" },
    { to: "/dashboard/admin/programs", label: "Programs", icon: "🎯" },
    { to: "/dashboard/admin/courses", label: "Courses", icon: "📚" },
    { to: "/dashboard/admin/cohorts", label: "Cohorts", icon: "👥" },
    { to: "/dashboard/admin/enrollments", label: "Enrollments", icon: "📝" },
    { to: "/dashboard/admin/users", label: "Users", icon: "🧑‍💼" },
    { to: "/dashboard/admin/announcements", label: "Announcements", icon: "📣" },
  ],
  INSTRUCTOR: [
    { to: "/dashboard/instructor/courses", label: "My Courses", icon: "📚" },
    { to: "/dashboard/instructor/announcements", label: "Announcements", icon: "📣" },
  ],
  PARTICIPANT: [
    { to: "/dashboard/student/learning", label: "My Learning", icon: "🎓" },
    { to: "/dashboard/student/certificates", label: "Certificates", icon: "🏆" },
  ],
};

const ROLE_LABEL = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  INSTRUCTOR: "Instructor",
  PARTICIPANT: "Student",
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const links = NAV_BY_ROLE[user?.role] || [];

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 flex-col border-r border-slate-200 bg-white p-5 md:flex">
        <Logo />
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-50"
                }`
              }
            >
              <span>{l.icon}</span>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-200 pt-4">
          <p className="text-sm font-semibold text-slate-800">
            {user?.first_name} {user?.last_name}
          </p>
          <p className="text-xs text-slate-400">{ROLE_LABEL[user?.role] || user?.role}</p>
          <button
            onClick={logout}
            className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-slate-400"
          >
            Log out
          </button>
        </div>
      </aside>

      <div className="flex-1">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5 md:hidden">
          <Logo />
          <button onClick={logout} className="text-xs font-semibold text-slate-600">
            Log out
          </button>
        </header>
        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 md:hidden">
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  isActive ? "bg-brand-50 text-brand-700" : "text-slate-500"
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <main className="p-5 sm:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
