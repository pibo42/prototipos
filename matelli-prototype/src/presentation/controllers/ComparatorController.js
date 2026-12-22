/**
 * Controlador de Apresentação: ComparatorController
 * Camada: Presentation (comparador técnico lado a lado de seminovos Volvo).
 * Responsabilidade: popular seletores de modelos, evitar comparações duplicadas
 * via troca inteligente, cruzar disponibilidade real do estoque e atualizar CTA.
 */

const COMPARISON_ROWS = Object.freeze([
  Object.freeze({ key: 'category', label: 'Categoria', highlight: false }),
  Object.freeze({ key: 'trunk', label: 'Porta-Malas', highlight: false }),
  Object.freeze({ key: 'power', label: 'Desempenho', highlight: false }),
  Object.freeze({ key: 'efficiency', label: 'Eficiência / Autonomia', highlight: false }),
  Object.freeze({ key: 'familyProfile', label: 'Perfil Ideal', highlight: false }),
  Object.freeze({ key: 'stockAvailability', label: 'Estoque Atual', highlight: false }),
  Object.freeze({ key: 'technicalNote', label: 'Nota Técnica Matelli', highlight: true }),
]);

const CURRENCY_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});

export class ComparatorController {
  #models;
  #modelKeys;
  #whatsAppService;
  #selectA;
  #selectB;
  #tableContainer;
  #whatsappBtn;

  #vehicles;
  #selectedA;
  #selectedB;
  #isBound;

  constructor({
    models,
    whatsAppService = null,
    selectA = document.getElementById('comparator-select-a'),
    selectB = document.getElementById('comparator-select-b'),
    tableContainer = document.getElementById('comparator-table'),
    whatsappBtn = document.getElementById('comparator-whatsapp-btn'),
  } = {}) {
    if (!models || typeof models !== 'object') {
      throw new Error('ComparatorController requer o mapa de modelos injetado.');
    }

    this.#models = models;
    this.#modelKeys = Object.keys(models);
    this.#whatsAppService = whatsAppService;
    this.#selectA = selectA;
    this.#selectB = selectB;
    this.#tableContainer = tableContainer;
    this.#whatsappBtn = whatsappBtn;

    this.#vehicles = [];
    this.#selectedA = this.#modelKeys[0] || '';
    this.#selectedB = this.#modelKeys[1] || this.#modelKeys[0] || '';
    this.#isBound = false;
  }

  /**
   * Popula os seletores e conecta os eventos de troca de modelo.
   */
  init() {
    if (this.#isBound || this.#modelKeys.length === 0) return;

    this.#populateSelect(this.#selectA, this.#selectedA);
    this.#populateSelect(this.#selectB, this.#selectedB);

    this.#selectA?.addEventListener('change', (event) => {
      const nextA = event.target.value;
      if (!this.#models[nextA]) return;

      // Se o usuário escolher o mesmo modelo do lado B, inverte automaticamente
      if (nextA === this.#selectedB && this.#modelKeys.length > 1) {
        this.#selectedB = this.#selectedA;
        if (this.#selectB) this.#selectB.value = this.#selectedB;
      }

      this.#selectedA = nextA;
      this.#render();
    });

    this.#selectB?.addEventListener('change', (event) => {
      const nextB = event.target.value;
      if (!this.#models[nextB]) return;

      // Se o usuário escolher o mesmo modelo do lado A, inverte automaticamente
      if (nextB === this.#selectedA && this.#modelKeys.length > 1) {
        this.#selectedA = this.#selectedB;
        if (this.#selectA) this.#selectA.value = this.#selectedA;
      }

      this.#selectedB = nextB;
      this.#render();
    });

    this.#isBound = true;
    this.#render();
  }

  /**
   * Recebe a lista real do estoque (Supabase ou fallback) para enriquecer a linha "Estoque Atual".
   */
  setVehicles(vehicles) {
    this.#vehicles = Array.isArray(vehicles) ? [...vehicles] : [];
    if (this.#isBound) {
      this.#render();
    }
  }

  // =========================================================================
  // RENDERIZAÇÃO INTERNA (DOM 100% SEGURO CONTRA XSS)
  // =========================================================================

  #populateSelect(selectEl, selectedKey) {
    if (!selectEl) return;

    const fragment = document.createDocumentFragment();
    this.#modelKeys.forEach((key) => {
      const model = this.#models[key];
      const option = document.createElement('option');
      option.value = key;
      option.textContent = model.name;
      if (key === selectedKey) {
        option.selected = true;
      }
      fragment.appendChild(option);
    });

    selectEl.replaceChildren(fragment);
  }

  #buildStockSummary(modelKey) {
    const normalizedKey = String(modelKey).toLowerCase();
    const matching = this.#vehicles.filter(
      (vehicle) =>
        vehicle.status !== 'vendido' &&
        String(vehicle.model || '').toLowerCase() === normalizedKey
    );

    if (matching.length === 0) {
      return 'Sob encomenda — acione nosso Garimpo VIP';
    }

    const prices = matching.map((v) => v.price).filter((p) => p > 0);
    const lowestPrice = prices.length > 0 ? CURRENCY_FORMATTER.format(Math.min(...prices)) : 'Sob Consulta';
    const unitLabel = matching.length === 1 ? 'unidade disponível' : 'unidades disponíveis';

    return `${matching.length} ${unitLabel} • a partir de ${lowestPrice}`;
  }

  #resolveRowValue(modelKey, rowKey) {
    if (rowKey === 'stockAvailability') {
      return this.#buildStockSummary(modelKey);
    }

    const model = this.#models[modelKey];
    return model && model[rowKey] ? String(model[rowKey]) : '—';
  }

  #render() {
    if (!this.#tableContainer) return;

    const modelA = this.#models[this.#selectedA];
    const modelB = this.#models[this.#selectedB];
    if (!modelA || !modelB) return;

    const fragment = document.createDocumentFragment();

    COMPARISON_ROWS.forEach((row) => {
      const rowEl = document.createElement('div');
      rowEl.className = `comparator-row${row.highlight ? ' comparator-row--highlight' : ''}`;

      const labelEl = document.createElement('div');
      labelEl.className = 'comparator-row__label';
      labelEl.textContent = row.label;

      const valueAEl = document.createElement('div');
      valueAEl.className = 'comparator-row__value';
      valueAEl.textContent = this.#resolveRowValue(this.#selectedA, row.key);

      const valueBEl = document.createElement('div');
      valueBEl.className = 'comparator-row__value';
      valueBEl.textContent = this.#resolveRowValue(this.#selectedB, row.key);

      rowEl.append(labelEl, valueAEl, valueBEl);
      fragment.appendChild(rowEl);
    });

    this.#tableContainer.replaceChildren(fragment);
    this.#updateWhatsAppCta(modelA, modelB);
  }

  #updateWhatsAppCta(modelA, modelB) {
    if (!this.#whatsappBtn || !this.#whatsAppService) return;

    const message = `Olá, equipe Matelli Motors! Estou comparando ${modelA.name} e ${modelB.name} no site e gostaria da recomendação técnica de vocês para minha rotina.`;
    this.#whatsappBtn.href = this.#whatsAppService.buildUrl(message);
    this.#whatsappBtn.target = '_blank';
    this.#whatsappBtn.rel = 'noopener noreferrer';
  }
}