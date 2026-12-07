import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function Navbar() {
  const { user, logout } = useAuth();

  const navLinkClass = ({ isActive }) =>
    `relative inline-flex h-[68px] items-center px-3 text-[15px] font-medium transition-colors ${
      isActive
        ? 'text-white after:absolute after:bottom-0 after:left-2 after:right-2 after:h-[2px] after:bg-[#dafa9c]'
        : 'text-[#a3a3a3] hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0f0f0f] text-white">
      <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8">
        <Link to="/welcome" className="flex items-center gap-2.5 shrink-0">
          <img
            src="/launchpad-logo.jpg"
            alt="Launchpad logo"
            className="h-9 w-9 rounded-[9px] object-cover border border-white/15"
          />
          <span className="text-[17px] font-semibold tracking-[-0.02em] text-white">
            Launchpad
          </span>
        </Link>

        <nav aria-label="Primary navigation" className="flex items-center gap-2 sm:gap-6">
          <NavLink to="/discover" className={navLinkClass}>
            Find Internships
          </NavLink>
          <NavLink to="/board" className={navLinkClass}>
            Application Board
          </NavLink>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {user && (
            <div className="hidden text-right sm:block">
              <p className="text-[14px] font-medium text-white leading-tight">{user.name}</p>
              <p className="font-mono text-[13px] text-[#a3a3a3]">{user.email}</p>
            </div>
          )}
          <button
            type="button"
            onClick={logout}
            className="inline-flex h-10 items-center justify-center rounded-[8px] border border-white/20 bg-white/[0.06] px-4 text-[14px] font-medium text-white transition-colors hover:bg-white/[0.14] cursor-pointer"
          >
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
