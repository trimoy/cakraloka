import type { EngineCapabilities } from '@/engine';
import { WORLD_ZONES } from '@/world';

export function renderFoundationShell(
  mount: HTMLElement,
  capabilities: EngineCapabilities,
): void {
  const card = document.createElement('section');
  card.className = 'foundation-card';

  const header = document.createElement('div');
  header.className = 'foundation-header';

  const badge = document.createElement('span');
  badge.className = 'foundation-badge';
  badge.textContent = 'Fondasi Siap • Menuju Fase 1';

  const status = document.createElement('span');
  status.className = 'foundation-status';
  status.textContent = `Three.js r${capabilities.threeRevision} • WebGL2 ${
    capabilities.webgl2Supported ? 'Aktif' : 'Fallback'
  } • Preset ${capabilities.recommendedQuality}`;

  header.append(badge, status);

  const title = document.createElement('h1');
  title.className = 'foundation-title';
  title.textContent = 'Cakraloka';

  const subtitle = document.createElement('p');
  subtitle.className = 'foundation-subtitle';
  subtitle.textContent =
    'Persimpangan Segala Dunia — fondasi Vite, TypeScript, dan Three.js telah terpasang untuk panggung 3D bergaya 2D anime, Ruang Belajar, jurnal, portofolio publik, dan Gerbang Cakra.';

  const list = document.createElement('ul');
  list.className = 'zones-grid';

  for (const zone of WORLD_ZONES) {
    const item = document.createElement('li');
    item.className = 'zone-item';

    const name = document.createElement('h2');
    name.className = 'zone-name';
    name.textContent = zone.name;

    const access = document.createElement('span');
    access.className = 'zone-access';
    access.textContent = `${zone.access} • ${zone.targetPhase}`;

    const desc = document.createElement('p');
    desc.className = 'zone-desc';
    desc.textContent = zone.summary;

    item.append(name, access, desc);
    list.append(item);
  }

  const footer = document.createElement('footer');
  footer.className = 'foundation-footer';

  const note = document.createElement('span');
  note.textContent = 'Auto-deploy GitHub Pages aktif dari branch main';

  const repoLink = document.createElement('a');
  repoLink.href = 'https://github.com/trimoy/cakraloka';
  repoLink.target = '_blank';
  repoLink.rel = 'noopener noreferrer';
  repoLink.textContent = 'trimoy/cakraloka ↗';

  footer.append(note, repoLink);
  card.append(header, title, subtitle, list, footer);
  mount.replaceChildren(card);
}
