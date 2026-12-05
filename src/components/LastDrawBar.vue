<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {CheckCircle2, CloudDownload, Grid3X3, Sparkles, AlertCircle, ChevronDown, ChevronUp} from 'lucide-vue-next';
import {EXAMPLE_DRAW, formatDezena, formatGameString, parseDezenasInput} from '../utils/lotofacilMath';
import type {DrawRecord} from '../utils/localDb';
import VolanteGrid from './VolanteGrid.vue';

const props = defineProps<{
  lastDraw: DrawRecord | null;
  isFetchingApi: boolean;
  apiMessage: string | null;
}>();
const emit = defineEmits<{
  (e: 'update-draw', draw: DrawRecord): void;
  (e: 'fetch-latest-api'): void;
}>();

const inputValue = ref(props.lastDraw ? formatGameString(props.lastDraw.dezenas) : '');
const errorMsg = ref<string | null>(null);
const showVolante = ref(false);
const mobileExpanded = ref(false);

watch(() => props.lastDraw, (draw) => {
  if (draw && draw.dezenas.length === 15) {
    inputValue.value = formatGameString(draw.dezenas);
    errorMsg.value = null;
  }
}, {deep: true});

const isValid = computed(() => Boolean(props.lastDraw && props.lastDraw.dezenas.length === 15 && !errorMsg.value));

const handleTextChange = (value: string) => {
  inputValue.value = value;
  if (!value.trim()) { errorMsg.value = 'Informe 15 dezenas únicas entre 01 e 25.'; return; }
  const parsed = parseDezenasInput(value);
  if (parsed.valid) {
    errorMsg.value = null;
    emit('update-draw', {
      concurso: props.lastDraw?.concurso ?? 0,
      data: props.lastDraw?.data ?? 'Manual',
      dezenas: parsed.dezenas,
      fonte: 'manual',
      fetchedAt: new Date().toISOString(),
    });
  } else {
    errorMsg.value = parsed.error ?? 'Entrada inválida.';
  }
};

const handleToggleVolanteNumber = (num: number) => {
  const current = props.lastDraw?.dezenas ?? [];
  const exists = current.includes(num);
  const next = exists ? current.filter((n) => n !== num) : current.length < 15 ? [...current, num].sort((a, b) => a - b) : current;
  inputValue.value = next.map(formatDezena).join(' ');
  if (next.length === 15) {
    errorMsg.value = null;
    emit('update-draw', {concurso: props.lastDraw?.concurso ?? 0, data: props.lastDraw?.data ?? 'Volante Manual', dezenas: next, fonte: 'manual', fetchedAt: new Date().toISOString()});
  } else {
    errorMsg.value = `Selecione ${15 - next.length} dezena(s) restante(s) (${next.length}/15).`;
    emit('update-draw', {
      concurso: props.lastDraw?.concurso ?? 0,
      data: props.lastDraw?.data ?? 'Volante Manual',
      dezenas: next,
      fonte: 'manual',
      fetchedAt: new Date().toISOString(),
      ...(props.lastDraw ? {acumulado: props.lastDraw.acumulado, valorEstimadoProximoConcurso: props.lastDraw.valorEstimadoProximoConcurso} : {}),
    });
  }
};

const handleLoadExample = () => {
  errorMsg.value = null;
  emit('update-draw', {concurso: EXAMPLE_DRAW.concurso, data: EXAMPLE_DRAW.data, dezenas: [...EXAMPLE_DRAW.dezenas], fonte: 'cache-local', fetchedAt: new Date().toISOString()});
};
</script>

<template>
  <section aria-label="Último Concurso Sorteado" class="no-print md:sticky md:top-0 z-30 border-b border-slate-800/90 bg-[#10131e]/95 backdrop-blur-md">
    <div class="mx-auto max-w-[1280px] px-4 py-3 sm:px-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
          <span class="font-display text-sm font-semibold text-white whitespace-nowrap">Último Concurso Sorteado</span>
          <span v-if="lastDraw && lastDraw.concurso > 0" class="font-mono-num text-xs text-slate-400 whitespace-nowrap">Conc. {{ lastDraw.concurso }} · {{ lastDraw.data }}</span>
          <span v-if="isValid" class="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 whitespace-nowrap"><CheckCircle2 class="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span>15 dezenas ativas</span></span>
          <span v-else class="inline-flex items-center gap-1 text-xs font-medium text-amber-400 whitespace-nowrap"><AlertCircle class="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span>Aguardando 15 dezenas</span></span>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" @click="handleLoadExample" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/60 hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">
            <Sparkles class="h-3.5 w-3.5 text-violet-400" aria-hidden="true" /><span>Carregar Sorteio Exemplo</span>
          </button>
          <button type="button" @click="emit('fetch-latest-api')" :disabled="isFetchingApi" class="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-600/15 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-violet-200 transition-colors hover:bg-violet-600/25 disabled:opacity-60 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">
            <CloudDownload class="h-3.5 w-3.5" aria-hidden="true" /><span>{{ isFetchingApi ? 'Buscando...' : 'Buscar Último Oficial' }}</span>
          </button>
          <button type="button" @click="showVolante = !showVolante" :aria-expanded="showVolante" :class="`inline-flex items-center gap-1.5 rounded-lg border px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${showVolante ? 'border-violet-400 bg-violet-600 text-white' : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-600'}`">
            <Grid3X3 class="h-3.5 w-3.5" aria-hidden="true" /><span>Mini-Volante</span>
          </button>
          <button type="button" @click="mobileExpanded = !mobileExpanded" :aria-expanded="mobileExpanded" aria-label="Expandir campo de texto do último concurso" class="md:hidden inline-flex items-center rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300">
            <ChevronUp v-if="mobileExpanded" class="h-4 w-4" /><ChevronDown v-else class="h-4 w-4" />
          </button>
        </div>
      </div>

      <div :class="`mt-2.5 ${mobileExpanded ? 'block' : 'hidden md:block'}`">
        <div class="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
          <div class="flex-1 min-w-0">
            <label for="last-draw-input" class="sr-only">Cole as 15 dezenas do último concurso sorteado</label>
            <input id="last-draw-input" type="text" :value="inputValue" @input="handleTextChange(($event.target as HTMLInputElement).value)" placeholder="Cole aqui as 15 dezenas do último sorteio (ex: 01 02 03 05 07 09 11 12 14 16 17 19 20 22 24)" class="w-full rounded-lg border border-slate-700/80 bg-[#0b0d14] px-3 py-2 font-mono-num text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500" />
          </div>
          <div v-if="isValid && lastDraw" aria-label="Dezenas ativas do último concurso" class="flex flex-wrap items-center gap-1">
            <span v-for="num in lastDraw.dezenas" :key="num" class="inline-flex h-7 w-7 items-center justify-center rounded-md border border-violet-500/35 bg-violet-600/20 font-mono-num text-xs font-semibold text-violet-200">{{ formatDezena(num) }}</span>
          </div>
        </div>
        <p v-if="errorMsg" role="alert" class="mt-1.5 text-xs font-medium text-red-400">{{ errorMsg }}</p>
        <p v-else-if="apiMessage" class="mt-1.5 text-xs text-slate-400">{{ apiMessage }}</p>
      </div>

      <div v-if="showVolante" class="mt-3 border-t border-slate-800/80 pt-3">
        <div class="max-w-sm">
          <div class="mb-2 flex items-center justify-between">
            <span class="text-xs font-medium text-slate-300">Selecione as 15 dezenas do sorteio no mini-volante:</span>
            <button type="button" @click="showVolante = false" class="text-xs text-violet-400 hover:text-violet-300">Fechar</button>
          </div>
          <VolanteGrid :selected="lastDraw?.dezenas ?? []" :max-selectable="15" compact label="Mini-volante do último concurso sorteado" @toggle="handleToggleVolanteNumber" />
        </div>
      </div>
    </div>
  </section>
</template>
