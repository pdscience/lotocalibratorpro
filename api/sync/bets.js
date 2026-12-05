// serverless/sync/bets.ts
function handler(req, res) {
  if (req.method === "GET") {
    res.status(200).json({ bets: [] });
    return;
  }
  if (req.method === "POST") {
    const body = req.body;
    const syncedIds = Array.isArray(body?.batches) ? body.batches.map((b) => String(b?.id ?? "")).filter(Boolean) : [];
    res.status(200).json({ syncedIds, syncedAt: (/* @__PURE__ */ new Date()).toISOString(), totalStored: 0 });
    return;
  }
  res.setHeader("Allow", "GET, POST");
  res.status(405).json({ error: "Method not allowed" });
}
export {
  handler as default
};
