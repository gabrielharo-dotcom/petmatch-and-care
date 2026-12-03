import fs from "node:fs/promises"

import { createServer } from "vite"

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  mode: process.argv[2] || "production",
})

try {
  const { render } = await server.ssrLoadModule("/src/entry-server.jsx")

  let html = await fs.readFile("dist/index.html", "utf8")

  const styles = (await fs.readdir("dist/assets")).filter((file) =>
    file.endsWith(".css"),
  )

  html = html.replace(
    "</head>",
    styles
      .map((file) => `<link rel="stylesheet" href="/assets/${file}" />`)
      .join("") + "</head>",
  )

  await fs.writeFile(
    "dist/index.html",
    html.replace(
      '<div id="root"></div>',
      `<div id="root" data-prerendered="true">${render()}</div>`,
    ),
  )

  console.log("Portada prerenderizada para buscadores y carga inicial.")
} finally {
  await server.close()
}
