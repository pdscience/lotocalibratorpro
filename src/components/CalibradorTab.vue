<script setup lang="ts">
import {computed, ref} from 'vue';
import {BookOpen, Check, Copy, Download, Edit3, Printer, RotateCcw, Save, SlidersHorizontal, Sparkles, Trash2, X} from 'lucide-vue-next';
import {DEFAULT_BASE_GAMES, analyzeGame, calibrateGame, formatDezena, formatGameString, generateGoldStandardGame} from '../utils/lotofacilMath';
import {exportGamesToCsv} from '../utils/exportUtils';
import {STAT_TOOLTIPS} from '../utils/statTooltips';
import type {BaseGameItem} from '../types';
import InfoTooltip from './InfoTooltip.vue';
import StatusBadge from './StatusBadge.vue';
import VolanteGrid from './VolanteGrid.vue';

const props = defineProps<{
  games: BaseGameItem[];
  lastDrawNumbers: number[];
  lastDrawConcurso?: number;
}>();
const emit = defineEmits<{
  (e: 'change-games', next: BaseGameItem[]): void;
  (e: 'save-batch-to-history', label: string, source: 'Calibrador' | 'Fechamento', games: number[][], costPerGame?: number, strategyLabel?: string): void;
  (e: 'print-games', title: string, games: number[][]): void;
  (e: 'open-tutorial'): void;
  (e: 'open-consultor-i-a'): void;
}>();

const statusLabelMap = {ideal: 'Ideal', warning: 'Atenção', danger: 'Fora do padrão'} as const;
const editingId = ref<string | null>(null);
const editingNumbers = ref<number[]>([]);
const copiedId = ref<string | null>(null);
const saveFeedback = ref<string | null>(null);

const hasValidDraw = computed(() => props.lastDrawNumbers.length === 15);
const drawSet = computed(() => new Set(props.lastDrawNumbers));

const handleGenerateGold = () => {
  const newNums = generateGoldStandardGame(hasValidDraw.value ? props.lastDrawNumbers : undefined, props.games.map((g) => g.numbers));
  emit('change-games', [...props.games, {id: `jogo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, numbers: newNums}]);
};
const handleCalibrateOne = (id: string) => {
  if (!hasValidDraw.value) return;
  emit('change-games', props.games.map((g) => {
    if (g.id !== id) return g;
    const result = calibrateGame(g.numbers, props.lastDrawNumbers);
    return {...g, numbers: result.calibrated, lastCalibration: result};
  }));
};
const handleCalibrateAll = () => {
  if (!hasValidDraw.value) return;
  emit('change-games', props.games.map((g) => {
    const result = calibrateGame(g.numbers, props.lastDrawNumbers);
    return {...g, numbers: result.calibrated, lastCalibration: result.changed ? result : g.lastCalibration};
  }));
};
const handleStartEdit = (game: BaseGameItem) => { editingId.value = game.id; editingNumbers.value = [...game.numbers]; };
const handleToggleEditNum = (num: number) => {
  editingNumbers.value = editingNumbers.value.includes(num)
    ? editingNumbers.value.filter((n) => n !== num)
    : editingNumbers.value.length < 15 ? [...editingNumbers.value, num].sort((a, b) => a - b) : editingNumbers.value;
};
const handleSaveEdit = () => {
  if (!editingId.value || editingNumbers.value.length !== 15) return;
  emit('change-games', props.games.map((g) => g.id === editingId.value ? {...g, numbers: [...editingNumbers.value].sort((a, b) => a - b), lastCalibration: undefined} : g));
  editingId.value = null;
};
const handleDeleteGame = (id: string) => { emit('change-games', props.games.filter((g) => g.id !== id)); if (editingId.value === id) editingId.value = null; };
const handleResetDefaults = () => { emit('change-games', DEFAULT_BASE_GAMES.map((nums, i) => ({id: `base-${i + 1}-${Date.now()}`, numbers: [...nums]}))); editingId.value = null; };
const handleCopyGame = async (id: string, numbers: number[]) => {
  try { await navigator.clipboard.writeText(formatGameString(numbers)); copiedId.value = id; setTimeout(() => { if (copiedId.value === id) copiedId.value = null; }, 1800); } catch {}
};
const handleSaveToHistory = async () => {
  if (props.games.length === 0) return;
  const hasCalibrated = props.games.some((g) => Boolean(g.lastCalibration?.changed));
  const allGold = props.games.every((g) => analyzeGame(g.numbers, hasValidDraw.value ? props.lastDrawNumbers : undefined).isGoldStandard);
  const strategyLabel = hasCalibrated ? 'Calibrado Automático' : allGold ? 'Padrão Ouro (Base)' : 'Jogos Base';
  const label = props.lastDrawConcurso ? `${hasCalibrated ? 'Jogos Calibrados' : 'Jogos Base'} (Ref. Conc. ${props.lastDrawConcurso})` : `${strategyLabel} (${props.games.length} cartões)`;
  emit('save-batch-to-history', label, 'Calibrador', props.games.map((g) => g.numbers), 3.5, strategyLabel);
  saveFeedback.value = 'Jogos salvos no histórico local!';
  setTimeout(() => { saveFeedback.value = null; }, 2500);
};
const gamesNeedingCalibration = computed(() => hasValidDraw.value ? props.games.filter((g) => { const s = analyzeGame(g.numbers, props.lastDrawNumbers); return s.repetidas !== null && (s.repetidas < 8 || s.repetidas > 10); }).length : 0);
const editingAnalysis = computed(() => editingNumbers.value.length === 15 ? analyzeGame(editingNumbers.value, hasValidDraw.value ? props.lastDrawNumbers : undefined) : null);
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-col gap-4 border-b border-slate-800/80 pb-5 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h1 class="font-display text-2xl font-bold tracking-tight text-white">Calibrador & Jogos Base</h1>
        <p class="mt-1 text-sm text-slate-400">Valide paridade, moldura, primos, soma e calibre repetições contra o último concurso mantendo equilíbrio matemático.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2.5">
        <button type="button" @click="handleGenerateGold" class="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-violet-500 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"><span>+ Gerar Novo Jogo Padrão Ouro</span></button>
        <button type="button" @click="handleCalibrateAll" :disabled="!hasValidDraw || gamesNeedingCalibration === 0" class="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-sm font-medium text-emerald-200 transition-colors hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"><SlidersHorizontal class="h-4 w-4" aria-hidden="true" /><span>Calibrar Todos{{ gamesNeedingCalibration > 0 ? ` (${gamesNeedingCalibration})` : '' }}</span></button>
        <button type="button" @click="handleSaveToHistory" :disabled="games.length === 0" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/60 hover:bg-slate-800 disabled:opacity-45 whitespace-nowrap shrink-0"><Save class="h-3.5 w-3.5" aria-hidden="true" /><span>Salvar no Histórico</span></button>
        <button type="button" @click="exportGamesToCsv(games.map((g) => g.numbers), 'lotocalibrador-jogos-base.csv', hasValidDraw ? lastDrawNumbers : undefined)" :disabled="games.length === 0" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 disabled:opacity-45 whitespace-nowrap shrink-0"><Download class="h-3.5 w-3.5" aria-hidden="true" /><span>Exportar CSV</span></button>
        <button type="button" @click="emit('print-games', 'Relatório de Jogos Base — Calibrador Lotofácil', games.map((g) => g.numbers))" :disabled="games.length === 0" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 disabled:opacity-45 whitespace-nowrap shrink-0"><Printer class="h-3.5 w-3.5" aria-hidden="true" /><span>Imprimir / PDF</span></button>
        <button type="button" @click="handleResetDefaults" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-transparent px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:border-slate-700 hover:text-slate-200 whitespace-nowrap shrink-0"><RotateCcw class="h-3.5 w-3.5" aria-hidden="true" /><span>Restaurar Base</span></button>
        <button type="button" @click="emit('open-consultor-i-a')" :disabled="games.length === 0" data-testid="consultor-ia-btn" class="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/50 bg-gradient-to-r from-violet-600/25 to-fuchsia-600/20 px-3 py-2 text-xs font-semibold text-violet-100 transition-colors hover:from-violet-600/35 hover:to-fuchsia-600/30 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"><Sparkles class="h-3.5 w-3.5 text-violet-300" aria-hidden="true" /><span>Consultor IA</span></button>
        <button type="button" @click="emit('open-tutorial')" data-testid="open-tutorial-btn" class="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-600/15 px-3 py-2 text-xs font-medium text-violet-200 transition-colors hover:bg-violet-600/25 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"><BookOpen class="h-3.5 w-3.5" aria-hidden="true" /><span>Tutorial de Estatísticas</span></button>
      </div>
    </div>

    <div v-if="saveFeedback" role="status" class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-300">{{ saveFeedback }}</div>
    <div v-if="!hasValidDraw" class="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">Informe as 15 dezenas do <strong>Último Concurso Sorteado</strong> na barra acima (ou clique em <strong>Carregar Sorteio Exemplo</strong>) para habilitar a contagem de repetidas e a calibragem automática.</div>

    <div v-if="editingId" role="dialog" aria-modal="true" aria-labelledby="edit-game-title" class="rounded-xl border border-violet-500/40 bg-[#131722] p-5">
      <div class="flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
        <div>
          <h2 id="edit-game-title" class="font-display text-lg font-semibold text-white">Editar Dezenas no Volante (5x5)</h2>
          <p class="text-xs text-slate-400">Clique nas dezenas para marcar ou desmarcar até completar exatamente 15 números.</p>
        </div>
        <button type="button" @click="editingId = null" aria-label="Fechar editor manual" class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"><X class="h-4 w-4" /></button>
      </div>
      <div class="mt-4 grid gap-6 md:grid-cols-2 items-start">
        <VolanteGrid :selected="editingNumbers" :last-draw="lastDrawNumbers" :max-selectable="15" label="Editor manual do jogo 5x5" @toggle="handleToggleEditNum" />
        <div class="space-y-4">
          <div class="border-t border-slate-800 pt-3">
            <h3 class="text-xs font-semibold text-slate-300">Diagnóstico em Tempo Real</h3>
            <dl v-if="editingAnalysis" class="mt-3 space-y-2.5 text-sm">
              <div class="flex items-center justify-between"><dt :title="STAT_TOOLTIPS.paridade" class="inline-flex items-center gap-1.5 text-slate-400"><span>Pares / Ímpares</span><InfoTooltip topic="Pares e Ímpares" :text="STAT_TOOLTIPS.paridade" /></dt><dd class="flex items-center gap-2 font-mono-num text-slate-100"><span>{{ editingAnalysis.pares }}P / {{ editingAnalysis.impares }}I</span><StatusBadge :status="editingAnalysis.paridadeStatus" :label="statusLabelMap[editingAnalysis.paridadeStatus]" compact /></dd></div>
              <div class="flex items-center justify-between"><dt :title="STAT_TOOLTIPS.moldura" class="inline-flex items-center gap-1.5 text-slate-400"><span>Moldura / Miolo</span><InfoTooltip topic="Moldura e Miolo" :text="STAT_TOOLTIPS.moldura" /></dt><dd class="flex items-center gap-2 font-mono-num text-slate-100"><span>{{ editingAnalysis.moldura }}M / {{ editingAnalysis.miolo }}C</span><StatusBadge :status="editingAnalysis.molduraStatus" :label="statusLabelMap[editingAnalysis.molduraStatus]" compact /></dd></div>
              <div class="flex items-center justify-between"><dt :title="STAT_TOOLTIPS.primos" class="inline-flex items-center gap-1.5 text-slate-400"><span>Primos</span><InfoTooltip topic="Números Primos" :text="STAT_TOOLTIPS.primos" /></dt><dd class="flex items-center gap-2 font-mono-num text-slate-100"><span>{{ editingAnalysis.primos }}</span><StatusBadge :status="editingAnalysis.primosStatus" :label="statusLabelMap[editingAnalysis.primosStatus]" compact /></dd></div>
              <div class="flex items-center justify-between"><dt :title="STAT_TOOLTIPS.soma" class="inline-flex items-center gap-1.5 text-slate-400"><span>Soma Total</span><InfoTooltip topic="Soma Total" :text="STAT_TOOLTIPS.soma" /></dt><dd class="flex items-center gap-2 font-mono-num text-slate-100"><span>{{ editingAnalysis.soma }}</span><StatusBadge :status="editingAnalysis.somaStatus" :label="statusLabelMap[editingAnalysis.somaStatus]" compact /></dd></div>
              <div class="flex items-center justify-between"><dt :title="STAT_TOOLTIPS.repetidas" class="inline-flex items-center gap-1.5 text-slate-400"><span>Repetidas</span><InfoTooltip topic="Repetidas do Concurso Anterior" :text="STAT_TOOLTIPS.repetidas" /></dt><dd class="flex items-center gap-2 font-mono-num text-slate-100"><span>{{ editingAnalysis.repetidas !== null ? `${editingAnalysis.repetidas} / 15` : '—' }}</span><StatusBadge v-if="editingAnalysis.repetidasStatus" :status="editingAnalysis.repetidasStatus" :label="statusLabelMap[editingAnalysis.repetidasStatus]" compact /></dd></div>
            </dl>
            <p v-else class="mt-3 text-sm text-slate-400">Selecione 15 dezenas para visualizar o diagnóstico.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" @click="handleSaveEdit" :disabled="editingNumbers.length !== 15" class="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"><Check class="h-4 w-4" aria-hidden="true" /><span>Aplicar Edição</span></button>
            <button type="button" @click="editingId = null" class="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800">Cancelar</button>
            <span class="ml-auto font-mono-num text-xs text-slate-400">{{ editingNumbers.length }}/15 selecionadas</span>
          </div>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <article v-for="(game, index) in games" :key="game.id" class="rounded-xl border border-slate-800/90 bg-[#131722] p-5">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="flex items-center gap-2">
            <h2 class="font-display text-base font-semibold text-white">Jogo {{ String(index + 1).padStart(2, '0') }}</h2>
            <StatusBadge v-if="analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).isGoldStandard" status="ideal" label="Padrão Ouro" compact title="Todas as métricas dentro da faixa ideal" />
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" @click="handleCalibrateOne(game.id)" :disabled="!hasValidDraw" class="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-40" title="Calibrar repetições com o último concurso"><SlidersHorizontal class="h-3.5 w-3.5" aria-hidden="true" /><span>Calibrar</span></button>
            <button type="button" @click="handleStartEdit(game)" class="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-violet-500/50 hover:bg-slate-800" title="Editar no volante 5x5"><Edit3 class="h-3.5 w-3.5" aria-hidden="true" /><span>Editar</span></button>
            <button type="button" @click="handleCopyGame(game.id, game.numbers)" class="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800" :title="copiedId === game.id ? 'Copiado!' : 'Copiar dezenas'"><component :is="copiedId === game.id ? Check : Copy" class="h-3.5 w-3.5" aria-hidden="true" /></button>
            <button type="button" @click="handleDeleteGame(game.id)" class="inline-flex items-center rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20" title="Excluir jogo"><Trash2 class="h-3.5 w-3.5" aria-hidden="true" /></button>
          </div>
        </div>

        <div class="mt-4 flex flex-wrap gap-1.5">
          <span v-for="num in game.numbers" :key="num" :class="`inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-1 font-mono-num text-xs font-semibold ${drawSet.has(num) ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200' : 'border-violet-500/30 bg-violet-600/15 text-violet-200'}`">{{ formatDezena(num) }}</span>
        </div>

        <div class="mt-4 space-y-2.5 text-sm">
          <div class="flex items-center justify-between"><span :title="STAT_TOOLTIPS.paridade" class="inline-flex items-center gap-1.5 text-slate-400"><span>Pares / Ímpares</span><InfoTooltip topic="Pares e Ímpares" :text="STAT_TOOLTIPS.paridade" /></span><span class="flex items-center gap-2 font-mono-num text-slate-100"><span>{{ analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).pares }}P / {{ analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).impares }}I</span><StatusBadge :status="analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).paridadeStatus" :label="statusLabelMap[analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).paridadeStatus]" compact /></span></div>
          <div class="flex items-center justify-between"><span :title="STAT_TOOLTIPS.moldura" class="inline-flex items-center gap-1.5 text-slate-400"><span>Moldura / Miolo</span><InfoTooltip topic="Moldura e Miolo" :text="STAT_TOOLTIPS.moldura" /></span><span class="flex items-center gap-2 font-mono-num text-slate-100"><span>{{ analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).moldura }}M / {{ analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).miolo }}C</span><StatusBadge :status="analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).molduraStatus" :label="statusLabelMap[analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).molduraStatus]" compact /></span></div>
          <div class="flex items-center justify-between"><span :title="STAT_TOOLTIPS.primos" class="inline-flex items-center gap-1.5 text-slate-400"><span>Primos</span><InfoTooltip topic="Números Primos" :text="STAT_TOOLTIPS.primos" /></span><span class="flex items-center gap-2 font-mono-num text-slate-100"><span>{{ analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).primos }}</span><StatusBadge :status="analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).primosStatus" :label="statusLabelMap[analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).primosStatus]" compact /></span></div>
          <div class="flex items-center justify-between"><span :title="STAT_TOOLTIPS.soma" class="inline-flex items-center gap-1.5 text-slate-400"><span>Soma Total</span><InfoTooltip topic="Soma Total" :text="STAT_TOOLTIPS.soma" /></span><span class="flex items-center gap-2 font-mono-num text-slate-100"><span>{{ analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).soma }}</span><StatusBadge :status="analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).somaStatus" :label="statusLabelMap[analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).somaStatus]" compact /></span></div>
          <div class="flex items-center justify-between"><span :title="STAT_TOOLTIPS.repetidas" class="inline-flex items-center gap-1.5 text-slate-400"><span>Repetidas (Conc. Ant.)</span><InfoTooltip topic="Repetidas do Concurso Anterior" :text="STAT_TOOLTIPS.repetidas" /></span><span class="flex items-center gap-2 font-mono-num text-slate-100"><span>{{ analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).repetidas !== null ? `${analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).repetidas} / 15` : '—' }}</span><StatusBadge v-if="analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).repetidasStatus" :status="analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).repetidasStatus!" :label="statusLabelMap[analyzeGame(game.numbers, hasValidDraw ? lastDrawNumbers : undefined).repetidasStatus!]" compact /></span></div>
        </div>

        <div v-if="game.lastCalibration?.changed" class="mt-4 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 text-xs">
          <p class="font-semibold text-emerald-300">Calibragem aplicada ({{ game.lastCalibration.swaps.length }} troca{{ game.lastCalibration.swaps.length > 1 ? 's' : '' }})</p>
          <p class="mt-1 text-emerald-200/90">Repetidas: <span class="font-mono-num">{{ game.lastCalibration.beforeRepetidas }} → {{ game.lastCalibration.afterRepetidas }}</span> · Soma: <span class="font-mono-num">{{ game.lastCalibration.beforeSoma }} → {{ game.lastCalibration.afterSoma }}</span></p>
          <p class="mt-1 text-emerald-100/85"><span v-for="(swap, i) in game.lastCalibration.swaps" :key="`${swap.out}-${swap.in}-${i}`"><span v-if="i > 0"> · </span>Sai <strong class="font-mono-num">{{ formatDezena(swap.out) }}</strong> entra <strong class="font-mono-num">{{ formatDezena(swap.in) }}</strong> ({{ swap.parity }}/{{ swap.zone }})</span></p>
        </div>
        <div v-else-if="game.lastCalibration && !game.lastCalibration.changed" class="mt-4 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2.5 text-xs text-slate-300">Sem ajuste seguro: {{ game.lastCalibration.reason ?? 'o jogo já está dentro do critério ou não há troca conservadora disponível.' }}</div>
      </article>
    </div>

    <div v-if="games.length === 0" class="rounded-xl border border-dashed border-slate-700 bg-slate-900/30 px-6 py-10 text-center">
      <p class="font-display text-base font-semibold text-white">Nenhum jogo base no momento</p>
      <p class="mt-1 text-sm text-slate-400">Gere um novo jogo Padrão Ouro ou restaure a base padrão para começar.</p>
      <button type="button" @click="handleResetDefaults" class="mt-4 inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-500"><RotateCcw class="h-4 w-4" aria-hidden="true" /><span>Restaurar Jogos Base</span></button>
    </div>
  </div>
</template>
