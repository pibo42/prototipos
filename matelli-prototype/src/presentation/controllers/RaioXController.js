/**
 * Controlador de Apresentação: RaioXController
 * Camada: Presentation (inspeção técnica interativa por veículo).
 * Responsabilidade: gerenciar seletor de unidades, alternância Exterior/Interior
 * (manual e automática no Ponto 3), ampliação da foto via Lightbox, 4 hotspots
 * clicáveis, ficha técnica, CTA no WhatsApp e gaveta mobile.
 */

import { LightboxController } from './LightboxController.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MOBILE_DRAWER_BREAKPOINT = 960;
const INTERIOR_POINT_INDEX = 2; // Ponto 3 (índice 2): Cabine & Conforto

function buildExpandIcon() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', 'M15 4h5v5M9 20H4v-5M20 4l-6 6M4 20l6-6');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');

  svg.appendChild(path);
  return svg;
}

/**
 * Cria a silhueta técnica SVG para unidades que ainda estão sem foto cadastrada.
 */
function buildStagePlaceholder(vehicle) {
  const wrap = document.createElement('div');
  wrap.className = 'vehicle-card__placeholder';

  const isLowProfile = vehicle.bodyType === 'perua-sedan';
  const bodyPath = isLowProfile
    ? 'M18 68 C22 52 38 46 66 44 L106 32 C126 27 166 28 190 42 L222 48 C236 51 242 58 242 68 L236 74 L212 74 C210 62 190 62 188 74 L74 74 C72 62 52 62 50 74 L24 74 Z'
    : 'M18 68 C20 50 34 44 62 42 L92 26 C118 22 174 22 198 34 L224 44 C238 48 242 56 242 68 L236 74 L212 74 C210 61 190 61 188 74 L74 74 C72 61 52 61 50 74 L24 74 Z';

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 260 100');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'vehicle-card__placeholder-svg');

  const shapes = [
    {
      tag: 'path',
      attrs: {
        d: bodyPath,
        stroke: 'currentColor',
        'stroke-width': '2',
        'stroke-linejoin': 'round',
      },
    },
    {
      tag: 'circle',
      attrs: { cx: '62', cy: '74', r: '12', stroke: 'currentColor', 'stroke-width': '2' },
    },
    {
      tag: 'circle',
      attrs: { cx: '62', cy: '74', r: '4', stroke: 'currentColor', 'stroke-width': '1.6' },
    },
    {
      tag: 'circle',
      attrs: { cx: '200', cy: '74', r: '12', stroke: 'currentColor', 'stroke-width': '2' },
    },
    {
      tag: 'circle',
      attrs: { cx: '200', cy: '74', r: '4', stroke: 'currentColor', 'stroke-width': '1.6' },
    },
    {
      tag: 'line',
      attrs: {
        x1: '12',
        y1: '88',
        x2: '248',
        y2: '88',
        stroke: 'currentColor',
        'stroke-width': '1.2',
        'stroke-dasharray': '4 6',
        opacity: '0.5',
      },
    },
  ];

  shapes.forEach(({ tag, attrs }) => {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, String(value)));
    svg.appendChild(el);
  });

  const tagEl = document.createElement('span');
  tagEl.className = 'vehicle-card__placeholder-tag';
  tagEl.textContent = 'TOQUE NOS PONTOS NUMERADOS PARA INSPECIONAR';

  wrap.append(svg, tagEl);
  return wrap;
}

export class RaioXController {
  #whatsAppService;
  #lightbox;
  #sectionEl;
  #selectorContainer;
  #stageCardEl;
  #stageMediaEl;
  #hotspotsLayerEl;
  #captionTitleEl;
  #captionMetaEl;
  #panelEl;
  #backdropEl;
  #drawerCloseBtn;
  #tabsContainer;
  #pointTagEl;
  #pointTitleEl;
  #pointSummaryEl;
  #specsGridEl;
  #whatsappBtnEl;

  #vehicles;
  #activeVehicle;
  #activePointIndex;
  #activeMediaView;
  #isBound;

  constructor({
    whatsAppService,
    lightbox = LightboxController.getInstance(),
    sectionEl = document.getElementById('raiox'),
    selectorContainer = document.getElementById('raiox-selector'),
    stageMediaEl = document.getElementById('raiox-stage-media'),
    hotspotsLayerEl = document.getElementById('raiox-hotspots'),
    captionTitleEl = document.getElementById('raiox-caption-title'),
    captionMetaEl = document.getElementById('raiox-caption-meta'),
    panelEl = document.getElementById('raiox-panel'),
    backdropEl = document.getElementById('raiox-backdrop'),
    drawerCloseBtn = document.getElementById('raiox-drawer-close'),
    tabsContainer = document.getElementById('raiox-point-tabs'),
    pointTagEl = document.getElementById('raiox-point-tag'),
    pointTitleEl = document.getElementById('raiox-point-title'),
    pointSummaryEl = document.getElementById('raiox-point-summary'),
    specsGridEl = document.getElementById('raiox-specs-grid'),
    whatsappBtnEl = document.getElementById('raiox-whatsapp-btn'),
  } = {}) {
    if (!whatsAppService) {
      throw new Error('RaioXController requer whatsAppService injetado.');
    }

    this.#whatsAppService = whatsAppService;
    this.#lightbox = lightbox;
    this.#sectionEl = sectionEl;
    this.#selectorContainer = selectorContainer;
    this.#stageMediaEl = stageMediaEl;
    this.#stageCardEl = stageMediaEl?.parentElement || null;
    this.#hotspotsLayerEl = hotspotsLayerEl;
    this.#captionTitleEl = captionTitleEl;
    this.#captionMetaEl = captionMetaEl;
    this.#panelEl = panelEl;
    this.#backdropEl = backdropEl;
    this.#drawerCloseBtn = drawerCloseBtn;
    this.#tabsContainer = tabsContainer;
    this.#pointTagEl = pointTagEl;
    this.#pointTitleEl = pointTitleEl;
    this.#pointSummaryEl = pointSummaryEl;
    this.#specsGridEl = specsGridEl;
    this.#whatsappBtnEl = whatsappBtnEl;

    this.#vehicles = [];
    this.#activeVehicle = null;
    this.#activePointIndex = 0;
    this.#activeMediaView = 'exterior';
    this.#isBound = false;
  }

  /**
   * Conecta os eventos delegados de seleção de carro, Exterior/Interior, zoom, hotspots, abas e gaveta mobile.
   */
  init() {
    if (this.#isBound) return;

    // 1. Troca de veículo na barra superior do Raio-X
    this.#selectorContainer?.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-raiox-vehicle-id]');
      if (!btn) return;
      const id = btn.getAttribute('data-raiox-vehicle-id');
      this.selectVehicleById(id, { openDrawerOnMobile: false });
    });

    // 2. Alternância Exterior/Interior e ampliação em tela cheia no palco
    this.#stageCardEl?.addEventListener('click', (event) => {
      const viewBtn = event.target.closest('[data-raiox-media-view]');
      if (viewBtn) {
        const nextView = viewBtn.getAttribute('data-raiox-media-view');
        this.setMediaView(nextView);
        return;
      }

      // Cliques nos 4 pontos numerados pertencem ao listener de hotspots
      if (event.target.closest('[data-point-index]')) {
        return;
      }

      const zoomBtn = event.target.closest('[data-raiox-zoom]');
      const clickedPhotoArea =
        event.target === this.#hotspotsLayerEl ||
        Boolean(event.target.closest('.raiox-stage-media img.is-zoomable'));

      if ((zoomBtn || clickedPhotoArea) && this.#activeVehicle?.galleryPhotos.length > 0) {
        this.#lightbox.openVehicle(
          this.#activeVehicle,
          this.#activeMediaView,
          zoomBtn || event.target
        );
      }
    });

    // 3. Clique nos hotspots sobre a foto/silhueta
    this.#hotspotsLayerEl?.addEventListener('click', (event) => {
      const dot = event.target.closest('[data-point-index]');
      if (!dot) return;
      const index = Number.parseInt(dot.getAttribute('data-point-index'), 10);
      if (Number.isInteger(index)) {
        this.selectPoint(index, { openDrawerOnMobile: true });
      }
    });

    // 4. Clique nas abas 01..04 dentro do painel lateral / gaveta
    this.#tabsContainer?.addEventListener('click', (event) => {
      const tab = event.target.closest('[data-point-index]');
      if (!tab) return;
      const index = Number.parseInt(tab.getAttribute('data-point-index'), 10);
      if (Number.isInteger(index)) {
        this.selectPoint(index, { openDrawerOnMobile: false });
      }
    });

    // 5. Fechamento da gaveta mobile
    this.#drawerCloseBtn?.addEventListener('click', () => this.closeMobileDrawer());
    this.#backdropEl?.addEventListener('click', () => this.closeMobileDrawer());

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        this.closeMobileDrawer();
      }
    });

    // Limpa a gaveta e a trava de scroll ao redimensionar para desktop
    window.addEventListener(
      'resize',
      () => {
        if (window.innerWidth > MOBILE_DRAWER_BREAKPOINT) {
          this.closeMobileDrawer();
        }
      },
      { passive: true }
    );

    this.#isBound = true;
  }

  /**
   * Carrega a lista de veículos e seleciona automaticamente a primeira unidade.
   */
  setVehicles(vehicles) {
    this.#vehicles = Array.isArray(vehicles) ? [...vehicles] : [];
    if (this.#vehicles.length === 0) return;

    this.#renderVehicleSelector();
    this.selectVehicleById(this.#vehicles[0].id, { openDrawerOnMobile: false });
  }

  /**
   * Método público chamado pelo ShowroomController ou ConciergeController ao clicar em "Ver Raio-X".
   */
  inspectVehicle(vehicle, { scrollIntoView = true } = {}) {
    if (!vehicle) return;

    this.selectVehicleById(vehicle.id, { openDrawerOnMobile: false });

    if (scrollIntoView && this.#sectionEl) {
      this.#sectionEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  selectVehicleById(vehicleId, { openDrawerOnMobile = false } = {}) {
    const found = this.#vehicles.find((item) => item.id === vehicleId) || this.#vehicles[0];
    if (!found) return;

    this.#activeVehicle = found;
    this.#activePointIndex = 0;
    this.#activeMediaView = found.hasPhoto ? 'exterior' : found.hasInteriorPhoto ? 'interior' : 'exterior';

    this.#updateSelectorButtons();
    this.#renderMediaSwitcher(found);
    this.#renderZoomControl(found);
    this.#renderStage(found);
    this.#renderHotspots(found);
    this.#renderPointTabs(found);
    this.#renderSpecs(found);
    this.#updateWhatsAppLink(found);
    this.selectPoint(0, { openDrawerOnMobile, syncMedia: false });
  }

  /**
   * Alterna a foto exibida no palco do Raio-X entre Exterior e Interior.
   */
  setMediaView(viewKey) {
    if (!this.#activeVehicle) return;

    const targetView =
      viewKey === 'interior' && this.#activeVehicle.hasInteriorPhoto
        ? 'interior'
        : this.#activeVehicle.hasPhoto
          ? 'exterior'
          : this.#activeVehicle.hasInteriorPhoto
            ? 'interior'
            : 'exterior';

    if (targetView === this.#activeMediaView) return;

    this.#activeMediaView = targetView;
    this.#renderStage(this.#activeVehicle);
    this.#updateMediaSwitcherState();
  }

  selectPoint(index, { openDrawerOnMobile = false, syncMedia = true } = {}) {
    if (!this.#activeVehicle) return;

    const points = this.#activeVehicle.raioxPoints;
    if (!Array.isArray(points) || points.length === 0) return;

    const safeIndex = Math.min(Math.max(index, 0), points.length - 1);
    this.#activePointIndex = safeIndex;
    const point = points[safeIndex];

    // Troca automática para a foto do Interior ao inspecionar o Ponto 3 (Cabine & Conforto)
    if (syncMedia && this.#activeVehicle.hasPhoto && this.#activeVehicle.hasInteriorPhoto) {
      const desiredView = safeIndex === INTERIOR_POINT_INDEX ? 'interior' : 'exterior';
      this.setMediaView(desiredView);
    }

    // Atualiza estados ativos dos hotspots e das abas
    this.#hotspotsLayerEl?.querySelectorAll('[data-point-index]').forEach((dot) => {
      const isCurrent = Number.parseInt(dot.getAttribute('data-point-index'), 10) === safeIndex;
      dot.setAttribute('aria-pressed', String(isCurrent));
    });

    this.#tabsContainer?.querySelectorAll('[data-point-index]').forEach((tab) => {
      const isCurrent = Number.parseInt(tab.getAttribute('data-point-index'), 10) === safeIndex;
      tab.classList.toggle('is-active', isCurrent);
      tab.setAttribute('aria-selected', String(isCurrent));
    });

    // Atualiza conteúdo de texto de forma segura (zero innerHTML)
    if (this.#pointTagEl) {
      this.#pointTagEl.textContent = point.tag;
    }

    if (this.#pointTitleEl) {
      this.#pointTitleEl.textContent = point.title;
    }

    if (this.#pointSummaryEl) {
      this.#pointSummaryEl.textContent = point.summary;
    }

    if (openDrawerOnMobile && window.innerWidth <= MOBILE_DRAWER_BREAKPOINT) {
      this.openMobileDrawer();
    }
  }

  // =========================================================================
  // RENDERIZAÇÃO INTERNA (DOM SEGURO CONTRA XSS)
  // =========================================================================

  #renderVehicleSelector() {
    if (!this.#selectorContainer) return;

    const fragment = document.createDocumentFragment();
    this.#vehicles.forEach((vehicle) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'raiox-car-btn';
      btn.setAttribute('data-raiox-vehicle-id', vehicle.id);
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = vehicle.shortLabel;
      fragment.appendChild(btn);
    });

    this.#selectorContainer.replaceChildren(fragment);
  }

  #updateSelectorButtons() {
    if (!this.#selectorContainer || !this.#activeVehicle) return;

    this.#selectorContainer.querySelectorAll('[data-raiox-vehicle-id]').forEach((btn) => {
      const isActive = btn.getAttribute('data-raiox-vehicle-id') === this.#activeVehicle.id;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
  }

  #renderZoomControl(vehicle) {
    if (!this.#stageCardEl) return;

    const existing = this.#stageCardEl.querySelector('[data-raiox-zoom]');
    if (existing) existing.remove();

    if (vehicle.galleryPhotos.length === 0) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'media-zoom-btn media-zoom-btn--raiox';
    btn.setAttribute('data-raiox-zoom', 'true');
    btn.setAttribute('aria-label', `Ampliar foto de ${vehicle.title}`);
    btn.title = 'Ampliar foto';
    btn.appendChild(buildExpandIcon());

    this.#stageCardEl.appendChild(btn);
  }

  #renderMediaSwitcher(vehicle) {
    if (!this.#stageCardEl) return;

    const existing = this.#stageCardEl.querySelector('[data-raiox-media-switcher]');
    if (existing) existing.remove();

    if (vehicle.galleryPhotos.length <= 1) return;

    const switcher = document.createElement('div');
    switcher.className = 'media-switcher media-switcher--raiox';
    switcher.setAttribute('data-raiox-media-switcher', 'true');
    switcher.setAttribute('role', 'group');
    switcher.setAttribute('aria-label', `Alternar fotos no Raio-X de ${vehicle.title}`);

    vehicle.galleryPhotos.forEach((photo) => {
      const isCurrent = photo.key === this.#activeMediaView;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `media-switcher__btn${isCurrent ? ' is-active' : ''}`;
      btn.setAttribute('data-raiox-media-view', photo.key);
      btn.setAttribute('aria-pressed', String(isCurrent));
      btn.textContent = photo.label;
      switcher.appendChild(btn);
    });

    this.#stageCardEl.appendChild(switcher);
  }

  #updateMediaSwitcherState() {
    if (!this.#stageCardEl) return;

    this.#stageCardEl.querySelectorAll('[data-raiox-media-view]').forEach((btn) => {
      const isCurrent = btn.getAttribute('data-raiox-media-view') === this.#activeMediaView;
      btn.classList.toggle('is-active', isCurrent);
      btn.setAttribute('aria-pressed', String(isCurrent));
    });
  }

  #renderStage(vehicle) {
    const targetUrl =
      this.#activeMediaView === 'interior'
        ? vehicle.interiorImageUrl || vehicle.imageUrl
        : vehicle.imageUrl || vehicle.interiorImageUrl;

    const viewLabel = this.#activeMediaView === 'interior' ? 'Interior' : 'Exterior';

    if (this.#stageMediaEl) {
      if (targetUrl) {
        const img = document.createElement('img');
        img.className = 'is-zoomable';
        img.src = targetUrl;
        img.alt = `Raio-X técnico ${vehicle.title} ${vehicle.year} (${viewLabel})`;
        img.title = 'Clique para ampliar a foto';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.width = 1200;
        img.height = 900;

        img.addEventListener('error', () => {
          this.#stageCardEl?.querySelector('[data-raiox-zoom]')?.remove();
          if (this.#hotspotsLayerEl) this.#hotspotsLayerEl.style.cursor = 'default';
          img.replaceWith(buildStagePlaceholder(vehicle));
        });

        this.#stageMediaEl.replaceChildren(img);
        if (this.#hotspotsLayerEl) this.#hotspotsLayerEl.style.cursor = 'zoom-in';
      } else {
        this.#stageMediaEl.replaceChildren(buildStagePlaceholder(vehicle));
        if (this.#hotspotsLayerEl) this.#hotspotsLayerEl.style.cursor = 'default';
      }
    }

    if (this.#captionTitleEl) {
      this.#captionTitleEl.textContent = `${vehicle.title} (${vehicle.year})`;
    }

    if (this.#captionMetaEl) {
      const photoSuffix = targetUrl ? ` • ${viewLabel}` : '';
      this.#captionMetaEl.textContent = `${vehicle.formattedKm} • ${vehicle.formattedPrice}${photoSuffix}`;
    }
  }

  #renderHotspots(vehicle) {
    if (!this.#hotspotsLayerEl) return;

    const fragment = document.createDocumentFragment();
    vehicle.raioxPoints.forEach((point, index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'hotspot-dot';
      dot.style.left = `${point.x}%`;
      dot.style.top = `${point.y}%`;
      dot.setAttribute('data-point-index', String(index));
      dot.setAttribute('aria-pressed', String(index === this.#activePointIndex));
      dot.setAttribute('aria-label', `Inspecionar ponto ${index + 1}: ${point.title}`);
      dot.textContent = String(index + 1);

      fragment.appendChild(dot);
    });

    this.#hotspotsLayerEl.replaceChildren(fragment);
  }

  #renderPointTabs(vehicle) {
    if (!this.#tabsContainer) return;

    const fragment = document.createDocumentFragment();
    vehicle.raioxPoints.forEach((point, index) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = `raiox-point-tab${index === this.#activePointIndex ? ' is-active' : ''}`;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('data-point-index', String(index));
      tab.setAttribute('aria-selected', String(index === this.#activePointIndex));
      tab.setAttribute('aria-label', `Ponto ${index + 1}: ${point.title}`);
      tab.textContent = `0${index + 1}`;

      fragment.appendChild(tab);
    });

    this.#tabsContainer.replaceChildren(fragment);
  }

  #renderSpecs(vehicle) {
    if (!this.#specsGridEl) return;

    const specs = [
      { label: 'Ano / KM', value: `${vehicle.year} • ${vehicle.formattedKm}` },
      { label: 'Motorização', value: vehicle.powertrainLabel },
      { label: 'Valor', value: vehicle.formattedPrice },
      { label: 'Status', value: vehicle.statusLabel },
    ];

    const fragment = document.createDocumentFragment();
    specs.forEach(({ label, value }) => {
      const box = document.createElement('div');
      box.className = 'raiox-spec-box';

      const labelEl = document.createElement('span');
      labelEl.className = 'raiox-spec-box__label';
      labelEl.textContent = label;

      const valueEl = document.createElement('strong');
      valueEl.className = 'raiox-spec-box__value';
      valueEl.textContent = value;

      box.append(labelEl, valueEl);
      fragment.appendChild(box);
    });

    this.#specsGridEl.replaceChildren(fragment);
  }

  #updateWhatsAppLink(vehicle) {
    if (!this.#whatsappBtnEl) return;

    this.#whatsappBtnEl.href = this.#whatsAppService.buildRaioXUrl(vehicle);
    this.#whatsappBtnEl.target = '_blank';
    this.#whatsappBtnEl.rel = 'noopener noreferrer';
  }

  // =========================================================================
  // GAVETA MOBILE (DRAWER)
  // =========================================================================

  openMobileDrawer() {
    if (!this.#panelEl) return;
    this.#panelEl.classList.add('is-drawer-open');
    this.#backdropEl?.classList.add('is-open');
    document.body.classList.add('has-modal-open');
  }

  closeMobileDrawer() {
    if (!this.#panelEl) return;
    this.#panelEl.classList.remove('is-drawer-open');
    this.#backdropEl?.classList.remove('is-open');
    document.body.classList.remove('has-modal-open');
  }
}