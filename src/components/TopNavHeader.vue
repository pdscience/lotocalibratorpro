<script setup lang="ts">
import {ref} from 'vue';
import {Download, X} from 'lucide-vue-next';
import {usePWAInstall} from '../composables/usePWAInstall';
import type {AppTab} from '../types';

defineProps<{activeTab: AppTab; pendingSyncCount: number; isOnline: boolean}>();
const emit = defineEmits<{(e: 'tab-change', tab: AppTab): void}>();

const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
const showIOSGuide = ref(false);

const tabs: Array<{id: AppTab; label: string}> = [
  {id: 'calibrador', label: 'Calibrador & Jogos Base'},
  {id: 'fechamento', label: 'Fechamento 18 Dezenas'},
  {id: 'historico', label: 'Histórico & Análises'},
];
</script>

<template>
  <header class="no-print border-b border-slate-800/90 bg-[#0b0d14]/95 backdrop-blur-md">
    <div class="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6 lg:flex-nowrap lg:gap-8">
      <a href="#top" @click.prevent="emit('tab-change', 'calibrador')" class="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded">
        LotoCalibrador <span class="text-violet-400">Pro</span>
      </a>

      <div class="flex items-center gap-3 shrink-0 md:order-3">
        <button v-if="!isInstalled && isInstallable" type="button" @click="install" class="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">
          <Download class="h-3.5 w-3.5" aria-hidden="true" />
          <span>Instalar App</span>
        </button>
        <button v-else-if="!isInstalled && isIOS" type="button" @click="showIOSGuide = true" class="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-violet-500 whitespace-nowrap shrink-0">
          <Download class="h-3.5 w-3.5" aria-hidden="true" />
          <span>Instalar no iOS</span>
        </button>
        <button v-else type="button" @click="emit('tab-change', 'historico')" class="text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap shrink-0">
          {{ isOnline ? 'Sincronização ativa' : 'Modo offline' }}
        </button>
      </div>

      <nav role="tablist" aria-label="Navegação principal" class="order-3 flex w-full items-center gap-1 overflow-x-auto pb-0.5 md:order-2 md:w-auto md:gap-2 md:pb-0">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          role="tab"
          :aria-selected="activeTab === tab.id"
          @click="emit('tab-change', tab.id)"
          :class="`relative px-2.5 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${activeTab === tab.id ? 'bg-violet-600/15 text-violet-200' : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50'}`"
        >
          {{ tab.label }}
          <span v-if="tab.id === 'historico' && pendingSyncCount > 0" class="ml-1.5 font-mono-num text-xs text-amber-300">({{ pendingSyncCount }})</span>
          <span v-if="activeTab === tab.id" aria-hidden="true" class="absolute inset-x-2.5 bottom-0 h-0.5 rounded-full bg-violet-400" />
        </button>
      </nav>
    </div>
  </header>

  <div v-if="showIOSGuide" role="dialog" aria-modal="true" aria-labelledby="ios-install-title" class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs no-print" @click="showIOSGuide = false">
    <div class="w-full max-w-md rounded-2xl border border-slate-700/90 bg-[#0b0d14] p-5 shadow-2xl" @click.stop>
      <div class="flex items-start justify-between gap-4">
        <div>
          <h2 id="ios-install-title" class="font-display text-lg font-bold text-white">Instalar no iPhone/iPad</h2>
          <p class="mt-1 text-xs text-slate-400">O Safari não mostra prompt automático. Instale manualmente em poucos toques.</p>
        </div>
        <button type="button" aria-label="Fechar" class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white" @click="showIOSGuide = false"><X class="h-5 w-5" /></button>
      </div>
      <ol class="mt-4 space-y-2 text-sm text-slate-200">
        <li class="flex gap-2"><span class="font-mono-num text-violet-300">1.</span><span>Toque em <strong>Compartilhar</strong> no Safari.</span></li>
        <li class="flex gap-2"><span class="font-mono-num text-violet-300">2.</span><span>Escolha <strong>Adicionar à Tela de Início</strong>.</span></li>
        <li class="flex gap-2"><span class="font-mono-num text-violet-300">3.</span><span>Confirme em <strong>Adicionar</strong>.</span></li>
      </ol>
      <p class="mt-4 text-[11px] text-slate-500">Depois disso o app abre em modo standalone e funciona melhor offline.</p>
    </div>
  </div>
</template>
