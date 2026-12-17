import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import logo from '../assets/ruby_logo.png';
import useAuth from '../hooks/useAuth.js';
import RefreshBar from './ui/RefreshBar.jsx';
import {
  BoxIcon,
  CashIcon,
  ChartIcon,
  ClipboardIcon,
  HomeIcon,
  LogoutIcon,
  MenuIcon,
  XIcon,
} from './ui/icons.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: HomeIcon, end: true },
  { to: '/pos', label: 'POS', icon: CashIcon },
  { to: '/sales', label: 'Sales', icon: ChartIcon },
  { to: '/products', label: 'Products', icon: BoxIcon },
  { to: '/inventory', label: 'Inventory', icon: ClipboardIcon },
];

function NavItems({ onNavigate }) {
  return (
    <ul className="space-y-1">
      {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
        <li key={to}>
          <NavLink
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${
                isActive
                  ? 'bg-ruby-50 font-semibold text-ruby-700'
                  : 'text-gray-700 hover:bg-gray-100'
              }`
            }
          >
            <Icon className="size-5" />
            {label}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <img src={logo} alt="" className="size-10 rounded-full bg-white ring-2 ring-gold-400" />
      <p className="font-display text-lg leading-tight">Ruby's Sari-Sari Store</p>
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  const account = (
    <div className="border-t border-gray-200 pt-4 text-sm">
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
  );

  return (
    <div className="min-h-dvh bg-cream text-gray-900 md:flex">
      <RefreshBar />
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 bg-ruby-700 text-white md:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Brand />
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            className="rounded-lg p-2 hover:bg-ruby-800 focus-visible:ring-2 focus-visible:ring-gold-300 focus-visible:outline-none"
          >
            {menuOpen ? <XIcon className="size-6" /> : <MenuIcon className="size-6" />}
          </button>
        </div>
        {menuOpen && (
          <div id="mobile-nav" className="space-y-4 bg-white p-4 text-gray-900 shadow-lg">
            <nav aria-label="Main">
              <NavItems onNavigate={() => setMenuOpen(false)} />
            </nav>
            {account}
          </div>
        )}
      </header>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-6 border-r border-sand bg-white p-4 md:flex">
        <div className="text-ruby-800">
          <Brand />
        </div>
        <nav aria-label="Main" className="flex-1">
          <NavItems />
        </nav>
        {account}
      </aside>

      <main className="min-w-0 flex-1 p-4 sm:p-6 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}
