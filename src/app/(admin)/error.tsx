"use client";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="panel">
      <span className="label">SOMETHING WENT WRONG</span>
      <h2>We couldn’t load this page.</h2>
      <p>{error.message || "An unexpected error occurred."}</p>
      <button className="primary" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
