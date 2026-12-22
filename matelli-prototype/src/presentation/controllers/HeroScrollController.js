/**
 * Controlador de Apresentação: HeroScrollController
 * Camada: Presentation (efeito visual do Hero sincronizado ao scroll).
 * Responsabilidade: animar profundidade, opacidade e barra de progresso da
 * dobra principal exclusivamente na GPU (transform/opacity) a 60fps.
 */

const MOBILE_BREAKPOINT_PX = 768;
const PROGRESS_EPSILON = 0.0005;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export class HeroScrollController {
  #wrapper;
  #stage;
  #bgLayer;
  #content;
  #scrollCue;
  #progressFill;
  #reducedMotionQuery;
  #rafId;
  #isTicking;
  #lastProgress;
  #isBound;

  #boundOnScroll;
  #boundOnResize;
  #boundOnMotionChange;

  constructor({
    wrapperSelector = '#hero-wrapper',
    stageSelector = '.hero-stage',
    bgSelector = '.hero-bg-layer',
    contentSelector = '.hero-content',
    scrollCueSelector = '.hero-scroll-cue',
    progressFillSelector = '.hero-progress-fill',
  } = {}) {
    this.#wrapper = document.querySelector(wrapperSelector);
    this.#stage = this.#wrapper?.querySelector(stageSelector) || null;
    this.#bgLayer = this.#wrapper?.querySelector(bgSelector) || null;
    this.#content = this.#wrapper?.querySelector(contentSelector) || null;
    this.#scrollCue = this.#wrapper?.querySelector(scrollCueSelector) || null;
    this.#progressFill = this.#wrapper?.querySelector(progressFillSelector) || null;

    this.#reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.#rafId = null;
    this.#isTicking = false;
    this.#lastProgress = -1;
    this.#isBound = false;

    this.#boundOnScroll = () => this.#scheduleFrame();
    this.#boundOnResize = () => this.#handleEnvironmentChange();
    this.#boundOnMotionChange = () => this.#handleEnvironmentChange();
  }

  /**
   * Inicia o monitoramento passivo de scroll caso o Hero exista na página.
   */
  init() {
    if (!this.#wrapper || !this.#stage || this.#isBound) return;

    window.addEventListener('scroll', this.#boundOnScroll, { passive: true });
    window.addEventListener('resize', this.#boundOnResize, { passive: true });

    if (typeof this.#reducedMotionQuery.addEventListener === 'function') {
      this.#reducedMotionQuery.addEventListener('change', this.#boundOnMotionChange);
    }

    this.#isBound = true;
    this.#handleEnvironmentChange();
  }

  /**
   * Remove listeners e cancela frames pendentes (boa prática de ciclo de vida).
   */
  destroy() {
    if (!this.#isBound) return;

    window.removeEventListener('scroll', this.#boundOnScroll);
    window.removeEventListener('resize', this.#boundOnResize);

    if (typeof this.#reducedMotionQuery.removeEventListener === 'function') {
      this.#reducedMotionQuery.removeEventListener('change', this.#boundOnMotionChange);
    }

    if (this.#rafId !== null) {
      window.cancelAnimationFrame(this.#rafId);
      this.#rafId = null;
    }

    this.#isTicking = false;
    this.#isBound = false;
    this.#resetStyles();
  }

  #shouldAnimate() {
    return (
      !this.#reducedMotionQuery.matches &&
      window.innerWidth > MOBILE_BREAKPOINT_PX
    );
  }

  #handleEnvironmentChange() {
    if (!this.#shouldAnimate()) {
      this.#lastProgress = -1;
      this.#resetStyles();
      return;
    }
    this.#lastProgress = -1;
    this.#scheduleFrame();
  }

  #scheduleFrame() {
    if (this.#isTicking || !this.#shouldAnimate()) return;

    this.#isTicking = true;
    this.#rafId = window.requestAnimationFrame(() => {
      this.#isTicking = false;
      this.#rafId = null;
      this.#updateFrame();
    });
  }

  /**
   * Fase de leitura -> cálculo -> escrita em um único frame (evita layout thrashing).
   */
  #updateFrame() {
    if (!this.#wrapper || !this.#stage) return;

    // 1. Leitura de geometria
    const rect = this.#wrapper.getBoundingClientRect();
    const wrapperHeight = this.#wrapper.offsetHeight;
    const stageHeight = this.#stage.offsetHeight;

    // Distância útil de rolagem antes do Showroom cobrir completamente o palco
    const headerOffset = this.#readStickyTopOffset();
    const scrolledPx = Math.max(0, headerOffset - rect.top);
    const travelDistance = Math.max(wrapperHeight - stageHeight + stageHeight * 0.42, 340);

    const progress = clamp(scrolledPx / travelDistance, 0, 1);

    // Evita escritas redundantes no DOM quando o valor não mudou
    if (Math.abs(progress - this.#lastProgress) < PROGRESS_EPSILON) {
      return;
    }
    this.#lastProgress = progress;

    // 2. Escrita exclusivamente em propriedades de composição da GPU
    this.#applyProgress(progress);
  }

  #readStickyTopOffset() {
    const computed = window.getComputedStyle(this.#stage);
    const parsedTop = Number.parseFloat(computed.top);
    return Number.isFinite(parsedTop) ? parsedTop : 0;
  }

  #applyProgress(p) {
    if (this.#bgLayer) {
      const bgScale = (1 + p * 0.08).toFixed(4);
      const bgShiftY = (p * 26).toFixed(2);
      const bgOpacity = clamp(1 - p * 0.78, 0.22, 1).toFixed(3);

      this.#bgLayer.style.transform = `translate3d(0, ${bgShiftY}px, 0) scale3d(${bgScale}, ${bgScale}, 1)`;
      this.#bgLayer.style.opacity = bgOpacity;
    }

    if (this.#content) {
      const textShiftY = (-p * 44).toFixed(2);
      const textScale = (1 - p * 0.035).toFixed(4);
      const textOpacity = clamp(1 - p * 1.18, 0, 1).toFixed(3);

      this.#content.style.transform = `translate3d(0, ${textShiftY}px, 0) scale3d(${textScale}, ${textScale}, 1)`;
      this.#content.style.opacity = textOpacity;
    }

    if (this.#scrollCue) {
      const cueShiftY = (p * 18).toFixed(2);
      const cueOpacity = clamp(1 - p * 2.5, 0, 1).toFixed(3);

      this.#scrollCue.style.transform = `translate3d(-50%, ${cueShiftY}px, 0)`;
      this.#scrollCue.style.opacity = cueOpacity;
    }

    if (this.#progressFill) {
      this.#progressFill.style.transform = `scaleX(${p.toFixed(4)})`;
    }
  }

  #resetStyles() {
    if (this.#bgLayer) {
      this.#bgLayer.style.transform = '';
      this.#bgLayer.style.opacity = '';
    }

    if (this.#content) {
      this.#content.style.transform = '';
      this.#content.style.opacity = '';
    }

    if (this.#scrollCue) {
      this.#scrollCue.style.transform = '';
      this.#scrollCue.style.opacity = '';
    }

    if (this.#progressFill) {
      this.#progressFill.style.transform = 'scaleX(0)';
    }
  }
}