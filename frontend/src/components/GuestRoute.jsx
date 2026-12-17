import { Navigate, Outlet } from 'react-router-dom';
import useAuth from '../hooks/useAuth.js';
import FullPageSpinner from './FullPageSpinner.jsx';

// For pages like /login: a logged-in admin is sent to the dashboard instead.
export default function GuestRoute() {
  const { status } = useAuth();

  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'authenticated') return <Navigate to="/" replace />;
  return <Outlet />;
}
