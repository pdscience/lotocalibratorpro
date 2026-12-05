import {fetchOfficialDrawByConcurso, getCachedByConcurso} from '../../src/server/lotofacil';

export default async function handler(req: any, res: any) {
  const raw = Array.isArray(req.query?.concurso) ? req.query.concurso[0] : req.query?.concurso;
  const concursoNum = Number(String(raw ?? '').trim());
  if (!Number.isInteger(concursoNum) || concursoNum <= 0) {
    res.status(400).json({error: 'Número de concurso inválido.'});
    return;
  }
  const live = await fetchOfficialDrawByConcurso(concursoNum);
  if (live) {
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    res.status(200).json(live);
    return;
  }
  const fallback = getCachedByConcurso(concursoNum);
  if (fallback) {
    res.status(200).json(fallback);
    return;
  }
  res.status(404).json({error: `Concurso ${concursoNum} não encontrado na API oficial nem no cache offline.`});
}
