import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import TextField from '../components/auth/TextField.jsx';
import Alert from '../components/ui/Alert.jsx';
import Button from '../components/ui/Button.jsx';
import { ArrowLeftIcon, MailIcon } from '../components/ui/icons.jsx';
import { requestPasswordReset } from '../services/authService.js';
import { validateEmail } from '../utils/validation.js';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const error = validateEmail(email);
    setFieldError(error);
    setFormError(null);
    if (error) return;

    setSubmitting(true);
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (requestError) {
      setFormError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your email and we'll send you a reset link."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <Alert>{formError}</Alert>}
        {sent ? (
          <Alert type="success">
            If that email has an account, a reset link is on its way. Check your inbox and spam
            folder.
          </Alert>
        ) : (
          <>
            <TextField
              label="Email"
              icon={MailIcon}
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={fieldError}
            />
            <Button type="submit" loading={submitting}>
              {submitting ? 'Sending…' : 'Send reset link'}
            </Button>
          </>
        )}
        <Link
          to="/login"
          className="flex items-center justify-center gap-1.5 pt-2 text-sm font-medium text-ruby-700 hover:text-ruby-900"
        >
          <ArrowLeftIcon className="size-4" />
          Back to login
        </Link>
      </form>
    </AuthLayout>
  );
}
