<script setup lang="ts">
import {computed, onMounted, ref, watch} from 'vue';
import CalibradorTab from './components/CalibradorTab.vue';
import ConsultorIAModal from './components/ConsultorIAModal.vue';
import FechamentoTab from './components/FechamentoTab.vue';
import HistoricoTab from './components/HistoricoTab.vue';
import InsightsBanner from './components/InsightsBanner.vue';
import LastDrawBar from './components/LastDrawBar.vue';
import PrintReport from './components/PrintReport.vue';
import StatsTutorialModal from './components/StatsTutorialModal.vue';
import TopNavHeader from './components/TopNavHeader.vue';
import type {AppTab, BaseGameItem, ConsultorContext} from './types';
import {useOnlineStatus} from './composables/useOnlineStatus';
import {
  deleteBetBatch,
  getAllCachedDraws,
  getAllSavedBets,
  loadStoredBaseGames,
  loadStoredLastDraw,
  saveBetBatch,
  saveDrawToCache,
  saveStoredBaseGames,
  saveStoredLastDraw,
  syncPendingBetsWithServer,
  type DrawRecord,
  type SavedBetBatch,
} from './utils/localDb';
import {
  DEFAULT_BASE_GAMES,
  MOLDURA_SET,
  analyzeGame,
  formatGameString,
  suggestBalanced18,
} from './utils/lotofacilMath';
import {buildTrendInsights, getLocalDateKey, pickDailyInsight} from './utils/dailyInsights';

const LS_DISMISSED_INSIGHT_DATE_KEY = 'loto_calibrador_dismissed_insight_date_v1';

interface PrintPayload {
  title: string;
  games: number[][];
  costPerGame: number;
}

const isOnline = useOnlineStatus();
const activeTab = ref<AppTab>('calibrador');

const lastDraw = ref<DrawRecord | null>(loadStoredLastDraw());
const baseGames = ref<BaseGameItem[]>(
  loadStoredBaseGames(DEFAULT_BASE_GAMES).map((nums, i) => ({
    id: `base-${i + 1}`,
    numbers: nums,
  })),
);

const selected18 = ref<number[]>(
  suggestBalanced18(lastDraw.value?.dezenas.length === 15 ? lastDraw.value.dezenas : undefined),
);

const savedBets = ref<SavedBetBatch[]>([]);
const cachedDraws = ref<DrawRecord[]>([]);
const isFetchingApi = ref(false);
const isLoadingRecent = ref(false);
const apiMessage = ref<string | null>(null);
const isSyncing = ref(false);
const printPayload = ref<PrintPayload | null>(null);
const isTutorialOpen = ref(false);
const consultorContext = ref<ConsultorContext | null>(null);
const insightOffset = ref(0);
const isInsightDismissedToday = ref((() => {
  try {
    return localStorage.getItem(LS_DISMISSED_INSIGHT_DATE_KEY) === getLocalDateKey();
  } catch {
    return false;
  }
})());
const hasAutoFetchedRecent = ref(false);

const refreshLocalStores = async () => {
  const [bets, draws] = await Promise.all([getAllSavedBets(), getAllCachedDraws()]);
  savedBets.value = bets;
  cachedDraws.value = draws;
};

onMounted(() => {
  void refreshLocalStores();
});

watch(isOnline, async (online) => {
  if (!online) return;
  try {
    isSyncing.value = true;
    const {syncedCount} = await syncPendingBetsWithServer();
    if (syncedCount > 0) {
      await refreshLocalStores();
    }
  } catch {
    // Silent retry on next online event
  } finally {
    isSyncing.value = false;
  }
});

const handleBaseGamesChange = (next: BaseGameItem[]) => {
  baseGames.value = next;
  saveStoredBaseGames(next.map((g) => g.numbers));
};

const handleUpdateDraw = async (draw: DrawRecord) => {
  lastDraw.value = draw;
  if (draw.dezenas.length === 15) {
    saveStoredLastDraw(draw);
    if (draw.concurso > 0) {
      await saveDrawToCache(draw);
      const draws = await getAllCachedDraws();
      cachedDraws.value = draws;
    }
  }
};

const handleFetchLatestApi = async () => {
  if (!isOnline.value) {
    apiMessage.value = 'Sem conexão no momento. Usando dados salvos no cache offline.';
    return;
  }
  isFetchingApi.value = true;
  apiMessage.value = null;
  try {
    const res = await fetch('/api/lotofacil/latest');
    if (!res.ok) throw new Error('Falha na consulta');
    const data = (await res.json()) as {
      concurso: number;
      data: string;
      dezenas: number[];
      acumulado?: boolean;
      valorEstimadoProximoConcurso?: number;
      fonte?: 'oficial-caixa' | 'api-publica' | 'cache-local';
    };
    const record: DrawRecord = {
      concurso: data.concurso,
      data: data.data,
      dezenas: data.dezenas,
      acumulado: data.acumulado,
      valorEstimadoProximoConcurso: data.valorEstimadoProximoConcurso,
      fonte: data.fonte ?? 'oficial-caixa',
      fetchedAt: new Date().toISOString(),
    };
    await handleUpdateDraw(record);
    apiMessage.value = `Concurso ${record.concurso} (${record.data}) carregado via ${
      record.fonte === 'cache-local' ? 'referência local' : 'API de loterias'
    }.`;
  } catch {
    apiMessage.value = 'Não foi possível consultar a API agora. Você pode colar os números ou carregar o exemplo.';
  } finally {
    isFetchingApi.value = false;
  }
};

const handleFetchDrawByNumber = async (concurso: number): Promise<DrawRecord | null> => {
  const res = await fetch(`/api/lotofacil/${concurso}`);
  if (!res.ok) return null;
  const data = (await res.json()) as {
    concurso: number;
    data: string;
    dezenas: number[];
    acumulado?: boolean;
    valorEstimadoProximoConcurso?: number;
    fonte?: 'oficial-caixa' | 'api-publica' | 'cache-local';
  };
  const record: DrawRecord = {
    concurso: data.concurso,
    data: data.data,
    dezenas: data.dezenas,
    acumulado: data.acumulado,
    valorEstimadoProximoConcurso: data.valorEstimadoProximoConcurso,
    fonte: data.fonte ?? 'oficial-caixa',
    fetchedAt: new Date().toISOString(),
  };
  await saveDrawToCache(record);
  const draws = await getAllCachedDraws();
  cachedDraws.value = draws;
  return record;
};

const handleFetchRecentDraws = async (): Promise<DrawRecord[]> => {
  isLoadingRecent.value = true;
  try {
    const res = await fetch('/api/lotofacil/recent?limit=10');
    if (!res.ok) return cachedDraws.value;
    const data = (await res.json()) as {
      draws?: Array<{
        concurso: number;
        data: string;
        dezenas: number[];
        acumulado?: boolean;
        valorEstimadoProximoConcurso?: number;
        fonte?: 'oficial-caixa' | 'api-publica' | 'cache-local';
      }>;
    };
    if (Array.isArray(data.draws)) {
      const fetchedAt = new Date().toISOString();
      await Promise.all(
        data.draws.map((item) =>
          saveDrawToCache({
            concurso: item.concurso,
            data: item.data,
            dezenas: item.dezenas,
            acumulado: item.acumulado,
            valorEstimadoProximoConcurso: item.valorEstimadoProximoConcurso,
            fonte: item.fonte ?? 'cache-local',
            fetchedAt,
          }),
        ),
      );
      const draws = await getAllCachedDraws();
      cachedDraws.value = draws;
      return draws;
    }
    return cachedDraws.value;
  } catch {
    return cachedDraws.value;
  } finally {
    isLoadingRecent.value = false;
  }
};

watch(isOnline, (online) => {
  if (!hasAutoFetchedRecent.value && online) {
    hasAutoFetchedRecent.value = true;
    void handleFetchRecentDraws();
  }
}, {immediate: true});

watch([activeTab, () => cachedDraws.value.length], ([tab, len]) => {
  if (tab === 'historico' && len < 3) {
    void handleFetchRecentDraws();
  }
});

const handleSaveBatchToHistory = async (
  label: string,
  source: 'Calibrador' | 'Fechamento',
  games: number[][],
  costPerGame = 3.5,
  strategyLabel?: string,
) => {
  const batch: SavedBetBatch = {
    id: `lote-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label,
    source,
    strategyLabel,
    concursoAlvo: lastDraw.value?.concurso && lastDraw.value.concurso > 0 ? lastDraw.value.concurso + 1 : undefined,
    games: games.map((g) => [...g].sort((a, b) => a - b)),
    costPerGame,
    totalCost: games.length * costPerGame,
    createdAt: new Date().toISOString(),
    syncStatus: 'pending',
  };

  await saveBetBatch(batch);
  await refreshLocalStores();

  if (isOnline.value) {
    try {
      isSyncing.value = true;
      await syncPendingBetsWithServer();
      await refreshLocalStores();
    } catch {
      // Remains queued as 'pending' for automatic sync on reconnect
    } finally {
      isSyncing.value = false;
    }
  }
};

const handleSyncNow = async () => {
  if (!isOnline.value) return;
  isSyncing.value = true;
  try {
    await syncPendingBetsWithServer();
    await refreshLocalStores();
  } finally {
    isSyncing.value = false;
  }
};

const handleDeleteBatch = async (id: string) => {
  await deleteBetBatch(id);
  await refreshLocalStores();
};

const handleSendGamesToTab1 = (incoming: number[][]) => {
  const existingKeys = new Set(baseGames.value.map((g) => formatGameString(g.numbers)));
  const newItems: BaseGameItem[] = [];
  for (const nums of incoming) {
    const key = formatGameString(nums);
    if (!existingKeys.has(key)) {
      existingKeys.add(key);
      newItems.push({
        id: `enviado-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        numbers: [...nums].sort((a, b) => a - b),
      });
    }
  }
  if (newItems.length > 0) {
    handleBaseGamesChange([...baseGames.value, ...newItems]);
  }
};

const handleLoadGamesFromHistoryToTab1 = (games: number[][]) => {
  handleBaseGamesChange(
    games.map((nums, idx) => ({
      id: `hist-${idx}-${Date.now()}`,
      numbers: [...nums].sort((a, b) => a - b),
    })),
  );
  activeTab.value = 'calibrador';
};

const handlePrintGames = (title: string, games: number[][], costPerGame = 3.5) => {
  printPayload.value = {title, games, costPerGame};
  setTimeout(() => {
    window.print();
  }, 80);
};

const findCalibradorTargetIndex = (targetLabel: string, outNum: number, inNum: number): number => {
  const match = targetLabel.match(/jogo\s*0*(\d+)/i);
  if (match) {
    const idx = Number(match[1]) - 1;
    const candidate = baseGames.value[idx];
    if (candidate && candidate.numbers.includes(outNum) && !candidate.numbers.includes(inNum)) {
      return idx;
    }
  }
  return baseGames.value.findIndex((g) => g.numbers.includes(outNum) && !g.numbers.includes(inNum));
};

const canApplyConsultorSwap = (
  mode: 'calibrador' | 'fechamento',
  targetLabel: string,
  outNum: number,
  inNum: number,
): boolean => {
  if (outNum === inNum || outNum < 1 || outNum > 25 || inNum < 1 || inNum > 25) return false;
  if (mode === 'calibrador') {
    return findCalibradorTargetIndex(targetLabel, outNum, inNum) !== -1;
  }
  return selected18.value.includes(outNum) && !selected18.value.includes(inNum);
};

const handleApplyConsultorSwap = (
  mode: 'calibrador' | 'fechamento',
  targetLabel: string,
  outNum: number,
  inNum: number,
): boolean => {
  if (!canApplyConsultorSwap(mode, targetLabel, outNum, inNum)) return false;

  if (mode === 'calibrador') {
    const idx = findCalibradorTargetIndex(targetLabel, outNum, inNum);
    if (idx === -1) return false;
    const refDraw = lastDraw.value?.dezenas.length === 15 ? lastDraw.value.dezenas : undefined;

    const updated = baseGames.value.map((g, i) => {
      if (i !== idx) return g;
      const nextNumbers = g.numbers
        .map((n) => (n === outNum ? inNum : n))
        .sort((a, b) => a - b);
      const beforeStats = analyzeGame(g.numbers, refDraw);
      const afterStats = analyzeGame(nextNumbers, refDraw);
      return {
        ...g,
        numbers: nextNumbers,
        lastCalibration: {
          calibrated: nextNumbers,
          swaps: [
            {
              out: outNum,
              in: inNum,
              parity: inNum % 2 === 0 ? ('Par' as const) : ('Ímpar' as const),
              zone: MOLDURA_SET.has(inNum) ? ('Moldura' as const) : ('Miolo' as const),
            },
          ],
          changed: true,
          beforeRepetidas: beforeStats.repetidas ?? 0,
          afterRepetidas: afterStats.repetidas ?? 0,
          beforeSoma: beforeStats.soma,
          afterSoma: afterStats.soma,
          reason: 'Ajuste aplicado pelo Consultor IA',
        },
      };
    });

    handleBaseGamesChange(updated);
    if (consultorContext.value && consultorContext.value.mode === 'calibrador') {
      consultorContext.value = {...consultorContext.value, games: updated.map((g) => g.numbers)};
    }
    return true;
  }

  const nextSelected18 = selected18.value
    .map((n) => (n === outNum ? inNum : n))
    .sort((a, b) => a - b);
  selected18.value = nextSelected18;
  if (consultorContext.value && consultorContext.value.mode === 'fechamento') {
    consultorContext.value = {...consultorContext.value, selected18: nextSelected18};
  }
  return true;
};

const insightsBundle = computed(() => buildTrendInsights(cachedDraws.value));
const dailyInsightPick = computed(() =>
  pickDailyInsight(insightsBundle.value.insights, new Date(), insightOffset.value),
);

const handleDismissInsightToday = () => {
  isInsightDismissedToday.value = true;
  try {
    localStorage.setItem(LS_DISMISSED_INSIGHT_DATE_KEY, getLocalDateKey());
  } catch {
    // Ignore storage failures in restricted contexts
  }
};

const pendingSyncCount = computed(() => savedBets.value.filter((b) => b.syncStatus === 'pending').length);
const activeDrawNumbers = computed(() => lastDraw.value?.dezenas ?? []);
</script>

<template>
  <div id="top" class="min-h-screen bg-[#0b0d14] text-slate-100 flex flex-col">
    <TopNavHeader
      :active-tab="activeTab"
      :pending-sync-count="pendingSyncCount"
      :is-online="isOnline"
      @tab-change="activeTab = $event"
    />

    <LastDrawBar
      :last-draw="lastDraw"
      :is-fetching-api="isFetchingApi"
      :api-message="apiMessage"
      @update-draw="handleUpdateDraw"
      @fetch-latest-api="handleFetchLatestApi"
    />

    <main class="no-print mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:py-8">
      <InsightsBanner
        v-if="!isInsightDismissedToday"
        :insight="dailyInsightPick.insight"
        :index="dailyInsightPick.index"
        :total="dailyInsightPick.total"
        :is-loading="isLoadingRecent"
        :show-historico-action="activeTab !== 'historico'"
        @prev="insightOffset -= 1"
        @next="insightOffset += 1"
        @open-historico="activeTab = 'historico'"
        @dismiss-today="handleDismissInsightToday"
      />

      <CalibradorTab
        v-if="activeTab === 'calibrador'"
        :games="baseGames"
        :last-draw-numbers="activeDrawNumbers"
        :last-draw-concurso="lastDraw?.concurso"
        @change-games="handleBaseGamesChange"
        @save-batch-to-history="(label, source, g, cost, strat) => handleSaveBatchToHistory(label, source, g, cost, strat)"
        @print-games="(title, g) => handlePrintGames(title, g)"
        @open-tutorial="isTutorialOpen = true"
        @open-consultor-i-a="consultorContext = { mode: 'calibrador', games: baseGames.map((g) => g.numbers), strategyLabel: 'Calibrador & Jogos Base' }"
      />

      <FechamentoTab
        v-else-if="activeTab === 'fechamento'"
        :last-draw-numbers="activeDrawNumbers"
        :last-draw-concurso="lastDraw?.concurso"
        :selected18="selected18"
        @change-selected18="selected18 = $event"
        @send-games-to-tab1="handleSendGamesToTab1"
        @save-batch-to-history="handleSaveBatchToHistory"
        @print-games="handlePrintGames"
        @open-tutorial="isTutorialOpen = true"
        @open-consultor-i-a="(payload) => (consultorContext = { mode: 'fechamento', selected18: payload.selected18, games: payload.games, strategyLabel: payload.strategyLabel })"
      />

      <HistoricoTab
        v-else
        :saved-bets="savedBets"
        :cached-draws="cachedDraws"
        :active-last-draw="lastDraw"
        :pending-sync-count="pendingSyncCount"
        :is-online="isOnline"
        :is-syncing="isSyncing"
        :is-loading-recent="isLoadingRecent"
        @sync-now="handleSyncNow"
        @delete-batch="handleDeleteBatch"
        @fetch-recent-draws="handleFetchRecentDraws"
        @load-games-to-tab1="handleLoadGamesFromHistoryToTab1"
        @print-games="handlePrintGames"
      />
    </main>

    <footer class="no-print border-t border-slate-800/80 py-5">
      <div class="mx-auto max-w-[1280px] px-4 sm:px-6 text-center text-xs text-slate-500">
        <p>
          <span class="font-semibold text-slate-400">Disclaimer:</span> Esta plataforma utiliza estatística e matemática combinatória para organização de jogos. A Lotofácil é um jogo de azar; não existem garantias de lucro.
        </p>
        <p class="mt-2 text-slate-600">LotoCalibrador Pro · Uso pessoal/local · Dados salvos no seu navegador</p>
      </div>
    </footer>

    <PrintReport
      :title="printPayload?.title ?? ''"
      :games="printPayload?.games ?? []"
      :cost-per-game="printPayload?.costPerGame ?? 3.5"
      :reference-label="lastDraw?.concurso ? `Conc. ${lastDraw.concurso} (${lastDraw.data})` : undefined"
    />

    <StatsTutorialModal :open="isTutorialOpen" @close="isTutorialOpen = false" />

    <ConsultorIAModal
      :open="consultorContext !== null"
      :context="consultorContext"
      :last-draw="lastDraw"
      :recent-draws="cachedDraws"
      :on-ensure-recent-draws="handleFetchRecentDraws"
      :can-apply-swap="canApplyConsultorSwap"
      :on-apply-swap="handleApplyConsultorSwap"
      @close="consultorContext = null"
    />
  </div>
</template>
