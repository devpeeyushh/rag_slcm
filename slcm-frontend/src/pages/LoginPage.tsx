import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { AuthLayout } from '@/components/layout';
import {
  Button,
  Card,
  PasswordField,
  TextField,
} from '@/components/ui';
import { useSession } from '@/context/useSession';
import { ApiError } from '@/services';

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useSession();

  const [email, setEmail] = useState('aarav.kulkarni@example.edu');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});

  function validateInputs(): boolean {
    const nextErrors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email =
        'Enter a valid institutional email (e.g., student@example.edu).';
    }
    if (!password || password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters long.';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    if (!validateInputs()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const authenticatedUser = await login({ email: email.trim(), password });
      navigate(
        authenticatedUser.role === 'admin' ? '/admin/documents' : '/dashboard',
        { replace: true },
      );
    } catch (error) {
      if (error instanceof ApiError) {
        setSubmitError(error.message);
      } else {
        setSubmitError(
          'Unable to complete sign in right now. Please try again.',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function fillSampleAccount() {
    setEmail('aarav.kulkarni@example.edu');
    setPassword('samplepass2026');
    setFieldErrors({});
    setSubmitError(null);
  }

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div>
          <p className="font-mono text-xs font-medium uppercase tracking-[0.09em] text-accent">
            MIT Manipal · SLCM Portal
          </p>
          <h2 className="mt-2 font-serif text-3xl font-medium tracking-[-0.02em] text-ink-primary">
            Sign in to your account
          </h2>
          <p className="mt-2 text-sm text-ink-secondary">
            Access the Student Life Cycle Management (SLCM) Portal for Manipal
            Institute of Technology.
          </p>
        </div>

        <Card padding="lg">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {submitError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--color-danger-border)] bg-danger-soft px-3.5 py-3 text-xs font-medium text-danger"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{submitError}</span>
              </div>
            ) : null}

            <TextField
              id="login-email"
              name="email"
              type="email"
              label="Institutional email"
              hint="Format: student@example.edu"
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              required
              disabled={isSubmitting}
              value={email}
              externalError={fieldErrors.email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
              }}
              errorMessage="Enter an email address in the format student@example.edu."
            />

            <PasswordField
              id="login-password"
              name="password"
              label="Password"
              hint="Minimum 8 characters"
              autoComplete="current-password"
              enterKeyHint="done"
              minLength={8}
              required
              disabled={isSubmitting}
              value={password}
              externalError={fieldErrors.password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              errorMessage="Enter your password (at least 8 characters)."
            />

            <div className="pt-1">
              <Button
                type="submit"
                fullWidth
                size="lg"
                loading={isSubmitting}
                rightIcon={
                  isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowRight className="h-4 w-4" />
                  )
                }
              >
                {isSubmitting ? 'Signing in…' : 'Sign in'}
              </Button>
            </div>
          </form>
        </Card>

        <div className="flex items-center justify-between text-xs text-ink-muted">
          <span>Sign in with your portal credentials</span>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={fillSampleAccount}
            className="font-medium text-accent underline-offset-4 hover:underline cursor-pointer disabled:opacity-50"
          >
            Use sample account
          </button>
        </div>
      </div>
    </AuthLayout>
  );
}
