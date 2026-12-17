import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import PasswordField from '../components/auth/PasswordField.jsx';
import TextField from '../components/auth/TextField.jsx';
import Alert from '../components/ui/Alert.jsx';
import Button from '../components/ui/Button.jsx';
import { LoginIcon, MailIcon } from '../components/ui/icons.jsx';
import useAuth from '../hooks/useAuth.js';
import { validateEmail } from '../utils/validation.js';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Shown after a successful password reset.
  const notice = location.state?.notice;

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = {
      email: validateEmail(email),
      password: password ? null : 'Enter your password',
    };
    setFieldErrors(errors);
    setFormError(null);
    if (errors.email || errors.password) return;

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password, remember });
      navigate(location.state?.from?.pathname ?? '/', { replace: true });
    } catch (error) {
      setFormError(error.message);
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to your Ruby's Sari-Sari Store account">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {notice && !formError && <Alert type="success">{notice}</Alert>}
        {formError && <Alert>{formError}</Alert>}

        <TextField
          label="Email"
          icon={MailIcon}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldErrors.email}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
        />

        <div className="flex items-center justify-between gap-3 text-sm">
          <label className="flex cursor-pointer items-center gap-2 text-gray-800 select-none">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              className="size-5 rounded border-sand accent-ruby-700"
            />
            Remember me
          </label>
          <Link
            to="/forgot-password"
            className="font-medium text-ruby-700 underline underline-offset-2 hover:text-ruby-900"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" loading={submitting} className="mt-2">
          {!submitting && <LoginIcon />}
          {submitting ? 'Logging in…' : 'Log in'}
        </Button>
      </form>
    </AuthLayout>
  );
}
