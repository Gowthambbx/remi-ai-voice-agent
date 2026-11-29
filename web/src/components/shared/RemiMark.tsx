import { useId } from "react";

/** The Remi logo mark (from remi logo.svg). Filled with the brand gradient, or a flat colour via `color`. */
export function RemiMark({ size = 20, color, className }: { size?: number; color?: string; className?: string }) {
  const id = useId().replace(/:/g, "");
  const fill = color ?? `url(#remi-g-${id})`;
  return (
    <svg width={size} height={(size * 498) / 471} viewBox="0 0 471 498" fill="none" className={className} aria-hidden>
      {!color && (
        <defs>
          <linearGradient id={`remi-g-${id}`} x1="0" y1="498" x2="471" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#4DA3FF" />
            <stop offset="1" stopColor="#8275FF" />
          </linearGradient>
        </defs>
      )}
      <path d="M286.609 186.26C319.071 81.9545 161.77 18.6261 79.0615 0L462.845 0.080125C467.928 16.6864 469.788 33.6416 469.788 47.3613C462.845 246.601 302.199 288.264 227.405 282.715C259.335 244.399 280.178 202.447 286.609 186.26Z" fill={fill} />
      <path d="M235.849 497.362C83.8495 342.162 197 216.159 272.576 172.557C244.956 164.714 184.584 181.159 157.85 190.362C0.249893 253.562 -9.81677 421.362 4.84989 497.362H235.849Z" fill={fill} />
      <path d="M470.849 295.361C338.849 429.761 231.849 331.361 194.849 265.361C189.249 296.561 201.183 338.361 207.849 355.361C271.849 496.961 409.849 506.361 470.849 493.361V295.361Z" fill={fill} />
    </svg>
  );
}
