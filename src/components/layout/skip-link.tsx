"use client";

/**
 * First Tab stop on every page. Moves focus to <main> explicitly (the native
 * hash jump can be swallowed by client-side routing); the href keeps it working
 * before hydration and without JavaScript.
 */
export function SkipLink() {
  return (
    <a
      href="#main-content"
      onClick={(event) => {
        const main = document.getElementById("main-content");
        if (!main) return;
        event.preventDefault();
        main.focus();
        main.scrollIntoView();
      }}
      className="sr-only z-50 rounded-md bg-white px-3 py-2 text-sm text-abn-navy focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >
      Skip to content
    </a>
  );
}
