/**
 * Controlador de Apresentação: LightboxController
 * Camada: Presentation (visualizador ampliado responsivo de fotos).
 * Responsabilidade: abrir imagens do Showroom e do Raio-X em tela ampliada
 * com setas laterais, gesto swipe no mobile, alternância Exterior/Interior,
 * navegação por teclado e zero innerHTML.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';
const SWIPE_THRESHOLD_PX = 45;

function buildCloseIcon() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', 'M6 6L18 18M18 6L6 18');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2.2');
  path.setAttribute('stroke-linecap', 'round');

  svg.appendChild(path);
  return svg;
}

function buildChevronIcon(direction) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', direction === 'prev' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2.2');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');

  svg.appendChild(path);
  return svg;
}

export class LightboxController {
  static #instance = null;

  #overlayEl;
  #imageEl;
  #titleEl;
  #metaEl;
  #switcherEl;
  #closeBtnEl;
  #prevBtnEl;
  #nextBtnEl;

  #photos;
  #activeIndex;
  #lastTriggerEl;
  #touchStartX;
  #touchStartY;
  #isOpen;
  #isMounted;

  constructor() {
    this.#overlayEl = null;
    this.#imageEl = null;
    this.#titleEl = null;
    this.#metaEl = null;
    this.#switcherEl = null;
    this.#closeBtnEl = null;
    this.#prevBtnEl = null;
    this.#nextBtnEl = null;

    this.#photos = [];
    this.#activeIndex = 0;
    this.#lastTriggerEl = null;
    this.#touchStartX = null;
    this.#touchStartY = null;
    this.#isOpen = false;
    this.#isMounted = false;
  }

  /**
   * Retorna instância única compartilhada entre Showroom e Raio-X.
   */
  static getInstance() {
    if (!LightboxController.#instance) {
      LightboxController.#instance = new LightboxController();
    }
    return LightboxController.#instance;
  }

  /**
   * Abre o Lightbox para uma entidade `Vehicle`, preservando a vista ativa (Exterior/Interior).
   */
  openVehicle(vehicle, activeView = 'exterior', triggerEl = null) {
    if (!vehicle) return;

    const gallery = Array.isArray(vehicle.galleryPhotos) ? vehicle.galleryPhotos : [];
    if (gallery.length === 0) return;

    const startIndex = Math.max(
      0,
      gallery.findIndex((item) => item.key === activeView)
    );

    this.#open({
      photos: gallery.map((item) => ({
        key: item.key,
        label: item.label,
        url: item.url,
        alt: `${vehicle.title} ${vehicle.year} (${item.label}) — Matelli Motors`,
      })),
      startIndex,
      title: `${vehicle.title} (${vehicle.year})`,
      meta: `${vehicle.formattedKm} • ${vehicle.formattedPrice}`,
      triggerEl,
    });
  }

  /**
   * Abre o Lightbox para uma imagem avulsa.
   */
  openImage({ url, alt = '', title = '', meta = '' } = {}, triggerEl = null) {
    if (!url) return;

    this.#open({
      photos: [{ key: 'single', label: 'Foto', url, alt: alt || title }],
      startIndex: 0,
      title,
      meta,
      triggerEl,
    });
  }

  close() {
    if (!this.#isOpen || !this.#overlayEl) return;

    this.#isOpen = false;
    this.#overlayEl.classList.remove('is-open');
    this.#overlayEl.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('has-modal-open');

    if (this.#lastTriggerEl && typeof this.#lastTriggerEl.focus === 'function') {
      this.#lastTriggerEl.focus();
    }
    this.#lastTriggerEl = null;
  }

  // =========================================================================
  // CONTROLE INTERNO E RENDERIZAÇÃO SEGURA (ZERO innerHTML)
  // =========================================================================

  #open({ photos, startIndex, title, meta, triggerEl }) {
    this.#ensureMounted();

    this.#photos = photos;
    this.#activeIndex = Math.min(Math.max(startIndex, 0), photos.length - 1);
    this.#lastTriggerEl = triggerEl || document.activeElement;

    if (this.#titleEl) this.#titleEl.textContent = title || '';
    if (this.#metaEl) {
      this.#metaEl.textContent = meta || '';
      this.#metaEl.hidden = !meta;
    }

    this.#updateNavVisibility();
    this.#renderSwitcher();
    this.#renderCurrentPhoto();

    this.#isOpen = true;
    this.#overlayEl.classList.add('is-open');
    this.#overlayEl.setAttribute('aria-hidden', 'false');
    document.body.classList.add('has-modal-open');

    window.requestAnimationFrame(() => {
      this.#closeBtnEl?.focus();
    });
  }

  #ensureMounted() {
    if (this.#isMounted) return;

    const overlay = document.createElement('div');
    overlay.className = 'photo-lightbox';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Visualização ampliada da foto');
    overlay.setAttribute('aria-hidden', 'true');

    const dialog = document.createElement('div');
    dialog.className = 'photo-lightbox__dialog';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'photo-lightbox__close';
    closeBtn.setAttribute('aria-label', 'Fechar visualização ampliada');
    closeBtn.appendChild(buildCloseIcon());

    const figure = document.createElement('figure');
    figure.className = 'photo-lightbox__figure';

    // Palco da imagem com setas laterais centralizadas sobre a foto
    const stage = document.createElement('div');
    stage.className = 'photo-lightbox__stage';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'photo-lightbox__nav photo-lightbox__nav--prev';
    prevBtn.setAttribute('aria-label', 'Foto anterior');
    prevBtn.title = 'Foto anterior';
    prevBtn.appendChild(buildChevronIcon('prev'));

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'photo-lightbox__nav photo-lightbox__nav--next';
    nextBtn.setAttribute('aria-label', 'Próxima foto');
    nextBtn.title = 'Próxima foto';
    nextBtn.appendChild(buildChevronIcon('next'));

    const img = document.createElement('img');
    img.className = 'photo-lightbox__img';
    img.decoding = 'async';

    stage.append(prevBtn, img, nextBtn);

    const footer = document.createElement('figcaption');
    footer.className = 'photo-lightbox__footer';

    const infoWrap = document.createElement('div');
    infoWrap.className = 'photo-lightbox__info';

    const title = document.createElement('strong');
    title.className = 'photo-lightbox__title';

    const meta = document.createElement('span');
    meta.className = 'photo-lightbox__meta';

    infoWrap.append(title, meta);

    const switcher = document.createElement('div');
    switcher.className = 'media-switcher photo-lightbox__switcher';
    switcher.setAttribute('role', 'group');
    switcher.setAttribute('aria-label', 'Alternar visualização ampliada');

    footer.append(infoWrap, switcher);
    figure.append(stage, footer);
    dialog.append(closeBtn, figure);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    // Eventos de fechamento, setas, pílulas e gesto swipe no mobile
    closeBtn.addEventListener('click', () => this.close());
    prevBtn.addEventListener('click', () => this.#stepPhoto(-1));
    nextBtn.addEventListener('click', () => this.#stepPhoto(1));

    overlay.addEventListener('click', (event) => {
      if (event.target === overlay || event.target === dialog) {
        this.close();
      }
    });

    switcher.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-lightbox-index]');
      if (!btn) return;
      const idx = Number.parseInt(btn.getAttribute('data-lightbox-index'), 10);
      if (Number.isInteger(idx)) {
        this.#selectPhoto(idx);
      }
    });

    stage.addEventListener(
      'touchstart',
      (event) => {
        if (this.#photos.length <= 1 || event.touches.length !== 1) return;
        this.#touchStartX = event.touches[0].clientX;
        this.#touchStartY = event.touches[0].clientY;
      },
      { passive: true }
    );

    stage.addEventListener(
      'touchend',
      (event) => {
        if (this.#touchStartX === null || event.changedTouches.length !== 1) return;
        const deltaX = event.changedTouches[0].clientX - this.#touchStartX;
        const deltaY = event.changedTouches[0].clientY - this.#touchStartY;

        this.#touchStartX = null;
        this.#touchStartY = null;

        if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX && Math.abs(deltaX) > Math.abs(deltaY)) {
          this.#stepPhoto(deltaX < 0 ? 1 : -1);
        }
      },
      { passive: true }
    );

    document.addEventListener('keydown', (event) => {
      if (!this.#isOpen) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        this.close();
        return;
      }

      if (this.#photos.length > 1 && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
        event.preventDefault();
        this.#stepPhoto(event.key === 'ArrowRight' ? 1 : -1);
      }
    });

    this.#overlayEl = overlay;
    this.#imageEl = img;
    this.#titleEl = title;
    this.#metaEl = meta;
    this.#switcherEl = switcher;
    this.#closeBtnEl = closeBtn;
    this.#prevBtnEl = prevBtn;
    this.#nextBtnEl = nextBtn;
    this.#isMounted = true;
  }

  #stepPhoto(delta) {
    if (this.#photos.length <= 1) return;
    const nextIndex = (this.#activeIndex + delta + this.#photos.length) % this.#photos.length;
    this.#selectPhoto(nextIndex);
  }

  #selectPhoto(index) {
    if (index < 0 || index >= this.#photos.length || index === this.#activeIndex) return;
    this.#activeIndex = index;
    this.#renderCurrentPhoto();
    this.#updateSwitcherState();
  }

  #updateNavVisibility() {
    const hasMultiple = this.#photos.length > 1;
    if (this.#prevBtnEl) this.#prevBtnEl.hidden = !hasMultiple;
    if (this.#nextBtnEl) this.#nextBtnEl.hidden = !hasMultiple;
  }

  #renderCurrentPhoto() {
    const photo = this.#photos[this.#activeIndex];
    if (!photo || !this.#imageEl) return;

    this.#imageEl.src = photo.url;
    this.#imageEl.alt = photo.alt || '';
  }

  #renderSwitcher() {
    if (!this.#switcherEl) return;

    if (this.#photos.length <= 1) {
      this.#switcherEl.hidden = true;
      this.#switcherEl.replaceChildren();
      return;
    }

    this.#switcherEl.hidden = false;
    const fragment = document.createDocumentFragment();

    this.#photos.forEach((photo, index) => {
      const isCurrent = index === this.#activeIndex;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `media-switcher__btn${isCurrent ? ' is-active' : ''}`;
      btn.setAttribute('data-lightbox-index', String(index));
      btn.setAttribute('aria-pressed', String(isCurrent));
      btn.textContent = photo.label;
      fragment.appendChild(btn);
    });

    this.#switcherEl.replaceChildren(fragment);
  }

  #updateSwitcherState() {
    if (!this.#switcherEl) return;

    this.#switcherEl.querySelectorAll('[data-lightbox-index]').forEach((btn) => {
      const isCurrent =
        Number.parseInt(btn.getAttribute('data-lightbox-index'), 10) === this.#activeIndex;
      btn.classList.toggle('is-active', isCurrent);
      btn.setAttribute('aria-pressed', String(isCurrent));
    });
  }
}