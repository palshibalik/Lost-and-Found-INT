import { Link } from "react-router-dom";
import { Check } from "lucide-react";

const steps = [
  {
    title: "Report what’s lost",
    text: "Say what it is, where you last had it, and any detail only the owner would know.",
  },
  {
    title: "Register what you found",
    text: "Add a photo, the spot you found it and where you’re keeping it safe.",
  },
  {
    title: "We suggest matches",
    text: "Category, place, time and description are compared, so you don’t scroll group chats.",
  },
  {
    title: "Verify, then hand over",
    text: "Ownership is checked first. The final handover uses an OTP or QR code.",
  },
];

const features = [
  ["Smart matching", "Possible matches from category, location, time and description."],
  ["Ownership questions", "Claimants answer private questions before anything is released."],
  ["Campus accounts only", "Verified users cut down on fake reports and false claims."],
  ["Where it is, always", "Lost spot, found spot and the desk currently holding it."],
  ["Students, staff, security", "Everyone who can help recover an item works in the same place."],
  ["Every step tracked", "From possible match to verified handover, nothing goes missing twice."],
];

const securityPoints = [
  "Verified campus accounts",
  "Private ownership questions",
  "Admin and security approval",
  "OTP or QR handover",
];

const journey = [
  "Lost / found report",
  "Smart match detected",
  "Owner claim submitted",
  "Ownership verified",
  "Admin approval",
];

function Home() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F4EFE6] text-[#14231B]">
      {/* ================= NAVBAR ================= */}
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-5 lg:px-8">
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

        <div className="flex flex-wrap items-center gap-x-7 gap-y-3 text-[15px] font-medium">
          <a href="#how-it-works" className="transition hover:text-[#B93515]">How it works</a>
          <a href="#features" className="transition hover:text-[#B93515]">Features</a>
          <a href="#security" className="transition hover:text-[#B93515]">Security</a>
          <Link
            to="/login"
            className="rounded bg-[#B93515] px-6 py-2.5 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#9E2D11]"
          >
            Sign in
          </Link>
        </div>
      </nav>

      {/*Hero section*/}
      <header className="mx-auto grid max-w-6xl items-center gap-14 px-6 pb-20 pt-12 md:grid-cols-2 lg:px-8">
        <div>
          <h1 className="font-display text-[clamp(3rem,7vw,5.75rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
            Lost it?
            <br />
            Someone’s probably holding it.
          </h1>

          <p className="mt-7 max-w-md text-[19px] leading-relaxed text-[#55604F]">
            Report what you lost, register what you found, and let CampusFind
            line them up. Nothing changes hands until ownership is checked.
          </p>

        </div>

        {/* Hang-tag sample card */}
        <div className="flex justify-center">
          <div
            tabIndex={0}
            className="group relative w-full max-w-[400px] rotate-[2.5deg] cursor-pointer rounded-t-md rounded-b-2xl border-2 border-[#14231B] bg-[#FBF8F1] px-7 pb-7 pt-14 shadow-[10px_10px_0_#14231B] outline-none transition-all duration-300 ease-out hover:-translate-x-1 hover:-translate-y-2 hover:rotate-0 hover:shadow-[16px_16px_0_#B93515] focus-visible:-translate-x-1 focus-visible:-translate-y-2 focus-visible:rotate-0 focus-visible:shadow-[16px_16px_0_#B93515] motion-reduce:transition-none"
          >
            <div className="absolute left-1/2 top-[18px] h-[22px] w-[22px] -translate-x-1/2 rounded-full border-2 border-[#14231B] bg-[#F4EFE6] transition-colors duration-300 group-hover:bg-[#B93515] group-focus-visible:bg-[#B93515]" />

            <div className="flex items-baseline justify-between text-xs text-[#55604F]">
              <span>Found item</span>
              <span className="font-mono-tag">No. 0412 (sample)</span>
            </div>

            <h2 className="font-display mb-4 mt-2 text-[30px] font-bold leading-[1.05] tracking-tight">
              Black laptop sleeve, grey zip
            </h2>

            <dl className="grid grid-cols-[88px_1fr] gap-y-2.5 border-t-[1.5px] border-dashed border-[#14231B] py-4 text-[15px]">
              <dt className="pt-0.5 text-xs text-[#55604F]">Found at</dt>
              <dd>Library, second floor</dd>
              <dt className="pt-0.5 text-xs text-[#55604F]">Held at</dt>
              <dd>Security desk</dd>
              <dt className="pt-0.5 text-xs text-[#55604F]">Status</dt>
              <dd className="font-semibold text-[#B93515]">
                <span className="group-hover:hidden group-focus-visible:hidden">
                  Possible match found
                </span>
                <span className="hidden group-hover:inline group-focus-visible:inline">
                  Verified, ready for handover
                </span>
              </dd>
            </dl>

            <div className="flex items-center gap-2 border-t-[1.5px] border-dashed border-[#14231B] pt-4 text-[13px] font-semibold">
              <span className="rounded-[3px] border-[1.5px] border-[#14231B] bg-[#14231B] px-2.5 py-[3px] text-[#F4EFE6]">
                Claim
              </span>
              <span aria-hidden="true">→</span>
              <span className="rounded-[3px] border-[1.5px] border-[#14231B] px-2.5 py-[3px] transition-colors delay-150 duration-300 group-hover:bg-[#14231B] group-hover:text-[#F4EFE6] group-focus-visible:bg-[#14231B] group-focus-visible:text-[#F4EFE6] motion-reduce:transition-none">
                Verify
              </span>
              <span aria-hidden="true">→</span>
              <span className="rounded-[3px] border-[1.5px] border-[#14231B] px-2.5 py-[3px] transition-colors delay-300 duration-300 group-hover:border-[#B93515] group-hover:bg-[#B93515] group-hover:text-white group-focus-visible:border-[#B93515] group-focus-visible:bg-[#B93515] group-focus-visible:text-white motion-reduce:transition-none">
                Handover
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ================= NUMBERS STRIP ================= */}
      <section className="bg-[#14231B] text-[#F4EFE6]">
        <div className="mx-auto grid max-w-6xl gap-6 px-6 py-6 sm:grid-cols-3 lg:px-8">
          <Stat value="124" label="Lost reports" />
          <Stat value="87" label="Found items" />
          <Stat value="65" label="Back with owners" highlight />
        </div>
      </section>

      {/* ================= HOW IT WORKS ================= */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-6 py-28 lg:px-8">
        <h2 className="font-display mb-14 max-w-2xl text-[clamp(2.25rem,4.5vw,3.5rem)] font-extrabold leading-none tracking-[-0.035em]">
          From “where is it?” to handed back.
        </h2>

        <ol className="grid gap-x-14 gap-y-12 sm:grid-cols-2">
          {steps.map((step, i) => (
            <li key={step.title} className="border-t-2 border-[#14231B] pt-5">
              <span className="font-mono-tag text-sm text-[#B93515]">
                {String(i + 1).padStart(2, "0")}
              </span>
              <h3 className="font-display mb-2 mt-3 text-[28px] font-bold tracking-tight">
                {step.title}
              </h3>
              <p className="max-w-sm leading-relaxed text-[#55604F]">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ================= FEATURES ================= */}
      <section id="features" className="bg-[#E9E1D0]">
        <div className="mx-auto max-w-6xl px-6 py-24 lg:px-8">
          <h2 className="font-display mb-14 max-w-2xl text-[clamp(2.1rem,4.2vw,3.25rem)] font-extrabold leading-none tracking-[-0.035em]">
            More than a database of lost things.
          </h2>

          <div className="grid gap-x-14 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(([title, text]) => (
              <div key={title} className="border-t-2 border-[#14231B] pb-10 pt-5">
                <h3 className="font-display mb-2 text-2xl font-bold tracking-tight">{title}</h3>
                <p className="leading-relaxed text-[#4A5546]">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= SECURITY ================= */}
      <section id="security" className="bg-[#14231B] text-[#F4EFE6]">
        <div className="mx-auto grid max-w-6xl items-center gap-16 px-6 py-28 md:grid-cols-2 lg:px-8">
          <div>
            <h2 className="font-display text-[clamp(2.1rem,4.2vw,3.25rem)] font-extrabold leading-none tracking-[-0.035em]">
              A match is not a handover.
            </h2>

            <p className="mb-8 mt-6 max-w-md text-lg leading-relaxed text-[#C9D1C2]">
              Finding a possible match never releases the item. Ownership has to
              be verified, and an admin approves, before it goes home.
            </p>

            <ul className="grid gap-3.5 text-[17px]">
              {securityPoints.map((point) => (
                <li key={point} className="flex items-center gap-3">
                  <Check size={20} strokeWidth={2.6} className="shrink-0 text-[#F0875F]" />
                  {point}
                </li>
              ))}
            </ul>
          </div>

          {/* Recovery log */}
          <div className="mx-auto w-full max-w-[440px] rounded bg-[#F4EFE6] px-7 py-8 text-[#14231B]">
            <div className="flex items-baseline justify-between border-b-[1.5px] border-dashed border-[#14231B] pb-3.5 text-sm font-semibold">
              <span>Recovery log</span>
              <span className="text-xs font-normal text-[#55604F]">Sample</span>
            </div>

            <ol className="text-base">
              {journey.map((item, i) => (
                <li
                  key={item}
                  className="flex items-center justify-between border-b border-[#D8D1C0] py-3.5"
                >
                  <span>{item}</span>
                  <span className="font-mono-tag text-xs text-[#55604F]">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </li>
              ))}
              <li className="flex items-center justify-between pt-4 font-bold">
                <span>Item returned</span>
                <span className="rounded-[3px] bg-[#B93515] px-2.5 py-1 text-xs text-white">
                  Done
                </span>
              </li>
            </ol>
          </div>
        </div>
      </section>

      {/* ================= CTA ================= */}
      <section className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-10 px-6 py-24 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-[clamp(2.5rem,6vw,4.75rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
            Skip the scattered group chats.
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-[#55604F]">
            Report it, see possible matches, and get it back the safe way.
          </p>
        </div>

        <Link
          to="/register"
          className="rounded bg-[#B93515] px-8 py-[18px] text-[17px] font-semibold text-white transition hover:-translate-y-0.5"
        >
          Join CampusFind
        </Link>
      </section>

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

function Stat({ value, label, highlight = false }) {
  return (
    <div className="flex items-baseline gap-3.5">
      <span
        className={`font-display text-[44px] font-extrabold tracking-tight ${
          highlight ? "text-[#F0875F]" : ""
        }`}
      >
        {value}
      </span>
      <span className="text-sm text-[#C9D1C2]">{label}</span>
    </div>
  );
}

export default Home;