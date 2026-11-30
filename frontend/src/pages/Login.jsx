import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Check, Eye, EyeOff, RefreshCw } from "lucide-react";
import { apiRequest } from "../utils/api";
import { seedDemoItemsForUser } from "../utils/demoData";

const trustPoints = [
  "Verified campus accounts",
  "Private ownership questions",
  "OTP or QR handover",
];

function Login() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });

    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const email = formData.email.trim().toLowerCase();
    const password = formData.password;

    if (!email || !password) {
      setError("Please enter your email and password.");
      return;
    }

    if (!email.includes("@")) {
      setError("Please enter a valid university email.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    // Try backend API login
    setLoading(true);
    try {
      const result = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      if (result.requiresVerification) {
        localStorage.setItem("campusFindPendingEmail", email);
        localStorage.removeItem("campusFindVerified");
        navigate("/verify-otp", { state: { email } });
        return;
      }

      if (result.token) {
        localStorage.setItem("campusFindToken", result.token);
      }
      localStorage.setItem("campusFindLoggedIn", "true");
      localStorage.setItem("campusFindUserEmail", email);
      localStorage.setItem("campusFindUserName", result.user?.name || "");
      localStorage.setItem("campusFindUserRole", result.user?.role || "Student");

      // Seed demo items so user can immediately see AI verification in action
      seedDemoItemsForUser(email);

      if (result.user?.role?.toLowerCase() === "admin") {
        navigate("/admin");
      } else {
        navigate("/dashboard");
      }
      return;
    } catch (apiErr) {
      console.warn("Backend API login error:", apiErr.message);
      const isNetworkError =
        !apiErr.message ||
        apiErr.message.includes("Failed to fetch") ||
        apiErr.message.includes("NetworkError");
      const isDbUnavailable =
        apiErr.message?.toLowerCase().includes("database is not reachable") ||
        apiErr.message?.toLowerCase().includes("mongodb_uri");
      const isLocalhost =
        typeof window !== "undefined" &&
        (window.location.hostname === "localhost" ||
          window.location.hostname === "127.0.0.1");

      if (!isNetworkError && !isDbUnavailable) {
        setError(apiErr.message);
        return;
      }

      if (isNetworkError && !isLocalhost) {
        setError(
          "Cannot reach backend server. Please verify VITE_API_URL on the frontend and FRONTEND_URL (CORS) on the backend."
        );
        return;
      }
    } finally {
      setLoading(false);
    }

    // Default Admin login in stateless/local mode
    if (email === "admin@campusfind.edu" && password === "Admin@12345") {
      localStorage.setItem("campusFindLoggedIn", "true");
      localStorage.setItem("campusFindUserEmail", email);
      localStorage.setItem("campusFindUserName", "CampusFind Admin");
      localStorage.setItem("campusFindUserRole", "Admin");
      navigate("/admin");
      return;
    }

    // Get registered users (local fallback for offline localhost dev)
    let users = [];

    try {
      const savedUsers = JSON.parse(
        localStorage.getItem("campusFindUsers") || "[]"
      );

      if (Array.isArray(savedUsers)) {
        users = savedUsers;
      }

      // Legacy single-user compatibility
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
        users.push(oldRegistration);
      }
    } catch {
      setError("Unable to read account information. Please try again.");
      return;
    }

    // Find account
    const registeredUser = users.find(
      (user) => user.email?.toLowerCase() === email
    );

    if (!registeredUser) {
      setError("No account found with this email. Please register first.");
      return;
    }

    // Check password
    if (registeredUser.password !== password) {
      setError("Incorrect password. Please try again.");
      return;
    }

    // Check blocked account first
    if (
      registeredUser.status?.toLowerCase() === "blocked" ||
      registeredUser.isBlocked === true
    ) {
      setError(
        "Your account has been blocked by the administrator. Please contact the admin."
      );
      return;
    }

    // Send existing unverified account to OTP page
    if (registeredUser.verified !== true) {
      localStorage.setItem("campusFindPendingEmail", registeredUser.email || email);
      localStorage.removeItem("campusFindVerified");

      navigate("/verify-otp", { state: { email: registeredUser.email || email } });
      return;
    }

    // Successful login
    localStorage.setItem("campusFindLoggedIn", "true");
    localStorage.setItem("campusFindUserEmail", registeredUser.email || email);
    localStorage.setItem("campusFindUserName", registeredUser.name || "");
    localStorage.setItem("campusFindUserRole", registeredUser.role || "Student");
    seedDemoItemsForUser(registeredUser.email || email);

    navigate(registeredUser.role?.toLowerCase() === "admin" ? "/admin" : "/dashboard");
  };

  const inputClass =
    "w-full rounded-[3px] border-[1.5px] border-[#14231B] bg-white px-4 py-3 text-[15px] text-[#14231B] outline-none transition placeholder:text-[#8A9384] focus:border-[#B93515] focus:ring-4 focus:ring-[#B93515]/20";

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
          <span className="font-mono-tag text-sm text-[#B93515]">Sign in</span>

          <h1 className="font-display mt-4 text-[clamp(2.75rem,5vw,4.25rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
            Welcome back.
            <br />
            Let’s find it.
          </h1>

          <p className="mt-6 max-w-md text-lg leading-relaxed text-[#55604F]">
            Check your matches, answer ownership questions and track every
            handover in one place.
          </p>

          <ul className="mt-8 grid max-w-md gap-3 border-t-2 border-[#14231B] pt-5 text-[16px]">
            {trustPoints.map((point) => (
              <li key={point} className="flex items-center gap-3">
                <Check size={19} strokeWidth={2.6} className="shrink-0 text-[#B93515]" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        {/* Right: hang-tag sign-in form */}
        <div className="flex justify-center">
          <div className="group relative w-full max-w-[440px] rotate-[1.5deg] rounded-t-md rounded-b-2xl border-2 border-[#14231B] bg-[#FBF8F1] px-7 pb-7 pt-14 shadow-[10px_10px_0_#14231B] transition-all duration-300 ease-out hover:rotate-0 focus-within:-translate-x-1 focus-within:-translate-y-1 focus-within:rotate-0 focus-within:shadow-[14px_14px_0_#B93515] motion-reduce:transition-none">
            {/* Tag hole */}
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-[18px] h-[22px] w-[22px] -translate-x-1/2 rounded-full border-2 border-[#14231B] bg-[#F4EFE6] transition-colors duration-300 group-focus-within:bg-[#B93515]"
            />

            <div className="flex items-baseline justify-between text-xs text-[#55604F]">
              <span>Sign-in slip</span>
              <span className="font-mono-tag">Campus only</span>
            </div>

            <h2 className="font-display mb-5 mt-2 text-[28px] font-bold leading-[1.05] tracking-tight">
              Sign in to your account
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

              {/* Loading status */}
              {loading && (
                <div
                  role="status"
                  className="mb-5 flex items-center gap-2 border-l-[3px] border-[#1E5631] bg-[#E8F3EC] px-4 py-3 text-sm font-medium leading-6 text-[#1E5631]"
                >
                  <RefreshCw size={15} className="shrink-0 animate-spin" />
                  <span>Checking credentials...</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                {/* Email */}
                <div>
                  <label
                    htmlFor="email"
                    className="mb-2 block text-xs font-semibold text-[#55604F]"
                  >
                    University email
                  </label>
                  <input
                    id="email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="yourname@university.edu"
                    required
                    className={inputClass}
                  />
                </div>

                {/* Password */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label
                      htmlFor="password"
                      className="block text-xs font-semibold text-[#55604F]"
                    >
                      Password
                    </label>

                    <button
                      type="button"
                      className="text-xs font-semibold text-[#B93515] underline-offset-2 hover:underline"
                      onClick={() =>
                        setError(
                          "Password reset will be available after backend integration."
                        )
                      }
                    >
                      Forgot password?
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      name="password"
                      autoComplete="current-password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="Enter your password"
                      required
                      className={`${inputClass} pr-12`}
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#55604F] transition hover:text-[#B93515]"
                    >
                      {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </div>
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-[3px] bg-[#B93515] py-3.5 text-[16px] font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#9E2D11] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#B93515]/30 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
                >
                  {loading ? (
                    <>
                      <RefreshCw size={17} className="animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    "Sign in"
                  )}
                </button>
              </form>
            </div>

            {/* Register */}
            <p className="mt-6 border-t-[1.5px] border-dashed border-[#14231B] pt-4 text-center text-sm text-[#55604F]">
              New here?{" "}
              <Link
                to="/register"
                className="font-semibold text-[#14231B] underline underline-offset-2 transition hover:text-[#B93515]"
              >
                Join CampusFind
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

export default Login;
