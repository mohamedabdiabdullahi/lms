import { Link } from "react-router-dom";

export default function Logo({ className = "" }) {
  return (
    <Link to="/" className={`flex items-center gap-2 font-display font-extrabold text-xl text-slate-900 ${className}`}>
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-white text-sm">
        EC
      </span>
      EduCore
    </Link>
  );
}
