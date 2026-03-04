import { defineConfig, type Plugin } from "vite"
import path from "path"

function posthogProxyPlugin(): Plugin {
  return {
    name: "posthog-api-proxy",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const match = req.url?.match(/^\/api\/insights\/(\d+)$/)
        if (!match || req.method !== "POST") return next()

        const insightId = match[1]
        const apiKey = process.env.POSTHOG_PERSONAL_API_KEY
        const projectId = process.env.POSTHOG_PROJECT_ID

        if (!apiKey || !projectId) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: "Server missing POSTHOG_PERSONAL_API_KEY or POSTHOG_PROJECT_ID" }))
          return
        }

        let body = ""
        req.on("data", (chunk: Buffer) => { body += chunk.toString() })
        req.on("end", async () => {
          try {
            const upstream = await fetch(
              `https://us.posthog.com/api/projects/${projectId}/insights/${insightId}`,
              {
                method: "PATCH",
                headers: {
                  "Authorization": `Bearer ${apiKey}`,
                  "Content-Type": "application/json",
                },
                body,
              },
            )
            res.statusCode = upstream.status
            res.setHeader("Content-Type", "application/json")
            res.end(await upstream.text())
          } catch (err) {
            res.statusCode = 502
            res.end(JSON.stringify({ error: "Upstream request failed" }))
          }
        })
      })
    },
  }
}

export default defineConfig({
  root: "web",
  envDir: "..",
  plugins: [posthogProxyPlugin()],
  resolve: {
    alias: {
      "@game": path.resolve(__dirname, "src"),
    },
  },
  server: {
    fs: {
      allow: [".."],
    },
  },
  build: {
    outDir: "../dist-web",
  },
})
