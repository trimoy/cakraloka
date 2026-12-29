import type { EngineCapabilities } from '@/engine';
import { ORBIT_ISLANDS, WORLD_COSMOLOGY } from '@/world';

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
  badge.textContent = 'Fase Awal Terkunci • Menuju Fase 1';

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
    'Dunia Utama di Pusat Orbit — Pulau Langit Melingkar (Orbit Cakra) berlatar Lautan Awan & Pegunungan 3D bergaya 2D anime, terhubung ke Dunia Cabang dan Retakan Portal.';

  const layersTitle = document.createElement('h2');
  layersTitle.className = 'section-label';
  layersTitle.textContent = 'Kosmologi 3 Lapis Dunia (Mode Hybrid)';

  const cosmologyList = document.createElement('ul');
  cosmologyList.className = 'cosmology-grid';

  for (const tier of WORLD_COSMOLOGY) {
    const item = document.createElement('li');
    item.className = 'cosmology-item';

    const tierBadge = document.createElement('span');
    tierBadge.className = 'zone-access';
    tierBadge.textContent = tier.badge;

    const tierName = document.createElement('h3');
    tierName.className = 'zone-name';
    tierName.textContent = tier.title;

    const tierDesc = document.createElement('p');
    tierDesc.className = 'zone-desc';
    tierDesc.textContent = tier.summary;

    item.append(tierBadge, tierName, tierDesc);
    cosmologyList.append(item);
  }

  const islandsTitle = document.createElement('h2');
  islandsTitle.className = 'section-label';
  islandsTitle.textContent = 'Pulau Langit Melingkar — Orbit Cakra';

  const islandList = document.createElement('ul');
  islandList.className = 'zones-grid';

  for (const island of ORBIT_ISLANDS) {
    const item = document.createElement('li');
    item.className =
      island.role === 'core' ? 'zone-item zone-item--core' : 'zone-item';

    const name = document.createElement('h3');
    name.className = 'zone-name';
    name.textContent = island.name;

    const meta = document.createElement('span');
    meta.className = 'zone-access';
    meta.textContent = `${island.directionLabel} • ${island.access} • ${island.targetPhase}`;

    const desc = document.createElement('p');
    desc.className = 'zone-desc';
    desc.textContent = island.summary;

    item.append(name, meta, desc);
    islandList.append(item);
  }

  const footer = document.createElement('footer');
  footer.className = 'foundation-footer';

  const note = document.createElement('span');
  note.textContent = 'Tema Awal: Lautan Awan & Pegunungan (ala Ghibli) • Auto-deploy GitHub Pages';

  const repoLink = document.createElement('a');
  repoLink.href = 'https://github.com/trimoy/cakraloka';
  repoLink.target = '_blank';
  repoLink.rel = 'noopener noreferrer';
  repoLink.textContent = 'trimoy/cakraloka ↗';

  footer.append(note, repoLink);
  card.append(
    header,
    title,
    subtitle,
    layersTitle,
    cosmologyList,
    islandsTitle,
    islandList,
    footer,
  );
  mount.replaceChildren(card);
}
