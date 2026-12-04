<script setup lang="ts">
import {computed, ref} from 'vue';
import {Scatter} from 'vue-chartjs';
import {Chart as ChartJS, LinearScale, PointElement, Tooltip, Legend, type ChartData, type ChartOptions} from 'chart.js';
import {Award, RefreshCw, ScatterChart as ScatterIcon} from 'lucide-vue-next';
import {buildPerformanceScatterSeries, computeStrategyRankings, normalizeOrderedDraws, STRATEGY_META, STRATEGY_ORDER, type PerformanceScatterPoint, type ScatterMode, type StrategyKey} from '../utils/historyAnalytics';
import type {DrawRecord, SavedBetBatch} from '../utils/localDb';
import {STAT_TOOLTIPS} from '../utils/statTooltips';
import InfoTooltip from './InfoTooltip.vue';
import StatusBadge from './StatusBadge.vue';

ChartJS.register(LinearScale, PointElement, Tooltip, Legend);

const props = defineProps<{
  savedBets: SavedBetBatch[];
  cachedDraws: DrawRecord[];
  activeLastDraw: DrawRecord | null;
  isLoadingRecent: boolean;
}>();
const emit = defineEmits<{(e: 'load-recent-draws'): void}>();

const mode = ref<ScatterMode>('max');
const windowSize = ref(10);
const selectedStrategy = ref<'all' | StrategyKey>('all');
const pinnedPoint = ref<PerformanceScatterPoint | null>(null);

const eligibleCount = computed(() => props.savedBets.filter((b) => b.concursoAlvo && b.games.length > 0).length);
const orderedDraws = computed(() => normalizeOrderedDraws(props.cachedDraws, props.activeLastDraw, 30));
const viewDraws = computed(() => {
  if (mode.value === 'max') return orderedDraws.value; // "Histórico Total" uses max mode over all
  return orderedDraws.value.slice(-windowSize.value);
});
const isLastN = ref(false);
const activePoints = computed(() => {
  const draws = isLastN.value ? orderedDraws.value.slice(-windowSize.value) : orderedDraws.value;
  const series = buildPerformanceScatterSeries(props.savedBets, draws, mode.value).series;
  return series.flatMap((s) => s.points);
});
const rankings = computed(() => computeStrategyRankings(props.savedBets, isLastN.value ? orderedDraws.value.slice(-windowSize.value) : orderedDraws.value));
const filteredPoints = computed(() => selectedStrategy.value === 'all' ? activePoints.value : activePoints.value.filter((p) => p.strategyKey === selectedStrategy.value));
const highlighted = computed(() => pinnedPoint.value ?? (filteredPoints.value.length > 0 ? filteredPoints.value[filteredPoints.value.length - 1] : null));

const STRATEGY_COLOR: Record<StrategyKey, string> = {calibrado_auto: STRATEGY_META.calibrado_auto.color, padrao_ouro: STRATEGY_META.padrao_ouro.color, matriz_14: STRATEGY_META.matriz_14.color, matriz_13: STRATEGY_META.matriz_13.color, completo_filtrado: STRATEGY_META.completo_filtrado.color, base_manual: STRATEGY_META.base_manual.color};
const strategiesPresent = computed(() => STRATEGY_ORDER.filter((k) => activePoints.value.some((p) => p.strategyKey === k)));

const chartData = computed<ChartData<'scatter'>>(() => ({
  datasets: strategiesPresent.value.map((s) => ({
    label: STRATEGY_META[s].label,
    data: filteredPoints.value.filter((p) => p.strategyKey === s).map((p) => ({x: p.x, y: p.y, _p: p as any})),
    backgroundColor: STRATEGY_COLOR[s],
    pointRadius: 4,
    pointHoverRadius: 6,
  })),
}));

const chartOptions = computed<ChartOptions<'scatter'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: false,
  parsing: false,
  plugins: {
    legend: {display: false},
    tooltip: {
      callbacks: {
        label: (ctx: any) => {
          const p = (ctx.raw?._p ?? null) as PerformanceScatterPoint | null;
          if (!p) return '';
          return `${p.strategyName} | Conc ${p.concurso} | ${p.y} pts`;
        },
      },
    },
  },
  scales: {
    x: {type: 'linear', min: -0.5, max: Math.max(5, (isLastN.value ? viewDraws.value.length : orderedDraws.value.length) - 0.5), ticks: {stepSize: 1, color: '#94a3b8', callback: (v: any) => {
      const draws = isLastN.value ? orderedDraws.value.slice(-windowSize.value) : orderedDraws.value;
      const d = draws[Math.round(Number(v))];
      return d ? String(d.concurso) : '';
    }}, grid: {color: 'rgba(148,163,184,0.12)'}, title: {display: true, text: 'Concursos (ordem cronológica)', color: '#94a3b8'}},
    y: {type: 'linear', min: 0, max: 15, ticks: {stepSize: 1, color: '#94a3b8'}, grid: {color: 'rgba(148,163,184,0.12)'}, title: {display: true, text: 'Acertos (melhor do lote)', color: '#94a3b8'}},
  },
  onClick: (_e: any, els: any[], chart: any) => {
    if (!els.length) { pinnedPoint.value = null; return; }
    const el = els[0];
    const raw = chart.data.datasets[el.datasetIndex].data[el.index] as any;
    pinnedPoint.value = raw?._p ?? null;
  },
}));
</script>

<template>
  <section data-testid="performance-scatter-section" class="rounded-xl border border-slate-800/90 bg-[#131722] p-5 space-y-4">
    <div class="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
      <div>
        <div class="flex items-center gap-2">
          <ScatterIcon class="h-4 w-4 text-violet-400" aria-hidden="true" />
          <h2 class="font-display text-lg font-semibold text-white">Análise de Desempenho por Estratégia</h2>
          <InfoTooltip topic="Dispersão: Repetição × Acertos" :text="STAT_TOOLTIPS.evolucaoDispersao" />
        </div>
        <p class="mt-1 text-xs text-slate-400">Cada ponto representa o melhor desempenho de um lote salvo quando existe resultado oficial para o concurso alvo.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" @click="emit('load-recent-draws')" :disabled="isLoadingRecent" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-violet-500/60 hover:bg-slate-800 disabled:opacity-50"><RefreshCw :class="`h-3.5 w-3.5 ${isLoadingRecent ? 'animate-spin' : ''}`" aria-hidden="true" /><span>{{ isLoadingRecent ? 'Atualizando...' : 'Atualizar Resultados' }}</span></button>
      </div>
    </div>

    <div class="flex flex-col gap-3 border-b border-slate-800/80 pb-3 lg:flex-row lg:items-center lg:justify-between">
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-[11px] font-medium text-slate-400">Modo:</span>
        <button type="button" @click="isLastN = false" :class="`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${!isLastN ? 'bg-violet-600 text-white' : 'border border-slate-800 bg-[#0b0d14] text-slate-300 hover:border-slate-700'}`">Histórico Total</button>
        <button type="button" @click="isLastN = true" :class="`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${isLastN ? 'bg-violet-600 text-white' : 'border border-slate-800 bg-[#0b0d14] text-slate-300 hover:border-slate-700'}`">Últimos N</button>
        <select v-if="isLastN" :value="windowSize" @change="windowSize = Number(($event.target as HTMLSelectElement).value)" aria-label="Janela de concursos" class="rounded-lg border border-slate-700 bg-[#0b0d14] px-2 py-1.5 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"><option :value="5">5 concursos</option><option :value="10">10 concursos</option><option :value="15">15 concursos</option></select>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-[11px] font-medium text-slate-400">Estratégia:</span>
        <button type="button" @click="selectedStrategy = 'all'" :class="`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${selectedStrategy === 'all' ? 'bg-slate-700 text-white' : 'border border-slate-800 bg-[#0b0d14] text-slate-300 hover:border-slate-700'}`">Todas</button>
        <button v-for="r in rankings" :key="r.key" type="button" @click="selectedStrategy = r.key" :class="`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${selectedStrategy === r.key ? 'text-white' : 'border border-slate-800 bg-[#0b0d14] text-slate-300 hover:border-slate-700'}`" :style="selectedStrategy === r.key ? {backgroundColor: STRATEGY_COLOR[r.key]} : undefined">
          <span class="h-2 w-2 rounded-full" :style="{backgroundColor: STRATEGY_COLOR[r.key]}" />
          <span>{{ r.label }}</span>
          <span class="font-mono-num opacity-80">{{ r.avgHits.toFixed(1) }}</span>
        </button>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <div class="xl:col-span-8 rounded-lg border border-slate-800 bg-[#0b0d14] p-3 sm:p-4">
        <div v-if="filteredPoints.length === 0" class="flex min-h-[320px] flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 bg-slate-900/20 px-6 py-10 text-center">
          <ScatterIcon class="h-8 w-8 text-slate-600" aria-hidden="true" />
          <p class="mt-3 font-display text-sm font-semibold text-white">{{ eligibleCount === 0 ? 'Nenhum lote elegível para análise ainda' : 'Sem pontos para cruzar com resultados oficiais' }}</p>
          <p class="mt-1 max-w-md text-xs text-slate-400">{{ eligibleCount === 0 ? 'Salve jogos no histórico (a partir da Aba 1 ou Aba 2). Lotes salvos passam a registrar o concurso alvo automaticamente.' : 'Atualize os resultados recentes ou aguarde o concurso alvo ser sorteado. O gráfico cruza seus lotes salvos com os concursos em cache.' }}</p>
          <div class="mt-4"><button type="button" @click="emit('load-recent-draws')" :disabled="isLoadingRecent" class="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-50"><RefreshCw :class="`h-3.5 w-3.5 ${isLoadingRecent ? 'animate-spin' : ''}`" aria-hidden="true" /><span>Buscar resultados recentes</span></button></div>
          <p v-if="cachedDraws.length === 0" class="mt-3 text-[11px] text-slate-500">Nenhum resultado oficial em cache local no momento.</p>
        </div>
        <div v-else class="h-[340px] sm:h-[380px]">
          <Scatter :data="chartData" :options="chartOptions" />
        </div>
        <div class="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
          <span>Linha de referência visual: 11 pontos (faixa de premiação).</span>
          <span class="font-mono-num">Pontos exibidos: {{ filteredPoints.length }}</span>
        </div>
      </div>

      <div class="xl:col-span-4 space-y-4">
        <div class="rounded-lg border border-slate-800 bg-[#0b0d14] p-4">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-xs font-semibold text-slate-300">Ranking de Estratégias</h3>
            <span class="font-mono-num text-[11px] text-slate-500">{{ !isLastN ? 'total' : `últimos ${windowSize}` }}</span>
          </div>
          <div v-if="rankings.length === 0" class="mt-3 text-xs text-slate-500">Sem dados suficientes para ranquear.</div>
          <div v-else class="mt-3 space-y-2.5">
            <div v-for="(rank, index) in rankings" :key="rank.key" class="flex items-center gap-2.5">
              <span class="w-4 font-mono-num text-[11px] text-slate-500">{{ index + 1 }}</span>
              <span class="h-2.5 w-2.5 rounded-full shrink-0" :style="{backgroundColor: STRATEGY_COLOR[rank.key]}" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="truncate text-xs text-slate-200">{{ rank.label }}</span>
                  <span class="font-mono-num text-xs font-semibold text-white">{{ rank.avgHits.toFixed(2) }}</span>
                </div>
                <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800"><div class="h-full rounded-full" :style="{width: `${Math.max(6, (rank.avgHits / 15) * 100)}%`, backgroundColor: STRATEGY_COLOR[rank.key]}" /></div>
              </div>
            </div>
          </div>
          <div v-if="rankings[0]" class="mt-3 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-2 text-[11px] text-emerald-200"><div class="flex items-start gap-1.5"><Award class="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" /><span>Líder no recorte atual: <strong>{{ rankings[0].label }}</strong> (média {{ rankings[0].avgHits.toFixed(2) }} pts, {{ rankings[0].evaluationsCount }} avaliação{{ rankings[0].evaluationsCount > 1 ? 'ões' : '' }}).</span></div></div>
        </div>

        <div class="rounded-lg border border-slate-800 bg-[#0b0d14] p-4">
          <div class="flex items-center justify-between gap-2"><h3 class="text-xs font-semibold text-slate-300">Detalhe do Ponto</h3><span v-if="pinnedPoint" class="text-[10px] text-slate-500">fixado</span></div>
          <div v-if="!highlighted" class="mt-3 text-xs text-slate-500">Passe o mouse ou clique em um ponto do gráfico para ver os detalhes.</div>
          <div v-else class="mt-3 space-y-2.5 text-xs">
            <div class="flex flex-wrap items-center gap-2"><span class="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-medium text-slate-200"><span class="h-2 w-2 rounded-full" :style="{backgroundColor: STRATEGY_COLOR[highlighted.strategyKey]}" />{{ highlighted.strategyName }}</span><StatusBadge v-if="highlighted.y >= 11" status="ideal" :label="`${highlighted.y} pts`" compact /></div>
            <p class="text-slate-200">{{ highlighted.batchLabel }}</p>
            <dl class="grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono-num text-[11px]">
              <div class="flex items-center justify-between gap-2"><dt class="text-slate-400">Concurso</dt><dd class="text-slate-100">{{ highlighted.concurso }}</dd></div>
              <div class="flex items-center justify-between gap-2"><dt class="text-slate-400">Data</dt><dd class="text-slate-100">{{ highlighted.data || '—' }}</dd></div>
              <div class="flex items-center justify-between gap-2"><dt class="text-slate-400">Repetidas (X)</dt><dd class="text-slate-100">{{ highlighted.x }}</dd></div>
              <div class="flex items-center justify-between gap-2"><dt class="text-slate-400">Melhor acerto (Y)</dt><dd class="text-slate-100">{{ highlighted.y }}</dd></div>
              <div class="flex items-center justify-between gap-2"><dt class="text-slate-400">Qtd. jogos</dt><dd class="text-slate-100">{{ highlighted.totalCards }}</dd></div>
            </dl>
            <p class="text-[11px] leading-relaxed text-slate-400">Leitura: no concurso <strong class="text-slate-200">{{ highlighted.concurso }}</strong>, esta estratégia atingiu <strong class="text-slate-200">{{ highlighted.y }}</strong> pontos como melhor resultado do lote (média {{ highlighted.avgHits.toFixed(2) }}).</p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
