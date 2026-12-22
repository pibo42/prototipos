/**
 * Controlador de Apresentação: ThemeController
 * Camada: Presentation (gerencia estado visual global de index.html e admin.html).
 * Responsabilidade: tema Escuro/Claro, flag sazonal de Natal, preloader rápido,
 * menu mobile, animações de entrada (scroll reveal) e conformidade LGPD/Cookies.
 */

const LEGAL_DOCUMENTS = Object.freeze({
  privacy: Object.freeze({
    title: 'Política de Privacidade (LGPD)',
    sections: Object.freeze([
      Object.freeze({
        heading: '1. Controlador e Finalidade',
        body: 'A Matelli Motors (Rua São Sebastião, 1766 — Centro, Ribeirão Preto/SP, CEP 14020-023) trata seus dados estritamente para responder solicitações sobre veículos, agendamentos de visita, vídeo-chamadas e simulações iniciadas voluntariamente por você via WhatsApp.',
      }),
      Object.freeze({
        heading: '2. Dados Coletados neste Site',
        body: 'Este site não armazena senhas pessoais de visitantes nem compartilha dados cadastrais com terceiros. As respostas do Concierge Volvo permanecem exclusivamente na memória do seu navegador até que você decida enviá-las diretamente ao WhatsApp oficial da loja.',
      }),
      Object.freeze({
        heading: '3. Seus Direitos (Lei nº 13.709/2018)',
        body: 'Você pode solicitar a confirmação, correção ou eliminação de dados compartilhados em atendimentos a qualquer momento entrando em contato pelo canal oficial da Matelli Motors.',
      }),
    ]),
  }),
  cookies: Object.freeze({
    title: 'Política de Cookies e Armazenamento Local',
    sections: Object.freeze([
      Object.freeze({
        heading: '1. Armazenamento Estritamente Necessário',
        body: 'Utilizamos o armazenamento local (localStorage) do seu navegador apenas para lembrar sua preferência de tema (Claro ou Escuro) e registrar sua escolha neste aviso de privacidade.',
      }),
      Object.freeze({
        heading: '2. Recursos de Terceiros',
        body: 'O mapa interativo da nossa loja física é incorporado via Google Maps com carregamento sob demanda (lazy loading). Ao interagir com o mapa ou abrir links externos (WhatsApp e Instagram), aplicam-se as políticas de privacidade das respectivas plataformas.',
      }),
      Object.freeze({
        heading: '3. Como Gerenciar',
        body: 'Você pode alterar sua preferência a qualquer momento clicando em "Preferências de Cookies" no rodapé ou limpando os dados de navegação no seu navegador.',
      }),
    ]),
  }),
  terms: Object.freeze({
    title: 'Termos de Uso e Transparência',
    sections: Object.freeze([
      Object.freeze({
        heading: '1. Disponibilidade e Valores do Estoque',
        body: 'Os veículos anunciados estão sujeitos à confirmação de disponibilidade, quilometragem atualizada e eventuais ajustes de valor sem aviso prévio. A reserva de qualquer unidade só ocorre mediante confirmação direta com nossa equipe.',
      }),
      Object.freeze({
        heading: '2. Padrão Signature Matelli e Envio Nacional',
        body: 'O detalhamento técnico do Padrão Signature Matelli, laudos cautelares e condições de transporte segurado para outros estados são apresentados formalmente durante o atendimento e inspeção ao vivo.',
      }),
      Object.freeze({
        heading: '3. Propriedade Intelectual',
        body: 'Textos, marcas, identidade visual e código deste portal são protegidos pela legislação vigente. Marcas citadas de fabricantes pertencem aos seus respectivos detentores.',
      }),
    ]),
  }),
});

export class ThemeController {
  #config;
  #whatsAppService;
  #theme;
  #mobileMenuBtn;
  #mobileMenuDrawer;
  #cookieBanner;
  #legalModal;
  #legalBackdrop;
  #legalTitleEl;
  #legalBodyEl;
  #revealObserver;

  constructor({ config, whatsAppService = null } = {}) {
    if (!config) {
      throw new Error('ThemeController requer SiteConfig injetado.');
    }

    this.#config = config;
    this.#whatsAppService = whatsAppService;
    this.#theme = config.FEATURES?.DEFAULT_THEME || 'dark';
    this.#revealObserver = null;
  }

  /**
   * Inicializa todos os módulos visuais globais de forma defensiva
   * (só ativa o que existir na página atual: index.html ou admin.html).
   */
  init() {
    this.#initTheme();
    this.#initChristmasFeature();
    this.#initPreloader();
    this.#initMobileMenu();
    this.#initScrollReveal();
    this.#initCookieAndLegal();
    this.#bindGlobalEscape();
  }

  get currentTheme() {
    return this.#theme;
  }

  // =========================================================================
  // 1. TEMA ESCURO / CLARO (CONTRASTE INVERTIDO + PERSISTÊNCIA SEGURA)
  // =========================================================================

  #initTheme() {
    const storageKey = this.#config.STORAGE_KEYS.THEME;
    let saved = null;

    try {
      saved = localStorage.getItem(storageKey);
    } catch {
      saved = null;
    }

    this.#theme = saved === 'light' || saved === 'dark' ? saved : this.#config.FEATURES.DEFAULT_THEME;
    this.#applyTheme();

    const toggleButtons = document.querySelectorAll('[data-theme-toggle]');
    toggleButtons.forEach((btn) => {
      btn.addEventListener('click', () => this.toggleTheme());
    });
  }

  toggleTheme() {
    this.#theme = this.#theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(this.#config.STORAGE_KEYS.THEME, this.#theme);
    } catch {
      // Navegação privada sem escrita em localStorage
    }
    this.#applyTheme();
  }

  #applyTheme() {
    document.documentElement.setAttribute('data-theme', this.#theme);
    const isLight = this.#theme === 'light';

    // Texto sempre indica o destino do clique: no Escuro mostra "Claro"; no Claro mostra "Escuro"
    const nextLabel = isLight ? 'Escuro' : 'Claro';
    const ariaLabel = isLight ? 'Alternar para modo escuro' : 'Alternar para modo claro';

    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(isLight));
      btn.setAttribute('aria-label', ariaLabel);

      const labelEl = btn.querySelector('[data-theme-label]');
      if (labelEl) {
        labelEl.textContent = nextLabel;
      }
    });
  }

  // =========================================================================
  // 2. TEMA SAZONAL DE NATAL (CONTROLADO POR 1 FLAG EM site.config.js)
  // =========================================================================

  #initChristmasFeature() {
    const enabled = Boolean(this.#config.FEATURES?.CHRISTMAS_THEME);
    document.documentElement.setAttribute('data-christmas', String(enabled));

    const bannerEl = document.getElementById('seasonal-banner');
    if (!bannerEl) return;

    bannerEl.hidden = !enabled;
    if (!enabled) return;

    const badgeEl = document.getElementById('seasonal-badge');
    const textEl = document.getElementById('seasonal-text');
    const ctaEl = document.getElementById('seasonal-cta');

    if (badgeEl) badgeEl.textContent = this.#config.SEASONAL.BANNER_BADGE;
    if (textEl) textEl.textContent = this.#config.SEASONAL.BANNER_TEXT;

    if (ctaEl) {
      ctaEl.textContent = this.#config.SEASONAL.BANNER_CTA;
      if (this.#whatsAppService) {
        ctaEl.setAttribute('href', this.#whatsAppService.buildSeasonalUrl());
        ctaEl.setAttribute('target', '_blank');
        ctaEl.setAttribute('rel', 'noopener noreferrer');
      }
    }
  }

  // =========================================================================
  // 3. SPLASH / PRELOADER RÁPIDO DO ESCUDO
  // =========================================================================

  #initPreloader() {
    const preloader = document.getElementById('brand-preloader');
    if (!preloader) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hide = () => {
      preloader.classList.add('is-hidden');
      preloader.setAttribute('aria-hidden', 'true');
      window.setTimeout(() => preloader.remove(), 480);
    };

    if (prefersReducedMotion) {
      hide();
      return;
    }

    // Garante abertura rápida sem jamais travar a primeira dobra no 4G
    window.setTimeout(hide, 560);
  }

  // =========================================================================
  // 4. MENU HAMBÚRGUER MOBILE
  // =========================================================================

  #initMobileMenu() {
    this.#mobileMenuBtn = document.getElementById('mobile-menu-btn');
    this.#mobileMenuDrawer = document.getElementById('mobile-nav-drawer');

    if (!this.#mobileMenuBtn || !this.#mobileMenuDrawer) return;

    this.#mobileMenuBtn.addEventListener('click', () => {
      const isOpen = this.#mobileMenuDrawer.classList.toggle('is-open');
      this.#mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
      this.#mobileMenuDrawer.setAttribute('aria-hidden', String(!isOpen));
    });

    // Fecha automaticamente ao tocar em qualquer link âncora no celular
    this.#mobileMenuDrawer.addEventListener('click', (event) => {
      const link = event.target.closest('a');
      if (link) {
        this.closeMobileMenu();
      }
    });
  }

  closeMobileMenu() {
    if (!this.#mobileMenuBtn || !this.#mobileMenuDrawer) return;
    this.#mobileMenuDrawer.classList.remove('is-open');
    this.#mobileMenuBtn.setAttribute('aria-expanded', 'false');
    this.#mobileMenuDrawer.setAttribute('aria-hidden', 'true');
  }

  // =========================================================================
  // 5. SCROLL REVEAL (INTERSECTION OBSERVER — ZERO IMPACTO NO SCROLL)
  // =========================================================================

  #initScrollReveal() {
    const elements = document.querySelectorAll('.reveal-up');
    if (elements.length === 0) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
      elements.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    this.#revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -36px 0px' }
    );

    elements.forEach((el) => this.#revealObserver.observe(el));
  }

  // =========================================================================
  // 6. CONFORMIDADE LGPD, BANNER DE COOKIES E MODAL LEGAL (ZERO innerHTML)
  // =========================================================================

  #initCookieAndLegal() {
    this.#cookieBanner = document.getElementById('cookie-banner');
    this.#legalModal = document.getElementById('legal-modal');
    this.#legalBackdrop = document.getElementById('legal-backdrop');
    this.#legalTitleEl = document.getElementById('legal-modal-title');
    this.#legalBodyEl = document.getElementById('legal-modal-body');

    const consentKey = this.#config.STORAGE_KEYS.COOKIE_CONSENT;
    let savedConsent = null;

    try {
      savedConsent = localStorage.getItem(consentKey);
    } catch {
      savedConsent = null;
    }

    if (this.#cookieBanner && !savedConsent) {
      window.setTimeout(() => this.#showCookieBanner(), 900);
    }

    const acceptBtn = document.getElementById('cookie-accept-btn');
    const essentialBtn = document.getElementById('cookie-essential-btn');

    acceptBtn?.addEventListener('click', () => this.#saveConsent('all'));
    essentialBtn?.addEventListener('click', () => this.#saveConsent('essential'));

    // Event Delegation para abrir Política de Privacidade, Cookies ou Termos
    document.addEventListener('click', (event) => {
      const trigger = event.target.closest('[data-open-legal]');
      if (trigger) {
        event.preventDefault();
        const docKey = trigger.getAttribute('data-open-legal');
        this.openLegalModal(docKey);
        return;
      }

      if (event.target.closest('[data-close-legal]') || event.target === this.#legalBackdrop) {
        this.closeLegalModal();
      }
    });
  }

  #showCookieBanner() {
    if (!this.#cookieBanner) return;
    this.#cookieBanner.classList.add('is-visible');
    this.#cookieBanner.setAttribute('aria-hidden', 'false');

    // Eleva os botões flutuantes de WhatsApp/Instagram para não sobrepor o banner
    const bannerHeight = this.#cookieBanner.offsetHeight || 110;
    document.documentElement.style.setProperty('--banner-offset', `${bannerHeight + 14}px`);
  }

  #hideCookieBanner() {
    if (!this.#cookieBanner) return;
    this.#cookieBanner.classList.remove('is-visible');
    this.#cookieBanner.setAttribute('aria-hidden', 'true');
    document.documentElement.style.setProperty('--banner-offset', '0px');
  }

  #saveConsent(level) {
    try {
      localStorage.setItem(
        this.#config.STORAGE_KEYS.COOKIE_CONSENT,
        JSON.stringify({ level, acceptedAt: new Date().toISOString() })
      );
    } catch {
      // Ignora erro em modo restrito
    }
    this.#hideCookieBanner();
  }

  openLegalModal(docKey) {
    if (!this.#legalModal || !this.#legalTitleEl || !this.#legalBodyEl) return;

    const doc = LEGAL_DOCUMENTS[docKey] || LEGAL_DOCUMENTS.privacy;
    this.#legalTitleEl.textContent = doc.title;

    // Construção 100% segura do DOM (OWASP — sem innerHTML)
    const fragment = document.createDocumentFragment();
    doc.sections.forEach((section) => {
      const heading = document.createElement('h4');
      heading.textContent = section.heading;

      const paragraph = document.createElement('p');
      paragraph.textContent = section.body;

      fragment.append(heading, paragraph);
    });

    this.#legalBodyEl.replaceChildren(fragment);
    this.#legalModal.classList.add('is-open');
    this.#legalModal.setAttribute('aria-hidden', 'false');
    this.#legalBackdrop?.classList.add('is-open');
    document.body.classList.add('has-modal-open');
  }

  closeLegalModal() {
    if (!this.#legalModal) return;
    this.#legalModal.classList.remove('is-open');
    this.#legalModal.setAttribute('aria-hidden', 'true');
    this.#legalBackdrop?.classList.remove('is-open');
    document.body.classList.remove('has-modal-open');
  }

  #bindGlobalEscape() {
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      this.closeMobileMenu();
      this.closeLegalModal();
    });
  }
}