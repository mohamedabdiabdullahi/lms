import { Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Programs from "./pages/Programs";
import ProgramDetail from "./pages/ProgramDetail";
import Courses from "./pages/Courses";
import CourseDetail from "./pages/CourseDetail";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Login from "./pages/Login";
import Register from "./pages/Register";
import NotFound from "./pages/NotFound";

import RequireAuth from "./components/dashboard/RequireAuth";
import DashboardLayout from "./components/dashboard/DashboardLayout";
import DashboardHome from "./pages/dashboard/DashboardHome";
import AdminOverview from "./pages/dashboard/admin/Overview";
import AdminPrograms from "./pages/dashboard/admin/Programs";
import AdminCourses from "./pages/dashboard/admin/Courses";
import AdminCohorts from "./pages/dashboard/admin/Cohorts";
import AdminCohortDetail from "./pages/dashboard/admin/CohortDetail";
import AdminEnrollments from "./pages/dashboard/admin/Enrollments";
import AdminUsers from "./pages/dashboard/admin/Users";
import AdminProgramGraduation from "./pages/dashboard/admin/ProgramGraduation";
import AdminAnnouncements from "./pages/dashboard/admin/Announcements";
import InstructorMyCourses from "./pages/dashboard/instructor/MyCourses";
import InstructorCourseContent from "./pages/dashboard/instructor/CourseContent";
import InstructorGradeSubmissions from "./pages/dashboard/instructor/GradeSubmissions";
import InstructorAnnouncements from "./pages/dashboard/instructor/Announcements";
import StudentMyLearning from "./pages/dashboard/student/MyLearning";
import StudentCourseLearn from "./pages/dashboard/student/CourseLearn";
import StudentMyCertificates from "./pages/dashboard/student/MyCertificates";

const ADMIN_ROLES = ["SUPER_ADMIN", "ADMIN"];

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/programs" element={<Programs />} />
        <Route path="/programs/:slug" element={<ProgramDetail />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/courses/:slug" element={<CourseDetail />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route element={<DashboardLayout />}>
          <Route path="/dashboard" element={<DashboardHome />} />

          <Route element={<RequireAuth roles={ADMIN_ROLES} />}>
            <Route path="/dashboard/admin/overview" element={<AdminOverview />} />
            <Route path="/dashboard/admin/programs" element={<AdminPrograms />} />
            <Route path="/dashboard/admin/courses" element={<AdminCourses />} />
            <Route path="/dashboard/admin/cohorts" element={<AdminCohorts />} />
            <Route path="/dashboard/admin/cohorts/:id" element={<AdminCohortDetail />} />
            <Route path="/dashboard/admin/enrollments" element={<AdminEnrollments />} />
            <Route path="/dashboard/admin/users" element={<AdminUsers />} />
            <Route path="/dashboard/admin/programs/:id/graduation" element={<AdminProgramGraduation />} />
            <Route path="/dashboard/admin/announcements" element={<AdminAnnouncements />} />
          </Route>

          <Route element={<RequireAuth roles={["INSTRUCTOR"]} />}>
            <Route path="/dashboard/instructor/courses" element={<InstructorMyCourses />} />
            <Route path="/dashboard/instructor/courses/:id/content" element={<InstructorCourseContent />} />
            <Route path="/dashboard/instructor/assignments/:id/submissions" element={<InstructorGradeSubmissions />} />
            <Route path="/dashboard/instructor/announcements" element={<InstructorAnnouncements />} />
          </Route>

          <Route element={<RequireAuth roles={["PARTICIPANT"]} />}>
            <Route path="/dashboard/student/learning" element={<StudentMyLearning />} />
            <Route path="/dashboard/student/courses/:slug" element={<StudentCourseLearn />} />
            <Route path="/dashboard/student/certificates" element={<StudentMyCertificates />} />
          </Route>
        </Route>
      </Route>

      <Route element={<Layout />}>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
