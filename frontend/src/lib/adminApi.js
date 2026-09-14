const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

async function request(path, { method = "GET", body, token } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || "Something went wrong. Please try again.");
  }

  return data;
}

const qs = (params = {}) => {
  const cleaned = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")
  );
  const s = new URLSearchParams(cleaned).toString();
  return s ? `?${s}` : "";
};

export const adminApi = {
  // Roles
  listRoles: (token) => request("/admin/roles", { token }),

  // Users
  listUsers: (token, params) => request(`/admin/users${qs(params)}`, { token }),
  getUser: (token, id) => request(`/admin/users/${id}`, { token }),
  createUser: (token, body) => request("/admin/users", { method: "POST", body, token }),
  updateUser: (token, id, body) => request(`/admin/users/${id}`, { method: "PATCH", body, token }),

  // Programs
  listPrograms: (token, params) => request(`/admin/programs${qs(params)}`, { token }),
  getProgram: (token, id) => request(`/admin/programs/${id}`, { token }),
  createProgram: (token, body) => request("/admin/programs", { method: "POST", body, token }),
  updateProgram: (token, id, body) => request(`/admin/programs/${id}`, { method: "PATCH", body, token }),

  // Courses
  listCourses: (token, params) => request(`/admin/courses${qs(params)}`, { token }),
  getCourse: (token, id) => request(`/admin/courses/${id}`, { token }),
  createCourse: (token, body) => request("/admin/courses", { method: "POST", body, token }),
  updateCourse: (token, id, body) => request(`/admin/courses/${id}`, { method: "PATCH", body, token }),

  // Cohorts
  listCohorts: (token, params) => request(`/admin/cohorts${qs(params)}`, { token }),
  getCohort: (token, id) => request(`/admin/cohorts/${id}`, { token }),
  createCohort: (token, body) => request("/admin/cohorts", { method: "POST", body, token }),
  updateCohort: (token, id, body) => request(`/admin/cohorts/${id}`, { method: "PATCH", body, token }),
  addCourseToCohort: (token, id, body) => request(`/admin/cohorts/${id}/courses`, { method: "POST", body, token }),
  updateCohortCourse: (token, id, courseId, body) =>
    request(`/admin/cohorts/${id}/courses/${courseId}`, { method: "PATCH", body, token }),
  addMemberToCohort: (token, id, body) => request(`/admin/cohorts/${id}/members`, { method: "POST", body, token }),
  updateCohortMember: (token, id, userId, body) =>
    request(`/admin/cohorts/${id}/members/${userId}`, { method: "PATCH", body, token }),

  // Enrollments (admin)
  listEnrollments: (token, params) => request(`/admin/enrollments${qs(params)}`, { token }),
  createEnrollment: (token, body) => request("/admin/enrollments", { method: "POST", body, token }),
  updateEnrollment: (token, id, body) => request(`/admin/enrollments/${id}`, { method: "PATCH", body, token }),

  // Instructor self-service
  myCourses: (token) => request("/courses/mine", { token }),

  // Student self-service
  myEnrollments: (token) => request("/enrollments/me", { token }),
  enroll: (token, body) => request("/enrollments", { method: "POST", body, token }),
  withdraw: (token, id) => request(`/enrollments/${id}`, { method: "PATCH", body: { status: "withdrawn" }, token }),

  // Course content authoring (admin or owning instructor)
  listCourseContent: (token, courseId) => request(`/courses/${courseId}/units`, { token }),
  createUnit: (token, courseId, body) => request(`/courses/${courseId}/units`, { method: "POST", body, token }),
  updateUnit: (token, id, body) => request(`/units/${id}`, { method: "PATCH", body, token }),
  deleteUnit: (token, id) => request(`/units/${id}`, { method: "DELETE", token }),

  createTopic: (token, unitId, body) => request(`/units/${unitId}/topics`, { method: "POST", body, token }),
  updateTopic: (token, id, body) => request(`/topics/${id}`, { method: "PATCH", body, token }),
  deleteTopic: (token, id) => request(`/topics/${id}`, { method: "DELETE", token }),

  createContent: (token, topicId, body) => request(`/topics/${topicId}/contents`, { method: "POST", body, token }),
  updateContent: (token, id, body) => request(`/contents/${id}`, { method: "PATCH", body, token }),
  deleteContent: (token, id) => request(`/contents/${id}`, { method: "DELETE", token }),

  createAssignment: (token, topicId, body) => request(`/topics/${topicId}/assignments`, { method: "POST", body, token }),
  updateAssignment: (token, id, body) => request(`/assignments/${id}`, { method: "PATCH", body, token }),
  deleteAssignment: (token, id) => request(`/assignments/${id}`, { method: "DELETE", token }),

  listSubmissions: (token, assignmentId) => request(`/assignments/${assignmentId}/submissions`, { token }),
  gradeSubmission: (token, id, body) => request(`/submissions/${id}`, { method: "PATCH", body, token }),

  // Quizzes — authoring
  createQuiz: (token, topicId, body) => request(`/topics/${topicId}/quizzes`, { method: "POST", body, token }),
  updateQuiz: (token, id, body) => request(`/quizzes/${id}`, { method: "PATCH", body, token }),
  deleteQuiz: (token, id) => request(`/quizzes/${id}`, { method: "DELETE", token }),
  createQuestion: (token, quizId, body) => request(`/quizzes/${quizId}/questions`, { method: "POST", body, token }),
  updateQuestion: (token, id, body) => request(`/questions/${id}`, { method: "PATCH", body, token }),
  deleteQuestion: (token, id) => request(`/questions/${id}`, { method: "DELETE", token }),

  // Course content — learner view
  learn: (token, slug) => request(`/courses/${slug}/learn`, { token }),
  updateTopicProgress: (token, topicId, completed) =>
    request(`/topics/${topicId}/progress`, { method: "POST", body: { completed }, token }),
  submitAssignment: (token, assignmentId, body) =>
    request(`/assignments/${assignmentId}/submissions`, { method: "POST", body, token }),

  // Quizzes — taking them
  submitQuizAttempt: (token, quizId, answers) =>
    request(`/quizzes/${quizId}/attempts`, { method: "POST", body: { answers }, token }),

  // Graduation & certificates — self-service
  myProgramGraduation: (token, slug) => request(`/programs/${slug}/graduation`, { token }),
  myCertificates: (token) => request("/certificates/me", { token }),

  // Graduation — admin
  listProgramGraduation: (token, programId) => request(`/admin/programs/${programId}/graduation`, { token }),
  approveGraduation: (token, userId, programId) =>
    request(`/admin/graduation/${userId}/${programId}/approve`, { method: "POST", token }),

  // Announcements
  createAnnouncement: (token, body) => request("/announcements", { method: "POST", body, token }),
  updateAnnouncement: (token, id, body) => request(`/announcements/${id}`, { method: "PATCH", body, token }),
  deleteAnnouncement: (token, id) => request(`/announcements/${id}`, { method: "DELETE", token }),
  myAnnouncements: (token) => request("/announcements/mine", { token }),
  announcementFeed: (token) => request("/announcements/feed", { token }),
  listAllAnnouncements: (token, params) => request(`/admin/announcements${qs(params)}`, { token }),

  // File uploads — multipart, so this bypasses the JSON `request` helper.
  uploadFile: async (token, file) => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`${API_URL}/uploads`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Upload failed. Please try again.");
    return data;
  },
};

export const fileUrl = (path) => (path?.startsWith("/") ? `${API_URL.replace(/\/api$/, "")}${path}` : path);
