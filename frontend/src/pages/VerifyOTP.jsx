import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Check, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { apiRequest } from "../utils/api";
import { seedDemoItemsForUser } from "../utils/demoData";

const verificationPoints = [
  "6-digit code sent to your university email",
  "One-time code expires after 10 minutes",
  "Unlocks smart matching & AI ownership checks",
];

function VerifyOTP() {
  const navigate = useNavigate();
  const location = useLocation();

  const [otp, setOtp] = useState("");
  const [timeLeft, setTimeLeft] = useState(30);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const email = (
    location.state?.email ||
    localStorage.getItem("campusFindPendingEmail") ||
    ""
  ).trim().toLowerCase();

  const DEMO_OTP = "123456";

  useEffect(() => {
    if (timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft]);

  const handleVerify = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!email) {
      setError("Verification email not found. Please try again.");
      return;
    }

    if (otp.length !== 6) {
      setError("Please enter the complete 6-digit OTP.");
      return;
    }

    // Try verifying with backend API
    setVerifying(true);
    setMessage("Checking OTP...");
    try {
      const otpToken = localStorage.getItem("campusFindOtpToken") || undefined;
      const result = await apiRequest("/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email, otp, otpToken }),
      });

      if (result.stateless) {
        const verificationTime = new Date().toISOString();
        const savedUsers = JSON.parse(localStorage.getItem("campusFindUsers") || "[]");
        if (Array.isArray(savedUsers)) {
          localStorage.setItem(
            "campusFindUsers",
            JSON.stringify(
              savedUsers.map((u) =>
                u.email?.toLowerCase() === email
                  ? { ...u, verified: true, verifiedAt: verificationTime }
                  : u
              )
            )
          );
        }
        const reg = JSON.parse(localStorage.getItem("campusFindRegistration") || "null");
        if (reg?.email?.toLowerCase() === email) {
          localStorage.setItem(
            "campusFindRegistration",
            JSON.stringify({ ...reg, verified: true, verifiedAt: verificationTime })
          );
        }
      }

      if (result.token) {
        localStorage.setItem("campusFindToken", result.token);
      }
      localStorage.setItem("campusFindLoggedIn", "true");
      localStorage.setItem("campusFindUserEmail", email);
      localStorage.setItem("campusFindUserName", result.user?.name || "");
      localStorage.setItem("campusFindVerified", "true");

      localStorage.removeItem("campusFindPendingLogin");
      localStorage.removeItem("campusFindPendingEmail");
      localStorage.removeItem("campusFindOtpToken");

      // Seed demo items so the user can immediately see AI verification in action
      seedDemoItemsForUser(email);

      setMessage("Account verified successfully! Redirecting...");
      setTimeout(() => {
        navigate("/dashboard", { replace: true });
      }, 1000);
      return;
    } catch (apiErr) {
      console.warn("Backend API verification error:", apiErr.message);
      setMessage("");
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
        return;
      }

      if (!isLocalhost) {
        setError(
          "Cannot reach backend server. Please verify VITE_API_URL on the frontend and FRONTEND_URL (CORS) on the backend."
        );
        return;
      }
    } finally {
      setVerifying(false);
    }

    // Fallback: local demo mode (123456)
    if (otp !== DEMO_OTP) {
      setError("Invalid OTP code. Please enter the valid code.");
      return;
    }

    let users = [];

    try {
      const savedUsers = JSON.parse(
        localStorage.getItem("campusFindUsers") || "[]"
      );

      if (Array.isArray(savedUsers)) {
        users = savedUsers;
      }

      const oldRegistration = JSON.parse(
        localStorage.getItem("campusFindRegistration") || "null"
      );

      if (
        oldRegistration?.email &&
        !users.some((user) => user.email?.toLowerCase() === oldRegistration.email.toLowerCase())
      ) {
        users.push(oldRegistration);
      }
    } catch (err) {
      setError("Unable to access account information. Please try again.");
      return;
    }

    const registeredUser = users.find((user) => user.email?.toLowerCase() === email);

    if (!registeredUser) {
      setError("Registered account not found. Please register first.");
      return;
    }

    if (
      registeredUser.status?.toLowerCase() === "blocked" ||
      registeredUser.isBlocked === true
    ) {
      setError("Your account is blocked. Please contact the administrator.");
      return;
    }

    const verificationTime = new Date().toISOString();

    const updatedUsers = users.map((user) =>
      user.email?.toLowerCase() === email
        ? {
            ...user,
            verified: true,
            verifiedAt: verificationTime,
          }
        : user
    );

    localStorage.setItem("campusFindUsers", JSON.stringify(updatedUsers));

    const oldRegistration = JSON.parse(
      localStorage.getItem("campusFindRegistration") || "null"
    );

    if (oldRegistration?.email?.toLowerCase() === email) {
      localStorage.setItem(
        "campusFindRegistration",
        JSON.stringify({
          ...oldRegistration,
          verified: true,
          verifiedAt: verificationTime,
        })
      );
    }

    localStorage.setItem("campusFindVerified", "true");

    const isPendingLogin = localStorage.getItem("campusFindPendingLogin") === "true";

    setMessage("Account verified successfully!");

    if (isPendingLogin) {
      localStorage.setItem("campusFindLoggedIn", "true");
      localStorage.setItem("campusFindUserEmail", email);
      localStorage.setItem("campusFindUserName", registeredUser.name || "");

      localStorage.removeItem("campusFindPendingLogin");
      localStorage.removeItem("campusFindPendingEmail");

      seedDemoItemsForUser(email);

      setTimeout(() => {
        navigate("/dashboard", { replace: true });
      }, 1000);

      return;
    }

    localStorage.removeItem("campusFindPendingEmail");

    setTimeout(() => {
      navigate("/login", { replace: true });
    }, 1000);
  };

  const handleResend = async () => {
    setOtp("");
    setError("");
    setMessage("Sending a new OTP to your email...");
    setResending(true);

    try {
      const res = await apiRequest("/auth/resend-otp", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (res?.otpToken) {
        localStorage.setItem("campusFindOtpToken", res.otpToken);
      }
      setTimeLeft(30);
      setMessage("A new OTP has been sent to your email.");
    } catch (err) {
      console.warn("Failed to resend via API:", err.message);
      setMessage("");
      setError(err.message || "Could not resend OTP. Please try again.");
    } finally {
      setResending(false);
    }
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
          to="/register"
          className="inline-flex items-center gap-2 text-[15px] font-medium transition hover:text-[#B93515]"
        >
          <ArrowLeft size={18} />
          Back to registration
        </Link>
      </nav>

      {/* ================= MAIN ================= */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-14 px-6 pb-20 pt-10 md:grid-cols-2 lg:px-8">
        {/* Left: headline */}
        <div>
          <span className="font-mono-tag text-sm text-[#B93515]">Email verification</span>

          <h1 className="font-display mt-4 text-[clamp(2.75rem,5vw,4.25rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
            Check your inbox.
            <br />
            Verify once.
          </h1>

          <p className="mt-6 max-w-md text-lg leading-relaxed text-[#55604F]">
            We sent a 6-digit verification code to{" "}
            <span className="font-semibold text-[#14231B] break-all">
              {email || "your university email"}
            </span>
            . Enter it on the slip to activate your account.
          </p>

          <ul className="mt-8 grid max-w-md gap-3 border-t-2 border-[#14231B] pt-5 text-[16px]">
            {verificationPoints.map((point) => (
              <li key={point} className="flex items-center gap-3">
                <Check size={19} strokeWidth={2.6} className="shrink-0 text-[#B93515]" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        {/* Right: hang-tag verification form */}
        <div className="flex justify-center">
          <div className="group relative w-full max-w-[440px] rotate-[1.5deg] rounded-t-md rounded-b-2xl border-2 border-[#14231B] bg-[#FBF8F1] px-7 pb-7 pt-14 shadow-[10px_10px_0_#14231B] transition-all duration-300 ease-out hover:rotate-0 focus-within:-translate-x-1 focus-within:-translate-y-1 focus-within:rotate-0 focus-within:shadow-[14px_14px_0_#B93515] motion-reduce:transition-none">
            {/* Tag hole */}
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-[18px] h-[22px] w-[22px] -translate-x-1/2 rounded-full border-2 border-[#14231B] bg-[#F4EFE6] transition-colors duration-300 group-focus-within:bg-[#B93515]"
            />

            <div className="flex items-baseline justify-between text-xs text-[#55604F]">
              <span>Verification slip</span>
              <span className="font-mono-tag">Campus only</span>
            </div>

            <h2 className="font-display mb-5 mt-2 text-[28px] font-bold leading-[1.05] tracking-tight">
              Verify your account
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

              {/* Status / Checking feedback */}
              {message && (
                <div
                  role="status"
                  className="mb-5 flex items-center gap-2 border-l-[3px] border-[#1E5631] bg-[#E8F3EC] px-4 py-3 text-sm font-medium leading-6 text-[#1E5631]"
                >
                  {(verifying || resending) && (
                    <RefreshCw size={15} className="shrink-0 animate-spin" />
                  )}
                  <span>{message}</span>
                </div>
              )}

              <form onSubmit={handleVerify} className="space-y-5" noValidate>
                <div>
                  <label
                    htmlFor="otp"
                    className="mb-2 block text-xs font-semibold text-[#55604F]"
                  >
                    6-digit verification code
                  </label>

                  <input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className="w-full rounded-[3px] border-[1.5px] border-[#14231B] bg-white px-4 py-3.5 text-center text-2xl font-bold tracking-[0.35em] text-[#14231B] outline-none transition placeholder:text-[#8A9384] focus:border-[#B93515] focus:ring-4 focus:ring-[#B93515]/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={verifying || resending}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-[3px] bg-[#B93515] py-3.5 text-[16px] font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#9E2D11] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#B93515]/30 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
                >
                  {verifying ? (
                    <>
                      <RefreshCw size={17} className="animate-spin" />
                      Checking OTP...
                    </>
                  ) : (
                    "Verify Account"
                  )}
                </button>
              </form>
            </div>

            <div className="mt-6 border-t-[1.5px] border-dashed border-[#14231B] pt-4 text-center text-sm text-[#55604F]">
              <span>Didn&apos;t receive the code? </span>
              {timeLeft > 0 ? (
                <span className="font-mono-tag text-xs text-[#55604F]">
                  Resend in {timeLeft}s
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending || verifying}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#14231B] underline underline-offset-2 transition hover:text-[#B93515] disabled:opacity-60"
                >
                  <RefreshCw size={13} className={resending ? "animate-spin" : ""} />
                  {resending ? "Sending..." : "Resend OTP"}
                </button>
              )}
            </div>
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

export default VerifyOTP;
