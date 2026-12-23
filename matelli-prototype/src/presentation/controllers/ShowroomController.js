/**
 * Controlador de Apresentação: ShowroomController
 * Camada: Presentation (gerencia filtros, cards de estoque, galeria Exterior/Interior,
 * ampliação via Lightbox e placeholders).
 * Responsabilidade: renderizar entidades `Vehicle` com zero `innerHTML` (OWASP XSS),
 * alternar foto externa/interna no próprio card, ampliar fotos ao clicar e delegar
 * cliques de Raio-X e WhatsApp.
 */

import { LightboxController } from './LightboxController.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const STATUS_BADGE_CLASS = Object.freeze({
  disponivel: 'badge--available',
  reservado: 'badge--reserved',
  vendido: 'badge--sold',
});

/**
 * Helper seguro para criar elementos SVG sem usar innerHTML.
 */
function createSvg(viewBox, className, shapes = []) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);

  shapes.forEach(({ tag, attrs }) => {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([key, value]) => {
      node.setAttribute(key, String(value));
    });
    svg.appendChild(node);
  });

  return svg;
}

/**
 * Silhueta minimalista escandinava para veículos que ainda não possuem foto cadastrada.
 */
function buildPlaceholderSilhouette(bodyType) {
  const isLowProfile = bodyType === 'perua-sedan';

  const bodyPath = isLowProfile
    ? 'M18 68 C22 52 38 46 66 44 L106 32 C126 27 166 28 190 42 L222 48 C236 51 242 58 242 68 L236 74 L212 74 C210 62 190 62 188 74 L74 74 C72 62 52 62 50 74 L24 74 Z'
    : 'M18 68 C20 50 34 44 62 42 L92 26 C118 22 174 22 198 34 L224 44 C238 48 242 56 242 68 L236 74 L212 74 C210 61 190 61 188 74 L74 74 C72 61 52 61 50 74 L24 74 Z';

  return createSvg('0 0 260 100', 'vehicle-card__placeholder-svg', [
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
  ]);
}

function buildCheckIcon() {
  return createSvg('0 0 20 20', '', [
    {
      tag: 'path',
      attrs: {
        d: 'M4.5 10.5L8.2 14.2L15.8 6.5',
        stroke: 'currentColor',
        'stroke-width': '2',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
    },
  ]);
}

function buildSearchIcon() {
  return createSvg('0 0 24 24', '', [
    {
      tag: 'circle',
      attrs: { cx: '11', cy: '11', r: '7', stroke: 'currentColor', 'stroke-width': '2' },
    },
    {
      tag: 'path',
      attrs: {
        d: 'M20 20L16.2 16.2',
        stroke: 'currentColor',
        'stroke-width': '2',
        'stroke-linecap': 'round',
      },
    },
  ]);
}

function buildScanIcon() {
  return createSvg('0 0 24 24', '', [
    {
      tag: 'path',
      attrs: {
        d: 'M4 8V6a2 2 0 0 1 2-2h2M20 8V6a2 2 0 0 0-2-2h-2M4 16v2a2 2 0 0 0 2 2h2M20 16v2a2 2 0 0 1-2 2h-2',
        stroke: 'currentColor',
        'stroke-width': '1.8',
        'stroke-linecap': 'round',
      },
    },
    {
      tag: 'circle',
      attrs: { cx: '12', cy: '12', r: '3', stroke: 'currentColor', 'stroke-width': '1.8' },
    },
  ]);
}

function buildExpandIcon() {
  return createSvg('0 0 24 24', '', [
    {
      tag: 'path',
      attrs: {
        d: 'M15 4h5v5M9 20H4v-5M20 4l-6 6M4 20l6-6',
        stroke: 'currentColor',
        'stroke-width': '2',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
    },
  ]);
}

function buildWhatsAppIcon() {
  return createSvg('0 0 24 24', '', [
    {
      tag: 'path',
      attrs: {
        d: 'M20 11.8A8 8 0 0 1 8.4 19L4 20l1.1-4.2A8 8 0 1 1 20 11.8Z',
        stroke: 'currentColor',
        'stroke-width': '1.8',
        'stroke-linejoin': 'round',
      },
    },
    {
      tag: 'path',
      attrs: {
        d: 'M9.3 9.2c.2-.4.5-.5.8-.3l1.1.8c.2.2.3.5.1.8l-.4.6c.4.8 1.1 1.5 1.9 1.9l.6-.4c.3-.2.6-.1.8.1l.8 1.1c.2.3.1.6-.3.8-.8.4-1.9.3-3.1-.5a7.3 7.3 0 0 1-2.8-2.8c-.6-1-.7-1.6-.5-2.1Z',
        fill: 'currentColor',
      },
    },
  ]);
}

export class ShowroomController {
  #config;
  #whatsAppService;
  #lightbox;
  #filtersContainer;
  #gridContainer;
  #statusCountEl;
  #onInspectVehicle;

  #vehicles;
  #activeFilter;
  #activeMediaByVehicleId;
  #isBound;

  constructor({
    config,
    whatsAppService,
    lightbox = LightboxController.getInstance(),
    filtersContainer = document.getElementById('showroom-filters'),
    gridContainer = document.getElementById('showroom-grid'),
    statusCountEl = document.getElementById('showroom-status-count'),
    onInspectVehicle = null,
  } = {}) {
    if (!config || !whatsAppService) {
      throw new Error('ShowroomController requer config e whatsAppService injetados.');
    }

    this.#config = config;
    this.#whatsAppService = whatsAppService;
    this.#lightbox = lightbox;
    this.#filtersContainer = filtersContainer;
    this.#gridContainer = gridContainer;
    this.#statusCountEl = statusCountEl;
    this.#onInspectVehicle = typeof onInspectVehicle === 'function' ? onInspectVehicle : null;

    this.#vehicles = [];
    this.#activeFilter = 'all';
    this.#activeMediaByVehicleId = new Map();
    this.#isBound = false;
  }

  /**
   * Conecta os listeners delegados para filtros, troca Exterior/Interior, zoom e ações dos cards.
   */
  init() {
    if (this.#isBound) return;

    // Mantém limpa qualquer barra técnica residual caso ainda exista no HTML
    if (this.#statusCountEl) {
      this.#statusCountEl.textContent = '';
    }

    this.#filtersContainer?.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-filter-key]');
      if (!btn) return;
      this.applyFilter(btn.getAttribute('data-filter-key'));
    });

    this.#gridContainer?.addEventListener('click', (event) => {
      const resetBtn = event.target.closest('[data-reset-filter]');
      if (resetBtn) {
        this.applyFilter('all');
        return;
      }

      const mediaBtn = event.target.closest('[data-card-media-view]');
      if (mediaBtn) {
        this.#handleCardMediaSwitch(mediaBtn);
        return;
      }

      const zoomTrigger = event.target.closest('[data-card-zoom], .vehicle-card__img.is-zoomable');
      if (zoomTrigger) {
        this.#handleCardZoom(zoomTrigger);
        return;
      }

      const inspectBtn = event.target.closest('[data-inspect-vehicle-id]');
      if (inspectBtn) {
        const vehicleId = inspectBtn.getAttribute('data-inspect-vehicle-id');
        const vehicle = this.#vehicles.find((item) => item.id === vehicleId);
        if (vehicle && this.#onInspectVehicle) {
          this.#onInspectVehicle(vehicle);
        }
      }
    });

    this.#isBound = true;
  }

  /**
   * Exibe cards skeleton leves enquanto os veículos são carregados.
   */
  renderLoadingSkeletons(count = 6) {
    if (!this.#gridContainer) return;

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i += 1) {
      const card = document.createElement('article');
      card.className = 'vehicle-card';
      card.setAttribute('aria-hidden', 'true');

      const media = document.createElement('div');
      media.className = 'vehicle-card__media skeleton';

      const body = document.createElement('div');
      body.className = 'vehicle-card__body';

      const line1 = document.createElement('div');
      line1.className = 'skeleton';
      line1.style.height = '22px';
      line1.style.width = '74%';

      const line2 = document.createElement('div');
      line2.className = 'skeleton';
      line2.style.height = '16px';
      line2.style.width = '52%';

      const line3 = document.createElement('div');
      line3.className = 'skeleton';
      line3.style.height = '44px';
      line3.style.width = '100%';

      body.append(line1, line2, line3);
      card.append(media, body);
      fragment.appendChild(card);
    }

    this.#gridContainer.replaceChildren(fragment);
  }

  /**
   * Recebe a lista de entidades Vehicle e renderiza filtros + showroom completo.
   */
  setVehicles(vehicles) {
    this.#vehicles = Array.isArray(vehicles) ? [...vehicles] : [];
    this.#renderFilterPills();
    this.#renderGrid();
  }

  applyFilter(filterKey) {
    const validKey = this.#config.FILTERS.some((f) => f.key === filterKey) ? filterKey : 'all';
    this.#activeFilter = validKey;
    this.#updateFilterPillsState();
    this.#renderGrid();
  }

  // =========================================================================
  // TROCA INSTANTÂNEA DE FOTO EXTERIOR / INTERIOR E AMPLIAÇÃO (LIGHTBOX)
  // =========================================================================

  #handleCardZoom(triggerEl) {
    const card = triggerEl.closest('[data-vehicle-id]');
    if (!card) return;

    const vehicleId = card.getAttribute('data-vehicle-id');
    const vehicle = this.#vehicles.find((item) => item.id === vehicleId);
    if (!vehicle || vehicle.galleryPhotos.length === 0) return;

    const savedView = this.#activeMediaByVehicleId.get(vehicleId);
    const activeView =
      savedView === 'interior' && vehicle.hasInteriorPhoto
        ? 'interior'
        : vehicle.hasPhoto
          ? 'exterior'
          : 'interior';

    this.#lightbox.openVehicle(vehicle, activeView, triggerEl);
  }

  #handleCardMediaSwitch(btn) {
    const viewKey = btn.getAttribute('data-card-media-view');
    const card = btn.closest('[data-vehicle-id]');
    if (!card || !viewKey) return;

    const vehicleId = card.getAttribute('data-vehicle-id');
    const vehicle = this.#vehicles.find((item) => item.id === vehicleId);
    if (!vehicle) return;

    const targetUrl = viewKey === 'interior' ? vehicle.interiorImageUrl : vehicle.imageUrl;
    if (!targetUrl) return;

    this.#activeMediaByVehicleId.set(vehicleId, viewKey);

    // Atualiza somente o elemento de imagem dentro do card (zero reflow de grid)
    const mediaContainer = card.querySelector('.vehicle-card__media');
    const currentImg = mediaContainer?.querySelector('.vehicle-card__img');
    const viewLabel = viewKey === 'interior' ? 'Interior' : 'Exterior';

    if (currentImg) {
      currentImg.src = targetUrl;
      currentImg.alt = `${vehicle.title} ${vehicle.year} (${viewLabel}) — Matelli Motors`;
    } else if (mediaContainer) {
      const placeholder = mediaContainer.querySelector('.vehicle-card__placeholder');
      const freshImg = this.#buildCardImageElement(vehicle, viewKey, targetUrl);
      if (placeholder) {
        placeholder.replaceWith(freshImg);
      } else {
        mediaContainer.prepend(freshImg);
      }
    }

    // Atualiza estado ativo dos botões do seletor neste card
    card.querySelectorAll('[data-card-media-view]').forEach((optionBtn) => {
      const isCurrent = optionBtn.getAttribute('data-card-media-view') === viewKey;
      optionBtn.classList.toggle('is-active', isCurrent);
      optionBtn.setAttribute('aria-pressed', String(isCurrent));
    });
  }

  #buildCardImageElement(vehicle, viewKey, url) {
    const img = document.createElement('img');
    img.className = 'vehicle-card__img is-zoomable';
    img.src = url;
    img.alt = `${vehicle.title} ${vehicle.year} (${viewKey === 'interior' ? 'Interior' : 'Exterior'}) — Matelli Motors`;
    img.title = 'Clique para ampliar a foto';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = 1200;
    img.height = 900;

    img.addEventListener('error', () => {
      const mediaWrap = img.closest('.vehicle-card__media');
      mediaWrap?.querySelector('[data-card-zoom]')?.remove();
      img.replaceWith(this.#buildPlaceholderElement(vehicle));
    });

    return img;
  }

  #buildZoomButton(vehicle) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'media-zoom-btn';
    btn.setAttribute('data-card-zoom', 'true');
    btn.setAttribute('aria-label', `Ampliar foto de ${vehicle.title}`);
    btn.title = 'Ampliar foto';
    btn.appendChild(buildExpandIcon());
    return btn;
  }

  #buildMediaSwitcher(vehicle, activeView) {
    const wrap = document.createElement('div');
    wrap.className = 'media-switcher';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', `Alternar fotos de ${vehicle.title}`);

    vehicle.galleryPhotos.forEach((photo) => {
      const isCurrent = photo.key === activeView;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `media-switcher__btn${isCurrent ? ' is-active' : ''}`;
      btn.setAttribute('data-card-media-view', photo.key);
      btn.setAttribute('aria-pressed', String(isCurrent));
      btn.textContent = photo.label;
      wrap.appendChild(btn);
    });

    return wrap;
  }

  // =========================================================================
  // RENDERIZAÇÃO DOS FILTROS
  // =========================================================================

  #renderFilterPills() {
    if (!this.#filtersContainer) return;

    const fragment = document.createDocumentFragment();

    this.#config.FILTERS.forEach((filter) => {
      const count = this.#vehicles.filter((vehicle) => vehicle.matchesFilter(filter.key)).length;
      const isActive = filter.key === this.#activeFilter;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-pill${isActive ? ' is-active' : ''}`;
      btn.setAttribute('data-filter-key', filter.key);
      btn.setAttribute('aria-pressed', String(isActive));

      const labelSpan = document.createElement('span');
      labelSpan.textContent = filter.label;

      const countSpan = document.createElement('span');
      countSpan.className = 'filter-pill__count';
      countSpan.textContent = String(count);

      btn.append(labelSpan, countSpan);
      fragment.appendChild(btn);
    });

    this.#filtersContainer.replaceChildren(fragment);
  }

  #updateFilterPillsState() {
    if (!this.#filtersContainer) return;

    this.#filtersContainer.querySelectorAll('[data-filter-key]').forEach((btn) => {
      const isActive = btn.getAttribute('data-filter-key') === this.#activeFilter;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
  }

  // =========================================================================
  // RENDERIZAÇÃO DOS CARDS E ESTADO VAZIO
  // =========================================================================

  #renderGrid() {
    if (!this.#gridContainer) return;

    const filtered = this.#vehicles.filter((vehicle) => vehicle.matchesFilter(this.#activeFilter));

    if (filtered.length === 0) {
      this.#gridContainer.replaceChildren(this.#buildEmptyStateCard());
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach((vehicle) => {
      fragment.appendChild(this.#buildVehicleCard(vehicle));
    });

    this.#gridContainer.replaceChildren(fragment);
  }

  #buildPlaceholderElement(vehicle) {
    const placeholder = document.createElement('div');
    placeholder.className = 'vehicle-card__placeholder';

    const svg = buildPlaceholderSilhouette(vehicle.bodyType);

    const tag = document.createElement('span');
    tag.className = 'vehicle-card__placeholder-tag';
    tag.textContent = 'EM PREPARAÇÃO • PADRÃO SIGNATURE MATELLI';

    placeholder.append(svg, tag);
    return placeholder;
  }

  #buildVehicleCard(vehicle) {
    const card = document.createElement('article');
    card.className = 'vehicle-card';
    card.setAttribute('data-vehicle-id', vehicle.id);

    // 1. Mídia (Exterior / Interior com ampliação ou placeholder SVG elegante)
    const media = document.createElement('div');
    media.className = 'vehicle-card__media';

    const savedView = this.#activeMediaByVehicleId.get(vehicle.id);
    const activeView =
      savedView === 'interior' && vehicle.hasInteriorPhoto ? 'interior' : 'exterior';
    const initialUrl =
      activeView === 'interior'
        ? vehicle.interiorImageUrl
        : vehicle.imageUrl || vehicle.interiorImageUrl;

    if (initialUrl) {
      media.appendChild(this.#buildCardImageElement(vehicle, activeView, initialUrl));
      media.appendChild(this.#buildZoomButton(vehicle));
    } else {
      media.appendChild(this.#buildPlaceholderElement(vehicle));
    }

    // Badges superiores sobre a imagem
    const topBadges = document.createElement('div');
    topBadges.className = 'vehicle-card__top-badges';

    const statusBadge = document.createElement('span');
    statusBadge.className = `badge ${STATUS_BADGE_CLASS[vehicle.status] || 'badge--available'}`;
    statusBadge.textContent = vehicle.statusLabel;

    const powertrainBadge = document.createElement('span');
    powertrainBadge.className = 'badge badge--powertrain';
    powertrainBadge.textContent = vehicle.powertrainLabel;

    topBadges.append(statusBadge, powertrainBadge);
    media.appendChild(topBadges);

    // Seletor Exterior / Interior quando o veículo possui ambas as fotos
    if (vehicle.galleryPhotos.length > 1) {
      media.appendChild(this.#buildMediaSwitcher(vehicle, activeView));
    }

    // 2. Corpo do Card
    const body = document.createElement('div');
    body.className = 'vehicle-card__body';

    const head = document.createElement('div');
    head.className = 'vehicle-card__head';

    const kicker = document.createElement('div');
    kicker.className = 'vehicle-card__kicker';

    const brandBadge = document.createElement('span');
    brandBadge.className = vehicle.isOtherBrand ? 'badge badge--sold' : 'badge badge--champagne';
    brandBadge.textContent = vehicle.isOtherBrand ? 'Outras Marcas • Selecionado' : 'Signature Matelli';

    kicker.appendChild(brandBadge);

    const title = document.createElement('h3');
    title.className = 'vehicle-card__title';
    title.textContent = vehicle.title;

    const version = document.createElement('p');
    version.className = 'vehicle-card__version';
    version.textContent = vehicle.version || vehicle.bodyTypeLabel;

    head.append(kicker, title, version);

    // Linha de Ano, KM e Preço
    const metaRow = document.createElement('div');
    metaRow.className = 'vehicle-card__meta-row';

    const specs = document.createElement('div');
    specs.className = 'vehicle-card__specs';

    const yearSpan = document.createElement('span');
    yearSpan.textContent = String(vehicle.year);

    const kmSpan = document.createElement('span');
    kmSpan.textContent = vehicle.formattedKm;

    specs.append(yearSpan, kmSpan);

    const priceGroup = document.createElement('div');
    priceGroup.className = 'vehicle-card__price-group';

    const priceLabel = document.createElement('span');
    priceLabel.className = 'vehicle-card__price-label';
    priceLabel.textContent = 'Valor';

    const priceValue = document.createElement('strong');
    priceValue.className = 'vehicle-card__price';
    priceValue.textContent = vehicle.formattedPrice;

    priceGroup.append(priceLabel, priceValue);
    metaRow.append(specs, priceGroup);

    // Chips de diferenciais da unidade
    const chipsWrap = document.createElement('div');
    chipsWrap.className = 'vehicle-card__chips';

    const highlights =
      vehicle.highlights.length > 0
        ? vehicle.highlights.slice(0, 3)
        : ['Laudo Cautelar Aprovado', 'Padrão Signature Matelli'];

    highlights.forEach((text) => {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.append(buildCheckIcon(), document.createTextNode(text));
      chipsWrap.appendChild(chip);
    });

    // Ações: Raio-X + WhatsApp exclusivo do veículo
    const actions = document.createElement('div');
    actions.className = 'vehicle-card__actions';

    const raioXBtn = document.createElement('button');
    raioXBtn.type = 'button';
    raioXBtn.className = 'btn btn--secondary btn--sm';
    raioXBtn.setAttribute('data-inspect-vehicle-id', vehicle.id);
    raioXBtn.append(buildScanIcon(), document.createTextNode('Ver Raio-X'));

    const waLink = document.createElement('a');
    waLink.className = 'btn btn--whatsapp btn--sm';
    waLink.href = this.#whatsAppService.buildVehicleUrl(vehicle);
    waLink.target = '_blank';
    waLink.rel = 'noopener noreferrer';
    waLink.append(
      buildWhatsAppIcon(),
      document.createTextNode(vehicle.status === 'vendido' ? 'Consultar Similar' : 'Tenho Interesse')
    );

    actions.append(raioXBtn, waLink);

    body.append(head, metaRow, chipsWrap, actions);
    card.append(media, body);
    return card;
  }

  #buildEmptyStateCard() {
    const activeObj = this.#config.FILTERS.find((f) => f.key === this.#activeFilter);
    const filterLabel = activeObj ? activeObj.label : 'esta categoria';

    const box = document.createElement('div');
    box.className = 'empty-state-card';

    const iconWrap = document.createElement('div');
    iconWrap.className = 'empty-state-card__icon';
    iconWrap.appendChild(buildSearchIcon());

    const title = document.createElement('h3');
    title.className = 'empty-state-card__title';
    title.textContent = `Nenhuma unidade disponível em "${filterLabel}" neste momento`;

    const text = document.createElement('p');
    text.className = 'empty-state-card__text';
    text.textContent =
      'Nosso estoque gira rápido devido à seleção rigorosa. Acione nosso garimpo sob encomenda no WhatsApp ou volte para ver todas as unidades disponíveis.';

    const actions = document.createElement('div');
    actions.className = 'hero-actions';
    actions.style.marginBottom = '0';

    const waBtn = document.createElement('a');
    waBtn.className = 'btn btn--whatsapp btn--sm';
    waBtn.href = this.#whatsAppService.buildCustomSearchUrl(`um modelo na categoria ${filterLabel}`);
    waBtn.target = '_blank';
    waBtn.rel = 'noopener noreferrer';
    waBtn.append(buildWhatsAppIcon(), document.createTextNode('Acionar Garimpo no WhatsApp'));

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn btn--secondary btn--sm';
    resetBtn.setAttribute('data-reset-filter', 'true');
    resetBtn.textContent = 'Ver todo o estoque';

    actions.append(waBtn, resetBtn);
    box.append(iconWrap, title, text, actions);
    return box;
  }
}