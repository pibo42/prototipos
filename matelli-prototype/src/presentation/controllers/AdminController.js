/**
 * Controlador de Apresentação: AdminController
 * Camada: Presentation (cérebro operacional do painel /admin.html).
 * Responsabilidade: gerenciar autenticação Supabase, métricas (KPIs + Donut SVG),
 * alertas de pendências, busca rápida (Ctrl+K), edição direta inline (Ano, KM,
 * Valor e Status), reordenação por drag-and-drop e upload duplo (Exterior/Interior).
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

const CURRENCY_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});

const STATUS_OPTIONS = Object.freeze([
  Object.freeze({ value: 'disponivel', label: 'Disponível' }),
  Object.freeze({ value: 'reservado', label: 'Reservado' }),
  Object.freeze({ value: 'vendido', label: 'Vendido' }),
]);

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

function buildDragGripIcon() {
  return createSvg('0 0 16 16', 'order-drag-grip', [
    { tag: 'circle', attrs: { cx: '5.5', cy: '3.5', r: '1.2', fill: 'currentColor' } },
    { tag: 'circle', attrs: { cx: '10.5', cy: '3.5', r: '1.2', fill: 'currentColor' } },
    { tag: 'circle', attrs: { cx: '5.5', cy: '8', r: '1.2', fill: 'currentColor' } },
    { tag: 'circle', attrs: { cx: '10.5', cy: '8', r: '1.2', fill: 'currentColor' } },
    { tag: 'circle', attrs: { cx: '5.5', cy: '12.5', r: '1.2', fill: 'currentColor' } },
    { tag: 'circle', attrs: { cx: '10.5', cy: '12.5', r: '1.2', fill: 'currentColor' } },
  ]);
}

function buildArrowIcon(direction) {
  const pathD = direction === 'up' ? 'M4 10l4-4 4 4' : 'M4 6l4 4 4-4';
  return createSvg('0 0 16 16', '', [
    {
      tag: 'path',
      attrs: {
        d: pathD,
        stroke: 'currentColor',
        'stroke-width': '1.8',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
    },
  ]);
}

function buildPencilIcon() {
  return createSvg('0 0 16 16', 'inline-edit-pencil', [
    {
      tag: 'path',
      attrs: {
        d: 'M11.6 2.4a1.4 1.4 0 0 1 2 2L5.5 12.5l-3 .7.7-3 8.4-7.8Z',
        stroke: 'currentColor',
        'stroke-width': '1.4',
        'stroke-linejoin': 'round',
      },
    },
  ]);
}

function buildChevronDownIcon() {
  return createSvg('0 0 16 16', 'inline-status-chevron', [
    {
      tag: 'path',
      attrs: {
        d: 'M4 6l4 4 4-4',
        stroke: 'currentColor',
        'stroke-width': '1.8',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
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

function parseDigits(rawValue) {
  const digits = String(rawValue ?? '').replace(/[^\d]/g, '');
  if (!digits) return Number.NaN;
  return Number.parseInt(digits, 10);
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
  #uploadingVariant;
  #isBound;

  // Estado de Drag-and-Drop da ordem do showroom
  #draggedVehicleId;
  #dragOverVehicleId;
  #dropPosition;

  // Referências de DOM — Autenticação
  #authScreen;
  #loginForm;
  #loginEmailInput;
  #loginPasswordInput;
  #loginSubmitBtn;
  #loginErrorEl;
  #demoNoticeEl;
  #enterDemoBtn;

  // Referências de DOM — Shell e Navegação
  #shellEl;
  #sidebarEl;
  #sidebarBackdropEl;
  #menuOpenBtn;
  #menuCloseBtn;
  #sidebarNavEl;
  #userEmailEl;
  #logoutBtn;

  // Referências de DOM — Topbar e Saúde
  #searchInput;
  #newVehicleBtn;
  #refreshBtn;
  #healthPillEl;
  #healthTextEl;

  // Referências de DOM — KPIs e Insights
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

  // Referências de DOM — Tabela
  #statusTabsEl;
  #inventoryCountEl;
  #tableBodyEl;

  // Referências de DOM — Modal e Upload Duplo (Exterior / Interior)
  #modalBackdrop;
  #modalShell;
  #modalTitleEl;
  #vehicleForm;
  #formErrorEl;
  #formSubmitBtn;
  #photoControls;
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
    this.#uploadingVariant = null;
    this.#isBound = false;

    this.#draggedVehicleId = null;
    this.#dragOverVehicleId = null;
    this.#dropPosition = 'after';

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
    this.#toastStackEl = document.getElementById('admin-toast-stack');

    // Mapa unificado dos dois slots de mídia (Exterior e Interior)
    this.#photoControls = {
      exterior: {
        label: 'Foto exterior',
        emptyText: 'Sem foto exterior',
        urlInputId: 'vf-image-url',
        urlInput: document.getElementById('vf-image-url'),
        fileInput: document.getElementById('vf-photo-file'),
        uploadBtn: document.getElementById('vf-photo-upload-btn'),
        clearBtn: document.getElementById('vf-photo-clear-btn'),
        previewEl: document.getElementById('vf-photo-preview'),
        statusEl: document.getElementById('vf-photo-status'),
      },
      interior: {
        label: 'Foto interior',
        emptyText: 'Sem foto do interior',
        urlInputId: 'vf-interior-image-url',
        urlInput: document.getElementById('vf-interior-image-url'),
        fileInput: document.getElementById('vf-interior-photo-file'),
        uploadBtn: document.getElementById('vf-interior-photo-upload-btn'),
        clearBtn: document.getElementById('vf-interior-photo-clear-btn'),
        previewEl: document.getElementById('vf-interior-photo-preview'),
        statusEl: document.getElementById('vf-interior-photo-status'),
      },
    };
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
  // 1. EVENTOS, EDIÇÃO INLINE, DRAG-AND-DROP E ATALHOS DE TECLADO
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

    // Ações delegadas na tabela (Editar modal, Excluir e Setas de Ordem)
    this.#tableBodyEl?.addEventListener('click', (event) => {
      const moveBtn = event.target.closest('[data-move-vehicle-dir]');
      if (moveBtn) {
        const id = moveBtn.getAttribute('data-move-vehicle-id');
        const dir = moveBtn.getAttribute('data-move-vehicle-dir');
        this.#handleMoveVehicleOrder(id, dir);
        return;
      }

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

    // Edição direta inline na tabela (Ano, KM, Valor e Status)
    this.#bindInlineEditingEvents();

    // Arrastar e soltar (Drag-and-Drop) da coluna de Ordem no Showroom
    this.#bindDragAndDropEvents();

    // Clique direto no alerta de carro sem foto já abre o modal de edição
    this.#alertsListEl?.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-alert-vehicle-id]');
      if (!btn) return;
      const id = btn.getAttribute('data-alert-vehicle-id');
      const vehicle = this.#repository.getById(id);
      if (vehicle) this.#openVehicleModal(vehicle);
    });

    // Modal de edição/cadastro
    this.#vehicleForm?.addEventListener('submit', (event) => this.#handleVehicleFormSubmit(event));

    // Eventos dos dois slots de upload (Exterior e Interior)
    Object.entries(this.#photoControls).forEach(([variant, ctrl]) => {
      ctrl.uploadBtn?.addEventListener('click', () => ctrl.fileInput?.click());
      ctrl.fileInput?.addEventListener('change', (event) =>
        this.#handlePhotoFileSelected(event, variant)
      );
      ctrl.clearBtn?.addEventListener('click', () => this.#clearPhotoField(variant));
      ctrl.urlInput?.addEventListener('input', (event) => {
        this.#renderPhotoPreview(variant, event.target.value);
      });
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
        // Evita fechar o modal se o usuário estiver apenas cancelando um campo inline
        if (document.activeElement?.matches('[data-inline-field]')) return;
        this.#closeVehicleModal();
        this.#setSidebarOpen(false);
      }
    });
  }

  #bindInlineEditingEvents() {
    if (!this.#tableBodyEl) return;

    // Ao focar em Ano, KM ou Valor, exibe o número puro e seleciona para edição imediata
    this.#tableBodyEl.addEventListener('focusin', (event) => {
      const input = event.target.closest('input[data-inline-field]');
      if (!input) return;

      const rawValue = input.getAttribute('data-raw-value') ?? '';
      input.classList.remove('is-invalid');
      input.dataset.cancelling = 'false';
      input.value = rawValue;

      window.requestAnimationFrame(() => {
        input.select();
      });
    });

    // Enter confirma e sai do campo; Esc cancela e restaura o valor original
    this.#tableBodyEl.addEventListener('keydown', (event) => {
      const input = event.target.closest('input[data-inline-field]');
      if (!input) return;

      if (event.key === 'Enter') {
        event.preventDefault();
        input.blur();
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        input.dataset.cancelling = 'true';
        input.classList.remove('is-invalid');
        input.value = input.getAttribute('data-formatted-value') ?? '';
        input.blur();
      }
    });

    // Ao sair do campo (blur), valida e salva automaticamente se houver mudança
    this.#tableBodyEl.addEventListener('focusout', (event) => {
      const input = event.target.closest('input[data-inline-field]');
      if (!input) return;

      if (input.dataset.cancelling === 'true') {
        input.dataset.cancelling = 'false';
        return;
      }

      this.#commitInlineInput(input);
    });

    // Alteração imediata de Status direto na pílula
    this.#tableBodyEl.addEventListener('change', (event) => {
      const select = event.target.closest('select[data-inline-field="status"]');
      if (!select) return;

      this.#commitInlineStatus(select);
    });
  }

  #bindDragAndDropEvents() {
    if (!this.#tableBodyEl) return;

    // Arma o arraste somente ao segurar a alça da coluna Ordem (sem atrapalhar os inputs)
    this.#tableBodyEl.addEventListener('pointerdown', (event) => {
      const handle = event.target.closest('[data-drag-handle]');
      if (!handle) return;
      const row = handle.closest('tr[data-row-vehicle-id]');
      if (row) row.draggable = true;
    });

    const disarmAllRows = () => {
      this.#tableBodyEl?.querySelectorAll('tr[draggable="true"]').forEach((row) => {
        row.draggable = false;
      });
    };

    window.addEventListener('pointerup', disarmAllRows);

    this.#tableBodyEl.addEventListener('dragstart', (event) => {
      const row = event.target.closest('tr[data-row-vehicle-id]');
      if (!row || !row.draggable) {
        event.preventDefault();
        return;
      }

      const vehicleId = row.getAttribute('data-row-vehicle-id');
      this.#draggedVehicleId = vehicleId;
      this.#dragOverVehicleId = null;
      row.classList.add('is-dragging');

      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', vehicleId);
      }
    });

    this.#tableBodyEl.addEventListener('dragover', (event) => {
      if (!this.#draggedVehicleId) return;

      const targetRow = event.target.closest('tr[data-row-vehicle-id]');
      if (!targetRow) return;

      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = 'move';
      }

      const targetId = targetRow.getAttribute('data-row-vehicle-id');
      if (!targetId || targetId === this.#draggedVehicleId) {
        this.#clearDragOverIndicators();
        return;
      }

      const rect = targetRow.getBoundingClientRect();
      const midpoint = rect.top + rect.height / 2;
      const position = event.clientY < midpoint ? 'before' : 'after';

      if (this.#dragOverVehicleId !== targetId || this.#dropPosition !== position) {
        this.#clearDragOverIndicators();
        this.#dragOverVehicleId = targetId;
        this.#dropPosition = position;
        targetRow.classList.add(
          position === 'before' ? 'is-drag-over-top' : 'is-drag-over-bottom'
        );
      }
    });

    this.#tableBodyEl.addEventListener('drop', (event) => {
      if (!this.#draggedVehicleId) return;
      event.preventDefault();

      const draggedId = this.#draggedVehicleId;
      const targetId = this.#dragOverVehicleId;
      const position = this.#dropPosition;

      this.#clearDragState();

      if (targetId && targetId !== draggedId) {
        this.#applyDragReorder(draggedId, targetId, position);
      }
    });

    this.#tableBodyEl.addEventListener('dragend', () => {
      this.#clearDragState();
      disarmAllRows();
    });
  }

  #clearDragOverIndicators() {
    this.#tableBodyEl
      ?.querySelectorAll('.is-drag-over-top, .is-drag-over-bottom')
      .forEach((row) => {
        row.classList.remove('is-drag-over-top', 'is-drag-over-bottom');
      });
  }

  #clearDragState() {
    this.#clearDragOverIndicators();
    this.#tableBodyEl?.querySelectorAll('.is-dragging').forEach((row) => {
      row.classList.remove('is-dragging');
      row.draggable = false;
    });
    this.#draggedVehicleId = null;
    this.#dragOverVehicleId = null;
  }

  // =========================================================================
  // 2. PERSISTÊNCIA DA EDIÇÃO INLINE E DA REORDENAÇÃO NO SHOWROOM
  // =========================================================================

  async #commitInlineInput(input) {
    const vehicleId = input.getAttribute('data-inline-vehicle-id');
    const field = input.getAttribute('data-inline-field');
    const vehicle = this.#repository.getById(vehicleId);
    if (!vehicle || !field) return;

    const parsed = parseDigits(input.value);
    const originalFormatted = input.getAttribute('data-formatted-value') ?? '';
    const originalRaw = Number(input.getAttribute('data-raw-value') ?? 0);

    // Validação estrita por tipo de campo
    if (field === 'year' && (!Number.isInteger(parsed) || parsed < 2000 || parsed > 2035)) {
      input.classList.add('is-invalid');
      input.value = originalFormatted;
      this.#showToast('Ano inválido. Informe um valor entre 2000 e 2035.', 'error');
      return;
    }

    if ((field === 'km' || field === 'price') && (!Number.isFinite(parsed) || parsed < 0)) {
      input.classList.add('is-invalid');
      input.value = originalFormatted;
      this.#showToast('Informe um número válido maior ou igual a zero.', 'error');
      return;
    }

    // Se o valor não mudou, apenas restaura a formatação bonita
    if (parsed === originalRaw) {
      input.value = originalFormatted;
      return;
    }

    input.disabled = true;

    try {
      await this.#repository.update(
        vehicleId,
        { [field]: parsed },
        { demo: this.#isDemoMode }
      );

      this.#vehicles = [...this.#repository.cachedVehicles];
      this.#renderAllDashboardViews();
      this.#flashSavedRow(vehicleId);

      const fieldLabels = { year: 'Ano', km: 'Quilometragem', price: 'Valor' };
      const demoTag = this.#isDemoMode ? ' (Modo Demonstração)' : '';
      this.#showToast(
        `${fieldLabels[field] || 'Campo'} de ${vehicle.title} atualizado${demoTag}.`,
        'success'
      );
    } catch (error) {
      input.value = originalFormatted;
      this.#showToast(error?.message || 'Não foi possível salvar a alteração.', 'error');
    } finally {
      input.disabled = false;
    }
  }

  async #commitInlineStatus(select) {
    const vehicleId = select.getAttribute('data-inline-vehicle-id');
    const vehicle = this.#repository.getById(vehicleId);
    if (!vehicle) return;

    const nextStatus = select.value;
    if (nextStatus === vehicle.status) return;

    select.disabled = true;

    try {
      await this.#repository.update(
        vehicleId,
        { status: nextStatus },
        { demo: this.#isDemoMode }
      );

      this.#vehicles = [...this.#repository.cachedVehicles];
      this.#renderAllDashboardViews();
      this.#flashSavedRow(vehicleId);

      const statusLabel =
        STATUS_OPTIONS.find((opt) => opt.value === nextStatus)?.label || nextStatus;
      const demoTag = this.#isDemoMode ? ' (Modo Demonstração)' : '';
      this.#showToast(`${vehicle.title} marcado como ${statusLabel}${demoTag}.`, 'success');
    } catch (error) {
      select.value = vehicle.status;
      this.#showToast(error?.message || 'Erro ao atualizar status.', 'error');
    } finally {
      select.disabled = false;
    }
  }

  async #applyDragReorder(draggedId, targetId, position) {
    const orderedIds = this.#vehicles.map((v) => v.id);
    const fromIndex = orderedIds.indexOf(draggedId);
    if (fromIndex === -1) return;

    orderedIds.splice(fromIndex, 1);
    const targetIndex = orderedIds.indexOf(targetId);
    if (targetIndex === -1) return;

    const insertIndex = position === 'before' ? targetIndex : targetIndex + 1;
    orderedIds.splice(insertIndex, 0, draggedId);

    await this.#persistOrder(orderedIds, draggedId);
  }

  async #handleMoveVehicleOrder(vehicleId, direction) {
    const filtered = this.#getFilteredVehicles();
    const visibleIndex = filtered.findIndex((v) => v.id === vehicleId);
    if (visibleIndex === -1) return;

    const neighborIndex = direction === 'up' ? visibleIndex - 1 : visibleIndex + 1;
    const neighbor = filtered[neighborIndex];
    if (!neighbor) return;

    await this.#applyDragReorder(
      vehicleId,
      neighbor.id,
      direction === 'up' ? 'before' : 'after'
    );
  }

  async #persistOrder(orderedIds, movedVehicleId) {
    try {
      await this.#repository.reorder(orderedIds, { demo: this.#isDemoMode });
      this.#vehicles = [...this.#repository.cachedVehicles];
      this.#renderTable();
      this.#flashSavedRow(movedVehicleId);

      const moved = this.#repository.getById(movedVehicleId);
      const demoTag = this.#isDemoMode ? ' (Modo Demonstração)' : '';
      this.#showToast(
        `Ordem atualizada: ${moved?.title || 'Veículo'} agora na posição #${moved?.displayOrder || ''}${demoTag}.`,
        'success'
      );
    } catch (error) {
      this.#vehicles = [...this.#repository.cachedVehicles];
      this.#renderTable();
      this.#showToast(error?.message || 'Não foi possível salvar a nova ordem.', 'error');
    }
  }

  #flashSavedRow(vehicleId) {
    if (!this.#tableBodyEl || !vehicleId) return;
    const row = this.#tableBodyEl.querySelector(`tr[data-row-vehicle-id="${CSS.escape(vehicleId)}"]`);
    if (!row) return;

    row.classList.remove('is-row-saved');
    void row.offsetWidth; // reinicia a animação de confirmação
    row.classList.add('is-row-saved');
  }

  // =========================================================================
  // 3. AUTENTICAÇÃO E CICLO DE SESSÃO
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
        ? 'Modo Demonstração (Interativo)'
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
  // 4. SAÚDE DO SUPABASE, CARGA DE ESTOQUE, KPIs, DONUT E ALERTAS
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

    const totalPendingVisual = stats.missingPhotoCount + (stats.missingInteriorCount || 0);
    if (this.#kpiPendingValue) this.#kpiPendingValue.textContent = String(totalPendingVisual);
    if (this.#kpiPendingMeta) {
      if (totalPendingVisual === 0) {
        this.#kpiPendingMeta.textContent = 'Todas as unidades com exterior e interior';
      } else if (stats.missingPhotoCount > 0 && stats.missingInteriorCount > 0) {
        this.#kpiPendingMeta.textContent = `${stats.missingPhotoCount} sem exterior • ${stats.missingInteriorCount} sem interior`;
      } else if (stats.missingPhotoCount > 0) {
        this.#kpiPendingMeta.textContent = `${stats.missingPhotoCount} unidade(s) aguardando fotos`;
      } else {
        this.#kpiPendingMeta.textContent = `${stats.missingInteriorCount} unidade(s) sem foto interna`;
      }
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

    const pendingVehicles = this.#vehicles.filter((v) => !v.hasPhoto || !v.hasInteriorPhoto);
    const fragment = document.createDocumentFragment();

    if (pendingVehicles.length === 0) {
      const okRow = document.createElement('div');
      okRow.className = 'alert-row alert-row--ok';

      const textWrap = document.createElement('div');
      textWrap.className = 'alert-row__text';
      textWrap.textContent = 'Catálogo visual 100% completo.';

      const sub = document.createElement('span');
      sub.className = 'alert-row__sub';
      sub.textContent = 'Todos os veículos possuem foto exterior e interior carregadas.';
      textWrap.appendChild(sub);

      okRow.appendChild(textWrap);
      fragment.appendChild(okRow);
      this.#alertsListEl.replaceChildren(fragment);
      return;
    }

    pendingVehicles.forEach((vehicle) => {
      const row = document.createElement('div');
      row.className = 'alert-row alert-row--warn';

      const textWrap = document.createElement('div');
      textWrap.className = 'alert-row__text';
      textWrap.textContent = `${vehicle.title} (${vehicle.year})`;

      const sub = document.createElement('span');
      sub.className = 'alert-row__sub';
      sub.textContent = !vehicle.hasPhoto
        ? 'Sem foto exterior — exibindo silhueta SVG no site'
        : 'Possui exterior • falta foto do interior';
      textWrap.appendChild(sub);

      const actionBtn = document.createElement('button');
      actionBtn.type = 'button';
      actionBtn.className = 'btn btn--secondary btn--sm';
      actionBtn.setAttribute('data-alert-vehicle-id', vehicle.id);
      actionBtn.textContent = !vehicle.hasPhoto ? 'Subir fotos' : 'Subir interior';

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
      'sem-foto': stats.missingPhotoCount + (stats.missingInteriorCount || 0),
    };

    document.querySelectorAll('[data-filter-badge]').forEach((badge) => {
      const key = badge.getAttribute('data-filter-badge');
      if (key in counts) {
        badge.textContent = String(counts[key]);
      }
    });
  }

  // =========================================================================
  // 5. FILTRAGEM E TABELA DE ESTOQUE (COM ORDEM ARRASTÁVEL E EDIÇÃO INLINE)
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
      if (this.#activeFilter === 'sem-foto' && vehicle.hasPhoto && vehicle.hasInteriorPhoto) {
        return false;
      }
      if (
        ['disponivel', 'reservado', 'vendido'].includes(this.#activeFilter) &&
        vehicle.status !== this.#activeFilter
      ) {
        return false;
      }
      return vehicle.matchesSearch(this.#searchQuery);
    });
  }

  #buildInlineTextCell({ vehicle, field, rawValue, formattedValue, modifierClass, ariaLabel }) {
    const td = document.createElement('td');

    const wrap = document.createElement('div');
    wrap.className = 'inline-edit-wrap';

    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'numeric';
    input.className = `inline-edit-input ${modifierClass}`;
    input.value = formattedValue;
    input.title = 'Clique para editar • Enter para salvar • Esc para cancelar';
    input.setAttribute('aria-label', ariaLabel);
    input.setAttribute('data-inline-vehicle-id', vehicle.id);
    input.setAttribute('data-inline-field', field);
    input.setAttribute('data-raw-value', String(rawValue));
    input.setAttribute('data-formatted-value', formattedValue);

    wrap.append(input, buildPencilIcon());
    td.appendChild(wrap);
    return td;
  }

  #buildOrderCell(vehicle, visibleIndex, totalVisible) {
    const td = document.createElement('td');
    td.className = 'table-order-cell';

    const box = document.createElement('div');
    box.className = 'order-drag-box';
    box.setAttribute('data-drag-handle', 'true');
    box.title = 'Arraste para mudar a posição no showroom';

    const posPill = document.createElement('span');
    posPill.className = 'order-position-pill';
    posPill.textContent = `#${String(vehicle.displayOrder).padStart(2, '0')}`;

    const arrowsWrap = document.createElement('div');
    arrowsWrap.className = 'order-quick-arrows';

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'order-arrow-btn';
    upBtn.disabled = visibleIndex === 0;
    upBtn.setAttribute('data-move-vehicle-id', vehicle.id);
    upBtn.setAttribute('data-move-vehicle-dir', 'up');
    upBtn.setAttribute('aria-label', `Subir ${vehicle.title} na ordem do showroom`);
    upBtn.appendChild(buildArrowIcon('up'));

    const downBtn = document.createElement('button');
    downBtn.type = 'button';
    downBtn.className = 'order-arrow-btn';
    downBtn.disabled = visibleIndex === totalVisible - 1;
    downBtn.setAttribute('data-move-vehicle-id', vehicle.id);
    downBtn.setAttribute('data-move-vehicle-dir', 'down');
    downBtn.setAttribute('aria-label', `Descer ${vehicle.title} na ordem do showroom`);
    downBtn.appendChild(buildArrowIcon('down'));

    arrowsWrap.append(upBtn, downBtn);
    box.append(buildDragGripIcon(), posPill, arrowsWrap);
    td.appendChild(box);
    return td;
  }

  #buildStatusCell(vehicle) {
    const td = document.createElement('td');

    const wrap = document.createElement('div');
    wrap.className = 'inline-status-wrap';

    const select = document.createElement('select');
    select.className = `inline-status-select is-${vehicle.status}`;
    select.title = 'Clique para alterar o status imediatamente';
    select.setAttribute('aria-label', `Alterar status de ${vehicle.title}`);
    select.setAttribute('data-inline-vehicle-id', vehicle.id);
    select.setAttribute('data-inline-field', 'status');

    STATUS_OPTIONS.forEach(({ value, label }) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      if (value === vehicle.status) option.selected = true;
      select.appendChild(option);
    });

    wrap.append(select, buildChevronDownIcon());
    td.appendChild(wrap);
    return td;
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
      td.colSpan = 7;
      td.style.textAlign = 'center';
      td.style.padding = '36px 16px';
      td.style.color = 'var(--text-muted)';
      td.textContent = 'Nenhum veículo encontrado para o filtro ou busca atual.';
      tr.appendChild(td);
      this.#tableBodyEl.replaceChildren(tr);
      return;
    }

    const fragment = document.createDocumentFragment();

    filtered.forEach((vehicle, index) => {
      const tr = document.createElement('tr');
      tr.setAttribute('data-row-vehicle-id', vehicle.id);
      tr.draggable = false;

      // Coluna 1: Ordem no Showroom (alça drag-and-drop + setas rápidas)
      const tdOrder = this.#buildOrderCell(vehicle, index, filtered.length);

      // Coluna 2: Miniatura + Título + Versão + Status de galeria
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

      const photoTag =
        vehicle.hasPhoto && vehicle.hasInteriorPhoto
          ? 'Ext. + Int.'
          : vehicle.hasPhoto
            ? 'Só Exterior'
            : 'Sem foto';

      const subEl = document.createElement('span');
      subEl.className = 'table-vehicle-sub';
      subEl.textContent = `${vehicle.version || vehicle.bodyTypeLabel} • ${vehicle.powertrainLabel} • ${photoTag}`;

      info.append(titleEl, subEl);
      cellWrap.append(thumb, info);
      tdVehicle.appendChild(cellWrap);

      // Coluna 3: Ano (editável ao passar o mouse)
      const tdYear = this.#buildInlineTextCell({
        vehicle,
        field: 'year',
        rawValue: vehicle.year,
        formattedValue: String(vehicle.year),
        modifierClass: 'inline-edit-input--year',
        ariaLabel: `Editar ano de ${vehicle.title}`,
      });

      // Coluna 4: Quilometragem (editável ao passar o mouse)
      const tdKm = this.#buildInlineTextCell({
        vehicle,
        field: 'km',
        rawValue: vehicle.km,
        formattedValue: vehicle.formattedKm,
        modifierClass: 'inline-edit-input--km',
        ariaLabel: `Editar quilometragem de ${vehicle.title}`,
      });

      // Coluna 5: Valor (editável ao passar o mouse)
      const tdPrice = this.#buildInlineTextCell({
        vehicle,
        field: 'price',
        rawValue: vehicle.price,
        formattedValue: vehicle.formattedPrice,
        modifierClass: 'inline-edit-input--price',
        ariaLabel: `Editar valor de ${vehicle.title}`,
      });

      // Coluna 6: Status (seletor rápido em pílula)
      const tdStatus = this.#buildStatusCell(vehicle);

      // Coluna 7: Ações completas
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

      tr.append(tdOrder, tdVehicle, tdYear, tdKm, tdPrice, tdStatus, tdActions);
      fragment.appendChild(tr);
    });

    this.#tableBodyEl.replaceChildren(fragment);
  }

  // =========================================================================
  // 6. MODAL DE CADASTRO / EDIÇÃO + UPLOAD DUPLO (EXTERIOR E INTERIOR)
  // =========================================================================

  #openVehicleModal(vehicle = null) {
    if (!this.#modalShell || !this.#vehicleForm) return;

    this.#editingVehicleId = vehicle ? vehicle.id : null;
    this.#setFormError('');
    this.#setPhotoStatus('exterior', '');
    this.#setPhotoStatus('interior', '');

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
    this.#setFieldValue(
      'vf-highlights',
      vehicle ? vehicle.highlights.join('\n') : 'Padrão Signature Matelli'
    );

    this.#setFieldValue('vf-image-url', vehicle?.imageUrl || '');
    this.#setFieldValue('vf-interior-image-url', vehicle?.interiorImageUrl || '');

    Object.values(this.#photoControls).forEach((ctrl) => {
      if (ctrl.fileInput) ctrl.fileInput.value = '';
    });

    this.#renderPhotoPreview('exterior', vehicle?.imageUrl || '');
    this.#renderPhotoPreview('interior', vehicle?.interiorImageUrl || '');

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

  #renderPhotoPreview(variant, rawUrl) {
    const ctrl = this.#photoControls[variant];
    if (!ctrl?.previewEl) return;

    const cleanUrl = String(rawUrl ?? '').trim();
    const isValidPreviewUrl =
      /^https?:\/\/[^\s"'<>]+$/i.test(cleanUrl) ||
      (/^assets\/img\/[a-zA-Z0-9._/-]+$/i.test(cleanUrl) && !cleanUrl.includes('..'));

    if (!isValidPreviewUrl) {
      const span = document.createElement('span');
      span.textContent = ctrl.emptyText;
      ctrl.previewEl.replaceChildren(span);
      return;
    }

    const img = document.createElement('img');
    img.src = cleanUrl;
    img.alt = `Pré-visualização — ${ctrl.label}`;
    img.addEventListener('error', () => {
      const span = document.createElement('span');
      span.textContent = 'URL de imagem indisponível';
      ctrl.previewEl.replaceChildren(span);
    });

    ctrl.previewEl.replaceChildren(img);
  }

  #clearPhotoField(variant) {
    const ctrl = this.#photoControls[variant];
    if (!ctrl) return;

    this.#setFieldValue(ctrl.urlInputId, '');
    if (ctrl.fileInput) ctrl.fileInput.value = '';
    this.#renderPhotoPreview(variant, '');
    this.#setPhotoStatus(variant, `${ctrl.label} removida. Clique em Salvar para confirmar.`);
  }

  async #handlePhotoFileSelected(event, variant) {
    const ctrl = this.#photoControls[variant];
    const file = event.target?.files?.[0];
    if (!ctrl || !file || this.#uploadingVariant) return;

    if (this.#isDemoMode || !this.#supabaseClient.isConfigured()) {
      this.#setPhotoStatus(
        variant,
        'Conecte o Supabase em site.config.js para enviar arquivos ao Storage (no modo demo você pode colar URLs abaixo).'
      );
      return;
    }

    const slugSeed = this.#getFieldValue('vf-title') || this.#getFieldValue('vf-model') || 'veiculo';

    this.#uploadingVariant = variant;
    if (ctrl.uploadBtn) ctrl.uploadBtn.disabled = true;
    this.#setPhotoStatus(variant, `Enviando ${ctrl.label.toLowerCase()} para o Supabase Storage...`);

    try {
      const publicUrl = await this.#repository.uploadPhoto(file, slugSeed, variant);
      this.#setFieldValue(ctrl.urlInputId, publicUrl);
      this.#renderPhotoPreview(variant, publicUrl);
      this.#setPhotoStatus(
        variant,
        `${ctrl.label} enviada! Clique em Salvar Alterações para publicar.`
      );
      this.#showToast(`${ctrl.label} enviada ao Supabase Storage.`, 'success');
    } catch (error) {
      this.#setPhotoStatus(variant, error?.message || `Erro ao enviar ${ctrl.label.toLowerCase()}.`);
      this.#showToast(error?.message || 'Erro no upload da foto.', 'error');
    } finally {
      this.#uploadingVariant = null;
      if (ctrl.uploadBtn) ctrl.uploadBtn.disabled = false;
      if (ctrl.fileInput) ctrl.fileInput.value = '';
    }
  }

  async #handleVehicleFormSubmit(event) {
    event.preventDefault();
    if (this.#isSaving) return;

    this.#setFormError('');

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
      interior_image_url: this.#getFieldValue('vf-interior-image-url') || null,
    };

    this.#isSaving = true;
    if (this.#formSubmitBtn) {
      this.#formSubmitBtn.disabled = true;
      this.#formSubmitBtn.textContent = 'Salvando...';
    }

    const demoTag = this.#isDemoMode ? ' (Modo Demonstração)' : '';

    try {
      let targetId = this.#editingVehicleId;

      if (this.#editingVehicleId) {
        await this.#repository.update(this.#editingVehicleId, payload, {
          demo: this.#isDemoMode,
        });
        this.#showToast(`Veículo atualizado com sucesso${demoTag}!`, 'success');
      } else {
        const created = await this.#repository.create(payload, {
          demo: this.#isDemoMode,
        });
        targetId = created.id;
        this.#showToast(`Novo veículo adicionado ao estoque${demoTag}!`, 'success');
      }

      this.#vehicles = [...this.#repository.cachedVehicles];
      this.#renderAllDashboardViews();
      this.#closeVehicleModal();
      if (targetId) this.#flashSavedRow(targetId);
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

    const confirmed = window.confirm(
      `Deseja excluir permanentemente "${vehicle.title} (${vehicle.year})" do estoque?`
    );
    if (!confirmed) return;

    const demoTag = this.#isDemoMode ? ' (Modo Demonstração)' : '';

    try {
      await this.#repository.remove(vehicleId, { demo: this.#isDemoMode });
      this.#vehicles = [...this.#repository.cachedVehicles];
      this.#renderAllDashboardViews();
      this.#showToast(`Veículo removido do estoque${demoTag}.`, 'info');
    } catch (error) {
      this.#showToast(error?.message || 'Erro ao excluir veículo.', 'error');
    }
  }

  // =========================================================================
  // 7. HELPERS DE UI (SIDEBAR MOBILE, ERROS E TOASTS)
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

  #setPhotoStatus(variant, message) {
    const ctrl = this.#photoControls[variant];
    if (!ctrl?.statusEl) return;
    ctrl.statusEl.textContent = message;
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