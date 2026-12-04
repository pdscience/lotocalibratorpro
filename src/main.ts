import {createApp} from 'vue';
import {registerSW} from 'virtual:pwa-register';
import App from './App.vue';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({immediate: true});
}

createApp(App).mount('#app');
