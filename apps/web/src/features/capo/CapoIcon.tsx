export function CapoIcon({ className }: { className?: string }) {
  return (
    <svg
      role="img"
      aria-label="capo icon: a cream fedora with an oxblood band"
      viewBox="0 0 96 96"
      className={className}
    >
      <rect width="96" height="96" fill="#1C1C1E" />
      <ellipse cx="48" cy="63" rx="35" ry="7" fill="#F4EBDD" />
      <path d="M28 61 C28 41 34 30 42 30 C45 30 46 33 48 33 C50 33 51 30 54 30 C62 30 68 41 68 61 Z" fill="#F4EBDD" />
      <path d="M28.6 51 C40 54.5 56 54.5 67.4 51 L68 61 H28 Z" fill="#7A1F1F" />
    </svg>
  );
}
