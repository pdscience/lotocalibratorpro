import {fetchRecentOfficialDraws, getCachedRecent} from '../../src/server/lotofacil';

export default async function handler(req: any, res: any) {
  const limitRaw = Array.isArray(req.query?.limit) ? req.query.limit[0] : req.query?.limit;
  const limit = Math.max(1, Math.min(20, Number(limitRaw ?? 10) || 10));
  const draws = await fetchRecentOfficialDraws(limit);
  const result = draws.length > 0 ? draws : getCachedRecent(limit);
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  res.status(200).json({draws: result});
}
