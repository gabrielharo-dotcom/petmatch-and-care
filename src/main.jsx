import React from "react"

import { createRoot, hydrateRoot } from "react-dom/client"

import App from "./App"

import { AuthProvider } from "./context/AuthContext"

import "./fonts.css"

import "./index.css"

import "./enhancements.css"
import "./landing.css"

const root = document.getElementById("root")

const application = (
  <AuthProvider>
    <App />
  </AuthProvider>
)

if (
  root.dataset.prerendered &&
  !/^#\/(panel|login|registro|compartir)/.test(location.hash)
) {
  hydrateRoot(root, application)
} else {
  createRoot(root).render(application)
}
