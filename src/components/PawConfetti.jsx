import React from "react"
export default function PawConfetti({ active }) {
  return active ? (
    <div className="paw-rain" aria-hidden="true">
      {Array.from({ length: 30 }, (_, i) => (
        <svg
          key={i}
          viewBox="0 0 32 32"
          style={{
            left: ((i * 37) % 100) + "%",
            animationDelay: (i % 7) * 0.08 + "s",
          }}
        >
          <ellipse cx="16" cy="23" rx="10" ry="7" />
          <ellipse cx="5" cy="13" rx="4" ry="5" />
          <ellipse cx="12" cy="6" rx="4" ry="5" />
          <ellipse cx="22" cy="6" rx="4" ry="5" />
          <ellipse cx="28" cy="14" rx="4" ry="5" />
        </svg>
      ))}
    </div>
  ) : null
}
