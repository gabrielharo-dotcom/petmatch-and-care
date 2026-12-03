import React from "react"

export default function AssistantDog() {
  return (
    <svg viewBox="0 0 132 112" aria-hidden="true">
      <ellipse cx="66" cy="103" rx="49" ry="5" fill="#261b171f" />
      <g
        className="pm-dog-body"
        stroke="#342d2b"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          className="pm-dog-tail"
          d="M95 77q18 1 26-15 5-9 7-3 3 14-15 27l-16 1Z"
          fill="#6a6862"
        />
        <path
          d="M42 66q25-17 52-4 14 8 12 24-1 12-15 12H48q-23-4-19-17Z"
          fill="#777771"
        />
        <path
          d="M44 69q4 13 24 17l23-5 6 16H38q-10-7-7-20Z"
          fill="#dbc8ac"
          stroke="none"
        />
        <path
          className="pm-dog-leg front"
          d="M45 80l-10 14q-6 1-8 8 12 4 20-2l9-15"
          fill="#e9d6b9"
        />
        <path
          className="pm-dog-leg rear"
          d="M91 80q-4 9 1 17 1 6 16 5 3-5-6-8l2-12"
          fill="#e9d6b9"
        />
        <g className="pm-dog-head">
          <path
            d="M26 30q-10-4-11-20-1-6 6-2l14 14 17-2L64 8q6-6 7 0 4 15-4 27l7 12-5 18-15 12-26-4-13-15 2-15Z"
            fill="#797974"
          />
          <path
            d="M20 13l11 12-8 2Zm41 0-8 10 10 3Z"
            fill="#c08d80"
            stroke="none"
          />
          <path
            d="M26 36l5-6 8 1 6 4m6-1 6-5 9 5"
            stroke="#f1e3ca"
            strokeWidth="4"
            fill="none"
          />
          <path
            d="M24 46l-8 4-4 10 9 2-2 5 11 1 2 6 13-2 9 4 4-7 9-1-3-7 8-4-7-8-12-4H36Z"
            fill="#e9d6b9"
          />
          <path
            d="M30 59l-5 5m13-5-3 8m17-8 4 6m1-11 8 5"
            stroke="#b8a388"
            fill="none"
          />
          <g className="pm-dog-eyes" fill="#271f1c" stroke="none">
            <ellipse cx="32" cy="41" rx="4" ry="5" />
            <ellipse cx="56" cy="41" rx="4" ry="5" />
            <circle cx="33" cy="39" r="1.3" fill="white" />
            <circle cx="57" cy="39" r="1.3" fill="white" />
          </g>
          <path
            className="pm-dog-sleep-eyes"
            d="M27 42q5 5 10 0m14 0q5 5 10 0"
            fill="none"
          />
          <path d="M37 48q7-5 14 0 1 6-7 8-7-2-7-8Z" fill="#292525" />
          <path d="M36 61q8 7 16 0" fill="none" />
          <path d="M38 74l26-6-2 16-11-2-5 8Z" fill="#c64e1c" />
        </g>
      </g>
    </svg>
  )
}
