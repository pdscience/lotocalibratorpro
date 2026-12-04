<script setup lang="ts">
import {computed} from 'vue';
import {MOLDURA_SET, formatDezena} from '../utils/lotofacilMath';

const props = withDefaults(defineProps<{
  selected: number[];
  lastDraw?: number[];
  maxSelectable?: number;
  compact?: boolean;
  label?: string;
}>(), {lastDraw: () => [], maxSelectable: 15, compact: false, label: 'Volante Lotofácil 01 a 25'});

const emit = defineEmits<{(e: 'toggle', num: number): void}>();

const selectedSet = computed(() => new Set(props.selected));
const drawSet = computed(() => new Set(props.lastDraw));
const isFull = computed(() => props.selected.length >= props.maxSelectable);
</script>

<template>
  <div role="group" :aria-label="label" class="w-full">
    <div :class="`grid grid-cols-5 ${compact ? 'gap-1.5' : 'gap-2'}`">
      <button
        v-for="num in 25"
        :key="num"
        type="button"
        @click="emit('toggle', num)"
        :disabled="!selectedSet.has(num) && isFull"
        :aria-pressed="selectedSet.has(num)"
        :aria-label="`Dezena ${formatDezena(num)} (${MOLDURA_SET.has(num) ? 'Moldura' : 'Miolo'}${drawSet.has(num) ? ', sorteada no último concurso' : ''})`"
        :class="`relative flex flex-col items-center justify-center rounded-lg border font-mono-num font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${compact ? 'h-9 text-xs' : 'h-11 sm:h-12 text-sm'} ${selectedSet.has(num) ? 'border-violet-400 bg-violet-600 text-white shadow-sm shadow-violet-950/50' : (!selectedSet.has(num) && isFull) ? 'cursor-not-allowed border-slate-800/70 bg-slate-900/40 text-slate-600' : 'border-slate-700/80 bg-slate-900/80 text-slate-200 hover:border-violet-500/60 hover:bg-slate-800'}`"
      >
        <span>{{ formatDezena(num) }}</span>
        <span v-if="drawSet.has(num)" :class="`absolute top-1 right-1 h-1.5 w-1.5 rounded-full ${selectedSet.has(num) ? 'bg-emerald-300' : 'bg-emerald-400'}`" title="Presente no último concurso" />
      </button>
    </div>
    <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
      <div class="flex items-center gap-3">
        <span class="inline-flex items-center gap-1.5"><span class="inline-block h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" /> <span>No último concurso</span></span>
        <span class="inline-flex items-center gap-1.5"><span class="inline-block h-2.5 w-2.5 rounded-sm bg-violet-600" aria-hidden="true" /> <span>Selecionada</span></span>
      </div>
      <span class="font-mono-num text-slate-300">{{ selected.length }}/{{ maxSelectable }} dezenas</span>
    </div>
  </div>
</template>
