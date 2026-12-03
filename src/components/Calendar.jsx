import React from "react"
import { day } from "../data/demo"
export default function Calendar({ value, onChange }) {
  return (
    <div className="calendar" aria-label="Calendario semanal">
      {Array.from({ length: 7 }, (_, i) => (
        <button
          key={i}
          className={value === day(i) ? "primary" : ""}
          onClick={() => onChange(day(i))}
        >
          {new Date(day(i) + "T12:00:00").toLocaleDateString("es-PE", {
            weekday: "short",
            day: "numeric",
          })}
        </button>
      ))}
    </div>
  )
}
