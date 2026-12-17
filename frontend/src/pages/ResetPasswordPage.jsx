import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import PasswordField from '../components/auth/PasswordField.jsx';
import Alert from '../components/ui/Alert.jsx';
import Button from '../components/ui/Button.jsx';
import { resetPassword } from '../services/authService.js';
import { MIN_PASSWORD_LENGTH } from '../utils/validation.js';

// The reset email links here with the recovery token in the URL hash:
// #access_token=...&type=recovery  (or #error=...&error_description=... if expired).
// The token is read once on load; an effect then removes it from the address bar.
function readRecoveryLink() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  if (params.get('error')) {
    return {
      token: null,
      linkError: 'This reset link is invalid or has expired. Request a new one.',
    };
  }
  const token = params.get('type') === 'recovery' ? params.get('access_token') : null;
  return {
    token,
    linkError: token ? null : 'Open this page from the link in your password reset email.',
  };
}

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [{ token, linkError }] = useState(readRecoveryLink);

  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const errors = {
      password:
        password.length < MIN_PASSWORD_LENGTH
          ? `Use at least ${MIN_PASSWORD_LENGTH} characters`
          : null,
      confirm: confirm !== password ? "Passwords don't match" : null,
    };
    setFieldErrors(errors);
    setFormError(null);
    if (errors.password || errors.confirm) return;

    setSubmitting(true);
    try {
      await resetPassword({ accessToken: token, password });
      navigate('/login', {
        replace: true,
        state: { notice: 'Password updated. Log in with your new password.' },
      });
    } catch (error) {
      setFormError(error.message);
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <AuthLayout title="Set a new password">
        <div className="space-y-4">
          <Alert>{linkError}</Alert>
          <Link
            to="/forgot-password"
            className="block text-center text-sm font-medium text-ruby-700 underline underline-offset-2"
          >
            Request a new reset link
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Set a new password" subtitle="Choose a new password for your account.">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <Alert>{formError}</Alert>}
        <PasswordField
          label="New password"
          name="new-password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={fieldErrors.password}
        />
        <PasswordField
          label="Confirm password"
          name="confirm-password"
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          error={fieldErrors.confirm}
        />
        <p className="pl-1 text-sm text-cocoa">At least {MIN_PASSWORD_LENGTH} characters.</p>
        <Button type="submit" loading={submitting}>
          {submitting ? 'Saving…' : 'Save password'}
        </Button>
      </form>
    </AuthLayout>
  );
}
