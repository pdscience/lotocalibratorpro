export const STAT_TOOLTIPS = {
  paridade:
    'Equilíbrio entre dezenas pares e ímpares no jogo. Na Lotofácil, cerca de 75% dos sorteios ficam em 7P/8I ou 8P/7I (aceitável: 6P/9I ou 9P/6I).',
  moldura:
    'A Moldura reúne os 16 números das bordas do volante 5x5 (01–05, 06, 10, 11, 15, 16, 20, 21–25). O Miolo (C) tem os 9 números internos (07–09, 12–14, 17–19). Meta ideal: 9 a 11 na Moldura (pico em 10M/5C).',
  primos:
    'Dezenas divisíveis apenas por 1 e por elas mesmas (02, 03, 05, 07, 11, 13, 17, 19 e 23). A maioria dos concursos sorteia entre 4 e 6 números primos.',
  soma:
    'Soma dos valores das 15 dezenas do cartão. Combinações muito baixas ou altas são raras; a faixa estatística ideal fica entre 180 e 210.',
  repetidas:
    'Quantidade de dezenas do jogo que também saíram no concurso imediatamente anterior. Historicamente, a maioria dos sorteios repete de 8 a 10 dezenas (pico em 9).',
  padraoOuro:
    'Indica que o cartão atende simultaneamente às metas ideais de Pares/Ímpares, Moldura/Miolo, Primos, Soma Total (180–210) e Repetidas (8–10).',
  statusGeralAtencao:
    'O jogo é jogável, mas um ou mais filtros estão na faixa de atenção ou fora do Padrão Ouro.',
  logSubstituicao:
    'Detalha cada troca feita pelo calibrador para ajustar as repetidas entre 8 e 10, preservando sempre paridade (Par por Par / Ímpar por Ímpar), zona (Moldura/Miolo) e soma equilibrada.',
  grupo18:
    'Resumo estatístico das 18 dezenas escolhidas antes do desdobramento. Grupos com ~9–10 ímpares, 11–12 na moldura e ~11 repetidas geram cartões mais equilibrados.',
  grupo18Pares:
    'Distribuição de pares e ímpares dentro das 18 dezenas. Ter de 8 a 10 pares/ímpares facilita cartões de 15 números em 7P/8I ou 8P/7I.',
  grupo18Moldura:
    'Proporção entre bordas (Moldura - M) e centro (Miolo - C) nas 18 dezenas. O ideal no grupo fica em torno de 11 a 12 dezenas na Moldura.',
  grupo18Primos:
    'Total de números primos (02, 03, 05, 07, 11, 13, 17, 19, 23) no grupo de 18. Ter 5 a 7 primos no grupo favorece cartões com 4 a 6 primos.',
  grupo18Repetidas:
    'Quantas das 18 dezenas estiveram no último concurso informado no topo. Ter cerca de 10 a 12 repetidas ajuda os cartões a ficarem entre 8 e 10 repetidas.',
  strategyMatrix14:
    'Cobertura combinatória de 24 jogos: se as 15 sorteadas caírem dentro das 18 escolhidas, garante matematicamente pelo menos 14 acertos (com chance de 15).',
  strategyMatrix13:
    'Redução econômica em 12 jogos: acertando as 15 sorteadas dentro das 18 escolhidas, garante matematicamente prêmios de 13+ pontos, além de 11 e 12.',
  strategyFilteredGold:
    'Analisa todas as 816 combinações possíveis de 15 números dentro das 18 escolhidas e mantém apenas os jogos aprovados nos filtros estatísticos Padrão Ouro.',
  filtroPrimosExtra:
    'Quando marcado, exige que cada cartão aprovado também tenha entre 4 e 6 números primos, além de Paridade, Moldura, Soma e Repetidas.',
  simulador:
    'Testa quantos cartões gerados pontuariam (11 a 15 acertos) diante de um concurso informado ou de um sorteio simulado dentro das 18 dezenas.',
  tier11: '11 acertos: primeira faixa de premiação da Lotofácil (valor fixo).',
  tier12: '12 acertos: segunda faixa de premiação da Lotofácil (valor fixo).',
  tier13: '13 acertos: terceira faixa de premiação da Lotofácil (valor fixo).',
  tier14: '14 acertos: quarta faixa de premiação (rateio variável elevado).',
  tier15: '15 acertos: faixa principal da Lotofácil (prêmio máximo).',
  evolucaoDispersao:
    'Cada ponto representa a pontuação de um lote ou cartão salvo comparado aos últimos concursos. Pontos acima da linha tracejada verde (11+ acertos) indicam cartões premiados, ajudando a comparar qual estratégia performa melhor ao longo dos concursos.',
} as const;
