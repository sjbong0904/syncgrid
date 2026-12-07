/** SyncGrid emblem: a play triangle cut into a 2x2 grid. Same drawing as src/app/icon.svg. */
export function SyncGridMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path fill="#e11d48" d="M14 10l16 8v16H14zM34 20l24 12-4 2H34zM14 38h16v8l-16 8zM34 38h12l-12 6z" />
    </svg>
  );
}
