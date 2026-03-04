import type { VercelRequest, VercelResponse } from "@vercel/node"

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" })
  }

  const { id } = req.query
  const apiKey = process.env.POSTHOG_PERSONAL_API_KEY
  const projectId = process.env.POSTHOG_PROJECT_ID

  if (!apiKey || !projectId) {
    return res.status(500).json({ error: "Server missing POSTHOG_PERSONAL_API_KEY or POSTHOG_PROJECT_ID" })
  }

  const upstream = await fetch(
    `https://us.posthog.com/api/projects/${projectId}/insights/${id}`,
    {
      method: "PATCH",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(req.body),
    },
  )

  res.status(upstream.status).json(await upstream.json())
}
