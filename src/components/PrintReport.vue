<script setup lang="ts">
import {computed} from 'vue';
import {analyzeGame, formatDezena} from '../utils/lotofacilMath';
import {formatCurrencyBRL} from '../utils/exportUtils';

const props = withDefaults(defineProps<{
  title: string;
  games: number[][];
  costPerGame?: number;
  referenceLabel?: string;
  lastDrawNumbers?: number[];
}>(), {costPerGame: 3.5, referenceLabel: undefined, lastDrawNumbers: () => []});

const totalCost = computed(() => props.games.length * props.costPerGame);
const hasDraw = computed(() => (props.lastDrawNumbers?.length ?? 0) === 15);
const emittedAt = new Date().toLocaleString('pt-BR');
</script>

<template>
  <div class="hidden print:block text-slate-900 bg-white">
    <div class="border-b border-slate-300 pb-4 mb-5">
      <div class="flex items-baseline justify-between">
        <h1 class="text-xl font-bold text-slate-900">LotoCalibrador Pro</h1>
        <span class="text-xs text-slate-600">Emitido em {{ emittedAt }}</span>
      </div>
      <p class="mt-1 text-base font-semibold text-slate-800">{{ title }}</p>
      <div class="mt-2 flex flex-wrap gap-4 text-xs text-slate-700">
        <span><strong>Total de cartões:</strong> {{ games.length }}</span>
        <span><strong>Valor unitário:</strong> {{ formatCurrencyBRL(costPerGame) }}</span>
        <span><strong>Investimento total:</strong> {{ formatCurrencyBRL(totalCost) }}</span>
        <span v-if="referenceLabel"><strong>Referência:</strong> {{ referenceLabel }}</span>
        <span v-else-if="hasDraw"><strong>Último concurso:</strong> {{ (lastDrawNumbers || []).map(formatDezena).join(' ') }}</span>
      </div>
    </div>
    <table class="w-full border-collapse text-xs">
      <thead>
        <tr class="border-b border-slate-400 text-left">
          <th class="py-1.5 pr-2">#</th>
          <th class="py-1.5 pr-3">Dezenas (15)</th>
          <th class="py-1.5 pr-2">P/I</th>
          <th class="py-1.5 pr-2">Moldura</th>
          <th class="py-1.5 pr-2">Primos</th>
          <th class="py-1.5 pr-2">Soma</th>
          <th class="py-1.5">Rep.</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(game, idx) in games" :key="idx" class="border-b border-slate-200">
          <td class="py-1.5 pr-2 font-mono">{{ String(idx + 1).padStart(2, '0') }}</td>
          <td class="py-1.5 pr-3 font-mono font-semibold">{{ game.map(formatDezena).join(' ') }}</td>
          <td class="py-1.5 pr-2 font-mono">{{ analyzeGame(game, hasDraw ? lastDrawNumbers : undefined).pares }}P/{{ analyzeGame(game, hasDraw ? lastDrawNumbers : undefined).impares }}I</td>
          <td class="py-1.5 pr-2 font-mono">{{ analyzeGame(game, hasDraw ? lastDrawNumbers : undefined).moldura }}M/{{ analyzeGame(game, hasDraw ? lastDrawNumbers : undefined).miolo }}C</td>
          <td class="py-1.5 pr-2 font-mono">{{ analyzeGame(game, hasDraw ? lastDrawNumbers : undefined).primos }}</td>
          <td class="py-1.5 pr-2 font-mono">{{ analyzeGame(game, hasDraw ? lastDrawNumbers : undefined).soma }}</td>
          <td class="py-1.5 font-mono">{{ analyzeGame(game, hasDraw ? lastDrawNumbers : undefined).repetidas ?? '-' }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
