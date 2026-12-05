export default function handler(req: any, res: any) {
  if (req.method === 'GET') {
    res.status(200).json({bets: []});
    return;
  }
  if (req.method === 'POST') {
    const body = req.body as {batches?: Array<{id?: string}>} | undefined;
    const syncedIds = Array.isArray(body?.batches)
      ? body!.batches.map((b) => String(b?.id ?? '')).filter(Boolean)
      : [];
    res.status(200).json({syncedIds, syncedAt: new Date().toISOString(), totalStored: 0});
    return;
  }
  res.setHeader('Allow', 'GET, POST');
  res.status(405).json({error: 'Method not allowed'});
}
