import { Link } from "react-router-dom";
import Logo from "./Logo";

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-6xl px-5 py-12">
        <div className="grid gap-10 md:grid-cols-4">
          <div>
            <Logo />
            <p className="mt-3 max-w-xs text-sm text-slate-500">
              A modern learning platform for structured programs, courses, and
              guided learning paths.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900">Explore</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-500">
              <li><Link to="/programs" className="hover:text-brand-700">Programs</Link></li>
              <li><Link to="/courses" className="hover:text-brand-700">Courses</Link></li>
              <li><Link to="/about" className="hover:text-brand-700">About us</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900">Account</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-500">
              <li><Link to="/login" className="hover:text-brand-700">Log in</Link></li>
              <li><Link to="/register" className="hover:text-brand-700">Create account</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-slate-900">Contact</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-500">
              <li>support@educore.app</li>
              <li><Link to="/contact" className="hover:text-brand-700">Send a message</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-slate-200 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} EduCore. All rights reserved.</p>
          <p>Provisional site — dashboard and full platform coming next.</p>
        </div>
      </div>
    </footer>
  );
}
