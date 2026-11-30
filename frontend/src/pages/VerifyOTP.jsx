import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldCheck, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { apiRequest } from "../utils/api";
import { seedDemoItemsForUser } from "../utils/demoData";

function VerifyOTP() {
  const navigate = useNavigate();
  const location = useLocation();

  const [otp, setOtp] = useState("");
  const [timeLeft, setTimeLeft] = useState(30);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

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
      if (apiErr.message && !apiErr.message.includes("Failed to fetch") && !apiErr.message.includes("NetworkError")) {
        setError(apiErr.message);
        return;
      }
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
    setMessage("");
    setTimeLeft(30);

    try {
      const res = await apiRequest("/auth/resend-otp", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (res?.otpToken) {
        localStorage.setItem("campusFindOtpToken", res.otpToken);
      }
      setMessage("A new OTP has been sent to your email.");
    } catch (err) {
      console.warn("Failed to resend via API:", err.message);
      alert("A verification code was resent (or use 123456 in demo mode).");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center px-6">
          <Link
            to="/register"
            className="flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-blue-600"
          >
            <ArrowLeft size={18} />
            Back to Registration
          </Link>
        </div>
      </nav>

      <main className="flex min-h-[calc(100vh-64px)] items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">
          <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-xl sm:p-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <ShieldCheck size={32} />
            </div>

            <div className="mt-6 text-center">
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
                Verify Your Account
              </h1>

              <p className="mt-3 text-sm leading-6 text-slate-500">
                Enter the 6-digit verification code sent to
              </p>

              <p className="mt-1 break-all text-sm font-semibold text-blue-600">
                {email || "your university email"}
              </p>
            </div>

            <form onSubmit={handleVerify} className="mt-8">
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Verification Code
              </label>

              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className="w-full rounded-2xl border border-slate-300 px-4 py-3.5 text-center text-2xl font-bold tracking-[0.35em] text-slate-800 outline-none transition focus:border-blue-600 focus:ring-4 focus:ring-blue-100"
              />

              {error && (
                <p className="mt-3 text-sm font-medium text-rose-500">
                  {error}
                </p>
              )}

              {message && (
                <p className="mt-3 text-sm font-medium text-emerald-600">
                  {message}
                </p>
              )}

              <button
                type="submit"
                className="mt-6 w-full rounded-2xl bg-blue-600 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-200 transition hover:bg-blue-700"
              >
                Verify Account
              </button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-xs text-slate-400">Didn't receive the code?</p>

              {timeLeft > 0 ? (
                <p className="mt-1 text-xs text-slate-400">
                  Resend available in {timeLeft}s
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleResend}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  <RefreshCw size={13} />
                  Resend OTP
                </button>
              )}
            </div>

            {/* Development mode indicator */}
            <div className="mt-8 rounded-2xl bg-blue-50/70 p-4 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-blue-800">
                Development Mode
              </p>
              <p className="mt-1 text-xs font-medium text-blue-600">
                Demo OTP: <strong className="font-bold">123456</strong>
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default VerifyOTP;
