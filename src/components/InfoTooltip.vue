<script setup lang="ts">
import {computed, nextTick, onBeforeUnmount, onMounted, ref, watch} from 'vue';
import {HelpCircle} from 'lucide-vue-next';

const props = withDefaults(defineProps<{topic: string; text: string; size?: 'sm' | 'md'}>(), {size: 'sm'});

const isHovered = ref(false);
const isFocused = ref(false);
const isPinned = ref(false);
const shiftX = ref(0);
const placeBelow = ref(false);
const containerRef = ref<HTMLElement | null>(null);
const tooltipRef = ref<HTMLElement | null>(null);
const pointerDown = ref(false);
const tooltipId = `tip-${Math.random().toString(36).slice(2)}`;

const isOpen = computed(() => isHovered.value || isFocused.value || isPinned.value);

const reposition = async () => {
  if (!isOpen.value) return;
  await nextTick();
  if (!tooltipRef.value || !containerRef.value) return;
  const triggerRect = containerRef.value.getBoundingClientRect();
  const tipRect = tooltipRef.value.getBoundingClientRect();
  const margin = 12;
  const centeredLeft = triggerRect.left + triggerRect.width / 2 - tipRect.width / 2;
  const centeredRight = centeredLeft + tipRect.width;
  let nextShift = 0;
  if (centeredLeft < margin) nextShift = margin - centeredLeft;
  else if (centeredRight > window.innerWidth - margin) nextShift = window.innerWidth - margin - centeredRight;
  shiftX.value = nextShift;
  placeBelow.value = triggerRect.top - tipRect.height - 12 < margin;
};

watch(isOpen, (v) => { if (v) void reposition(); });

const onPointerDownDoc = (event: MouseEvent | TouchEvent) => {
  if (containerRef.value && !containerRef.value.contains(event.target as Node)) {
    isPinned.value = false; isHovered.value = false; isFocused.value = false;
  }
};
const onKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') { isPinned.value = false; isHovered.value = false; isFocused.value = false; }
};

onMounted(() => {
  document.addEventListener('mousedown', onPointerDownDoc);
  document.addEventListener('touchstart', onPointerDownDoc);
  document.addEventListener('keydown', onKeyDown);
});
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onPointerDownDoc);
  document.removeEventListener('touchstart', onPointerDownDoc);
  document.removeEventListener('keydown', onKeyDown);
});

const onClick = (e: MouseEvent) => {
  e.stopPropagation();
  if (isPinned.value) { isPinned.value = false; isHovered.value = false; isFocused.value = false; }
  else { isPinned.value = true; }
};
</script>

<template>
  <span ref="containerRef" class="relative inline-flex items-center align-middle" @mouseenter="isHovered = true" @mouseleave="isHovered = false">
    <button
      type="button"
      :title="text"
      :aria-label="`Explicação sobre ${topic}`"
      :aria-expanded="isOpen"
      :aria-describedby="isOpen ? tooltipId : undefined"
      @mousedown="pointerDown = true"
      @click="onClick"
      @focus="() => { if (!pointerDown) isFocused = true; pointerDown = false; }"
      @blur="(e: FocusEvent) => { if (!containerRef?.contains(e.relatedTarget as Node)) isFocused = false; }"
      class="inline-flex h-4 w-4 items-center justify-center rounded-full text-slate-500 transition-colors hover:text-violet-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
    >
      <HelpCircle :class="size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'" aria-hidden="true" />
    </button>
    <span
      v-if="isOpen"
      :id="tooltipId"
      ref="tooltipRef"
      role="tooltip"
      :style="{transform: `translateX(calc(-50% + ${shiftX}px))`}"
      :class="`pointer-events-none absolute left-1/2 z-50 w-64 max-w-[calc(100vw-24px)] rounded-lg border border-slate-700 bg-[#0b0d14] px-3 py-2 text-left text-[11px] font-normal leading-relaxed text-slate-200 shadow-xl ${placeBelow ? 'top-full mt-2' : 'bottom-full mb-2'}`"
    >
      <span class="block font-semibold text-violet-300">{{ topic }}</span>
      <span class="mt-0.5 block text-slate-300">{{ text }}</span>
    </span>
  </span>
</template>
