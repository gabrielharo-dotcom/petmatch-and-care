import chat from "./api/petmatch-chat.js"
import { defineConfig, loadEnv } from "vite"
import tailwindcss from "@tailwindcss/vite"
import fs from "node:fs"

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_")
  const privateEnv = loadEnv(mode, process.cwd(), ["GEMINI_API_KEY", "GEMINI_MODEL"])
  for (const [name, value] of Object.entries(privateEnv)) process.env[name] ??= value
  const proxy = mode === "backend" ? { "/api": "http://127.0.0.1:3001" } : undefined
  const installChat = server => { if (!proxy) server.middlewares.use("/api/petmatch-chat", chat) }
  const site = new URL(env.VITE_SITE_URL || "http://localhost:4173").origin
  const robots = `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site.replaceAll("&", "&amp;")}/</loc></url></urlset>\n`
  const headers = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(self), microphone=(self), geolocation=()",
  }
  return {
    plugins: [
      tailwindcss(),
      { name: "petmatch-chat", configureServer: installChat, configurePreviewServer: installChat },
      {
        name: "petmatch-public-metadata",
        buildStart() {
          fs.writeFileSync("public/robots.txt", robots)
          fs.writeFileSync("public/sitemap.xml", sitemap)
        },
        transformIndexHtml(html) {
          return html.replaceAll("%SITE_URL%", site)
        },
      },
    ],
    server: { host: "127.0.0.1", headers, proxy },
    preview: { host: "127.0.0.1", headers, proxy },
  }
})
