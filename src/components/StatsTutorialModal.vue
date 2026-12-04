<script setup lang="ts">
import {onBeforeUnmount, ref, watch} from 'vue';
import {Award, BookOpen, CheckCircle2, Grid, Hash, Repeat, Scale, Sigma, X} from 'lucide-vue-next';
import {MIOLO_SET, MOLDURA_SET, PRIME_SET, formatDezena} from '../utils/lotofacilMath';
import StatusBadge from './StatusBadge.vue';

export type TutorialTopic = 'all' | 'moldura' | 'primos' | 'repetidas' | 'paridade' | 'soma';

const props = withDefaults(defineProps<{open: boolean; initialTopic?: TutorialTopic}>(), {initialTopic: 'all'});
const emit = defineEmits<{(e: 'close'): void}>();

const activeTopic = ref<TutorialTopic>(props.initialTopic);
const topics: Array<{key: TutorialTopic; label: string}> = [
  {key: 'all', label: 'Todas as Métricas'}, {key: 'moldura', label: 'Moldura & Miolo'}, {key: 'primos', label: 'Números Primos'},
  {key: 'repetidas', label: 'Repetidas'}, {key: 'paridade', label: 'Paridade (P/I)'}, {key: 'soma', label: 'Soma & Padrão Ouro'},
];
const all25 = Array.from({length: 25}, (_, i) => i + 1);
const show = (topic: Exclude<TutorialTopic, 'all'>) => activeTopic.value === 'all' || activeTopic.value === topic;

const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') emit('close'); };
watch(() => props.open, (isOpen) => {
  if (isOpen) {
    activeTopic.value = props.initialTopic;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
  } else {
    document.body.style.overflow = '';
    document.removeEventListener('keydown', onKeyDown);
  }
});
onBeforeUnmount(() => { document.body.style.overflow = ''; document.removeEventListener('keydown', onKeyDown); });
</script>

<template>
  <div v-if="open" class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-xs" @click="emit('close')">
    <div role="dialog" aria-modal="true" aria-labelledby="tutorial-modal-title" data-testid="stats-tutorial-modal" class="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-[#0b0d14] shadow-2xl" @click.stop>
      <div class="flex items-start justify-between gap-4 border-b border-slate-800 bg-[#131722] px-5 py-4">
        <div class="flex items-start gap-3">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-600/20 text-violet-300 border border-violet-500/30"><BookOpen class="h-4.5 w-4.5" aria-hidden="true" /></div>
          <div>
            <h2 id="tutorial-modal-title" class="font-display text-lg font-bold tracking-tight text-white">Tutorial de Estatísticas — LotoCalibrador Pro</h2>
            <p class="mt-0.5 text-xs text-slate-400">Entenda cada filtro matemático da Lotofácil (01 a 25) e como interpretar os indicadores Padrão Ouro.</p>
          </div>
        </div>
        <button type="button" @click="emit('close')" aria-label="Fechar tutorial de estatísticas" class="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"><X class="h-5 w-5" /></button>
      </div>

      <div class="border-b border-slate-800/80 bg-[#10131d] px-5 py-2.5">
        <div role="tablist" aria-label="Tópicos do tutorial estatístico" class="flex flex-wrap gap-1.5">
          <button v-for="t in topics" :key="t.key" type="button" role="tab" :aria-selected="activeTopic === t.key" @click="activeTopic = t.key" :class="`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${activeTopic === t.key ? 'bg-violet-600 text-white' : 'border border-slate-800 bg-[#0b0d14] text-slate-300 hover:border-slate-700 hover:text-white'}`">{{ t.label }}</button>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto p-5 space-y-6">
        <section v-if="show('moldura')" data-testid="tutorial-section-moldura" class="rounded-xl border border-slate-800/90 bg-[#131722] p-5">
          <div class="grid gap-5 md:grid-cols-12 items-start">
            <div class="md:col-span-7 space-y-3">
              <div class="flex flex-wrap items-center gap-2"><Grid class="h-4 w-4 text-violet-400" aria-hidden="true" /><h3 class="font-display text-base font-semibold text-white">1. Moldura vs. Miolo (Borda e Centro)</h3></div>
              <p class="text-xs leading-relaxed text-slate-300">O volante da Lotofácil forma um quadrado 5×5 com 25 dezenas divididas em duas regiões geométricas:</p>
              <ul class="space-y-1.5 text-xs text-slate-300">
                <li><strong class="text-violet-300">Moldura (16 números):</strong> são todas as dezenas das bordas externas do cartão (01–05, 06, 10, 11, 15, 16, 20 e 21–25).</li>
                <li><strong class="text-emerald-300">Miolo (9 números):</strong> é o bloco interno 3×3 bem no centro do volante (07, 08, 09, 12, 13, 14, 17, 18 e 19).</li>
              </ul>
              <div class="flex flex-wrap items-center gap-2 pt-1">
                <StatusBadge status="ideal" label="Ideal: 9 a 11 na Moldura (pico em 10M / 5C)" compact />
                <StatusBadge status="warning" label="Atenção: 8 ou 12 na Moldura" compact />
              </div>
              <p class="text-[11px] text-slate-400">Dica: cerca de 80% dos sorteios ficam entre 9 e 11 dezenas na Moldura. Ao calibrar um jogo, o sistema troca Moldura apenas por Moldura e Miolo apenas por Miolo.</p>
            </div>
            <div class="md:col-span-5 rounded-lg border border-slate-800 bg-[#0b0d14] p-3.5">
              <div class="mb-2 flex items-center justify-between text-[11px] text-slate-400"><span>Mapa Geométrico 5×5</span><div class="flex items-center gap-3"><span class="inline-flex items-center gap-1 text-violet-300"><span class="h-2 w-2 rounded-xs bg-violet-500" /> Moldura (16)</span><span class="inline-flex items-center gap-1 text-emerald-300"><span class="h-2 w-2 rounded-xs bg-emerald-500" /> Miolo (9)</span></div></div>
              <div class="grid grid-cols-5 gap-1.5">
                <div v-for="n in all25" :key="n" :class="`flex h-8 items-center justify-center rounded border font-mono-num text-xs font-semibold ${MOLDURA_SET.has(n) ? 'border-violet-500/40 bg-violet-600/20 text-violet-200' : MIOLO_SET.has(n) ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-200' : 'border-slate-700 bg-slate-900 text-slate-300'}`">{{ formatDezena(n) }}</div>
              </div>
            </div>
          </div>
        </section>

        <section v-if="show('primos')" data-testid="tutorial-section-primos" class="rounded-xl border border-slate-800/90 bg-[#131722] p-5">
          <div class="grid gap-5 md:grid-cols-12 items-start">
            <div class="md:col-span-7 space-y-3">
              <div class="flex flex-wrap items-center gap-2"><Hash class="h-4 w-4 text-amber-400" aria-hidden="true" /><h3 class="font-display text-base font-semibold text-white">2. Números Primos</h3></div>
              <p class="text-xs leading-relaxed text-slate-300">São os números maiores que 1 divisíveis apenas por 1 e por eles mesmos. Entre 01 e 25 existem exatamente <strong class="text-amber-300">9 números primos</strong>: <span class="font-mono-num text-slate-200">02, 03, 05, 07, 11, 13, 17, 19 e 23</span>.</p>
              <p class="text-xs leading-relaxed text-slate-300">Como eles representam 36% do volante (9 de 25), um jogo aleatório de 15 dezenas tende a conter cerca de 5 primos (36% de 15 = 5,4).</p>
              <div class="flex flex-wrap items-center gap-2 pt-1">
                <StatusBadge status="ideal" label="Ideal: 4 a 6 primos" compact />
                <StatusBadge status="warning" label="Atenção: 3 ou 7 primos" compact />
                <StatusBadge status="danger" label="Fora: ≤2 ou ≥8 primos" compact />
              </div>
            </div>
            <div class="md:col-span-5 rounded-lg border border-slate-800 bg-[#0b0d14] p-3.5">
              <div class="mb-2 flex items-center justify-between text-[11px] text-slate-400"><span>Os 9 Primos do Volante</span><span class="inline-flex items-center gap-1 text-amber-300"><span class="h-2 w-2 rounded-xs bg-amber-400" /> Primo</span></div>
              <div class="grid grid-cols-5 gap-1.5">
                <div v-for="n in all25" :key="n" :class="`flex h-8 items-center justify-center rounded border font-mono-num text-xs font-semibold ${PRIME_SET.has(n) ? 'border-amber-400/50 bg-amber-500/20 text-amber-200' : 'border-slate-800 bg-slate-900/60 text-slate-500'}`">{{ formatDezena(n) }}</div>
              </div>
            </div>
          </div>
        </section>

        <section v-if="show('repetidas')" data-testid="tutorial-section-repetidas" class="rounded-xl border border-slate-800/90 bg-[#131722] p-5 space-y-3">
          <div class="flex flex-wrap items-center gap-2"><Repeat class="h-4 w-4 text-emerald-400" aria-hidden="true" /><h3 class="font-display text-base font-semibold text-white">3. Repetidas do Concurso Anterior & Calibragem Automática</h3></div>
          <p class="text-xs leading-relaxed text-slate-300">Na Lotofácil, 15 dos 25 números são sorteados a cada concurso. Por pura probabilidade hipergeométrica, o sorteio seguinte quase sempre repete parte das 15 dezenas anteriores e traz o restante dentre as 10 que estavam ausentes.</p>
          <div class="grid gap-3 sm:grid-cols-3 pt-1">
            <div class="rounded-lg border border-slate-800 bg-[#0b0d14] p-3"><span class="font-mono-num text-xs font-bold text-emerald-300">8 a 10 repetidas</span><p class="mt-1 text-[11px] text-slate-400">Faixa ideal (~82% dos concursos), com pico estatístico em <strong class="text-slate-200">9 repetidas + 6 novas</strong>.</p></div>
            <div class="rounded-lg border border-slate-800 bg-[#0b0d14] p-3"><span class="font-mono-num text-xs font-bold text-amber-300">7 ou 11 repetidas</span><p class="mt-1 text-[11px] text-slate-400">Faixa de atenção: ocorre com menos frequência e pode ser ajustada com 1 ou 2 trocas cirúrgicas.</p></div>
            <div class="rounded-lg border border-slate-800 bg-[#0b0d14] p-3"><span class="font-mono-num text-xs font-bold text-violet-300">Troca Conservativa</span><p class="mt-1 text-[11px] text-slate-400">O botão <strong>Calibrar</strong> substitui Par por Par e Moldura por Moldura, mantendo a soma entre 180 e 210.</p></div>
          </div>
        </section>

        <section v-if="show('paridade')" data-testid="tutorial-section-paridade" class="rounded-xl border border-slate-800/90 bg-[#131722] p-5 space-y-3">
          <div class="flex flex-wrap items-center gap-2"><Scale class="h-4 w-4 text-sky-400" aria-hidden="true" /><h3 class="font-display text-base font-semibold text-white">4. Paridade (Pares / Ímpares)</h3></div>
          <p class="text-xs leading-relaxed text-slate-300">Dos 25 números do volante, existem <strong class="text-slate-100">13 Ímpares</strong> (01, 03, 05, ..., 25) e <strong class="text-slate-100">12 Pares</strong> (02, 04, 06, ..., 24). Por isso, combinações equilibradas predominam amplamente nos sorteios oficiais.</p>
          <div class="rounded-lg border border-slate-800 bg-[#0b0d14] p-3.5 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span class="text-slate-300">Distribuição recomendada em 15 dezenas:</span>
              <div class="flex flex-wrap gap-2"><StatusBadge status="ideal" label="Ideal: 7P/8I ou 8P/7I" compact /><StatusBadge status="warning" label="Aceitável: 6P/9I ou 9P/6I" compact /></div>
            </div>
            <div class="grid grid-cols-15 gap-1 pt-1" aria-hidden="true">
              <div v-for="i in 7" :key="`p-${i}`" class="h-3 rounded-xs bg-sky-500/70" title="Par" />
              <div v-for="i in 8" :key="`i-${i}`" class="h-3 rounded-xs bg-violet-500/70" title="Ímpar" />
            </div>
            <div class="flex justify-between font-mono-num text-[11px] text-slate-400"><span>7 Pares (46,7%)</span><span>8 Ímpares (53,3%)</span></div>
          </div>
        </section>

        <section v-if="show('soma')" data-testid="tutorial-section-soma" class="rounded-xl border border-slate-800/90 bg-[#131722] p-5 space-y-3">
          <div class="flex flex-wrap items-center gap-2"><Sigma class="h-4 w-4 text-violet-400" aria-hidden="true" /><h3 class="font-display text-base font-semibold text-white">5. Soma Total e Critério Padrão Ouro</h3></div>
          <p class="text-xs leading-relaxed text-slate-300">A <strong class="text-white">Soma Total</strong> é a adição dos 15 números marcados. A menor soma possível é 120 (01 a 15) e a maior é 270 (11 a 25). O centro da curva normal fica exatamente em <strong class="font-mono-num text-emerald-300">195</strong>, tornando a faixa de <strong class="font-mono-num text-emerald-300">180 a 210</strong> o intervalo ideal para evitar jogos concentrados só no início ou só no fim do volante.</p>
          <div class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5">
            <div class="flex items-center gap-2 text-xs font-semibold text-emerald-300"><Award class="h-4 w-4" aria-hidden="true" /><span>Quando um jogo recebe o selo Padrão Ouro?</span></div>
            <ul class="mt-2 grid gap-1.5 text-xs text-slate-200 sm:grid-cols-2">
              <li class="inline-flex items-center gap-1.5"><CheckCircle2 class="h-3.5 w-3.5 text-emerald-400 shrink-0" /><span>Paridade ideal (7P/8I ou 8P/7I)</span></li>
              <li class="inline-flex items-center gap-1.5"><CheckCircle2 class="h-3.5 w-3.5 text-emerald-400 shrink-0" /><span>Moldura ideal (9 a 11 dezenas)</span></li>
              <li class="inline-flex items-center gap-1.5"><CheckCircle2 class="h-3.5 w-3.5 text-emerald-400 shrink-0" /><span>Primos ideais (4 a 6 dezenas)</span></li>
              <li class="inline-flex items-center gap-1.5"><CheckCircle2 class="h-3.5 w-3.5 text-emerald-400 shrink-0" /><span>Soma Total entre 180 e 210</span></li>
              <li class="inline-flex items-center gap-1.5 sm:col-span-2"><CheckCircle2 class="h-3.5 w-3.5 text-emerald-400 shrink-0" /><span>Repetidas do último concurso entre 8 e 10 (quando o sorteio foi informado)</span></li>
            </ul>
          </div>
        </section>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#131722] px-5 py-3">
        <span class="text-[11px] text-slate-400">Dica: você também pode passar o mouse ou tocar nos ícones <strong class="text-slate-200">(?)</strong> ao lado de cada métrica.</span>
        <button type="button" @click="emit('close')" class="rounded-lg bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">Entendi, fechar tutorial</button>
      </div>
    </div>
  </div>
</template>
