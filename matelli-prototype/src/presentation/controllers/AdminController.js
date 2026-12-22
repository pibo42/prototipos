/**
 * Controlador de Apresentação: AdminController
 * Camada: Presentation (cérebro operacional do painel /admin.html).
 * Responsabilidade: gerenciar autenticação Supabase, métricas (KPIs + Donut SVG),
 * alertas de pendências, busca rápida (Ctrl+K), CRUD de veículos e upload de fotos.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

const STATUS_BADGE_CLASS = Object.freeze({
  disponivel: 'badge--available',
  reservado: 'badge--reserved',
  vendido: 'badge--sold',
});

const CURRENCY_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});

function createSvg(viewBox, className, shapes = []) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);

  shapes.forEach(({ tag, attrs }) => {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    svg.appendChild(el);
  });

  return svg;
}

function buildCameraPlaceholderIcon() {
  return createSvg('0 0 24 24', '', [
    {
      tag: 'path',
      attrs: {
        d: 'M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z',
        stroke: 'currentColor',
        'stroke-width': '1.6',
        'stroke-linejoin': 'round',
      },
    },
    {
      tag: 'circle',
      attrs: { cx: '12', cy: '13', r: '3.2', stroke: 'currentColor', 'stroke-width': '1.6' },
    },
  ]);
}

function parseHighlightsTextarea(rawText) {
  return String(rawText ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 6);
}

export class AdminController {
  #config;
  #supabaseClient;
  #repository;

  #vehicles;
  #activeFilter;
  #searchQuery;
  #editingVehicleId;
  #isDemoMode;
  #isSaving;
  #isUploading;
  #isBound;

  // Referências de DOM
  #authScreen;
  #loginForm;
  #loginEmailInput;
  #loginPasswordInput;
  #loginSubmitBtn;
  #loginErrorEl;
  #demoNoticeEl;
  #enterDemoBtn;

  #shellEl;
  #sidebarEl;
  #sidebarBackdropEl;
  #menuOpenBtn;
  #menuCloseBtn;
  #sidebarNavEl;
  #userEmailEl;
  #logoutBtn;

  #searchInput;
  #newVehicleBtn;
  #refreshBtn;
  #healthPillEl;
  #healthTextEl;

  #kpiTotalValue;
  #kpiTotalMeta;
  #kpiPortfolioValue;
  #kpiPortfolioMeta;
  #kpiAvailableValue;
  #kpiAvailableMeta;
  #kpiPendingValue;
  #kpiPendingMeta;

  #donutSvg;
  #donutTotalEl;
  #donutLegendEl;
  #alertsListEl;

  #statusTabsEl;
  #inventoryCountEl;
  #tableBodyEl;

  #modalBackdrop;
  #modalShell;
  #modalTitleEl;
  #vehicleForm;
  #formErrorEl;
  #formSubmitBtn;
  #photoFileInput;
  #photoUploadBtn;
  #photoClearBtn;
  #photoPreviewEl;
  #photoStatusEl;
  #toastStackEl;

  constructor({ config, supabaseClient, vehicleRepository } = {}) {
    if (!config || !supabaseClient || !vehicleRepository) {
      throw new Error('AdminController requer config, supabaseClient e vehicleRepository injetados.');
    }

    this.#config = config;
    this.#supabaseClient = supabaseClient;
    this.#repository = vehicleRepository;

    this.#vehicles = [];
    this.#activeFilter = 'all';
    this.#searchQuery = '';
    this.#editingVehicleId = null;
    this.#isDemoMode = false;
    this.#isSaving = false;
    this.#isUploading = false;
    this.#isBound = false;

    this.#cacheDomElements();
  }

  #cacheDomElements() {
    this.#authScreen = document.getElementById('admin-auth-screen');
    this.#loginForm = document.getElementById('admin-login-form');
    this.#loginEmailInput = document.getElementById('login-email');
    this.#loginPasswordInput = document.getElementById('login-password');
    this.#loginSubmitBtn = document.getElementById('login-submit-btn');
    this.#loginErrorEl = document.getElementById('login-error');
    this.#demoNoticeEl = document.getElementById('admin-demo-notice');
    this.#enterDemoBtn = document.getElementById('admin-enter-demo-btn');

    this.#shellEl = document.getElementById('admin-shell');
    this.#sidebarEl = document.getElementById('admin-sidebar');
    this.#sidebarBackdropEl = document.getElementById('admin-sidebar-backdrop');
    this.#menuOpenBtn = document.getElementById('admin-menu-open');
    this.#menuCloseBtn = document.getElementById('admin-menu-close');
    this.#sidebarNavEl = document.getElementById('admin-nav');
    this.#userEmailEl = document.getElementById('admin-user-email');
    this.#logoutBtn = document.getElementById('admin-logout-btn');

    this.#searchInput = document.getElementById('admin-search-input');
    this.#newVehicleBtn = document.getElementById('admin-new-vehicle-btn');
    this.#refreshBtn = document.getElementById('admin-refresh-btn');
    this.#healthPillEl = document.getElementById('admin-health-pill');
    this.#healthTextEl = document.getElementById('admin-health-text');

    this.#kpiTotalValue = document.getElementById('kpi-total-value');
    this.#kpiTotalMeta = document.getElementById('kpi-total-meta');
    this.#kpiPortfolioValue = document.getElementById('kpi-portfolio-value');
    this.#kpiPortfolioMeta = document.getElementById('kpi-portfolio-meta');
    this.#kpiAvailableValue = document.getElementById('kpi-available-value');
    this.#kpiAvailableMeta = document.getElementById('kpi-available-meta');
    this.#kpiPendingValue = document.getElementById('kpi-pending-value');
    this.#kpiPendingMeta = document.getElementById('kpi-pending-meta');

    this.#donutSvg = document.getElementById('admin-donut-svg');
    this.#donutTotalEl = document.getElementById('admin-donut-total');
    this.#donutLegendEl = document.getElementById('admin-donut-legend');
    this.#alertsListEl = document.getElementById('admin-alerts-list');

    this.#statusTabsEl = document.getElementById('admin-status-tabs');
    this.#inventoryCountEl = document.getElementById('admin-inventory-count');
    this.#tableBodyEl = document.getElementById('admin-table-body');

    this.#modalBackdrop = document.getElementById('vehicle-modal-backdrop');
    this.#modalShell = document.getElementById('vehicle-modal');
    this.#modalTitleEl = document.getElementById('vehicle-modal-title');
    this.#vehicleForm = document.getElementById('vehicle-form');
    this.#formErrorEl = document.getElementById('vf-error');
    this.#formSubmitBtn = document.getElementById('vf-submit-btn');
    this.#photoFileInput = document.getElementById('vf-photo-file');
    this.#photoUploadBtn = document.getElementById('vf-photo-upload-btn');
    this.#photoClearBtn = document.getElementById('vf-photo-clear-btn');
    this.#photoPreviewEl = document.getElementById('vf-photo-preview');
    this.#photoStatusEl = document.getElementById('vf-photo-status');
    this.#toastStackEl = document.getElementById('admin-toast-stack');
  }

  /**
   * Inicializa eventos e verifica se já existe sessão ativa no navegador.
   */
  async init() {
    if (this.#isBound) return;
    this.#bindEvents();
    this.#isBound = true;

    const configured = this.#supabaseClient.isConfigured();

    // Modo demonstração só fica visível quando o Supabase ainda não foi configurado
    if (this.#demoNoticeEl) {
      this.#demoNoticeEl.hidden = configured;
    }

    if (configured && this.#supabaseClient.isAuthenticated()) {
      await this.#enterDashboard({ demo: false });
      return;
    }

    this.#showAuthScreen();
  }

  // =========================================================================
  // 1. EVENTOS E ATALHOS DE TECLADO (CTRL + K / ESC)
  // =========================================================================

  #bindEvents() {
    // Login
    this.#loginForm?.addEventListener('submit', (event) => this.#handleLoginSubmit(event));

    // Entrada em visualização local (apenas quando Supabase não está configurado)
    this.#enterDemoBtn?.addEventListener('click', () => {
      if (this.#supabaseClient.isConfigured()) return;
      this.#enterDashboard({ demo: true });
    });

    // Logout
    this.#logoutBtn?.addEventListener('click', () => this.#handleLogout());

    // Menu mobile da sidebar
    this.#menuOpenBtn?.addEventListener('click', () => this.#setSidebarOpen(true));
    this.#menuCloseBtn?.addEventListener('click', () => this.#setSidebarOpen(false));
    this.#sidebarBackdropEl?.addEventListener('click', () => this.#setSidebarOpen(false));

    // Filtros na sidebar e nas abas acima da tabela
    const handleFilterClick = (event) => {
      const btn = event.target.closest('[data-admin-filter]');
      if (!btn) return;
      const filterKey = btn.getAttribute('data-admin-filter');
      this.#setActiveFilter(filterKey);
      this.#setSidebarOpen(false);
    };

    this.#sidebarNavEl?.addEventListener('click', handleFilterClick);
    this.#statusTabsEl?.addEventListener('click', handleFilterClick);

    // Busca rápida
    this.#searchInput?.addEventListener('input', (event) => {
      this.#searchQuery = String(event.target.value || '');
      this.#renderTable();
    });

    // Novo veículo e atualizar dados
    this.#newVehicleBtn?.addEventListener('click', () => this.#openVehicleModal(null));
    this.#refreshBtn?.addEventListener('click', () => this.#loadInventory({ notify: true }));

    // Ações delegadas na tabela (Editar / Excluir)
    this.#tableBodyEl?.addEventListener('click', (event) => {
      const editBtn = event.target.closest('[data-edit-vehicle-id]');
      if (editBtn) {
        const id = editBtn.getAttribute('data-edit-vehicle-id');
        const vehicle = this.#repository.getById(id);
        if (vehicle) this.#openVehicleModal(vehicle);
        return;
      }

      const deleteBtn = event.target.closest('[data-delete-vehicle-id]');
      if (deleteBtn) {
        const id = deleteBtn.getAttribute('data-delete-vehicle-id');
        this.#handleDeleteVehicle(id);
      }
    });

    // Clique direto no alerta de carro sem foto já abre o modal para subir a foto
    this.#alertsListEl?.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-alert-vehicle-id]');
      if (!btn) return;
      const id = btn.getAttribute('data-alert-vehicle-id');
      const vehicle = this.#repository.getById(id);
      if (vehicle) this.#openVehicleModal(vehicle);
    });

    // Modal de edição/cadastro e upload de foto
    this.#vehicleForm?.addEventListener('submit', (event) => this.#handleVehicleFormSubmit(event));
    this.#photoUploadBtn?.addEventListener('click', () => this.#photoFileInput?.click());
    this.#photoFileInput?.addEventListener('change', (event) => this.#handlePhotoFileSelected(event));
    this.#photoClearBtn?.addEventListener('click', () => this.#clearPhotoField());

    const imageUrlInput = document.getElementById('vf-image-url');
    imageUrlInput?.addEventListener('input', (event) => {
      this.#renderPhotoPreview(event.target.value);
    });

    document.addEventListener('click', (event) => {
      if (
        event.target.closest('[data-close-vehicle-modal]') ||
        event.target === this.#modalBackdrop
      ) {
        this.#closeVehicleModal();
      }
    });

    // Atalhos de teclado executivos: Ctrl+K / Cmd+K (busca) e ESC (fechar modais)
    document.addEventListener('keydown', (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        if (this.#shellEl && !this.#shellEl.hidden && this.#searchInput) {
          event.preventDefault();
          this.#searchInput.focus();
          this.#searchInput.select();
        }
        return;
      }

      if (event.key === 'Escape') {
        this.#closeVehicleModal();
        this.#setSidebarOpen(false);
      }
    });
  }

  // =========================================================================
  // 2. AUTENTICAÇÃO E CICLO DE SESSÃO
  // =========================================================================

  #showAuthScreen() {
    if (this.#authScreen) this.#authScreen.hidden = false;
    if (this.#shellEl) this.#shellEl.hidden = true;
    this.#setLoginError('');
  }

  async #handleLoginSubmit(event) {
    event.preventDefault();
    this.#setLoginError('');

    const email = this.#loginEmailInput?.value || '';
    const password = this.#loginPasswordInput?.value || '';

    if (this.#loginSubmitBtn) {
      this.#loginSubmitBtn.disabled = true;
      this.#loginSubmitBtn.textContent = 'Autenticando...';
    }

    try {
      await this.#supabaseClient.signIn(email, password);
      if (this.#loginPasswordInput) this.#loginPasswordInput.value = '';
      await this.#enterDashboard({ demo: false });
      this.#showToast('Sessão administrativa iniciada com sucesso.', 'success');
    } catch (error) {
      this.#setLoginError(error?.message || 'Não foi possível autenticar.');
    } finally {
      if (this.#loginSubmitBtn) {
        this.#loginSubmitBtn.disabled = false;
        this.#loginSubmitBtn.textContent = 'Entrar no Painel';
      }
    }
  }

  async #enterDashboard({ demo = false } = {}) {
    this.#isDemoMode = demo;

    if (this.#authScreen) this.#authScreen.hidden = true;
    if (this.#shellEl) this.#shellEl.hidden = false;

    const session = this.#supabaseClient.getSession();
    if (this.#userEmailEl) {
      this.#userEmailEl.textContent = demo
        ? 'Modo Visualização (Local)'
        : session?.user?.email || 'Administrador Matelli';
    }

    await Promise.all([
      this.#checkSystemHealth(),
      this.#loadInventory({ notify: false }),
    ]);
  }

  async #handleLogout() {
    this.#closeVehicleModal();
    this.#isDemoMode = false;
    await this.#supabaseClient.signOut();
    this.#showAuthScreen();
    this.#showToast('Você saiu do painel com segurança.', 'info');
  }

  #setLoginError(message) {
    if (!this.#loginErrorEl) return;
    this.#loginErrorEl.textContent = message;
    this.#loginErrorEl.hidden = !message;
  }

  // =========================================================================
  // 3. SAÚDE DO SUPABASE, CARGA DE ESTOQUE, KPIs, DONUT E ALERTAS
  // =========================================================================

  async #checkSystemHealth() {
    if (!this.#healthPillEl || !this.#healthTextEl) return;

    this.#healthPillEl.classList.remove('is-online', 'is-offline');
    this.#healthTextEl.textContent = 'Verificando conexão...';

    const status = await this.#supabaseClient.checkHealth(this.#config.SUPABASE.TABLE_VEHICLES);
    this.#healthPillEl.classList.add(status.ok ? 'is-online' : 'is-offline');
    this.#healthTextEl.textContent = status.message;
  }

  async #loadInventory({ notify = false } = {}) {
    try {
      this.#vehicles = [...(await this.#repository.list({ forceRefresh: true }))];
      this.#renderAllDashboardViews();

      if (notify) {
        await this.#checkSystemHealth();
        this.#showToast('Estoque atualizado.', 'info');
      }
    } catch (error) {
      this.#showToast(error?.message || 'Erro ao carregar estoque.', 'error');
    }
  }

  #renderAllDashboardViews() {
    const stats = this.#repository.computeInventoryStats(this.#vehicles);
    this.#renderKpis(stats);
    this.#renderDonutChart(stats);
    this.#renderAlerts();
    this.#updateFilterBadges(stats);
    this.#renderTable();
  }

  #renderKpis(stats) {
    if (this.#kpiTotalValue) this.#kpiTotalValue.textContent = String(stats.total);
    if (this.#kpiTotalMeta) {
      this.#kpiTotalMeta.textContent = `${stats.reserved} reservado(s) • ${stats.sold} vendido(s)`;
    }

    if (this.#kpiPortfolioValue) {
      this.#kpiPortfolioValue.textContent = CURRENCY_FORMATTER.format(stats.totalAvailableValue);
    }
    if (this.#kpiPortfolioMeta) {
      this.#kpiPortfolioMeta.textContent = 'Soma dos veículos ativos em pátio';
    }

    if (this.#kpiAvailableValue) this.#kpiAvailableValue.textContent = String(stats.available);
    if (this.#kpiAvailableMeta) {
      const pct = stats.total > 0 ? Math.round((stats.available / stats.total) * 100) : 0;
      this.#kpiAvailableMeta.textContent = `${pct}% do estoque pronto para venda`;
    }

    if (this.#kpiPendingValue) this.#kpiPendingValue.textContent = String(stats.missingPhotoCount);
    if (this.#kpiPendingMeta) {
      this.#kpiPendingMeta.textContent =
        stats.missingPhotoCount === 0
          ? 'Todas as unidades com foto real'
          : 'Unidades aguardando foto real';
    }
  }

  #renderDonutChart(stats) {
    if (!this.#donutSvg || !this.#donutLegendEl) return;

    const radius = 58;
    const circumference = 2 * Math.PI * radius;
    const total = stats.total || 1;

    if (this.#donutTotalEl) {
      this.#donutTotalEl.textContent = String(stats.total);
    }

    const svgFrag = document.createDocumentFragment();

    // Trilho base do donut
    const track = document.createElementNS(SVG_NS, 'circle');
    track.setAttribute('cx', '76');
    track.setAttribute('cy', '76');
    track.setAttribute('r', String(radius));
    track.setAttribute('fill', 'none');
    track.setAttribute('stroke', 'var(--border-subtle)');
    track.setAttribute('stroke-width', '16');
    svgFrag.appendChild(track);

    let accumulatedOffset = 0;

    stats.distribution.forEach((slice) => {
      if (slice.count <= 0) return;

      const segmentLength = (slice.count / total) * circumference;
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', '76');
      circle.setAttribute('cy', '76');
      circle.setAttribute('r', String(radius));
      circle.setAttribute('fill', 'none');
      circle.setAttribute('stroke', slice.color);
      circle.setAttribute('stroke-width', '16');
      circle.setAttribute('stroke-dasharray', `${segmentLength.toFixed(2)} ${circumference.toFixed(2)}`);
      circle.setAttribute('stroke-dashoffset', String((-accumulatedOffset).toFixed(2)));
      svgFrag.appendChild(circle);

      accumulatedOffset += segmentLength;
    });

    this.#donutSvg.replaceChildren(svgFrag);

    // Legenda segura do donut
    const legendFrag = document.createDocumentFragment();
    stats.distribution.forEach((slice) => {
      const row = document.createElement('div');
      row.className = 'donut-legend__row';

      const left = document.createElement('span');
      left.className = 'donut-legend__left';

      const swatch = document.createElement('span');
      swatch.className = 'donut-legend__swatch';
      swatch.style.backgroundColor = slice.color;

      left.append(swatch, document.createTextNode(slice.label));

      const count = document.createElement('strong');
      count.className = 'donut-legend__count';
      count.textContent = String(slice.count);

      row.append(left, count);
      legendFrag.appendChild(row);
    });

    this.#donutLegendEl.replaceChildren(legendFrag);
  }

  #renderAlerts() {
    if (!this.#alertsListEl) return;

    const withoutPhoto = this.#vehicles.filter((v) => !v.hasPhoto);
    const fragment = document.createDocumentFragment();

    if (withoutPhoto.length === 0) {
      const okRow = document.createElement('div');
      okRow.className = 'alert-row alert-row--ok';

      const textWrap = document.createElement('div');
      textWrap.className = 'alert-row__text';
      textWrap.textContent = 'Catálogo visual 100% completo.';

      const sub = document.createElement('span');
      sub.className = 'alert-row__sub';
      sub.textContent = 'Todos os veículos cadastrados possuem foto carregada.';
      textWrap.appendChild(sub);

      okRow.appendChild(textWrap);
      fragment.appendChild(okRow);
      this.#alertsListEl.replaceChildren(fragment);
      return;
    }

    withoutPhoto.forEach((vehicle) => {
      const row = document.createElement('div');
      row.className = 'alert-row alert-row--warn';

      const textWrap = document.createElement('div');
      textWrap.className = 'alert-row__text';
      textWrap.textContent = `${vehicle.title} (${vehicle.year})`;

      const sub = document.createElement('span');
      sub.className = 'alert-row__sub';
      sub.textContent = 'Sem foto oficial — usando placeholder SVG no site';
      textWrap.appendChild(sub);

      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'btn btn--secondary btn--sm';
      actionBtn.setAttribute('data-alert-vehicle-id', vehicle.id);
      actionBtn.textContent = 'Subir foto';

      row.append(textWrap, actionBtn);
      fragment.appendChild(row);
    });

    this.#alertsListEl.replaceChildren(fragment);
  }

  #updateFilterBadges(stats) {
    const counts = {
      all: stats.total,
      disponivel: stats.available,
      reservado: stats.reserved,
      vendido: stats.sold,
      'sem-foto': stats.missingPhotoCount,
    };

    document.querySelectorAll('[data-filter-badge]').forEach((badge) => {
      const key = badge.getAttribute('data-filter-badge');
      if (key in counts) {
        badge.textContent = String(counts[key]);
      }
    });
  }

  // =========================================================================
  // 4. FILTRAGEM E TABELA DE ESTOQUE
  // =========================================================================

  #setActiveFilter(filterKey) {
    this.#activeFilter = filterKey || 'all';

    document.querySelectorAll('[data-admin-filter]').forEach((btn) => {
      const isActive = btn.getAttribute('data-admin-filter') === this.#activeFilter;
      btn.classList.toggle('is-active', isActive);
    });

    this.#renderTable();
  }

  #getFilteredVehicles() {
    return this.#vehicles.filter((vehicle) => {
      if (this.#activeFilter === 'sem-foto' && vehicle.hasPhoto) return false;
      if (
        ['disponivel', 'reservado', 'vendido'].includes(this.#activeFilter) &&
        vehicle.status !== this.#activeFilter
      ) {
        return false;
      }
      return vehicle.matchesSearch(this.#searchQuery);
    });
  }

  #renderTable() {
    if (!this.#tableBodyEl) return;

    const filtered = this.#getFilteredVehicles();

    if (this.#inventoryCountEl) {
      const label = filtered.length === 1 ? 'veículo exibido' : 'veículos exibidos';
      this.#inventoryCountEl.textContent = `${filtered.length} ${label}`;
    }

    if (filtered.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6;
      td.style.textAlign = 'center';
      td.style.padding = '36px 16px';
      td.style.color = 'var(--text-muted)';
      td.textContent = 'Nenhum veículo encontrado para o filtro ou busca atual.';
      tr.appendChild(td);
      this.#tableBodyEl.replaceChildren(tr);
      return;
    }

    const fragment = document.createDocumentFragment();

    filtered.forEach((vehicle) => {
      const tr = document.createElement('tr');

      // Coluna 1: Foto + Título + Versão
      const tdVehicle = document.createElement('td');
      const cellWrap = document.createElement('div');
      cellWrap.className = 'table-vehicle-cell';

      const thumb = document.createElement('div');
      thumb.className = 'table-vehicle-thumb';
      if (vehicle.hasPhoto) {
        const img = document.createElement('img');
        img.src = vehicle.imageUrl;
        img.alt = vehicle.title;
        img.loading = 'lazy';
        img.addEventListener('error', () => {
          img.replaceWith(buildCameraPlaceholderIcon());
        });
        thumb.appendChild(img);
      } else {
        thumb.appendChild(buildCameraPlaceholderIcon());
      }

      const info = document.createElement('div');
      info.className = 'table-vehicle-info';

      const titleEl = document.createElement('strong');
      titleEl.className = 'table-vehicle-title';
      titleEl.textContent = vehicle.title;

      const subEl = document.createElement('span');
      subEl.className = 'table-vehicle-sub';
      subEl.textContent = `${vehicle.version || vehicle.bodyTypeLabel} • ${vehicle.powertrainLabel}`;

      info.append(titleEl, subEl);
      cellWrap.append(thumb, info);
      tdVehicle.appendChild(cellWrap);

      // Coluna 2: Ano
      const tdYear = document.createElement('td');
      tdYear.className = 'table-mono';
      tdYear.textContent = String(vehicle.year);

      // Coluna 3: Quilometragem
      const tdKm = document.createElement('td');
      tdKm.className = 'table-mono';
      tdKm.textContent = vehicle.formattedKm;

      // Coluna 4: Valor
      const tdPrice = document.createElement('td');
      tdPrice.className = 'table-price';
      tdPrice.textContent = vehicle.formattedPrice;

      // Coluna 5: Status
      const tdStatus = document.createElement('td');
      const statusBadge = document.createElement('span');
      statusBadge.className = `badge ${STATUS_BADGE_CLASS[vehicle.status] || 'badge--available'}`;
      statusBadge.textContent = vehicle.statusLabel;
      tdStatus.appendChild(statusBadge);

      // Coluna 6: Ações
      const tdActions = document.createElement('td');
      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'table-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn--secondary btn--sm';
      editBtn.setAttribute('data-edit-vehicle-id', vehicle.id);
      editBtn.textContent = 'Editar';

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn--danger btn--sm';
      deleteBtn.setAttribute('data-delete-vehicle-id', vehicle.id);
      deleteBtn.textContent = 'Excluir';

      actionsWrap.append(editBtn, deleteBtn);
      tdActions.appendChild(actionsWrap);

      tr.append(tdVehicle, tdYear, tdKm, tdPrice, tdStatus, tdActions);
      fragment.appendChild(tr);
    });

    this.#tableBodyEl.replaceChildren(fragment);
  }

  // =========================================================================
  // 5. MODAL DE CADASTRO / EDIÇÃO + UPLOAD DE FOTO NO SUPABASE STORAGE
  // =========================================================================

  #openVehicleModal(vehicle = null) {
    if (!this.#modalShell || !this.#vehicleForm) return;

    this.#editingVehicleId = vehicle ? vehicle.id : null;
    this.#setFormError('');
    this.#setPhotoStatus('');

    if (this.#modalTitleEl) {
      this.#modalTitleEl.textContent = vehicle
        ? `Editar: ${vehicle.title} (${vehicle.year})`
        : 'Cadastrar Novo Veículo';
    }

    this.#setFieldValue('vf-id', vehicle?.id || '');
    this.#setFieldValue('vf-title', vehicle?.title || '');
    this.#setFieldValue('vf-brand', vehicle?.brand || 'Volvo');
    this.#setFieldValue('vf-model', vehicle?.model || '');
    this.#setFieldValue('vf-version', vehicle?.version || '');
    this.#setFieldValue('vf-year', vehicle?.year || new Date().getFullYear());
    this.#setFieldValue('vf-km', vehicle?.km ?? 0);
    this.#setFieldValue('vf-price', vehicle?.price ?? 0);
    this.#setFieldValue('vf-status', vehicle?.status || 'disponivel');
    this.#setFieldValue('vf-body-type', vehicle?.bodyType || 'suv');
    this.#setFieldValue('vf-powertrain', vehicle?.powertrain || 'hibrido-t8');
    this.#setFieldValue('vf-color', vehicle?.color || 'Sob Consulta');
    this.#setFieldValue('vf-interior', vehicle?.interior || 'Acabamento premium');
    this.#setFieldValue('vf-display-order', vehicle?.displayOrder ?? this.#vehicles.length + 1);
    this.#setFieldValue('vf-highlights', vehicle ? vehicle.highlights.join('\n') : 'Padrão Signature Matelli');
    this.#setFieldValue('vf-image-url', vehicle?.imageUrl || '');

    if (this.#photoFileInput) this.#photoFileInput.value = '';
    this.#renderPhotoPreview(vehicle?.imageUrl || '');

    this.#modalShell.classList.add('is-open');
    this.#modalShell.setAttribute('aria-hidden', 'false');
    this.#modalBackdrop?.classList.add('is-open');
    document.body.classList.add('has-modal-open');
  }

  #closeVehicleModal() {
    if (!this.#modalShell) return;
    this.#modalShell.classList.remove('is-open');
    this.#modalShell.setAttribute('aria-hidden', 'true');
    this.#modalBackdrop?.classList.remove('is-open');
    document.body.classList.remove('has-modal-open');
    this.#editingVehicleId = null;
  }

  #setFieldValue(id, value) {
    const el = document.getElementById(id);
    if (el) el.value = String(value ?? '');
  }

  #getFieldValue(id) {
    const el = document.getElementById(id);
    return el ? String(el.value ?? '').trim() : '';
  }

  #renderPhotoPreview(rawUrl) {
    if (!this.#photoPreviewEl) return;

    const cleanUrl = String(rawUrl ?? '').trim();
    const isValidPreviewUrl =
      /^https?:\/\/[^\s"'<>]+$/i.test(cleanUrl) ||
      (/^assets\/img\/[a-zA-Z0-9._/-]+$/i.test(cleanUrl) && !cleanUrl.includes('..'));

    if (!isValidPreviewUrl) {
      const span = document.createElement('span');
      span.textContent = 'Sem foto cadastrada';
      this.#photoPreviewEl.replaceChildren(span);
      return;
    }

    const img = document.createElement('img');
    img.src = cleanUrl;
    img.alt = 'Pré-visualização do veículo';
    img.addEventListener('error', () => {
      const span = document.createElement('span');
      span.textContent = 'URL de imagem indisponível';
      this.#photoPreviewEl.replaceChildren(span);
    });

    this.#photoPreviewEl.replaceChildren(img);
  }

  #clearPhotoField() {
    this.#setFieldValue('vf-image-url', '');
    if (this.#photoFileInput) this.#photoFileInput.value = '';
    this.#renderPhotoPreview('');
    this.#setPhotoStatus('Foto removida do formulário. Clique em Salvar para confirmar.');
  }

  async #handlePhotoFileSelected(event) {
    const file = event.target?.files?.[0];
    if (!file || this.#isUploading) return;

    if (this.#isDemoMode || !this.#supabaseClient.isConfigured()) {
      this.#setPhotoStatus('Conecte o Supabase em site.config.js para enviar fotos ao Storage.');
      return;
    }

    const slugSeed = this.#getFieldValue('vf-title') || this.#getFieldValue('vf-model') || 'veiculo';

    this.#isUploading = true;
    if (this.#photoUploadBtn) this.#photoUploadBtn.disabled = true;
    this.#setPhotoStatus('Enviando imagem otimizada para o Supabase Storage...');

    try {
      const publicUrl = await this.#repository.uploadPhoto(file, slugSeed);
      this.#setFieldValue('vf-image-url', publicUrl);
      this.#renderPhotoPreview(publicUrl);
      this.#setPhotoStatus('Foto enviada com sucesso! Clique em Salvar Alterações para publicar.');
      this.#showToast('Foto enviada ao Supabase Storage.', 'success');
    } catch (error) {
      this.#setPhotoStatus(error?.message || 'Erro ao enviar foto.');
      this.#showToast(error?.message || 'Erro no upload da foto.', 'error');
    } finally {
      this.#isUploading = false;
      if (this.#photoUploadBtn) this.#photoUploadBtn.disabled = false;
      if (this.#photoFileInput) this.#photoFileInput.value = '';
    }
  }

  async #handleVehicleFormSubmit(event) {
    event.preventDefault();
    if (this.#isSaving) return;

    this.#setFormError('');

    if (this.#isDemoMode || !this.#supabaseClient.isConfigured()) {
      this.#setFormError('Conecte URL e ANON_KEY do Supabase em src/config/site.config.js para salvar no banco.');
      return;
    }

    const title = this.#getFieldValue('vf-title');
    const year = Number.parseInt(this.#getFieldValue('vf-year'), 10);
    const km = Number.parseInt(this.#getFieldValue('vf-km'), 10);
    const price = Number(this.#getFieldValue('vf-price'));
    const bodyType = this.#getFieldValue('vf-body-type');

    if (!title) {
      this.#setFormError('Informe o título do veículo.');
      return;
    }

    if (!Number.isInteger(year) || year < 2000 || year > 2035) {
      this.#setFormError('Informe um ano válido entre 2000 e 2035.');
      return;
    }

    if (!Number.isFinite(km) || km < 0) {
      this.#setFormError('Informe uma quilometragem válida.');
      return;
    }

    if (!Number.isFinite(price) || price < 0) {
      this.#setFormError('Informe um valor em reais válido.');
      return;
    }

    const payload = {
      title,
      brand: this.#getFieldValue('vf-brand') || (bodyType === 'outras-marcas' ? 'Outra Marca' : 'Volvo'),
      model: this.#getFieldValue('vf-model') || title,
      version: this.#getFieldValue('vf-version'),
      year,
      km,
      price,
      status: this.#getFieldValue('vf-status') || 'disponivel',
      body_type: bodyType || 'suv',
      powertrain: this.#getFieldValue('vf-powertrain') || 'combustao',
      is_other_brand: bodyType === 'outras-marcas',
      color: this.#getFieldValue('vf-color') || 'Sob Consulta',
      interior: this.#getFieldValue('vf-interior') || 'Acabamento premium',
      display_order: Number.parseInt(this.#getFieldValue('vf-display-order'), 10) || 10,
      highlights: parseHighlightsTextarea(this.#getFieldValue('vf-highlights')),
      image_url: this.#getFieldValue('vf-image-url') || null,
    };

    this.#isSaving = true;
    if (this.#formSubmitBtn) {
      this.#formSubmitBtn.disabled = true;
      this.#formSubmitBtn.textContent = 'Salvando...';
    }

    try {
      if (this.#editingVehicleId) {
        await this.#repository.update(this.#editingVehicleId, payload);
        this.#showToast('Veículo atualizado no site com sucesso!', 'success');
      } else {
        await this.#repository.create(payload);
        this.#showToast('Novo veículo publicado no estoque!', 'success');
      }

      this.#vehicles = [...this.#repository.cachedVehicles];
      this.#renderAllDashboardViews();
      this.#closeVehicleModal();
    } catch (error) {
      this.#setFormError(error?.message || 'Erro ao salvar no Supabase.');
      this.#showToast(error?.message || 'Falha ao salvar veículo.', 'error');
    } finally {
      this.#isSaving = false;
      if (this.#formSubmitBtn) {
        this.#formSubmitBtn.disabled = false;
        this.#formSubmitBtn.textContent = 'Salvar Alterações';
      }
    }
  }

  async #handleDeleteVehicle(vehicleId) {
    const vehicle = this.#repository.getById(vehicleId);
    if (!vehicle) return;

    if (this.#isDemoMode || !this.#supabaseClient.isConfigured()) {
      this.#showToast('Conecte o Supabase em site.config.js para remover veículos.', 'info');
      return;
    }

    const confirmed = window.confirm(
      `Deseja excluir permanentemente "${vehicle.title} (${vehicle.year})" do estoque?`
    );
    if (!confirmed) return;

    try {
      await this.#repository.remove(vehicleId);
      this.#vehicles = [...this.#repository.cachedVehicles];
      this.#renderAllDashboardViews();
      this.#showToast('Veículo removido do estoque.', 'info');
    } catch (error) {
      this.#showToast(error?.message || 'Erro ao excluir veículo.', 'error');
    }
  }

  // =========================================================================
  // 6. HELPERS DE UI (SIDEBAR MOBILE, ERROS E TOASTS)
  // =========================================================================

  #setSidebarOpen(isOpen) {
    this.#sidebarEl?.classList.toggle('is-open', isOpen);
    this.#sidebarBackdropEl?.classList.toggle('is-open', isOpen);
    document.body.classList.toggle('has-modal-open', isOpen);
  }

  #setFormError(message) {
    if (!this.#formErrorEl) return;
    this.#formErrorEl.textContent = message;
    this.#formErrorEl.hidden = !message;
  }

  #setPhotoStatus(message) {
    if (!this.#photoStatusEl) return;
    this.#photoStatusEl.textContent = message;
  }

  #showToast(message, variant = 'info') {
    if (!this.#toastStackEl) return;

    const toast = document.createElement('div');
    toast.className = `toast toast--${variant}`;
    toast.setAttribute('role', 'status');
    toast.textContent = message;

    this.#toastStackEl.appendChild(toast);

    window.setTimeout(() => {
      toast.remove();
    }, 3800);
  }
}