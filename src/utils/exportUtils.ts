import {analyzeGame, formatGameString} from './lotofacilMath';

export function exportGamesToCsv(
  games: number[][],
  filename: string,
  lastDraw?: number[],
  costPerGame = 3.5,
): void {
  const header = [
    'Cartao',
    'Dezenas',
    'Pares',
    'Impares',
    'Moldura',
    'Miolo',
    'Primos',
    'Soma',
    'Repetidas_Anterior',
    'Padrao_Ouro',
    'Valor_R$',
  ];

  const rows = games.map((game, idx) => {
    const stats = analyzeGame(game, lastDraw);
    return [
      String(idx + 1),
      `"${formatGameString(game)}"`,
      String(stats.pares),
      String(stats.impares),
      String(stats.moldura),
      String(stats.miolo),
      String(stats.primos),
      String(stats.soma),
      stats.repetidas !== null ? String(stats.repetidas) : '-',
      stats.isGoldStandard ? 'Sim' : 'Ajuste',
      costPerGame.toFixed(2).replace('.', ','),
    ].join(';');
  });

  const csvContent = '\uFEFF' + [header.join(';'), ...rows].join('\r\n');
  const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatCurrencyBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}
