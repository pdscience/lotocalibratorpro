<script setup lang="ts">
import {computed, ref} from 'vue';
import {Cloud, CloudOff, Database, Download, FolderOpen, Printer, RefreshCw, Trash2} from 'lucide-vue-next';
import {countIntersection, formatDezena, formatGameString} from '../utils/lotofacilMath';
import {exportGamesToCsv, formatCurrencyBRL} from '../utils/exportUtils';
import type {DrawRecord, SavedBetBatch} from '../utils/localDb';
import {STAT_TOOLTIPS} from '../utils/statTooltips';
import InfoTooltip from './InfoTooltip.vue';
import PerformanceScatterChart from './PerformanceScatterChart.vue';

const props = defineProps<{
  savedBets: SavedBetBatch[];
  cachedDraws: DrawRecord[];
  activeLastDraw: DrawRecord | null;
  pendingSyncCount: number;
  isOnline: boolean;
  isSyncing: boolean;
  isLoadingRecent: boolean;
}>();
const emit = defineEmits<{
  (e: 'sync-now'): void;
  (e: 'delete-batch', id: string): void;
  (e: 'fetch-recent-draws'): void;
  (e: 'load-games-to-tab1', games: number[][]): void;
  (e: 'print-games', title: string, games: number[][], costPerGame: number): void;
}>();

const expandedId = ref<string | null>(null);
const drawsByConcurso = computed(() => { const m = new Map<number, DrawRecord>(); for (const d of props.cachedDraws) m.set(d.concurso, d); return m; });
const formatDateTime = (iso: string) => { const d = new Date(iso); if (Number.isNaN(d.getTime())) return iso; return d.toLocaleString('pt-BR', {dateStyle: 'short', timeStyle: 'short'}); };
const syncLabel = (status: SavedBetBatch['syncStatus']) => status === 'synced' ? 'Sincronizado' : 'Pendente';
const batchHitsSummary = (batch: SavedBetBatch): string | null => {
  if (!batch.concursoAlvo) return null;
  const draw = drawsByConcurso.value.get(batch.concursoAlvo);
  if (!draw) return null;
  const hits = batch.games.map((g) => countIntersection(g, draw.dezenas));
  const maxHits = Math.max(...hits);
  const winners11 = hits.filter((h) => h >= 11).length;
  return `Conc. ${draw.concurso}: melhor ${maxHits} pts · ${winners11} jogo(s) com 11+`;
};
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col gap-4 border-b border-slate-800/80 pb-5 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h1 class="font-display text-2xl font-bold tracking-tight text-white">Histórico & Análises</h1>
        <p class="mt-1 text-sm text-slate-400">Banco local (IndexedDB) com seus jogos salvos e concursos em cache para comparação automática de acertos.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2.5">
        <div :class="`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium ${isOnline ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-amber-500/30 bg-amber-500/10 text-amber-300'}`"><component :is="isOnline ? Cloud : CloudOff" class="h-3.5 w-3.5" aria-hidden="true" /><span>{{ isOnline ? 'Online' : 'Offline' }}</span><span v-if="pendingSyncCount > 0" class="font-mono-num">· {{ pendingSyncCount }} pendente(s)</span></div>
        <button type="button" @click="emit('sync-now')" :disabled="!isOnline || pendingSyncCount === 0 || isSyncing" class="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-600/15 px-3 py-2 text-xs font-medium text-violet-200 hover:bg-violet-600/25 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"><RefreshCw :class="`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`" aria-hidden="true" /><span>{{ isSyncing ? 'Sincronizando...' : 'Sincronizar Agora' }}</span></button>
        <button type="button" @click="emit('fetch-recent-draws')" :disabled="isLoadingRecent" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"><Database class="h-3.5 w-3.5" aria-hidden="true" /><span>{{ isLoadingRecent ? 'Atualizando...' : 'Atualizar Concursos (Cache)' }}</span></button>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div class="rounded-xl border border-slate-800/90 bg-[#131722] p-4"><p class="text-xs font-medium text-slate-400">Lotes Salvos</p><p class="mt-2 font-mono-num text-2xl font-bold text-white">{{ savedBets.length }}</p><p class="mt-0.5 text-[11px] text-slate-500">no banco local deste navegador</p></div>
      <div class="rounded-xl border border-slate-800/90 bg-[#131722] p-4"><p class="text-xs font-medium text-slate-400">Cartões Salvos (Total)</p><p class="mt-2 font-mono-num text-2xl font-bold text-white">{{ savedBets.reduce((acc, b) => acc + b.games.length, 0) }}</p><p class="mt-0.5 text-[11px] text-slate-500">soma de todos os lotes</p></div>
      <div class="rounded-xl border border-slate-800/90 bg-[#131722] p-4"><p class="text-xs font-medium text-slate-400">Concursos em Cache</p><p class="mt-2 font-mono-num text-2xl font-bold text-white">{{ cachedDraws.length }}</p><p class="mt-0.5 text-[11px] text-slate-500">para conferência e repetidas</p></div>
    </div>

    <PerformanceScatterChart :saved-bets="savedBets" :cached-draws="cachedDraws" :active-last-draw="activeLastDraw" :is-loading-recent="isLoadingRecent" @load-recent-draws="emit('fetch-recent-draws')" />

    <section class="space-y-3">
      <div class="flex items-center justify-between gap-3">
        <h2 class="font-display text-lg font-semibold text-white">Concursos Recentes em Cache</h2>
        <span class="text-xs text-slate-400">Fonte: API + cache local</span>
      </div>
      <div v-if="cachedDraws.length === 0" class="rounded-xl border border-dashed border-slate-700 bg-slate-900/30 px-5 py-8 text-center text-sm text-slate-400">Nenhum concurso em cache ainda. Use “Buscar Último Oficial” na barra superior ou “Atualizar Concursos”.</div>
      <div v-else class="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <article v-for="draw in cachedDraws.slice(0, 8)" :key="draw.concurso" class="rounded-xl border border-slate-800/90 bg-[#131722] p-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2"><span class="font-display text-sm font-semibold text-white">Concurso {{ draw.concurso }}</span><span class="font-mono-num text-xs text-slate-400">{{ draw.data }}</span></div>
            <span class="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">{{ draw.fonte ?? 'cache' }}</span>
          </div>
          <div class="mt-3 flex flex-wrap gap-1">
            <span v-for="n in draw.dezenas" :key="n" :class="`inline-flex h-7 min-w-7 items-center justify-center rounded border px-1 font-mono-num text-[11px] font-semibold ${activeLastDraw && countIntersection([n], activeLastDraw.dezenas) === 1 ? 'border-violet-400/45 bg-violet-600/20 text-violet-200' : 'border-slate-700 bg-slate-900 text-slate-300'}`">{{ formatDezena(n) }}</span>
          </div>
        </article>
      </div>
    </section>

    <section class="space-y-3">
      <div class="flex items-center justify-between gap-3">
        <h2 class="font-display text-lg font-semibold text-white">Meus Jogos Salvos (Lotes)</h2>
        <span class="text-xs text-slate-400">{{ savedBets.length }} lote(s)</span>
      </div>
      <div v-if="savedBets.length === 0" class="rounded-xl border border-dashed border-slate-700 bg-slate-900/30 px-6 py-10 text-center">
        <p class="font-display text-base font-semibold text-white">Nenhum lote salvo ainda</p>
        <p class="mt-1 text-sm text-slate-400">Na Aba 1 ou Aba 2, gere seus jogos e clique em <strong>Salvar no Histórico</strong>.</p>
      </div>
      <div v-else class="space-y-3">
        <article v-for="batch in savedBets" :key="batch.id" class="rounded-xl border border-slate-800/90 bg-[#131722] p-4">
          <div class="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div class="space-y-1.5 min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="font-display text-base font-semibold text-white truncate">{{ batch.label }}</h3>
                <span :class="`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${batch.source === 'Calibrador' ? 'border-violet-500/35 bg-violet-600/15 text-violet-200' : 'border-sky-500/35 bg-sky-600/15 text-sky-200'}`">{{ batch.source }}</span>
                <span :class="`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${batch.syncStatus === 'synced' ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300' : 'border-amber-500/35 bg-amber-500/10 text-amber-300'}`">{{ syncLabel(batch.syncStatus) }}</span>
              </div>
              <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
                <span class="font-mono-num">{{ formatDateTime(batch.createdAt) }}</span>
                <span class="font-mono-num">{{ batch.games.length }} jogo(s)</span>
                <span class="font-mono-num">{{ formatCurrencyBRL(batch.totalCost) }}</span>
                <span v-if="batch.concursoAlvo" class="font-mono-num">Alvo: Conc. {{ batch.concursoAlvo }}</span>
              </div>
              <p v-if="batchHitsSummary(batch)" class="text-xs font-medium text-emerald-300">{{ batchHitsSummary(batch) }}</p>
              <p v-else-if="batch.concursoAlvo" class="text-xs text-slate-500">Aguardando resultado do concurso {{ batch.concursoAlvo }} no cache para comparar acertos.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <button type="button" @click="expandedId = expandedId === batch.id ? null : batch.id" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"><FolderOpen class="h-3.5 w-3.5" aria-hidden="true" /><span>{{ expandedId === batch.id ? 'Ocultar Jogos' : 'Ver Jogos' }}</span></button>
              <button type="button" @click="emit('load-games-to-tab1', batch.games)" class="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-600/15 px-2.5 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-600/25 whitespace-nowrap">Carregar na Aba 1</button>
              <button type="button" @click="exportGamesToCsv(batch.games, `lote-${batch.id}.csv`, activeLastDraw?.dezenas)" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"><Download class="h-3.5 w-3.5" aria-hidden="true" /><span>CSV</span></button>
              <button type="button" @click="emit('print-games', batch.label, batch.games, batch.costPerGame)" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"><Printer class="h-3.5 w-3.5" aria-hidden="true" /><span>Imprimir</span></button>
              <button type="button" @click="emit('delete-batch', batch.id)" class="inline-flex items-center rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20" title="Excluir lote"><Trash2 class="h-3.5 w-3.5" aria-hidden="true" /></button>
            </div>
          </div>
          <div v-if="expandedId === batch.id" class="mt-4 border-t border-slate-800/80 pt-4">
            <div class="overflow-x-auto">
              <table class="w-full min-w-[620px] text-left text-xs">
                <thead class="text-slate-400"><tr class="border-b border-slate-800"><th class="py-2 pr-2 font-medium">#</th><th class="py-2 pr-2 font-medium">Dezenas</th><th class="py-2 pr-2 font-medium"><span class="inline-flex items-center gap-1">P/I <InfoTooltip topic="Pares e Ímpares" :text="STAT_TOOLTIPS.paridade" /></span></th><th class="py-2 pr-2 font-medium"><span class="inline-flex items-center gap-1">Moldura <InfoTooltip topic="Moldura e Miolo" :text="STAT_TOOLTIPS.moldura" /></span></th><th class="py-2 pr-2 font-medium"><span class="inline-flex items-center gap-1">Primos <InfoTooltip topic="Números Primos" :text="STAT_TOOLTIPS.primos" /></span></th><th class="py-2 pr-2 font-medium"><span class="inline-flex items-center gap-1">Soma <InfoTooltip topic="Soma Total" :text="STAT_TOOLTIPS.soma" /></span></th><th class="py-2 font-medium">Acertos (alvo)</th></tr></thead>
                <tbody>
                  <tr v-for="(game, idx) in batch.games" :key="idx" class="border-b border-slate-800/60 text-slate-200">
                    <td class="py-2 pr-2 font-mono-num text-slate-400">{{ idx + 1 }}</td>
                    <td class="py-2 pr-2 font-mono-num">{{ formatGameString(game) }}</td>
                    <td class="py-2 pr-2 font-mono-num">{{ game.filter((n) => n % 2 === 0).length }}P/{{ game.filter((n) => n % 2 !== 0).length }}I</td>
                    <td class="py-2 pr-2 font-mono-num">{{ game.filter((n) => [1,2,3,4,5,6,10,11,15,16,20,21,22,23,24,25].includes(n)).length }}M</td>
                    <td class="py-2 pr-2 font-mono-num">{{ game.filter((n) => [2,3,5,7,11,13,17,19,23].includes(n)).length }}</td>
                    <td class="py-2 pr-2 font-mono-num">{{ game.reduce((a,b) => a+b, 0) }}</td>
                    <td class="py-2 font-mono-num">{{ batch.concursoAlvo && drawsByConcurso.get(batch.concursoAlvo) ? countIntersection(game, drawsByConcurso.get(batch.concursoAlvo)!.dezenas) : '—' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>
