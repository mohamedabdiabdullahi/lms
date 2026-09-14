# EduCore frontend

React (Vite) + React Router + Tailwind CSS. Public marketing site plus a
role-aware dashboard (admin / instructor / student). See the repo root
`README.md` for full project setup, seeded demo accounts, and the API
surface this talks to.

## Run it

```
npm install
npm run dev
```

Requires `VITE_API_URL` in `.env` (defaults to `http://localhost:5000/api`
if unset) and the backend running.

## Structure

```
src/
  pages/            Public site pages (Home, Programs, Courses, ...)
  pages/dashboard/  Dashboard pages, one folder per role (admin/instructor/student)
  components/       Shared UI (Navbar, Footer, cards, ...)
  components/dashboard/  Dashboard-only UI (layout, tables, modals, forms)
  context/          AuthContext (JWT + current user)
  lib/              API clients (api.js public, adminApi.js authenticated)
```
