// Provisional placeholder content — shown only as a fallback until real
// programs/courses are published from the admin dashboard.

export const samplePrograms = [
  {
    id: "sample-1",
    slug: "web-development",
    name: "Web Development",
    description: "Go from fundamentals to full-stack apps with hands-on projects.",
    courseCount: 8,
  },
  {
    id: "sample-2",
    slug: "data-analytics",
    name: "Data Analytics",
    description: "Learn to collect, clean, and visualize data for real decisions.",
    courseCount: 6,
  },
  {
    id: "sample-3",
    slug: "digital-marketing",
    name: "Digital Marketing",
    description: "Master SEO, content, and paid campaigns that drive growth.",
    courseCount: 5,
  },
];

export const sampleCourses = [
  {
    id: "sample-c1",
    slug: "intro-to-react",
    title: "Intro to React",
    description: "Build interactive interfaces with components, state, and hooks.",
    estimated_hours: 12,
    program: { name: "Web Development" },
  },
  {
    id: "sample-c2",
    slug: "sql-for-analysts",
    title: "SQL for Analysts",
    description: "Query, join, and shape data confidently in SQL.",
    estimated_hours: 9,
    program: { name: "Data Analytics" },
  },
  {
    id: "sample-c3",
    slug: "seo-fundamentals",
    title: "SEO Fundamentals",
    description: "Understand how search engines rank and reward content.",
    estimated_hours: 6,
    program: { name: "Digital Marketing" },
  },
];
