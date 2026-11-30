import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock3,
  FileText,
  LogOut,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  User,
  UserRound,
} from "lucide-react";

const Dashboard = () => {
  const navigate = useNavigate();

  const [lostCount, setLostCount] = useState(0);
  const [foundCount, setFoundCount] = useState(0);
  const [matchCount, setMatchCount] = useState(0);
  const [recoveredCount, setRecoveredCount] = useState(0);
  const [pendingClaims, setPendingClaims] = useState(0);

  const [userName, setUserName] = useState(
    localStorage.getItem("campusFindUserName") || "Student"
  );

  const [profileImage, setProfileImage] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const [recentActivity, setRecentActivity] = useState([]);
  const [profileCompletion, setProfileCompletion] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // --------------------------------------------------
  // LOAD DASHBOARD DATA
  // --------------------------------------------------

  const loadDashboardData = useCallback(() => {
    try {
      const lostReports = JSON.parse(
        localStorage.getItem("campusFindLostReports") || "[]"
      );
      const foundReports = JSON.parse(
        localStorage.getItem("campusFindFoundReports") || "[]"
      );
      const claims = JSON.parse(
        localStorage.getItem("campusFindClaims") || "[]"
      );
      const notifications = JSON.parse(
        localStorage.getItem("campusFindNotifications") || "[]"
      );

      // Basic counts
      setLostCount(Array.isArray(lostReports) ? lostReports.length : 0);
      setFoundCount(Array.isArray(foundReports) ? foundReports.length : 0);

      // Recovered & pending claims
      if (Array.isArray(claims)) {
        const recovered = claims.filter(
          (claim) =>
            String(claim.status || "").toLowerCase() === "recovered"
        ).length;

        const pending = claims.filter((claim) => {
          const status = String(claim.status || "").toLowerCase();
          return (
            status.includes("pending") ||
            status.includes("verification")
          );
        }).length;

        setRecoveredCount(recovered);
        setPendingClaims(pending);
      } else {
        setRecoveredCount(0);
        setPendingClaims(0);
      }

      // Match calculation
      let possibleMatches = 0;

      if (Array.isArray(lostReports) && Array.isArray(foundReports)) {
        lostReports.forEach((lostItem) => {
          foundReports.forEach((foundItem) => {
            let score = 0;

            if (
              lostItem.category &&
              foundItem.category &&
              lostItem.category.toLowerCase().trim() ===
                foundItem.category.toLowerCase().trim()
            ) {
              score += 20;
            }

            if (lostItem.location && foundItem.foundLocation) {
              const lostLocation = lostItem.location.toLowerCase().trim();
              const foundLocation = foundItem.foundLocation.toLowerCase().trim();

              if (lostLocation === foundLocation) {
                score += 25;
              } else {
                const lostWords = lostLocation.split(/\s+/);
                const foundWords = foundLocation.split(/\s+/);

                const commonWords = lostWords.filter(
                  (word) => word.length > 2 && foundWords.includes(word)
                );

                if (commonWords.length >= 2) {
                  score += 20;
                } else if (commonWords.length === 1) {
                  score += 12;
                }
              }
            }

            if (lostItem.lostDate && foundItem.foundDate) {
              if (lostItem.lostDate === foundItem.foundDate) {
                score += 18;
              } else {
                const lostDate = new Date(lostItem.lostDate);
                const foundDate = new Date(foundItem.foundDate);
                const difference =
                  Math.abs(lostDate - foundDate) / (1000 * 60 * 60 * 24);

                if (difference <= 1) {
                  score += 14;
                } else if (difference <= 3) {
                  score += 8;
                }
              }
            }

            if (lostItem.description && foundItem.description) {
              const lostWords = lostItem.description
                .toLowerCase()
                .split(/\s+/)
                .filter((word) => word.length > 2);

              const foundWords = foundItem.description
                .toLowerCase()
                .split(/\s+/)
                .filter((word) => word.length > 2);

              const commonWords = lostWords.filter((word) =>
                foundWords.includes(word)
              );

              if (commonWords.length >= 3) {
                score += 10;
              } else if (commonWords.length > 0) {
                score += 5;
              }
            }

            if (lostItem.photoName && foundItem.photoName) {
              score += 5;
            }

            if (score >= 50) {
              possibleMatches++;
            }
          });
        });
      }

      setMatchCount(possibleMatches);

      // Unread notifications
      if (Array.isArray(notifications)) {
        setUnreadCount(
          notifications.filter((notification) => !notification.read).length
        );
      } else {
        setUnreadCount(0);
      }

      // User information
      const loggedInEmail = (
        localStorage.getItem("campusFindUserEmail") || ""
      ).toLowerCase();

      let currentUser = null;

      try {
        const users = JSON.parse(
          localStorage.getItem("campusFindUsers") || "[]"
        );

        if (Array.isArray(users)) {
          currentUser = users.find(
            (user) => user.email?.toLowerCase() === loggedInEmail
          );
        }
      } catch {
        currentUser = null;
      }

      const savedName =
        currentUser?.name ||
        localStorage.getItem("campusFindUserName") ||
        "Student";

      setUserName(savedName);

      // Profile image
      const savedImage =
        currentUser?.profileImage ||
        localStorage.getItem("campusFindUserProfileImage") ||
        "";

      setProfileImage(savedImage);

      // Profile completion
      if (currentUser) {
        const profileFields = [
          currentUser.name,
          currentUser.email,
          currentUser.studentId,
          currentUser.phone,
          currentUser.department,
          currentUser.year,
          currentUser.profileImage,
        ];

        const completedFields = profileFields.filter(
          (field) => String(field || "").trim() !== ""
        ).length;

        setProfileCompletion(
          Math.round((completedFields / profileFields.length) * 100)
        );
      } else {
        setProfileCompletion(savedImage ? 40 : 25);
      }

      // Recent activity
      const activities = [];

      if (Array.isArray(lostReports)) {
        lostReports.forEach((item) => {
          activities.push({
            id: `lost-${item.id}`,
            type: "lost",
            tag: "Lost",
            title: "Lost item reported",
            description:
              item.itemName || item.name || item.category || "Lost item",
            date: item.createdAt || item.lostDate,
            icon: <Search className="h-4 w-4" />,
            iconBg: "bg-[#FBE9E3]",
            iconColor: "text-[#B93515]",
            action: () =>
              item.id
                ? navigate(`/item/lost/${item.id}`)
                : navigate("/lost-items"),
          });
        });
      }

      if (Array.isArray(foundReports)) {
        foundReports.forEach((item) => {
          activities.push({
            id: `found-${item.id}`,
            type: "found",
            tag: "Found",
            title: "Found item registered",
            description:
              item.itemName || item.name || item.category || "Found item",
            date: item.createdAt || item.foundDate,
            icon: <PackageCheck className="h-4 w-4" />,
            iconBg: "bg-[#E9E1D0]",
            iconColor: "text-[#14231B]",
            action: () =>
              item.id
                ? navigate(`/item/found/${item.id}`)
                : navigate("/found-items"),
          });
        });
      }

      if (Array.isArray(claims)) {
        claims.forEach((claim) => {
          const status = String(claim.status || "Pending").toLowerCase();

          let icon = <Clock3 className="h-4 w-4" />;
          let iconBg = "bg-[#F5EBD6]";
          let iconColor = "text-[#8F5B0A]";

          if (status.includes("approved") || status.includes("recovered")) {
            icon = <CheckCircle2 className="h-4 w-4" />;
            iconBg = "bg-[#E2EFE6]";
            iconColor = "text-[#1D5B35]";
          }

          if (status.includes("rejected")) {
            icon = <AlertCircle className="h-4 w-4" />;
            iconBg = "bg-[#FBE9E3]";
            iconColor = "text-[#B93515]";
          }

          activities.push({
            id: `claim-${claim.id}`,
            type: "claim",
            tag: "Claim",
            title: "Claim request",
            description:
              claim.itemName ||
              claim.lostItemName ||
              `Claim status: ${claim.status || "Pending"}`,
            date: claim.createdAt,
            icon,
            iconBg,
            iconColor,
            action: () => navigate("/my-claims"),
          });
        });
      }

      if (Array.isArray(notifications)) {
        notifications.forEach((notification) => {
          activities.push({
            id: `notification-${notification.id}`,
            type: "notification",
            tag: notification.read ? "Alert" : "New",
            title: notification.title || "CampusFind notification",
            description:
              notification.message || "You have a new notification.",
            date: notification.createdAt,
            icon: <Bell className="h-4 w-4" />,
            iconBg: notification.read ? "bg-[#E9E1D0]" : "bg-[#FBE9E3]",
            iconColor: notification.read
              ? "text-[#55604F]"
              : "text-[#B93515]",
            action: () => navigate("/notifications"),
          });
        });
      }

      activities.sort((a, b) => {
        const dateA = new Date(a.date || 0).getTime();
        const dateB = new Date(b.date || 0).getTime();
        return dateB - dateA;
      });

      setRecentActivity(activities.slice(0, 5));
    } catch (error) {
      console.error("CampusFind Dashboard Error:", error);
    }
  }, [navigate]);

  // --------------------------------------------------
  // INITIAL LOAD + REFRESH
  // --------------------------------------------------

  useEffect(() => {
    const initialTimer = setTimeout(() => {
      loadDashboardData();
    }, 0);

    const handleStorageChange = () => {
      loadDashboardData();
    };

    const handleFocus = () => {
      loadDashboardData();
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("focus", handleFocus);

    const interval = setInterval(() => {
      loadDashboardData();
    }, 5000);

    return () => {
      clearTimeout(initialTimer);
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("focus", handleFocus);
      clearInterval(interval);
    };
  }, [loadDashboardData]);

  // --------------------------------------------------
  // MANUAL REFRESH
  // --------------------------------------------------

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadDashboardData();

    setTimeout(() => {
      setIsRefreshing(false);
    }, 700);
  };

  // --------------------------------------------------
  // LOGOUT
  // --------------------------------------------------

  const handleLogout = () => {
    localStorage.removeItem("campusFindLoggedIn");
    localStorage.removeItem("campusFindUserEmail");
    localStorage.removeItem("campusFindUserPhone");
    localStorage.removeItem("campusFindUserName");

    // Profile image is intentionally preserved.
    navigate("/login");
  };

  // --------------------------------------------------
  // FORMAT DATE
  // --------------------------------------------------

  const formatActivityDate = (dateValue) => {
    if (!dateValue) {
      return "Recently";
    }

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return "Recently";
    }

    const now = new Date();
    const difference = now.getTime() - date.getTime();
    const minutes = Math.floor(difference / (1000 * 60));
    const hours = Math.floor(difference / (1000 * 60 * 60));
    const days = Math.floor(difference / (1000 * 60 * 60 * 24));

    if (minutes < 1) {
      return "Just now";
    }

    if (minutes < 60) {
      return `${minutes} min ago`;
    }

    if (hours < 24) {
      return `${hours} hr ago`;
    }

    if (days < 7) {
      return `${days} day${days > 1 ? "s" : ""} ago`;
    }

    return date.toLocaleDateString();
  };

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[#F4EFE6] text-[#14231B]">
      {/* ================= NAVBAR ================= */}
      <header className="sticky top-0 z-40 border-b-2 border-[#14231B] bg-[#F4EFE6]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4 lg:px-8">
          <div className="flex items-center gap-8">
            <Link to="/dashboard" className="flex items-center gap-2.5">
              <svg
                width="30"
                height="30"
                viewBox="0 0 30 30"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 9 11 3h14a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"
                  fill="#B93515"
                />
                <circle cx="12" cy="9" r="2.2" fill="#F4EFE6" />
                <path
                  d="M10 17h12M10 22h8"
                  stroke="#F4EFE6"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              <span className="font-display text-[22px] font-extrabold tracking-tight">
                CampusFind
              </span>
            </Link>

            <nav className="hidden items-center gap-6 text-[14px] font-medium md:flex">
              <Link
                to="/lost-items"
                className="transition hover:text-[#B93515]"
              >
                Lost items
              </Link>
              <Link
                to="/found-items"
                className="transition hover:text-[#B93515]"
              >
                Found items
              </Link>
              <Link
                to="/matches"
                className="transition hover:text-[#B93515]"
              >
                Matches
              </Link>
              <Link
                to="/my-claims"
                className="transition hover:text-[#B93515]"
              >
                My claims
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Refresh */}
            <button
              type="button"
              onClick={handleRefresh}
              title="Refresh Dashboard"
              aria-label="Refresh Dashboard"
              className="flex h-10 w-10 items-center justify-center rounded-[3px] border-[1.5px] border-[#14231B] bg-[#FBF8F1] text-[#14231B] transition hover:bg-[#E9E1D0]"
            >
              <RefreshCw
                className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
              />
            </button>

            {/* Notifications */}
            <button
              type="button"
              onClick={() => navigate("/notifications")}
              title="Notifications"
              aria-label="Open notifications"
              className="relative flex h-10 w-10 items-center justify-center rounded-[3px] border-[1.5px] border-[#14231B] bg-[#FBF8F1] text-[#14231B] transition hover:bg-[#E9E1D0]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="font-mono-tag absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-[3px] border border-[#14231B] bg-[#B93515] px-1 text-[10px] font-bold text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>

            {/* Profile */}
            <button
              type="button"
              onClick={() => navigate("/profile")}
              title="My Profile"
              aria-label="Open my profile"
              className="flex items-center gap-2.5 rounded-[3px] border-[1.5px] border-[#14231B] bg-[#FBF8F1] px-2.5 py-1.5 transition hover:bg-[#E9E1D0]"
            >
              <div className="h-7 w-7 overflow-hidden rounded-full border-[1.5px] border-[#14231B] bg-[#E9E1D0]">
                {profileImage ? (
                  <img
                    src={profileImage}
                    alt="Profile"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[#14231B]">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>

              <span className="hidden max-w-28 truncate text-sm font-semibold sm:inline">
                {userName}
              </span>
            </button>

            {/* Logout */}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-[3px] border-[1.5px] border-[#14231B] bg-[#14231B] px-3.5 py-2 text-sm font-semibold text-[#F4EFE6] transition hover:border-[#B93515] hover:bg-[#B93515]"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* ================= HERO / WELCOME ================= */}
      <section className="mx-auto grid w-full max-w-6xl items-center gap-8 px-6 pb-8 pt-7 md:grid-cols-[1.35fr_0.95fr] lg:px-8">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono-tag text-xs uppercase tracking-wider text-[#B93515]">
              Student dashboard
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-[3px] border border-[#14231B]/30 bg-[#FBF8F1] px-2.5 py-0.5 text-xs font-medium text-[#14231B]">
              <span className="h-2 w-2 rounded-full bg-[#1D5B35]" />
              Active
            </span>
          </div>

          <h1 className="font-display mt-3 text-[clamp(2.25rem,4.4vw,3.5rem)] font-extrabold leading-[0.98] tracking-[-0.035em]">
            Welcome back, {userName}.
          </h1>

          <p className="mt-3 max-w-lg text-[16px] leading-relaxed text-[#55604F]">
            Manage your lost and found reports, review smart matches and track
            every verified handover in one place.
          </p>
        </div>

        {/* Hang-tag Campus Pass Card */}
        <div className="flex justify-center md:justify-end">
          <div className="group relative w-full max-w-[380px] rounded-t-md rounded-b-2xl border-2 border-[#14231B] bg-[#FBF8F1] px-5 pb-5 pt-10 shadow-[8px_8px_0_#14231B] transition-all duration-300 ease-out hover:-translate-x-0.5 hover:-translate-y-1 hover:shadow-[12px_12px_0_#B93515] md:rotate-[1.25deg] md:hover:rotate-0 motion-reduce:transition-none">
            <div
              aria-hidden="true"
              className="absolute left-1/2 top-[14px] h-[18px] w-[18px] -translate-x-1/2 rounded-full border-2 border-[#14231B] bg-[#F4EFE6] transition-colors duration-300 group-hover:bg-[#B93515]"
            />

            <div className="flex items-baseline justify-between text-xs text-[#55604F]">
              <span>Account slip</span>
              <span className="font-mono-tag">Campus verified</span>
            </div>

            <div className="mt-2 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold leading-tight tracking-tight">
                  {userName}
                </h2>
                <p className="text-xs text-[#55604F]">Secure student account</p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] border-[1.5px] border-[#14231B] bg-[#E9E1D0] text-[#B93515]">
                <ShieldCheck className="h-4 w-4" />
              </div>
            </div>

            <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-2 border-t-[1.5px] border-dashed border-[#14231B] pt-3 text-sm">
              <dt className="text-[#55604F]">Possible matches</dt>
              <dd className="font-mono-tag font-semibold text-[#B93515]">
                {matchCount}
              </dd>
              <dt className="text-[#55604F]">Pending claims</dt>
              <dd className="font-mono-tag font-semibold">{pendingClaims}</dd>
              <dt className="text-[#55604F]">Profile completion</dt>
              <dd className="font-mono-tag font-semibold">
                {profileCompletion}%
              </dd>
            </dl>
          </div>
        </div>
      </section>

      {/* ================= QUICK ACTIONS ================= */}
      <section className="border-y-2 border-[#14231B] bg-[#E9E1D0]">
        <div className="mx-auto max-w-6xl px-6 py-8 lg:px-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="font-mono-tag text-xs uppercase tracking-wider text-[#B93515]">
                Quick actions
              </span>
              <h2 className="font-display mt-1 text-[clamp(1.5rem,3vw,2.1rem)] font-extrabold leading-none tracking-[-0.03em]">
                Manage your reports &amp; claims.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-[#4A5546]">
              File a missing item report, log something you found on campus, or
              check verification status.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <ActionCard
              index="01"
              title="Report Lost Item"
              description="Tell us about an item you lost on campus and where you last saw it."
              icon={<Search className="h-5 w-5" />}
              accent="bg-[#FBE9E3] text-[#B93515]"
              buttonText="Report Lost"
              onClick={() => navigate("/report-lost")}
            />

            <ActionCard
              index="02"
              title="Register Found Item"
              description="Help another student by logging an item you found and where it is held."
              icon={<PackageCheck className="h-5 w-5" />}
              accent="bg-[#E9E1D0] text-[#14231B]"
              buttonText="Register Found"
              onClick={() => navigate("/register-found")}
            />

            <ActionCard
              index="03"
              title="My Claims"
              description="View your submitted ownership claims and track admin verification."
              icon={<FileText className="h-5 w-5" />}
              accent="bg-[#14231B] text-[#F4EFE6]"
              buttonText="View My Claims"
              onClick={() => navigate("/my-claims")}
            />
          </div>
        </div>
      </section>

      {/* ================= PRIMARY NUMBERS STRIP ================= */}
      <section className="bg-[#14231B] text-[#F4EFE6]">
        <div className="mx-auto grid max-w-6xl gap-4 px-6 py-8 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
          <StatCard
            title="Lost Reports"
            value={lostCount}
            subtitle="Reported items"
            icon={<Search className="h-5 w-5" />}
            onClick={() => navigate("/lost-items")}
          />

          <StatCard
            title="Found Items"
            value={foundCount}
            subtitle="Items registered"
            icon={<PackageCheck className="h-5 w-5" />}
            onClick={() => navigate("/found-items")}
          />

          <StatCard
            title="Possible Matches"
            value={matchCount}
            subtitle="Potential connections"
            icon={<Sparkles className="h-5 w-5" />}
            highlight
            onClick={() => navigate("/matches")}
          />

          <StatCard
            title="Recovered Items"
            value={recoveredCount}
            subtitle="Successfully recovered"
            icon={<RotateCcw className="h-5 w-5" />}
          />
        </div>
      </section>

      {/* ================= SECONDARY SUMMARY & PROFILE ================= */}
      <section className="mx-auto w-full max-w-6xl px-6 py-12 lg:px-8">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <MiniStat
            icon={<FileText className="h-5 w-5" />}
            title="Pending Claims"
            value={pendingClaims}
            description="Awaiting verification"
            onClick={() => navigate("/my-claims")}
          />

          <MiniStat
            icon={<Bell className="h-5 w-5" />}
            title="Unread Notifications"
            value={unreadCount}
            description="Need your attention"
            onClick={() => navigate("/notifications")}
          />

          <MiniStat
            icon={<TrendingUp className="h-5 w-5" />}
            title="Profile Completion"
            value={`${profileCompletion}%`}
            description="Keep your profile updated"
            onClick={() => navigate("/profile")}
          />
        </div>

        {/* Profile Completion Prompt */}
        {profileCompletion < 100 && (
          <div className="mt-8 rounded-[4px] border-2 border-[#14231B] bg-[#FBF8F1] p-6 shadow-[6px_6px_0_#14231B]">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] border-[1.5px] border-[#14231B] bg-[#FBE9E3] text-[#B93515]">
                  <UserRound className="h-5 w-5" />
                </div>

                <div>
                  <h3 className="font-display text-lg font-bold tracking-tight">
                    Complete your profile
                  </h3>
                  <p className="mt-0.5 text-sm text-[#55604F]">
                    A complete profile helps verify ownership faster and keeps
                    handovers smooth.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate("/profile")}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-[3px] bg-[#B93515] px-4 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#9E2D11]"
              >
                Complete Profile
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 border-t-[1.5px] border-dashed border-[#14231B] pt-4">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                <span className="text-[#55604F]">Profile completion</span>
                <span className="font-mono-tag text-[#B93515]">
                  {profileCompletion}%
                </span>
              </div>

              <div className="h-2.5 overflow-hidden rounded-[2px] border border-[#14231B] bg-[#E9E1D0]">
                <div
                  className="h-full bg-[#B93515] transition-all duration-500"
                  style={{ width: `${profileCompletion}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ================= RECENT ACTIVITY ================= */}
      <section className="mx-auto w-full max-w-6xl flex-1 px-6 pb-16 lg:px-8">
        <div className="rounded-[4px] border-2 border-[#14231B] bg-[#FBF8F1] p-6 shadow-[8px_8px_0_#14231B] sm:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-4 border-b-[1.5px] border-dashed border-[#14231B] pb-4">
            <div>
              <div className="flex items-center gap-2.5">
                <Activity className="h-5 w-5 text-[#B93515]" />
                <h3 className="font-display text-2xl font-bold tracking-tight">
                  Recent Activity
                </h3>
              </div>
              <p className="mt-1 text-sm text-[#55604F]">
                Your latest reports, claims and campus alerts.
              </p>
            </div>

            {recentActivity.length > 0 && (
              <button
                type="button"
                onClick={() => navigate("/notifications")}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B93515] underline-offset-4 hover:underline"
              >
                View all alerts
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>

          {recentActivity.length > 0 ? (
            <div className="divide-y divide-[#D8D1C0]">
              {recentActivity.map((activity) => (
                <button
                  key={activity.id}
                  type="button"
                  onClick={activity.action}
                  className="group flex w-full items-center gap-4 py-4 text-left transition hover:bg-[#F4EFE6]/70 sm:px-2"
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[3px] border border-[#14231B] ${activity.iconBg} ${activity.iconColor}`}
                  >
                    {activity.icon}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tag rounded-[2px] border border-[#14231B]/30 bg-[#F4EFE6] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#55604F]">
                        {activity.tag}
                      </span>
                      <p className="truncate text-sm font-bold text-[#14231B]">
                        {activity.title}
                      </p>
                    </div>

                    <p className="mt-1 truncate text-sm text-[#55604F]">
                      {activity.description}
                    </p>
                  </div>

                  <div className="hidden shrink-0 text-right sm:block">
                    <p className="font-mono-tag text-xs text-[#55604F]">
                      {formatActivityDate(activity.date)}
                    </p>
                  </div>

                  <ArrowRight className="h-4 w-4 shrink-0 text-[#55604F] transition group-hover:translate-x-0.5 group-hover:text-[#B93515]" />
                </button>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-[3px] border-2 border-[#14231B] bg-[#E9E1D0]">
                <Activity className="h-6 w-6 text-[#14231B]" />
              </div>

              <h4 className="font-display text-xl font-bold">
                No recent activity yet
              </h4>

              <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#55604F]">
                Your lost reports, found logs and claim updates will appear in
                this ledger.
              </p>

              <button
                type="button"
                onClick={() => navigate("/report-lost")}
                className="mt-6 inline-flex items-center gap-2 rounded-[3px] bg-[#B93515] px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#9E2D11]"
              >
                Create your first report
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* ================= SAFE RECOVERY ================= */}
        <div className="mt-10 rounded-[4px] border-2 border-[#14231B] bg-[#14231B] p-6 text-[#F4EFE6] shadow-[8px_8px_0_#B93515] sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 flex items-center gap-3">
                <ShieldCheck className="h-6 w-6 shrink-0 text-[#F0875F]" />
                <h3 className="font-display text-2xl font-bold tracking-tight">
                  Safe &amp; Verified Recovery
                </h3>
              </div>

              <p className="leading-relaxed text-[#C9D1C2]">
                CampusFind verifies ownership before handover. Never share
                sensitive personal information publicly—always use the official
                CampusFind verification and OTP/QR handover process.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-3 rounded-[3px] border border-[#F4EFE6]/25 bg-[#F4EFE6]/10 px-4 py-3">
              <ShieldCheck className="h-5 w-5 text-[#F0875F]" />
              <div>
                <p className="text-sm font-semibold text-[#F4EFE6]">
                  Campus Only
                </p>
                <p className="text-xs text-[#C9D1C2]">
                  Trusted student recovery
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= FOOTER ================= */}
      <footer className="border-t-2 border-[#14231B]">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-6 py-7 text-sm text-[#55604F] lg:px-8">
          <span className="font-display text-lg font-extrabold text-[#14231B]">
            CampusFind
          </span>
          <span>© 2026 CampusFind. Built for safer campus recovery.</span>
        </div>
      </footer>
    </div>
  );
};

// =====================================================
// STATISTICS CARD (DARK STRIP)
// =====================================================

const StatCard = ({
  title,
  value,
  subtitle,
  icon,
  highlight = false,
  onClick,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`group flex w-full flex-col justify-between rounded-[3px] border border-[#F4EFE6]/20 bg-[#1B2E24] p-5 text-left transition ${
        onClick
          ? "cursor-pointer hover:-translate-y-0.5 hover:border-[#F0875F]"
          : "cursor-default"
      }`}
    >
      <div className="flex items-center justify-between text-[#C9D1C2]">
        <span className="flex h-9 w-9 items-center justify-center rounded-[3px] border border-[#F4EFE6]/20 bg-[#14231B] text-[#F0875F]">
          {icon}
        </span>

        {onClick && (
          <ArrowRight className="h-4 w-4 text-[#C9D1C2] transition group-hover:translate-x-0.5 group-hover:text-[#F0875F]" />
        )}
      </div>

      <div className="mt-5 flex items-baseline gap-3">
        <span
          className={`font-display text-[42px] font-extrabold leading-none tracking-tight ${
            highlight ? "text-[#F0875F]" : "text-[#F4EFE6]"
          }`}
        >
          {value}
        </span>
      </div>

      <div className="mt-2">
        <p className="text-sm font-semibold text-[#F4EFE6]">{title}</p>
        <p className="text-xs text-[#C9D1C2]">{subtitle}</p>
      </div>
    </button>
  );
};

// =====================================================
// MINI STAT
// =====================================================

const MiniStat = ({ icon, title, value, description, onClick }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-4 rounded-[4px] border-2 border-[#14231B] bg-[#FBF8F1] p-5 text-left shadow-[5px_5px_0_#14231B] transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0_#B93515]"
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[3px] border-[1.5px] border-[#14231B] bg-[#E9E1D0] text-[#14231B] transition group-hover:bg-[#B93515] group-hover:text-white">
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#55604F]">
          {title}
        </p>

        <div className="mt-1 flex items-baseline gap-2">
          <span className="font-display text-2xl font-extrabold text-[#14231B]">
            {value}
          </span>

          <span className="truncate text-xs text-[#55604F]">
            {description}
          </span>
        </div>
      </div>

      <ArrowRight className="h-4 w-4 shrink-0 text-[#55604F] transition group-hover:translate-x-0.5 group-hover:text-[#B93515]" />
    </button>
  );
};

// =====================================================
// QUICK ACTION CARD
// =====================================================

const ActionCard = ({
  index,
  title,
  description,
  icon,
  accent,
  buttonText,
  onClick,
}) => {
  return (
    <div className="flex flex-col justify-between rounded-[4px] border-2 border-[#14231B] bg-[#FBF8F1] p-6 shadow-[6px_6px_0_#14231B] transition hover:-translate-y-0.5 hover:shadow-[8px_8px_0_#B93515]">
      <div>
        <div className="flex items-center justify-between border-b-[1.5px] border-dashed border-[#14231B] pb-4">
          <span className="font-mono-tag text-sm font-semibold text-[#B93515]">
            {index}
          </span>
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-[3px] border-[1.5px] border-[#14231B] ${accent}`}
          >
            {icon}
          </div>
        </div>

        <h3 className="font-display mt-5 text-2xl font-bold tracking-tight">
          {title}
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-[#55604F]">
          {description}
        </p>
      </div>

      <button
        type="button"
        onClick={onClick}
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-[3px] border-[1.5px] border-[#14231B] bg-[#14231B] px-4 py-2.5 text-sm font-semibold text-[#F4EFE6] transition hover:border-[#B93515] hover:bg-[#B93515]"
      >
        {buttonText}
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
};

export default Dashboard;
