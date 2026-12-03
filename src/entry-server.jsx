import React from "react"

import { renderToString } from "react-dom/server"

import App from "./App"

import { AuthProvider } from "./context/AuthContext"

export function render() {
  return renderToString(
    <AuthProvider>
      <App />
    </AuthProvider>,
  )
}
