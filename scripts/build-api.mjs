import {build} from 'esbuild';

const entryPoints = [
  'serverless/lotofacil/latest.ts',
  'serverless/lotofacil/recent.ts',
  'serverless/lotofacil/[concurso].ts',
  'serverless/ai/consult.ts',
  'serverless/sync/bets.ts',
  'serverless/version.ts',
  'serverless/debug-sources.ts',
];

await build({
  entryPoints,
  outbase: 'serverless',
  outdir: 'api',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  packages: 'external',
  logLevel: 'info',
});
