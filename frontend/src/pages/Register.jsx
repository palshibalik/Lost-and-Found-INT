import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Check, Eye, EyeOff, RefreshCw, ShieldCheck } from "lucide-react";
import { apiRequest } from "../utils/api";

const benefits = [
  "Report lost belongings",
  "Register found items",
  "Find possible matches",
  "Securely verify ownership",
];

const inputClass =
  "w-full rounded-[3px] border-[1.5px] border-[#14231B] bg-white px-4 py-3 text-[15px] text-[#14231B] outline-none transition placeholder:text-[#8A9384] focus:border-[#B93515] focus:ring-4 focus:ring-[#B93515]/20";

function Register() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    studentId: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");

  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const name = formData.name.trim();
    const email = formData.email.trim().toLowerCase();
    const studentId = formData.studentId.trim();
    const password = formData.password;
    const confirmPassword = formData.confirmPassword;

    // Basic validation
    if (!name) {
      setError("Please enter your full name.");
      return;
    }

    if (!email || !email.includes("@")) {
      setError("Please enter a valid university email.");
      return;
    }

    if (!studentId) {
      setError("Please enter your Student / Employee ID.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    // Try registering via backend API
    setLoading(true);
    try {
      const response = await apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          studentId,
          password,
        }),
      });

      if (response?.otpToken) {
        localStorage.setItem("campusFindOtpToken", response.otpToken);
      } else {
        localStorage.removeItem("campusFindOtpToken");
      }

      if (response?.stateless) {
        const savedUsers = JSON.parse(localStorage.getItem("campusFindUsers") || "[]");
        const users = Array.isArray(savedUsers) ? savedUsers : [];
        const existingIdx = users.findIndex((u) => u.email?.toLowerCase() === email);
        const localUser = {
          id: response.user?.id || Date.now().toString(),
          name,
          email,
          studentId,
          password,
          role: "Student",
          status: "Active",
          isBlocked: false,
          verified: false,
          createdAt: new Date().toISOString(),
        };
        if (existingIdx >= 0) {
          users[existingIdx] = { ...users[existingIdx], ...localUser };
        } else {
          users.push(localUser);
        }
        localStorage.setItem("campusFindUsers", JSON.stringify(users));
        localStorage.setItem("campusFindRegistration", JSON.stringify(localUser));
      }

      localStorage.setItem("campusFindPendingEmail", email);
      localStorage.removeItem("campusFindVerified");
      localStorage.removeItem("campusFindPendingLogin");

      navigate("/verify-otp", { state: { email } });
      return;
    } catch (apiErr) {
      console.warn("Backend API error:", apiErr.message);
      const isNetworkError =
        !apiErr.message ||
        apiErr.message.includes("Failed to fetch") ||
        apiErr.message.includes("NetworkError");
      const isLocalhost =
        typeof window !== "undefined" &&
        (window.location.hostname === "localhost" ||
          window.location.hostname === "127.0.0.1");

      if (!isNetworkError) {
        setError(apiErr.message);
        setLoading(false);
        return;
      }

      if (!isLocalhost) {
        setError(
          "Cannot reach backend server. Please verify VITE_API_URL on the frontend and FRONTEND_URL (CORS) on the backend."
        );
        setLoading(false);
        return;
      }
    } finally {
      setLoading(false);
    }

    // Get existing users (Local Fallback for offline localhost dev)
    let users = [];

    try {
      const savedUsers = JSON.parse(
        localStorage.getItem("campusFindUsers") || "[]"
      );

      if (Array.isArray(savedUsers)) {
        users = savedUsers;
      }

      // Migrate old single-user registration
      const oldRegistration = JSON.parse(
        localStorage.getItem("campusFindRegistration") || "null"
      );

      if (
        (oldRegistration?.phone || oldRegistration?.email) &&
        !users.some(
          (user) =>
            (user.phone && user.phone === oldRegistration.phone) ||
            (user.email && user.email === oldRegistration.email)
        )
      ) {
        users.push({
          ...oldRegistration,
          id: oldRegistration.id || Date.now(),
          status: oldRegistration.status || "Active",
          role: oldRegistration.role || "Student",
          createdAt:
            oldRegistration.createdAt || new Date().toISOString(),
        });
      }
    } catch {
      setError("Unable to read saved registration data.");
      return;
    }

    // Check duplicate email
    const emailExists = users.some(
      (user) => user.email?.toLowerCase() === email
    );

    if (emailExists) {
      setError("This email is already registered. Please login.");
      return;
    }

    // Check duplicate Student ID
    const studentIdExists = users.some(
      (user) =>
        user.studentId?.toLowerCase() === studentId.toLowerCase()
    );

    if (studentIdExists) {
      setError("This Student / Employee ID is already registered.");
      return;
    }

    // Create new user
    const userData = {
      id: Date.now().toString(),
      name,
      email,
      studentId,
      password,
      role: "Student",
      status: "Active",
      isBlocked: false,
      verified: false,
      createdAt: new Date().toISOString(),
    };

    // Save all users
    users.push(userData);

    localStorage.setItem(
      "campusFindUsers",
      JSON.stringify(users)
    );

    // Keep old key for login compatibility
    localStorage.setItem(
      "campusFindRegistration",
      JSON.stringify(userData)
    );

    // Save email for OTP verification
    localStorage.setItem("campusFindPendingEmail", email);

    // Reset previous verification and login states
    localStorage.removeItem("campusFindVerified");
    localStorage.removeItem("campusFindPendingLogin");

    // Go to OTP verification
    navigate("/verify-otp", { state: { email } });
  };

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[#F4EFE6] text-[#14231B]">
      {/* ================= NAVBAR ================= */}
      <nav className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <svg width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden="true">
            <path
              d="M4 9 11 3h14a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"
              fill="#B93515"
            />
            <circle cx="12" cy="9" r="2.2" fill="#F4EFE6" />
            <path d="M10 17h12M10 22h8" stroke="#F4EFE6" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="font-display text-[22px] font-extrabold tracking-tight">
            CampusFind
          </span>
        </Link>

        <Link
          to="/"
          className="inline-flex items-center gap-2 text-[15px] font-medium transition hover:text-[#B93515]"
        >
          <ArrowLeft size={18} />
          Back to home
        </Link>
      </nav>

      {/* ================= MAIN ================= */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-14 px-6 pb-20 pt-10 md:grid-cols-2 lg:px-8">
        {/* Left: headline */}
        <div>
          <span className="font-mono-tag text-sm text-[#B93515]">Create account</span>

          <h1 className="font-display mt-4 text-[clamp(2.75rem,5vw,4.25rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
            Join your trusted
            <br />
            campus community.
          </h1>

          <p className="mt-6 max-w-md text-lg leading-relaxed text-[#55604F]">
            Create your CampusFind account and make lost-and-found recovery
            safer, faster and more convenient for everyone on campus.
          </p>

          <ul className="mt-8 grid max-w-md gap-3 border-t-2 border-[#14231B] pt-5 text-[16px]">
            {benefits.map((item) => (
              <li key={item} className="flex items-center gap-3">
                <Check size={19} strokeWidth={2.6} className="shrink-0 text-[#B93515]" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Right: hang-tag registration form */}
        <div className="flex justify-center">
          <div className="group relative w-full max-w-[440px] rotate-[1.5deg] rounded-t-md rounded-b-2xl border-2 border-[#14231B] bg-[#FBF8F1] px-7 pb-7 pt-14 shadow-[10px_10px_0_#14231B] transition-all duration-300 ease-out hover:rotate-0 focus-within:-translate-x-1 focus-within:-translate-y-1 focus-within:rotate-0 focus-within:shadow-[14px_14px_0_#B93515] motion-reduce:transition-none">
            {/* Tag hole */}
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-[18px] h-[22px] w-[22px] -translate-x-1/2 rounded-full border-2 border-[#14231B] bg-[#F4EFE6] transition-colors duration-300 group-focus-within:bg-[#B93515]"
            />

            <div className="flex items-baseline justify-between text-xs text-[#55604F]">
              <span>Registration slip</span>
              <span className="font-mono-tag">Campus only</span>
            </div>

            <h2 className="font-display mb-5 mt-2 text-[28px] font-bold leading-[1.05] tracking-tight">
              Create your account
            </h2>

            <div className="border-t-[1.5px] border-dashed border-[#14231B] pt-5">
              {/* Error */}
              {error && (
                <div
                  role="alert"
                  className="mb-5 border-l-[3px] border-[#B93515] bg-[#FBE9E3] px-4 py-3 text-sm leading-6 text-[#8A2810]"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <FormField
                  label="Full name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Enter your full name"
                  value={formData.name}
                  onChange={handleChange}
                />

                <FormField
                  label="University email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="yourname@university.edu"
                  value={formData.email}
                  onChange={handleChange}
                />

                <FormField
                  label="Student / Employee ID"
                  name="studentId"
                  type="text"
                  autoComplete="off"
                  placeholder="Enter your campus ID"
                  value={formData.studentId}
                  onChange={handleChange}
                />

                <PasswordField
                  label="Password"
                  name="password"
                  autoComplete="new-password"
                  placeholder="Create a password"
                  value={formData.password}
                  onChange={handleChange}
                  visible={showPassword}
                  onToggle={() => setShowPassword((prev) => !prev)}
                />

                <PasswordField
                  label="Confirm password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  placeholder="Confirm your password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  visible={showConfirmPassword}
                  onToggle={() => setShowConfirmPassword((prev) => !prev)}
                />

                {/* Verification notice */}
                <div className="flex items-start gap-3 rounded-[3px] border border-[#14231B]/20 bg-[#F4EFE6] px-3.5 py-3">
                  <ShieldCheck
                    size={18}
                    className="mt-0.5 shrink-0 text-[#B93515]"
                  />
                  <p className="text-xs leading-5 text-[#55604F]">
                    Your account will be verified via OTP before you can access
                    trusted campus recovery features.
                  </p>
                </div>

                {/* Loading status */}
                {loading && (
                  <div
                    role="status"
                    className="flex items-center gap-2 border-l-[3px] border-[#1E5631] bg-[#E8F3EC] px-4 py-3 text-sm font-medium leading-6 text-[#1E5631]"
                  >
                    <RefreshCw size={15} className="shrink-0 animate-spin" />
                    <span>Creating account and sending OTP to your email...</span>
                  </div>
                )}

                {/* Submit */}
                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-[3px] bg-[#B93515] py-3.5 text-[16px] font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#9E2D11] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#B93515]/30 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
                >
                  {loading ? (
                    <>
                      <RefreshCw size={17} className="animate-spin" />
                      Sending OTP...
                    </>
                  ) : (
                    <>
                      Continue to verification
                      <span aria-hidden="true">→</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Login */}
            <p className="mt-6 border-t-[1.5px] border-dashed border-[#14231B] pt-4 text-center text-sm text-[#55604F]">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold text-[#14231B] underline underline-offset-2 transition hover:text-[#B93515]"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </main>

      {/* ================= FOOTER ================= */}
      <footer className="border-t-2 border-[#14231B]">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-6 py-7 text-sm text-[#55604F] lg:px-8">
          <span className="font-display text-lg font-extrabold text-[#14231B]">CampusFind</span>
          <span>© 2026 CampusFind. Built for safer campus recovery.</span>
        </div>
      </footer>
    </div>
  );
}

/* ================= COMPONENTS ================= */

function FormField({ label, name, type, autoComplete, placeholder, value, onChange }) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-1.5 block text-xs font-semibold text-[#55604F]"
      >
        {label}
      </label>

      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        required
        className={inputClass}
      />
    </div>
  );
}

function PasswordField({
  label,
  name,
  autoComplete,
  placeholder,
  value,
  onChange,
  visible,
  onToggle,
}) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-1.5 block text-xs font-semibold text-[#55604F]"
      >
        {label}
      </label>

      <div className="relative">
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          required
          className={`${inputClass} pr-12`}
        />

        <button
          type="button"
          onClick={onToggle}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-[#55604F] transition hover:text-[#B93515]"
        >
          {visible ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
    </div>
  );
}

export default Register;
