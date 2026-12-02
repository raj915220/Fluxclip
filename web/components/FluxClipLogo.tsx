export function FluxClipMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Top accent bar */}
      <path
        d="M8.5 5.5C9.0 4.6 9.9 4 11.0 4H26.5C27.4 4 28.0 4.9 27.5 5.7L25.6 9.1C25.1 9.9 24.2 10.5 23.2 10.5H7.7C6.8 10.5 6.2 9.6 6.7 8.8L8.5 5.5Z"
        fill="var(--color-accent)"
      />
      {/* Middle accent bar */}
      <path
        d="M6.2 14.0C6.7 13.1 7.6 12.5 8.7 12.5H20.8C21.7 12.5 22.3 13.4 21.8 14.2L19.9 17.6C19.4 18.4 18.5 19.0 17.5 19.0H5.4C4.5 19.0 3.9 18.1 4.4 17.3L6.2 14.0Z"
        fill="var(--color-accent)"
      />
      {/* Bottom light/contrast bar */}
      <path
        d="M4.0 22.5C4.5 21.6 5.4 21.0 6.5 21.0H12.8C13.7 21.0 14.3 21.9 13.8 22.7L11.9 26.1C11.4 26.9 10.5 27.5 9.5 27.5H3.2C2.3 27.5 1.7 26.6 2.2 25.8L4.0 22.5Z"
        fill="#ededed"
      />
    </svg>
  );
}

export default function FluxClipLogo({ size = 24 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <FluxClipMark size={size} />
      <span className="text-[17px] font-semibold tracking-tight text-white">FluxClip</span>
    </span>
  );
}
