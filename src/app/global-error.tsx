"use client";

/** Last-resort error page when the root layout itself fails. No details are shown. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          background: "#f5f9fa",
          color: "#001a29",
          padding: "3rem",
        }}
      >
        <h1 style={{ color: "#004974" }}>TalentScope is temporarily unavailable</h1>
        <p>Please try again in a moment.</p>
        {error.digest ? (
          <p style={{ fontFamily: "monospace", fontSize: 12 }}>Reference: {error.digest}</p>
        ) : null}
      </body>
    </html>
  );
}
