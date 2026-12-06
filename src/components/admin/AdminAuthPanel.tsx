import { useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, Mail, UserPlus } from "lucide-react";
import { ApiError } from "../../api/client";
import { bootstrap, forgotPassword, login, resetPassword } from "../../api/wishlist";
import { useAuth } from "../../context/useAuth";
import { useToast } from "../useToast";

type AuthMode = "login" | "forgot" | "reset" | "bootstrap";

export function AdminAuthPanel() {
  const { authenticate } = useAuth();
  const { showToast } = useToast();

  const [mode, setMode] = useState<AuthMode>("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setErrorMessage(null);
    setFieldErrors({});
    if (nextMode !== "reset") {
      setInfoMessage(null);
    }
    setMode(nextMode);
  };

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setErrorMessage("Enter both username and password.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await login(trimmedUser, password);
      authenticate({
        token: response.token,
        expiresAt: response.expiresAt,
        refreshToken: response.refreshToken ?? "",
        refreshExpiresAt: response.refreshExpiresAt ?? "",
      });
      setPassword("");
      showToast("Signed in to Wish Admin.", "success");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setErrorMessage("Invalid username or password, or account temporarily locked.");
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : "Unable to sign in right now.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrap = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    const trimmedUser = username.trim();
    const trimmedEmail = email.trim();
    const localErrors: Record<string, string> = {};

    if (!trimmedUser || !/^[a-zA-Z0-9._-]+$/.test(trimmedUser)) {
      localErrors.username = "Use letters, digits, dots, underscores, or hyphens.";
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      localErrors.email = "Enter a valid email address.";
    }
    if (password.length < 8) {
      localErrors.password = "Password must be at least 8 characters.";
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setSubmitting(true);
    try {
      await bootstrap({
        username: trimmedUser,
        email: trimmedEmail,
        password,
      });
      setPassword("");
      setEmail("");
      setInfoMessage("Admin account created. Sign in with your credentials.");
      setMode("login");
      showToast("Initial admin created.", "success");
    } catch (err) {
      if (err instanceof ApiError) {
        const serverErrors = err.getFieldErrors();
        const mapped: Record<string, string> = {};
        for (const [key, messages] of Object.entries(serverErrors)) {
          if (messages[0]) {
            mapped[key] = messages[0];
          }
        }
        if (Object.keys(mapped).length > 0) {
          setFieldErrors(mapped);
          return;
        }
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : "Unable to bootstrap admin.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedUser = username.trim();
    if (!trimmedUser) {
      setErrorMessage("Enter your admin username.");
      return;
    }

    setSubmitting(true);
    try {
      await forgotPassword(trimmedUser);
      setInfoMessage(
        "If the account exists, a 6-digit verification code has been sent to the registered email.",
      );
      setMode("reset");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to send reset code.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedUser = username.trim();
    const trimmedCode = otpCode.trim();
    if (!trimmedUser || !/^\d{6}$/.test(trimmedCode) || !newPassword) {
      setErrorMessage("Enter your username, the 6-digit code, and a new password.");
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword(trimmedUser, trimmedCode, newPassword);
      setOtpCode("");
      setNewPassword("");
      setPassword("");
      setInfoMessage("Password updated. Sign in with your new password.");
      setMode("login");
      showToast("Password reset successful.", "success");
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message || "Invalid or expired code.");
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : "Unable to reset password.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-md items-center justify-center py-8">
      <div className="w-full border border-neutral-200 bg-white p-6 sm:p-8">
        <AnimatePresence mode="wait">
          {mode === "login" && (
            <motion.form
              key="login"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              onSubmit={handleLogin}
              noValidate
              className="space-y-5"
            >
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] tracking-widest text-neutral-500 uppercase">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Admin Access</span>
                </div>
                <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
                  Sign in to Wish
                </h1>
                <p className="text-sm text-neutral-600">
                  Manage catalog items, product codes, and Myntra destinations.
                </p>
              </div>

              {infoMessage && (
                <p
                  role="status"
                  className="border border-neutral-950 bg-neutral-50 px-3 py-2 text-xs text-neutral-900"
                >
                  {infoMessage}
                </p>
              )}

              {errorMessage && (
                <p
                  role="alert"
                  className="border border-neutral-950 bg-neutral-950 px-3 py-2 text-xs text-white"
                >
                  {errorMessage}
                </p>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-username"
                  className="block text-xs font-medium tracking-wide text-neutral-800 uppercase"
                >
                  Username
                </label>
                <input
                  id="admin-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  spellCheck={false}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin…"
                  className="w-full border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-950 placeholder:text-sm placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-medium tracking-wide text-neutral-800 uppercase"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="text-xs text-neutral-600 underline underline-offset-4 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="admin-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full border border-neutral-300 bg-white py-2.5 pl-3 pr-10 text-base text-neutral-950 placeholder:text-sm placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-neutral-500 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full border border-neutral-950 bg-neutral-950 px-4 py-2.5 text-xs font-medium tracking-wider text-white uppercase transition-colors hover:bg-white hover:text-neutral-950 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
              >
                {submitting ? "Signing in…" : "Sign In"}
              </button>

              <div className="border-t border-neutral-200 pt-4 text-center">
                <button
                  type="button"
                  onClick={() => switchMode("bootstrap")}
                  className="text-xs text-neutral-500 underline underline-offset-4 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
                >
                  First-time setup? Create initial admin
                </button>
              </div>
            </motion.form>
          )}

          {mode === "bootstrap" && (
            <motion.form
              key="bootstrap"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              onSubmit={handleBootstrap}
              noValidate
              className="space-y-5"
            >
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Sign In
              </button>

              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] tracking-widest text-neutral-500 uppercase">
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>One-Time Bootstrap</span>
                </div>
                <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
                  Create initial admin
                </h1>
                <p className="text-sm text-neutral-600">
                  Available only when no admin account exists yet.
                </p>
              </div>

              {errorMessage && (
                <p
                  role="alert"
                  className="border border-neutral-950 bg-neutral-950 px-3 py-2 text-xs text-white"
                >
                  {errorMessage}
                </p>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="bootstrap-username"
                  className="block text-xs font-medium tracking-wide text-neutral-800 uppercase"
                >
                  Username
                </label>
                <input
                  id="bootstrap-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  spellCheck={false}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin…"
                  className="w-full border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-950 placeholder:text-sm placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-sm"
                />
                {fieldErrors.username && (
                  <p className="text-xs font-medium text-neutral-950">
                    {fieldErrors.username}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="bootstrap-email"
                  className="block text-xs font-medium tracking-wide text-neutral-800 uppercase"
                >
                  Email
                </label>
                <input
                  id="bootstrap-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com…"
                  className="w-full border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-950 placeholder:text-sm placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-sm"
                />
                {fieldErrors.email && (
                  <p className="text-xs font-medium text-neutral-950">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="bootstrap-password"
                  className="block text-xs font-medium tracking-wide text-neutral-800 uppercase"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="bootstrap-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 characters…"
                    className="w-full border border-neutral-300 bg-white py-2.5 pl-3 pr-10 text-base text-neutral-950 placeholder:text-sm placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-neutral-500 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="text-xs font-medium text-neutral-950">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full border border-neutral-950 bg-neutral-950 px-4 py-2.5 text-xs font-medium tracking-wider text-white uppercase transition-colors hover:bg-white hover:text-neutral-950 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
              >
                {submitting ? "Creating Admin…" : "Create Admin"}
              </button>
            </motion.form>
          )}

          {mode === "forgot" && (
            <motion.form
              key="forgot"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              onSubmit={handleForgot}
              noValidate
              className="space-y-5"
            >
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Sign In
              </button>

              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] tracking-widest text-neutral-500 uppercase">
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Password Recovery</span>
                </div>
                <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
                  Request reset code
                </h1>
                <p className="text-sm text-neutral-600">
                  We will send a single-use 6-digit code to your admin email.
                </p>
              </div>

              {errorMessage && (
                <p
                  role="alert"
                  className="border border-neutral-950 bg-neutral-950 px-3 py-2 text-xs text-white"
                >
                  {errorMessage}
                </p>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="forgot-username"
                  className="block text-xs font-medium tracking-wide text-neutral-800 uppercase"
                >
                  Username
                </label>
                <input
                  id="forgot-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  spellCheck={false}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin…"
                  className="w-full border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-950 placeholder:text-sm placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-sm"
                />
              </div>

              <div className="space-y-2.5">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full border border-neutral-950 bg-neutral-950 px-4 py-2.5 text-xs font-medium tracking-wider text-white uppercase transition-colors hover:bg-white hover:text-neutral-950 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
                >
                  {submitting ? "Sending Code…" : "Send Reset Code"}
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("reset")}
                  className="w-full border border-neutral-200 px-4 py-2 text-xs font-medium text-neutral-700 transition-colors hover:border-neutral-950 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
                >
                  Already have a 6-digit code?
                </button>
              </div>
            </motion.form>
          )}

          {mode === "reset" && (
            <motion.form
              key="reset"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              onSubmit={handleReset}
              noValidate
              className="space-y-5"
            >
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Sign In
              </button>

              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] tracking-widest text-neutral-500 uppercase">
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Password</span>
                </div>
                <h1 className="text-2xl font-semibold tracking-tight text-neutral-950">
                  Enter verification code
                </h1>
                <p className="text-sm text-neutral-600">
                  Codes expire after ~10 minutes and can only be used once.
                </p>
              </div>

              {infoMessage && (
                <p
                  role="status"
                  className="border border-neutral-950 bg-neutral-50 px-3 py-2 text-xs text-neutral-900"
                >
                  {infoMessage}
                </p>
              )}

              {errorMessage && (
                <p
                  role="alert"
                  className="border border-neutral-950 bg-neutral-950 px-3 py-2 text-xs text-white"
                >
                  {errorMessage}
                </p>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="reset-username"
                  className="block text-xs font-medium tracking-wide text-neutral-800 uppercase"
                >
                  Username
                </label>
                <input
                  id="reset-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  spellCheck={false}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin…"
                  className="w-full border border-neutral-300 bg-white px-3 py-2.5 text-base text-neutral-950 placeholder:text-sm placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reset-otp"
                  className="block text-xs font-medium tracking-wide text-neutral-800 uppercase"
                >
                  6-Digit Code
                </label>
                <input
                  id="reset-otp"
                  name="code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  spellCheck={false}
                  maxLength={6}
                  required
                  value={otpCode}
                  onChange={(e) =>
                    setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  placeholder="123456…"
                  className="w-full border border-neutral-300 bg-white px-3 py-2.5 font-mono text-base tracking-[0.25em] text-neutral-950 placeholder:text-sm placeholder:tracking-normal placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reset-new-password"
                  className="block text-xs font-medium tracking-wide text-neutral-800 uppercase"
                >
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="reset-new-password"
                    name="newPassword"
                    type={showNewPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full border border-neutral-300 bg-white py-2.5 pl-3 pr-10 text-base text-neutral-950 placeholder:text-sm placeholder:text-neutral-400 focus:border-neutral-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/20 sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-neutral-500 transition-colors hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950"
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full border border-neutral-950 bg-neutral-950 px-4 py-2.5 text-xs font-medium tracking-wider text-white uppercase transition-colors hover:bg-white hover:text-neutral-950 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950 focus-visible:ring-offset-2"
              >
                {submitting ? "Updating Password…" : "Reset Password"}
              </button>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
