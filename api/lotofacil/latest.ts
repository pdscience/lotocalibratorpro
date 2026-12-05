import {fetchLatestOfficialDraw, getCachedLatest} from '../../src/server/lotofacil';

export default async function handler(_req: any, res: any) {
  const draw = (await fetchLatestOfficialDraw()) ?? getCachedLatest();
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  res.status(200).json(draw);
}
