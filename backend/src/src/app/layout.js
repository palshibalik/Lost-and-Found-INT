export const metadata = {
  title: "CampusFind API",
  description: "Next.js serverless backend API for CampusFind (Campus Lost & Found)",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0, background: "#F4EFE6", color: "#14231B" }}>
        {children}
      </body>
    </html>
  );
}
