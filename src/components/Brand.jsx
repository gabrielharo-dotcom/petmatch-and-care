import React from "react"
import { PawPrint } from "lucide-react"
export default function Brand({ light = false }) {
  return (
    <a href="#/" className={"brand-link " + (light ? "light" : "")}>
      <span className="brand-symbol">
        <PawPrint size={25} strokeWidth={2.5} />
      </span>
      <span>
        PetMatch <em>& Care</em>
      </span>
    </a>
  )
}
