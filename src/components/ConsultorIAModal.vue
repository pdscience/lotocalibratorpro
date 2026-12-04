<script setup lang="ts">
import {ref, watch} from 'vue';
import {AlertTriangle, ArrowRightLeft, Check, CheckCircle2, Flame, Loader2, RefreshCw, Snowflake, Sparkles, TrendingUp, X} from 'lucide-vue-next';
import {formatDezena} from '../utils/lotofacilMath';
import type {DrawRecord} from '../utils/localDb';
import type {NumberTrendStat} from '../utils/trendAnalytics';
import type {ConsultorContext} from '../types';

interface ConsultorSuggestion { alvo: string; acao: string; motivo: string; sairDezena?: number; entrarDezena?: number; }
interface ConsultorAIResponse { diagnosticoGeral: string; tendenciasHistoricas: string; pontosFortes: string[]; sugestoesAjustes: ConsultorSuggestion[]; dezenasQuentes: number[]; dezenasAtrasadas: number[]; }
interface ConsultorTrendsSummary { drawsCount: number; latestConcurso: number | null; oldestConcurso: number | null; hotNumbers: NumberTrendStat[]; coldNumbers: NumberTrendStat[]; }
interface ConsultorApiResult { consultation: ConsultorAIResponse; trendsSummary: ConsultorTrendsSummary; }

const props = defineProps<{
  open: boolean;
  context: ConsultorContext | null;
  lastDraw: DrawRecord | null;
  recentDraws: DrawRecord[];
  onEnsureRecentDraws: () => Promise<DrawRecord[]>;
  canApplySwap: (mode: 'calibrador' | 'fechamento', targetLabel: string, outNum: number, inNum: number) => boolean;
  onApplySwap: (mode: 'calibrador' | 'fechamento', targetLabel: string, outNum: number, inNum: number) => boolean;
}>();
const emit = defineEmits<{(e: 'close'): void}>();

const isLoading = ref(false);
const error = ref<string | null>(null);
const result = ref<ConsultorApiResult | null>(null);
const appliedSuggestions = ref<Set<number>>(new Set());
let requestSeq = 0;

const runAnalysis = async () => {
  const ctx = props.context;
  if (!ctx) return;
  const seq = ++requestSeq;
  isLoading.value = true; error.value = null; appliedSuggestions.value = new Set();
  try {
    let drawsForRequest = props.recentDraws;
    if (drawsForRequest.length < 3) { try { drawsForRequest = await props.onEnsureRecentDraws(); } catch {} }
    if (seq !== requestSeq) return;
    const response = await fetch('/api/ai/consult', {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        mode: ctx.mode, games: ctx.games, selected18: ctx.selected18, strategyLabel: ctx.strategyLabel,
        lastDraw: props.lastDraw && props.lastDraw.dezenas.length === 15 ? {concurso: props.lastDraw.concurso, dezenas: props.lastDraw.dezenas} : null,
        recentDraws: drawsForRequest.slice(0, 10).map((d) => ({concurso: d.concurso, data: d.data, dezenas: d.dezenas})),
      }),
    });
    const payload = (await response.json().catch(() => ({}))) as {error?: string; consultation?: ConsultorAIResponse; trendsSummary?: ConsultorTrendsSummary};
    if (seq !== requestSeq) return;
    if (!response.ok || !payload.consultation || !payload.trendsSummary) { result.value = null; error.value = payload.error || 'Não foi possível obter a análise do Consultor IA no momento.'; return; }
    result.value = {consultation: payload.consultation, trendsSummary: payload.trendsSummary};
  } catch {
    if (seq !== requestSeq) return; result.value = null; error.value = 'Falha de comunicação ao consultar o serviço de IA. Verifique sua conexão.';
  } finally { if (seq === requestSeq) isLoading.value = false; }
};

const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') emit('close'); };
watch(() => [props.open, props.context?.mode] as const, ([isOpen]) => {
  if (isOpen && props.context) { result.value = null; void runAnalysis(); document.body.style.overflow = 'hidden'; document.addEventListener('keydown', onKeyDown); }
  else { requestSeq += 1; document.body.style.overflow = ''; document.removeEventListener('keydown', onKeyDown); }
});
const isValidDezena = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 25;
const handleApply = (idx: number, s: ConsultorSuggestion) => {
  if (!props.context || !isValidDezena(s.sairDezena) || !isValidDezena(s.entrarDezena)) return;
  const ok = props.onApplySwap(props.context.mode, s.alvo, s.sairDezena, s.entrarDezena);
  if (ok) { const next = new Set(appliedSuggestions.value); next.add(idx); appliedSuggestions.value = next; }
};
</script>

<template>
  <div v-if="open && context" class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6" @click="emit('close')">
    <div role="dialog" aria-modal="true" aria-labelledby="consultor-ia-title" data-testid="consultor-ia-modal" class="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-violet-500/40 bg-[#0b0d14] shadow-2xl" @click.stop>
      <div class="flex items-start justify-between gap-4 border-b border-slate-800 bg-[#131722] px-5 py-4">
        <div class="flex items-start gap-3">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-violet-500/40 bg-violet-600/20 text-violet-300"><Sparkles class="h-4.5 w-4.5" aria-hidden="true" /></div>
          <div>
            <h2 id="consultor-ia-title" class="font-display text-lg font-bold tracking-tight text-white">Consultor IA — Análise & Tendências Históricas</h2>
            <p class="mt-0.5 text-xs text-slate-400">Contexto: <strong class="text-slate-200">{{ context.mode === 'calibrador' ? 'Calibrador & Jogos Base' : 'Fechamento de 18 Dezenas' }}</strong> · {{ context.mode === 'calibrador' ? `${context.games.length} jogo(s) em análise` : `${context.selected18?.length ?? 0} dezenas selecionadas / ${context.games.length} cartões` }}{{ lastDraw?.concurso ? ` · Ref. Conc. ${lastDraw.concurso}` : '' }}</p>
          </div>
        </div>
        <button type="button" @click="emit('close')" aria-label="Fechar Consultor IA" class="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"><X class="h-5 w-5" /></button>
      </div>

      <div class="flex-1 overflow-y-auto p-5 space-y-5">
        <div v-if="isLoading" data-testid="consultor-ia-loading" class="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-[#131722] px-6 py-14 text-center">
          <Loader2 class="h-8 w-8 animate-spin text-violet-400" aria-hidden="true" />
          <p class="mt-4 font-display text-base font-semibold text-white">Analisando jogos e tendências históricas com Gemini...</p>
          <p class="mt-1 max-w-md text-xs text-slate-400">Cruzando paridade, moldura, soma, dezenas repetidas e frequência dos últimos concursos.</p>
        </div>

        <div v-else-if="error" role="alert" data-testid="consultor-ia-error" class="rounded-xl border border-red-500/40 bg-red-500/10 p-5">
          <div class="flex items-start gap-3">
            <AlertTriangle class="h-5 w-5 shrink-0 text-red-400 mt-0.5" aria-hidden="true" />
            <div class="space-y-3">
              <div><h3 class="font-display text-sm font-semibold text-red-200">Não foi possível gerar a consultoria</h3><p class="mt-1 text-xs leading-relaxed text-red-200/90">{{ error }}</p></div>
              <button type="button" @click="runAnalysis" class="inline-flex items-center gap-1.5 rounded-lg border border-red-400/40 bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-100 hover:bg-red-500/30"><RefreshCw class="h-3.5 w-3.5" aria-hidden="true" /><span>Tentar Novamente</span></button>
            </div>
          </div>
        </div>

        <div v-else-if="result" data-testid="consultor-ia-result" class="space-y-5">
          <section class="rounded-xl border border-slate-800/90 bg-[#131722] p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2"><TrendingUp class="h-4 w-4 text-violet-400" aria-hidden="true" /><h3 class="font-display text-sm font-semibold text-white">Termômetro Histórico ({{ result.trendsSummary.drawsCount }} últimos concursos)</h3></div>
              <span v-if="result.trendsSummary.oldestConcurso && result.trendsSummary.latestConcurso" class="font-mono-num text-[11px] text-slate-400">Concursos {{ result.trendsSummary.oldestConcurso }} a {{ result.trendsSummary.latestConcurso }}</span>
            </div>
            <div class="grid gap-3 md:grid-cols-2">
              <div class="rounded-lg border border-slate-800 bg-[#0b0d14] p-3">
                <div class="flex items-center gap-1.5 text-xs font-semibold text-emerald-300"><Flame class="h-3.5 w-3.5" aria-hidden="true" /><span>Dezenas Mais Frequentes (Quentes)</span></div>
                <div class="mt-2.5 flex flex-wrap gap-1.5"><div v-for="item in result.trendsSummary.hotNumbers" :key="item.dezena" class="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 font-mono-num text-xs"><span class="font-bold text-emerald-200">{{ formatDezena(item.dezena) }}</span><span class="text-[10px] text-emerald-300/80">{{ item.frequency }}x · atr.{{ item.delay }}</span></div></div>
              </div>
              <div class="rounded-lg border border-slate-800 bg-[#0b0d14] p-3">
                <div class="flex items-center gap-1.5 text-xs font-semibold text-sky-300"><Snowflake class="h-3.5 w-3.5" aria-hidden="true" /><span>Dezenas Mais Atrasadas / Fria</span></div>
                <div class="mt-2.5 flex flex-wrap gap-1.5"><div v-for="item in result.trendsSummary.coldNumbers" :key="item.dezena" class="inline-flex items-center gap-1.5 rounded-md border border-sky-500/35 bg-sky-500/10 px-2 py-1 font-mono-num text-xs"><span class="font-bold text-sky-200">{{ formatDezena(item.dezena) }}</span><span class="text-[10px] text-sky-300/80">{{ item.frequency }}x · atr.{{ item.delay }}</span></div></div>
              </div>
            </div>
          </section>

          <div class="grid gap-4 md:grid-cols-2">
            <section class="rounded-xl border border-slate-800/90 bg-[#131722] p-4 space-y-2"><h3 class="font-display text-sm font-semibold text-white">Diagnóstico Estatístico</h3><p class="text-xs leading-relaxed text-slate-300">{{ result.consultation.diagnosticoGeral }}</p></section>
            <section class="rounded-xl border border-slate-800/90 bg-[#131722] p-4 space-y-2"><h3 class="font-display text-sm font-semibold text-white">Leitura das Tendências de Saída</h3><p class="text-xs leading-relaxed text-slate-300">{{ result.consultation.tendenciasHistoricas }}</p></section>
          </div>

          <section class="rounded-xl border border-slate-800/90 bg-[#131722] p-4 space-y-3">
            <h3 class="font-display text-sm font-semibold text-white">Pontos Fortes & Radar de Dezenas</h3>
            <ul class="grid gap-2 sm:grid-cols-2"><li v-for="(ponto, i) in result.consultation.pontosFortes" :key="i" class="flex items-start gap-2 rounded-lg border border-slate-800 bg-[#0b0d14] p-2.5 text-xs text-slate-200"><CheckCircle2 class="h-3.5 w-3.5 shrink-0 text-emerald-400 mt-0.5" aria-hidden="true" /><span>{{ ponto }}</span></li></ul>
            <div class="flex flex-wrap items-center gap-4 border-t border-slate-800/80 pt-3 text-xs">
              <div class="flex flex-wrap items-center gap-1.5"><span class="text-slate-400">Em alta (IA):</span><span v-for="n in result.consultation.dezenasQuentes" :key="`q-${n}`" class="inline-flex h-6 min-w-6 items-center justify-center rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 font-mono-num text-[11px] font-semibold text-emerald-200">{{ formatDezena(n) }}</span></div>
              <div class="flex flex-wrap items-center gap-1.5"><span class="text-slate-400">Atrasadas / Foco (IA):</span><span v-for="n in result.consultation.dezenasAtrasadas" :key="`a-${n}`" class="inline-flex h-6 min-w-6 items-center justify-center rounded border border-amber-500/40 bg-amber-500/15 px-1.5 font-mono-num text-[11px] font-semibold text-amber-200">{{ formatDezena(n) }}</span></div>
            </div>
          </section>

          <section class="space-y-3">
            <div class="flex items-center justify-between"><h3 class="font-display text-sm font-semibold text-white">Sugestões de Ajuste Recomendadas</h3><span class="text-[11px] text-slate-400">{{ result.consultation.sugestoesAjustes.length }} recomendação(ões)</span></div>
            <div class="space-y-2.5">
              <article v-for="(sug, idx) in result.consultation.sugestoesAjustes" :key="idx" :data-testid="`consultor-suggestion-${idx + 1}`" class="rounded-xl border border-slate-800/90 bg-[#131722] p-4">
                <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div class="space-y-1.5">
                    <div class="flex flex-wrap items-center gap-2"><span class="rounded border border-violet-500/40 bg-violet-600/15 px-2 py-0.5 font-mono-num text-[11px] font-semibold text-violet-200">{{ sug.alvo }}</span><h4 class="font-display text-sm font-semibold text-white">{{ sug.acao }}</h4></div>
                    <p class="text-xs leading-relaxed text-slate-300">{{ sug.motivo }}</p>
                    <div v-if="isValidDezena(sug.sairDezena) && isValidDezena(sug.entrarDezena)" class="inline-flex items-center gap-2 pt-1 font-mono-num text-xs"><span class="rounded border border-red-500/35 bg-red-500/10 px-2 py-0.5 text-red-200">Sai {{ formatDezena(sug.sairDezena!) }}</span><ArrowRightLeft class="h-3.5 w-3.5 text-slate-500" aria-hidden="true" /><span class="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-emerald-200">Entra {{ formatDezena(sug.entrarDezena!) }}</span></div>
                  </div>
                  <div v-if="isValidDezena(sug.sairDezena) && isValidDezena(sug.entrarDezena)" class="shrink-0">
                    <span v-if="appliedSuggestions.has(idx)" class="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200"><Check class="h-3.5 w-3.5" aria-hidden="true" /><span>Ajuste aplicado</span></span>
                    <button v-else type="button" :disabled="!canApplySwap(context.mode, sug.alvo, sug.sairDezena!, sug.entrarDezena!)" @click="handleApply(idx, sug)" class="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 whitespace-nowrap"><ArrowRightLeft class="h-3.5 w-3.5" aria-hidden="true" /><span>{{ canApplySwap(context.mode, sug.alvo, sug.sairDezena!, sug.entrarDezena!) ? `Aplicar (${formatDezena(sug.sairDezena!)} → ${formatDezena(sug.entrarDezena!)})` : 'Troca indisponível' }}</span></button>
                  </div>
                </div>
              </article>
            </div>
          </section>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#131722] px-5 py-3">
        <span class="text-[11px] text-slate-400">Análise gerada com base estatística e histórico recente via Gemini.</span>
        <div class="flex items-center gap-2">
          <button type="button" @click="runAnalysis" :disabled="isLoading" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-violet-500/60 hover:text-white disabled:opacity-50"><RefreshCw :class="`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`" aria-hidden="true" /><span>Atualizar Análise</span></button>
          <button type="button" @click="emit('close')" class="rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">Fechar</button>
        </div>
      </div>
    </div>
  </div>
</template>
