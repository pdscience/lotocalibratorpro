<script setup lang="ts">
import {BarChart3, ChevronLeft, ChevronRight, TrendingUp, X} from 'lucide-vue-next';
import {formatShortDatePT, type DailyInsight} from '../utils/dailyInsights';

defineProps<{
  insight: DailyInsight | null;
  index: number;
  total: number;
  isLoading: boolean;
  showHistoricoAction: boolean;
}>();
const emit = defineEmits<{(e: 'prev'): void; (e: 'next'): void; (e: 'open-historico'): void; (e: 'dismiss-today'): void}>();
const todayLabel = formatShortDatePT();
</script>

<template>
  <section v-if="isLoading && !insight" aria-label="Banner de Insights diário" data-testid="insights-banner-loading" class="mb-5 rounded-xl border border-slate-800/90 bg-[#131722] px-4 py-3 sm:px-5">
    <div class="flex items-center gap-3">
      <div class="h-8 w-8 shrink-0 rounded-lg border border-violet-500/30 bg-violet-600/15" />
      <div class="flex-1 space-y-1.5">
        <div class="h-3 w-44 rounded bg-slate-800" />
        <div class="h-4 w-3/4 max-w-lg rounded bg-slate-800/80" />
      </div>
    </div>
  </section>

  <section v-else-if="insight" aria-label="Banner de Insights diário" data-testid="insights-banner" class="mb-5 rounded-xl border border-slate-800/90 bg-[#131722] px-4 py-3 sm:px-5">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div class="flex min-w-0 items-start gap-3 sm:items-center">
        <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-500/35 bg-violet-600/15 text-violet-300">
          <TrendingUp class="h-4 w-4" aria-hidden="true" />
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span class="font-semibold text-violet-300">Insight do dia</span>
            <span aria-hidden="true">·</span>
            <span class="font-mono-num tabular-nums">{{ todayLabel }}</span>
            <span aria-hidden="true">·</span>
            <span class="text-slate-300">{{ insight.category }}</span>
            <span aria-hidden="true">·</span>
            <span class="font-mono-num tabular-nums text-slate-400">{{ insight.metricHint }}</span>
          </div>
          <p data-testid="insights-banner-message" class="mt-1 text-sm font-medium leading-snug text-slate-100">{{ insight.message }}</p>
        </div>
      </div>

      <div class="flex items-center justify-between gap-2 sm:justify-end shrink-0 border-t border-slate-800/80 pt-2 sm:border-t-0 sm:pt-0">
        <div class="flex items-center gap-1">
          <button type="button" @click="emit('prev')" :disabled="total <= 1" aria-label="Insight anterior" class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#0b0d14] text-slate-300 transition-colors hover:border-slate-700 hover:text-white disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"><ChevronLeft class="h-4 w-4" aria-hidden="true" /></button>
          <span data-testid="insights-banner-counter" class="min-w-[2.75rem] text-center font-mono-num text-xs tabular-nums text-slate-400">{{ index + 1 }}/{{ total }}</span>
          <button type="button" @click="emit('next')" :disabled="total <= 1" aria-label="Próximo insight" class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#0b0d14] text-slate-300 transition-colors hover:border-slate-700 hover:text-white disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"><ChevronRight class="h-4 w-4" aria-hidden="true" /></button>
        </div>
        <div class="flex items-center gap-1.5">
          <button v-if="showHistoricoAction" type="button" @click="emit('open-historico')" class="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/60 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">
            <BarChart3 class="h-3.5 w-3.5 text-violet-400" aria-hidden="true" /><span>Ver tendências</span>
          </button>
          <button type="button" @click="emit('dismiss-today')" aria-label="Ocultar insight de hoje" title="Ocultar por hoje" class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"><X class="h-4 w-4" aria-hidden="true" /></button>
        </div>
      </div>
    </div>
  </section>
</template>
