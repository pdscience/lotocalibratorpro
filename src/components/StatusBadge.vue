<script setup lang="ts">
import {computed} from 'vue';
import {CheckCircle2, AlertTriangle, XCircle} from 'lucide-vue-next';
import type {MetricStatus} from '../utils/lotofacilMath';

const props = withDefaults(defineProps<{
  status: MetricStatus;
  label: string;
  compact?: boolean;
  title?: string;
}>(), {compact: false});

const styles: Record<MetricStatus, string> = {
  ideal: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  warning: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  danger: 'bg-red-500/10 text-red-300 border-red-500/30',
};

const Icon = computed(() => (props.status === 'ideal' ? CheckCircle2 : props.status === 'warning' ? AlertTriangle : XCircle));
</script>

<template>
  <span
    :title="title"
    :class="`inline-flex items-center gap-1 rounded-md border font-medium whitespace-nowrap shrink-0 ${compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs'} ${styles[status]}`"
  >
    <component :is="Icon" :class="compact ? 'h-3 w-3 shrink-0' : 'h-3.5 w-3.5 shrink-0'" aria-hidden="true" />
    <span>{{ label }}</span>
  </span>
</template>
