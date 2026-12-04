<script setup lang="ts">
import {computed, ref, watch} from 'vue';
import {ArrowRightCircle, BookOpen, Check, CheckSquare, Copy, Download, Eraser, FlaskConical, Printer, Save, Sparkles, Square} from 'lucide-vue-next';
import {analyzeGame, analyzeGroup18, formatDezena, formatGameString, generateFilteredComplete18, generateMatrix13in12, generateMatrix14in24, parseDezenasInput, simulateHits, suggestBalanced18} from '../utils/lotofacilMath';
import {exportGamesToCsv, formatCurrencyBRL} from '../utils/exportUtils';
import {STAT_TOOLTIPS} from '../utils/statTooltips';
import InfoTooltip from './InfoTooltip.vue';
import StatusBadge from './StatusBadge.vue';
import VolanteGrid from './VolanteGrid.vue';

export type ClosingStrategy = 'matrix14' | 'matrix13' | 'filteredGold';

const props = defineProps<{
  lastDrawNumbers: number[];
  lastDrawConcurso?: number;
  selected18: number[];
}>();
const emit = defineEmits<{
  (e: 'change-selected18', next: number[]): void;
  (e: 'send-games-to-tab1', games: number[][]): void;
  (e: 'save-batch-to-history', label: string, source: 'Calibrador' | 'Fechamento', games: number[][], costPerGame: number, strategyLabel: string): void;
  (e: 'print-games', title: string, games: number[][], costPerGame: number): void;
  (e: 'open-tutorial'): void;
  (e: 'open-consultor-i-a', payload: {selected18: number[]; games: number[][]; strategyLabel: string}): void;
}>();

const STRATEGY_INFO: Record<ClosingStrategy, {title: string; subtitle: string; badge: string; tooltipTopic: string; tooltip: string}> = {
  matrix14: {title: 'Opção A — Garantia de 14 Pontos (Matriz 18-15-14-15)', subtitle: 'Cobertura combinatória otimizada em 24 jogos. Garante pelo menos 14 acertos se as 15 sorteadas estiverem entre as 18 escolhidas.', badge: '24 jogos fixos', tooltipTopic: 'Matriz 18-15-14-15 (24 jogos)', tooltip: STAT_TOOLTIPS.strategyMatrix14},
  matrix13: {title: 'Opção B — Econômico Garantia de 13 Pontos (Matriz 18-15-13-15)', subtitle: 'Redução enxuta em 12 jogos para orçamento menor, garantindo múltiplos prêmios de 11, 12 e 13+ pontos dentro das 18 dezenas.', badge: '12 jogos fixos', tooltipTopic: 'Matriz 18-15-13-15 (12 jogos)', tooltip: STAT_TOOLTIPS.strategyMatrix13},
  filteredGold: {title: 'Opção C — Fechamento Completo Filtrado (Padrão Ouro)', subtitle: 'Gera as 816 combinações possíveis e mantém apenas os jogos dentro dos filtros estatísticos (7–8 ímpares, 9–11 moldura, soma 180–210 e 8–10 repetidas).', badge: 'Filtro dinâmico', tooltipTopic: 'Fechamento Completo Filtrado', tooltip: STAT_TOOLTIPS.strategyFilteredGold},
};

const strategy = ref<ClosingStrategy>('matrix14');
const requirePrimesInFilter = ref(true);
const betCost = ref('3.50');
const selectedIndices = ref<Set<number>>(new Set());
const copiedAll = ref(false);
const actionMessage = ref<string | null>(null);
const simInput = ref('');
const simDraw = ref<number[] | null>(null);
const simError = ref<string | null>(null);

const hasValidLastDraw = computed(() => props.lastDrawNumbers.length === 15);
const group18Stats = computed(() => analyzeGroup18(props.selected18, hasValidLastDraw.value ? props.lastDrawNumbers : undefined));
const generatedGames = computed(() => {
  if (props.selected18.length !== 18) return [];
  if (strategy.value === 'matrix14') return generateMatrix14in24(props.selected18);
  if (strategy.value === 'matrix13') return generateMatrix13in12(props.selected18);
  return generateFilteredComplete18(props.selected18, hasValidLastDraw.value ? props.lastDrawNumbers : undefined, {requirePrimes: requirePrimesInFilter.value});
});

watch(generatedGames, (games) => { selectedIndices.value = new Set(games.map((_, i) => i)); }, {immediate: true});

const numericBetCost = computed(() => { const p = Number(betCost.value.replace(',', '.')); return Number.isFinite(p) && p >= 0 ? p : 3.5; });
const totalCost = computed(() => generatedGames.value.length * numericBetCost.value);
const simulation = computed(() => (!simDraw.value || simDraw.value.length !== 15 || generatedGames.value.length === 0) ? null : simulateHits(generatedGames.value, simDraw.value));

const handleToggle18 = (num: number) => {
  const prev = props.selected18;
  emit('change-selected18', prev.includes(num) ? prev.filter((n) => n !== num) : prev.length < 18 ? [...prev, num].sort((a, b) => a - b) : prev);
};
const handleSuggest18 = () => emit('change-selected18', suggestBalanced18(hasValidLastDraw.value ? props.lastDrawNumbers : undefined));
const handleClear18 = () => emit('change-selected18', []);
const handleToggleCardSelect = (idx: number) => { const next = new Set(selectedIndices.value); if (next.has(idx)) next.delete(idx); else next.add(idx); selectedIndices.value = next; };
const handleToggleAllCards = () => { selectedIndices.value = selectedIndices.value.size === generatedGames.value.length ? new Set() : new Set(generatedGames.value.map((_, i) => i)); };
const handleCopyAll = async () => {
  if (generatedGames.value.length === 0) return;
  const text = generatedGames.value.map((g, i) => `Jogo ${String(i + 1).padStart(2, '0')}: ${formatGameString(g)}`).join('\n');
  try { await navigator.clipboard.writeText(text); copiedAll.value = true; setTimeout(() => { copiedAll.value = false; }, 2000); } catch {}
};
const handleSendSelectedToTab1 = () => {
  const picked = generatedGames.value.filter((_, i) => selectedIndices.value.has(i));
  if (picked.length === 0) return;
  emit('send-games-to-tab1', picked);
  actionMessage.value = `${picked.length} jogo(s) enviado(s) para a Aba 1 (Calibrador).`;
  setTimeout(() => { actionMessage.value = null; }, 3000);
};
const handleSaveClosingToHistory = async () => {
  if (generatedGames.value.length === 0) return;
  const stratName = strategy.value === 'matrix14' ? 'Matriz 14 pts (24 jogos)' : strategy.value === 'matrix13' ? 'Matriz 13 pts (12 jogos)' : `Completo Filtrado (${generatedGames.value.length} jogos)`;
  const label = props.lastDrawConcurso ? `Fechamento 18 Dez. · ${stratName} (Ref. ${props.lastDrawConcurso})` : `Fechamento 18 Dez. · ${stratName}`;
  emit('save-batch-to-history', label, 'Fechamento', generatedGames.value, numericBetCost.value, stratName);
  actionMessage.value = 'Fechamento salvo no banco local com sucesso!';
  setTimeout(() => { actionMessage.value = null; }, 3000);
};
const handleSimInputChange = (val: string) => {
  simInput.value = val;
  if (!val.trim()) { simDraw.value = null; simError.value = null; return; }
  const parsed = parseDezenasInput(val);
  if (parsed.valid) { simDraw.value = parsed.dezenas; simError.value = null; } else { simDraw.value = null; simError.value = parsed.error ?? 'Resultado inválido'; }
};
const handleSimWithLastDraw = () => { if (!hasValidLastDraw.value) return; simInput.value = formatGameString(props.lastDrawNumbers); simDraw.value = [...props.lastDrawNumbers]; simError.value = null; };
const handleSimInside18 = () => { if (props.selected18.length !== 18) return; const shuffled = [...props.selected18].sort(() => Math.random() - 0.5).slice(0, 15).sort((a, b) => a - b); simInput.value = formatGameString(shuffled); simDraw.value = shuffled; simError.value = null; };
</script>

<template>
  <div class="space-y-8">
    <div class="flex flex-col gap-4 border-b border-slate-800/80 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="font-display text-2xl font-bold tracking-tight text-white">Fechamento Matemático de 18 Dezenas</h1>
        <p class="mt-1 text-sm text-slate-400">Escolha 18 dezenas, aplique matrizes combinatórias de garantia ou filtros Padrão Ouro, calcule o orçamento e simule premiações.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
        <button type="button" @click="emit('open-consultor-i-a', {selected18, games: generatedGames, strategyLabel: STRATEGY_INFO[strategy].title})" :disabled="selected18.length !== 18 && generatedGames.length === 0" data-testid="consultor-ia-btn" class="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/50 bg-gradient-to-r from-violet-600/25 to-fuchsia-600/20 px-3 py-2 text-xs font-semibold text-violet-100 transition-colors hover:from-violet-600/35 hover:to-fuchsia-600/30 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"><Sparkles class="h-3.5 w-3.5 text-violet-300" aria-hidden="true" /><span>Consultor IA</span></button>
        <button type="button" @click="emit('open-tutorial')" data-testid="open-tutorial-btn" class="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-600/15 px-3 py-2 text-xs font-medium text-violet-200 transition-colors hover:bg-violet-600/25 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"><BookOpen class="h-3.5 w-3.5" aria-hidden="true" /><span>Tutorial de Estatísticas</span></button>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
      <section class="lg:col-span-5 rounded-xl border border-slate-800/90 bg-[#131722] p-5 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div><h2 class="font-display text-base font-semibold text-white">1. Seletor das 18 Dezenas</h2><p class="text-xs text-slate-400">Marque exatamente 18 dezenas (pontos verdes indicam o último concurso).</p></div>
          <span class="font-mono-num text-sm font-bold text-violet-300">{{ selected18.length }}/18</span>
        </div>
        <VolanteGrid :selected="selected18" :last-draw="lastDrawNumbers" :max-selectable="18" label="Seletor das 18 dezenas para fechamento" @toggle="handleToggle18" />
        <div class="flex flex-wrap gap-2">
          <button type="button" @click="handleSuggest18" class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500 whitespace-nowrap"><Sparkles class="h-3.5 w-3.5" aria-hidden="true" /><span>Sugerir 18 Dezenas Equilibradas</span></button>
          <button type="button" @click="handleClear18" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 whitespace-nowrap"><Eraser class="h-3.5 w-3.5" aria-hidden="true" /><span>Limpar</span></button>
        </div>
        <div class="border-t border-slate-800/80 pt-4">
          <h3 :title="STAT_TOOLTIPS.grupo18" class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300"><span>Diagnóstico do Grupo de {{ selected18.length }} Dezenas</span><InfoTooltip topic="Diagnóstico do Grupo (18 Dezenas)" :text="STAT_TOOLTIPS.grupo18" /></h3>
          <dl class="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
            <div class="flex items-center justify-between border-b border-slate-800/60 pb-1.5"><dt :title="STAT_TOOLTIPS.grupo18Pares" class="inline-flex items-center gap-1 text-slate-400"><span>Pares / Ímpares</span><InfoTooltip topic="Pares e Ímpares (18 dez.)" :text="STAT_TOOLTIPS.grupo18Pares" /></dt><dd class="font-mono-num font-semibold text-slate-100">{{ group18Stats.pares }}P / {{ group18Stats.impares }}I</dd></div>
            <div class="flex items-center justify-between border-b border-slate-800/60 pb-1.5"><dt :title="STAT_TOOLTIPS.grupo18Moldura" class="inline-flex items-center gap-1 text-slate-400"><span>Moldura / Miolo</span><InfoTooltip topic="Moldura e Miolo (18 dez.)" :text="STAT_TOOLTIPS.grupo18Moldura" /></dt><dd class="font-mono-num font-semibold text-slate-100">{{ group18Stats.moldura }}M / {{ group18Stats.miolo }}C</dd></div>
            <div class="flex items-center justify-between border-b border-slate-800/60 pb-1.5"><dt :title="STAT_TOOLTIPS.grupo18Primos" class="inline-flex items-center gap-1 text-slate-400"><span>Primos</span><InfoTooltip topic="Números Primos (18 dez.)" :text="STAT_TOOLTIPS.grupo18Primos" /></dt><dd class="font-mono-num font-semibold text-slate-100">{{ group18Stats.primos }}</dd></div>
            <div class="flex items-center justify-between border-b border-slate-800/60 pb-1.5"><dt :title="STAT_TOOLTIPS.grupo18Repetidas" class="inline-flex items-center gap-1 text-slate-400"><span>Repetidas Anterior</span><InfoTooltip topic="Repetidas Anterior (18 dez.)" :text="STAT_TOOLTIPS.grupo18Repetidas" /></dt><dd class="font-mono-num font-semibold text-slate-100">{{ group18Stats.repetidas !== null ? `${group18Stats.repetidas} dez.` : '—' }}</dd></div>
          </dl>
        </div>
      </section>

      <div class="lg:col-span-7 space-y-6">
        <section class="rounded-xl border border-slate-800/90 bg-[#131722] p-5 space-y-4">
          <h2 class="font-display text-base font-semibold text-white">2. Estratégia de Fechamento</h2>
          <div class="space-y-3">
            <label v-for="(value, key) in STRATEGY_INFO" :key="key" :class="`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${strategy === (key as ClosingStrategy) ? 'border-violet-500/70 bg-violet-600/10' : 'border-slate-800 bg-[#0b0d14] hover:border-slate-700'}`">
              <input type="radio" name="closing-strategy" class="mt-1 h-4 w-4 accent-violet-500" :checked="strategy === key" @change="strategy = key as ClosingStrategy" />
              <div class="flex-1 min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-display text-sm font-semibold text-white">{{ value.title }}</span>
                  <span class="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono-num text-[11px] text-slate-300">{{ value.badge }}</span>
                  <InfoTooltip :topic="value.tooltipTopic" :text="value.tooltip" />
                </div>
                <p class="mt-1 text-xs leading-relaxed text-slate-400">{{ value.subtitle }}</p>
              </div>
            </label>
          </div>
          <div v-if="strategy === 'filteredGold'" class="flex flex-wrap items-center gap-2 rounded-lg border border-slate-800 bg-[#0b0d14] px-3 py-2.5 text-xs text-slate-300">
            <label class="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" class="h-3.5 w-3.5 accent-violet-500" :checked="requirePrimesInFilter" @change="requirePrimesInFilter = ($event.target as HTMLInputElement).checked" /><span>Exigir 4 a 6 primos (filtro extra do Padrão Ouro)</span></label>
            <InfoTooltip topic="Filtro de Primos (Fechamento)" :text="STAT_TOOLTIPS.filtroPrimosExtra" />
          </div>
        </section>

        <section class="rounded-xl border border-slate-800/90 bg-[#131722] p-5">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div class="rounded-lg border border-slate-800 bg-[#0b0d14] p-3.5"><p class="text-xs font-medium text-slate-400">Valor da Aposta</p><div class="mt-1.5 flex items-center gap-2"><span class="font-mono-num text-sm text-slate-400">R$</span><input type="text" inputmode="decimal" :value="betCost" @input="betCost = ($event.target as HTMLInputElement).value" class="w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono-num text-sm text-white focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500" aria-label="Valor unitário da aposta em reais" /></div></div>
            <div class="rounded-lg border border-slate-800 bg-[#0b0d14] p-3.5"><p class="text-xs font-medium text-slate-400">Quantidade de Cartões</p><p class="mt-2 font-mono-num text-2xl font-bold text-white">{{ generatedGames.length }}</p><p class="mt-0.5 text-[11px] text-slate-500">{{ strategy === 'filteredGold' ? 'de 816 combinações possíveis' : strategy === 'matrix14' ? 'matriz fixa 18-15-14-15' : 'matriz fixa 18-15-13-15' }}</p></div>
            <div class="rounded-lg border border-violet-500/35 bg-violet-600/10 p-3.5"><p class="text-xs font-medium text-violet-200">Investimento Total</p><p class="mt-2 font-mono-num text-2xl font-bold text-white">{{ formatCurrencyBRL(totalCost) }}</p><p class="mt-0.5 text-[11px] text-violet-200/70">{{ generatedGames.length }} × {{ formatCurrencyBRL(numericBetCost) }}</p></div>
          </div>
        </section>

        <section class="rounded-xl border border-slate-800/90 bg-[#131722] p-5 space-y-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div><div class="flex items-center gap-2"><FlaskConical class="h-4 w-4 text-violet-400" aria-hidden="true" /><h2 class="font-display text-base font-semibold text-white">3. Simulador Rápido de Premiação</h2></div><p class="mt-1 text-xs text-slate-400">Informe um resultado de 15 dezenas para conferir quantos pontos seus cartões fariam.</p></div>
            <div class="flex flex-wrap gap-2">
              <button type="button" @click="handleSimWithLastDraw" :disabled="!hasValidLastDraw" class="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap">Usar Último Concurso</button>
              <button type="button" @click="handleSimInside18" :disabled="selected18.length !== 18" class="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap">Simular Sorteio Dentro das 18</button>
            </div>
          </div>
          <div>
            <label for="sim-draw-input" class="sr-only">Resultado para simulação (15 dezenas)</label>
            <input id="sim-draw-input" type="text" :value="simInput" @input="handleSimInputChange(($event.target as HTMLInputElement).value)" placeholder="Cole 15 dezenas para simular (ex: 01 02 03 04 05 06 07 08 09 10 11 12 13 14 15)" class="w-full rounded-lg border border-slate-700 bg-[#0b0d14] px-3 py-2 font-mono-num text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500" />
            <p v-if="simError" class="mt-1.5 text-xs text-red-400">{{ simError }}</p>
          </div>
          <div v-if="simulation" class="space-y-3">
            <div class="flex flex-wrap items-center gap-2 text-xs">
              <span class="text-slate-400">Resultado da simulação:</span>
              <span class="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono-num font-semibold text-emerald-300">Melhor: {{ simulation.maxHits }} pts</span>
              <span class="text-slate-500">({{ simulation.perGameHits.filter((h) => h === simulation.maxHits).length }} cartão(ões) com {{ simulation.maxHits }})</span>
            </div>
            <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
              <div v-for="pts in [11,12,13,14,15]" :key="pts" :class="`rounded-lg border px-3 py-2.5 ${pts >= 13 ? 'border-emerald-500/35 bg-emerald-500/10' : 'border-slate-800 bg-[#0b0d14]'}`">
                <p class="font-mono-num text-[11px] text-slate-400">{{ pts }} acertos</p>
                <p :class="`mt-1 font-mono-num text-lg font-bold ${(pts===11?simulation.hits11:pts===12?simulation.hits12:pts===13?simulation.hits13:pts===14?simulation.hits14:simulation.hits15) > 0 ? (pts >= 13 ? 'text-emerald-300' : 'text-white') : 'text-slate-600'}`">{{ pts===11?simulation.hits11:pts===12?simulation.hits12:pts===13?simulation.hits13:pts===14?simulation.hits14:simulation.hits15 }}</p>
                <p class="text-[10px] text-slate-500">cartão(ões)</p>
              </div>
            </div>
          </div>
          <p v-else class="text-xs text-slate-500">Nenhuma simulação ativa. Use o último concurso ou gere um resultado aleatório dentro das 18 dezenas.</p>
        </section>
      </div>
    </div>

    <section class="space-y-4">
      <div class="flex flex-col gap-3 border-b border-slate-800/80 pb-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 class="font-display text-xl font-semibold text-white">Resultado do Fechamento ({{ generatedGames.length }} Cartões Gerados)</h2>
          <p class="mt-1 text-xs text-slate-400">Revise os jogos, selecione os desejados e salve/imprima ou envie para a Aba 1 para calibragem fina.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" @click="handleToggleAllCards" :disabled="generatedGames.length === 0" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"><component :is="selectedIndices.size === generatedGames.length && generatedGames.length > 0 ? Square : CheckSquare" class="h-3.5 w-3.5" aria-hidden="true" /><span>{{ selectedIndices.size === generatedGames.length && generatedGames.length > 0 ? 'Desmarcar Todos' : 'Selecionar Todos' }}</span></button>
          <button type="button" @click="handleSendSelectedToTab1" :disabled="selectedIndices.size === 0" class="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-600/15 px-2.5 py-2 text-xs font-medium text-violet-200 hover:bg-violet-600/25 disabled:opacity-40 whitespace-nowrap"><ArrowRightCircle class="h-3.5 w-3.5" aria-hidden="true" /><span>Enviar Selecionados ({{ selectedIndices.size }}) p/ Aba 1</span></button>
          <button type="button" @click="handleSaveClosingToHistory" :disabled="generatedGames.length === 0" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-medium text-slate-200 hover:border-violet-500/60 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"><Save class="h-3.5 w-3.5" aria-hidden="true" /><span>Salvar no Histórico</span></button>
          <button type="button" @click="exportGamesToCsv(generatedGames, 'lotocalibrador-fechamento-18.csv', hasValidLastDraw ? lastDrawNumbers : undefined)" :disabled="generatedGames.length === 0" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"><Download class="h-3.5 w-3.5" aria-hidden="true" /><span>Exportar CSV</span></button>
          <button type="button" @click="handleCopyAll" :disabled="generatedGames.length === 0" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"><component :is="copiedAll ? Check : Copy" class="h-3.5 w-3.5" aria-hidden="true" /><span>{{ copiedAll ? 'Copiado!' : 'Copiar Todos' }}</span></button>
          <button type="button" @click="emit('print-games', `Fechamento 18 Dezenas — ${STRATEGY_INFO[strategy].title}`, generatedGames, numericBetCost)" :disabled="generatedGames.length === 0" class="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-40 whitespace-nowrap"><Printer class="h-3.5 w-3.5" aria-hidden="true" /><span>Imprimir / Salvar PDF</span></button>
        </div>
      </div>
      <div v-if="actionMessage" role="status" class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-300">{{ actionMessage }}</div>
      <div v-if="selected18.length !== 18" class="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-4 text-sm text-amber-200">Selecione exatamente <strong>18 dezenas</strong> para gerar os cartões do fechamento. Atualmente: <span class="font-mono-num font-semibold">{{ selected18.length }}/18</span>.</div>
      <div v-else-if="generatedGames.length === 0" class="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-4 text-sm text-red-200">Nenhum jogo passou pelos filtros selecionados. Tente desmarcar o filtro de primos ou ajustar as 18 dezenas escolhidas.</div>
      <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <article v-for="(game, idx) in generatedGames" :key="`${strategy}-${idx}-${game.join('-')}`" :class="`rounded-xl border bg-[#131722] p-4 transition-colors ${selectedIndices.has(idx) ? 'border-violet-500/55' : 'border-slate-800/90'}`">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-2.5">
              <button type="button" @click="handleToggleCardSelect(idx)" :aria-label="`Selecionar cartão ${idx + 1}`" :aria-pressed="selectedIndices.has(idx)" class="mt-0.5 text-slate-400 hover:text-violet-300"><component :is="selectedIndices.has(idx) ? CheckSquare : Square" :class="`h-4 w-4 ${selectedIndices.has(idx) ? 'text-violet-400' : ''}`" /></button>
              <div>
                <h3 class="font-display text-sm font-semibold text-white">Cartão {{ String(idx + 1).padStart(2, '0') }}</h3>
                <div class="mt-1 flex flex-wrap items-center gap-1.5"><StatusBadge v-if="analyzeGame(game, hasValidLastDraw ? lastDrawNumbers : undefined).isGoldStandard" status="ideal" label="Padrão Ouro" compact /><span v-if="hasValidLastDraw && simDraw" class="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono-num text-[11px] font-medium text-emerald-300">{{ analyzeGame(game, simDraw).repetidas ?? 0 }} acertos (simulação)</span></div>
              </div>
            </div>
          </div>
          <div class="mt-3 flex flex-wrap gap-1">
            <span v-for="num in game" :key="num" :class="`inline-flex h-7 min-w-7 items-center justify-center rounded border px-1 font-mono-num text-[11px] font-semibold ${simDraw && simDraw.includes(num) ? 'border-emerald-400/60 bg-emerald-500/25 text-emerald-200' : (hasValidLastDraw && lastDrawNumbers.includes(num)) ? 'border-violet-400/45 bg-violet-600/20 text-violet-200' : 'border-slate-700 bg-slate-900 text-slate-300'}`">{{ formatDezena(num) }}</span>
          </div>
          <dl class="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-slate-800/80 pt-3 text-[11px]">
            <div class="flex items-center justify-between"><dt :title="STAT_TOOLTIPS.paridade" class="inline-flex items-center gap-1 text-slate-400"><span>P/I</span><InfoTooltip topic="Pares e Ímpares" :text="STAT_TOOLTIPS.paridade" /></dt><dd class="font-mono-num text-slate-200">{{ analyzeGame(game, hasValidLastDraw ? lastDrawNumbers : undefined).pares }}P/{{ analyzeGame(game, hasValidLastDraw ? lastDrawNumbers : undefined).impares }}I</dd></div>
            <div class="flex items-center justify-between"><dt :title="STAT_TOOLTIPS.moldura" class="inline-flex items-center gap-1 text-slate-400"><span>Moldura</span><InfoTooltip topic="Moldura e Miolo" :text="STAT_TOOLTIPS.moldura" /></dt><dd class="font-mono-num text-slate-200">{{ analyzeGame(game, hasValidLastDraw ? lastDrawNumbers : undefined).moldura }}M/{{ analyzeGame(game, hasValidLastDraw ? lastDrawNumbers : undefined).miolo }}C</dd></div>
            <div class="flex items-center justify-between"><dt :title="STAT_TOOLTIPS.primos" class="inline-flex items-center gap-1 text-slate-400"><span>Primos</span><InfoTooltip topic="Números Primos" :text="STAT_TOOLTIPS.primos" /></dt><dd class="font-mono-num text-slate-200">{{ analyzeGame(game, hasValidLastDraw ? lastDrawNumbers : undefined).primos }}</dd></div>
            <div class="flex items-center justify-between"><dt :title="STAT_TOOLTIPS.soma" class="inline-flex items-center gap-1 text-slate-400"><span>Soma</span><InfoTooltip topic="Soma Total" :text="STAT_TOOLTIPS.soma" /></dt><dd class="font-mono-num text-slate-200">{{ analyzeGame(game, hasValidLastDraw ? lastDrawNumbers : undefined).soma }}</dd></div>
            <div class="col-span-2 flex items-center justify-between border-t border-slate-800/60 pt-1.5"><dt :title="STAT_TOOLTIPS.repetidas" class="inline-flex items-center gap-1 text-slate-400"><span>Repetidas (Conc. Ant.)</span><InfoTooltip topic="Repetidas do Concurso Anterior" :text="STAT_TOOLTIPS.repetidas" /></dt><dd class="font-mono-num text-slate-200">{{ hasValidLastDraw ? `${analyzeGame(game, lastDrawNumbers).repetidas} / 15` : '—' }}</dd></div>
          </dl>
        </article>
      </div>
    </section>
  </div>
</template>
