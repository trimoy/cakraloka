import '@/styles/main.css';
import { detectEngineCapabilities } from '@/engine';
import { renderFoundationShell } from '@/ui';

function bootstrap(): void {
  const overlay = document.getElementById('cakraloka-overlay');
  if (!overlay) {
    return;
  }

  const capabilities = detectEngineCapabilities();
  renderFoundationShell(overlay, capabilities);
}

bootstrap();
