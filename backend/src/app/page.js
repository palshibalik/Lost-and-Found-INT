export default function HomePage() {
  return (
    <main style={{ maxWidth: 720, margin: "64px auto", padding: "0 24px" }}>
      <h1 style={{ fontSize: 32, marginBottom: 8 }}>CampusFind API</h1>
      <p style={{ color: "#475569", lineHeight: 1.6 }}>
        Next.js App Router backend service for CampusFind is running. Check{" "}
        <code>/api/health</code> for database and service readiness.
      </p>
    </main>
  );
}
