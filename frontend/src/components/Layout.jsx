import { NavLink, Outlet } from 'react-router-dom';
import logo from '../assets/ruby_logo.png';
import useAuth from '../hooks/useAuth.js';
import { LogoutIcon } from './ui/icons.jsx';

const NAV_ITEMS = [{ to: '/', label: 'Dashboard' }];

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-dvh flex-col bg-gray-50 text-gray-900 md:flex-row">
      <aside className="flex shrink-0 flex-col border-b border-gray-200 bg-white p-4 md:w-60 md:border-r md:border-b-0">
        <div className="mb-4 flex items-center gap-3">
          <img src={logo} alt="" className="size-10 rounded-full ring-2 ring-gold-400" />
          <p className="font-display text-lg leading-tight text-ruby-800">Ruby's Sari-Sari Store</p>
        </div>
        <nav aria-label="Main" className="flex-1">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end
                  className={({ isActive }) =>
                    `block rounded-lg px-3 py-2 text-sm ${
                      isActive ? 'bg-ruby-50 font-medium text-ruby-700' : 'hover:bg-gray-100'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-4 border-t border-gray-200 pt-4 text-sm">
          <p className="truncate text-gray-600" title={user?.email}>
            {user?.email}
          </p>
          <button
            type="button"
            onClick={logout}
            className="mt-2 flex items-center gap-2 rounded-lg px-2 py-1.5 font-medium text-ruby-700 hover:bg-ruby-50"
          >
            <LogoutIcon className="size-4" />
            Log out
          </button>
        </div>
      </aside>
      <main className="flex-1 p-6 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}
