/**
 * Controlador de Apresentação: ConciergeController
 * Camada: Presentation (Quiz interativo "Encontrar meu Volvo" em 5 etapas).
 * Responsabilidade: gerenciar o fluxo de perguntas, calcular a unidade mais
 * compatível no estoque real, exibir resumo do perfil e abrir WhatsApp pronto.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

const QUIZ_STEPS = Object.freeze([
  Object.freeze({
    key: 'usage',
    question: 'Qual será o principal uso do seu próximo veículo?',
    options: Object.freeze([
      Object.freeze({
        id: 'family-balanced',
        label: 'Cidade + viagens em família',
        hint: 'Equilíbrio entre conforto urbano, segurança e porta-malas',
      }),
      Object.freeze({
        id: 'seven-seats',
        label: '7 lugares / estradas longas',
        hint: 'Máximo espaço interno para família completa e bagagem',
      }),
      Object.freeze({
        id: 'urban-agile',
        label: 'Urbano ágil e tecnológico',
        hint: 'Compacto, prático no trânsito e baixíssimo custo por km',
      }),
      Object.freeze({
        id: 'sport-dynamic',
        label: 'Esportividade e dinâmica',
        hint: 'Respostas rápidas ao volante sem abrir mão da segurança',
      }),
    ]),
  }),
  Object.freeze({
    key: 'powertrain',
    question: 'Qual motorização faz mais sentido para a sua rotina?',
    options: Object.freeze([
      Object.freeze({
        id: 'hibrido-t8',
        label: 'Híbrido Plug-in (T8)',
        hint: 'Modo elétrico no dia a dia e potência total na estrada',
      }),
      Object.freeze({
        id: 'eletrico',
        label: '100% Elétrico',
        hint: 'Zero combustível e recarga prática na garagem',
      }),
      Object.freeze({
        id: 'combustao',
        label: 'Combustão Turbo (T5 / T6)',
        hint: 'Abastecimento rápido em qualquer rota sem depender de tomada',
      }),
      Object.freeze({
        id: 'open',
        label: 'Aberto à recomendação técnica',
        hint: 'Quero comparar o melhor custo-benefício com a equipe',
      }),
    ]),
  }),
  Object.freeze({
    key: 'budget',
    question: 'Qual faixa de investimento você planeja?',
    options: Object.freeze([
      Object.freeze({
        id: 'up-to-180',
        label: 'Até R$ 185 mil',
        hint: 'Excelente porta de entrada com Padrão Signature Matelli',
      }),
      Object.freeze({
        id: '185-to-230',
        label: 'De R$ 185 mil a R$ 230 mil',
        hint: 'Híbridos T8, Elétrico seminovo e exemplares selecionados',
      }),
      Object.freeze({
        id: 'above-230',
        label: 'Acima de R$ 230 mil',
        hint: 'Unidades mais novas, baixíssima km e versões Ultra',
      }),
      Object.freeze({
        id: 'flexible',
        label: 'Flexível pelo exemplar certo',
        hint: 'Priorizo procedência, histórico e estado de conservação',
      }),
    ]),
  }),
  Object.freeze({
    key: 'tradeIn',
    question: 'Pretende incluir algum veículo na troca?',
    options: Object.freeze([
      Object.freeze({
        id: 'volvo-trade',
        label: 'Sim, tenho um Volvo na troca',
        hint: 'Avaliação especializada de quem conhece cada versão',
      }),
      Object.freeze({
        id: 'other-trade',
        label: 'Sim, tenho outra marca na troca',
        hint: 'Avaliação transparente sob critério de procedência',
      }),
      Object.freeze({
        id: 'no-trade',
        label: 'Não, compra sem troca',
        hint: 'Negociação direta para reserva ou envio nacional',
      }),
      Object.freeze({
        id: 'deciding',
        label: 'Ainda estou avaliando',
        hint: 'Quero simular as duas possibilidades com a loja',
      }),
    ]),
  }),
  Object.freeze({
    key: 'location',
    question: 'Onde você está localizado hoje?',
    options: Object.freeze([
      Object.freeze({
        id: 'ribeirao',
        label: 'Ribeirão Preto e região (SP)',
        hint: 'Posso visitar a loja física para conhecer no elevador',
      }),
      Object.freeze({
        id: 'sp-state',
        label: 'São Paulo (Capital, Interior ou Litoral)',
        hint: 'Visita agendada ou entrega segurada na minha cidade',
      }),
      Object.freeze({
        id: 'other-state',
        label: 'Outro estado do Brasil',
        hint: 'Inspeção por vídeo-chamada + caminhão fechado segurado',
      }),
    ]),
  }),
]);

function createSvgIcon(viewBox, paths) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');

  paths.forEach(({ tag, attrs }) => {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    svg.appendChild(el);
  });

  return svg;
}

function buildWhatsAppIcon() {
  return createSvgIcon('0 0 24 24', [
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

function buildRefreshIcon() {
  return createSvgIcon('0 0 24 24', [
    {
      tag: 'path',
      attrs: {
        d: 'M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5',
        stroke: 'currentColor',
        'stroke-width': '1.8',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
    },
  ]);
}

export class ConciergeController {
  #whatsAppService;
  #onInspectVehicle;
  #stepLabelEl;
  #percentLabelEl;
  #progressFillEl;
  #stageEl;

  #vehicles;
  #currentStepIndex;
  #answers;
  #isCompleted;
  #isBound;

  constructor({
    whatsAppService,
    onInspectVehicle = null,
    stepLabelEl = document.getElementById('concierge-step-label'),
    percentLabelEl = document.getElementById('concierge-percent-label'),
    progressFillEl = document.getElementById('concierge-progress-fill'),
    stageEl = document.getElementById('concierge-stage'),
  } = {}) {
    if (!whatsAppService) {
      throw new Error('ConciergeController requer whatsAppService injetado.');
    }

    this.#whatsAppService = whatsAppService;
    this.#onInspectVehicle = typeof onInspectVehicle === 'function' ? onInspectVehicle : null;
    this.#stepLabelEl = stepLabelEl;
    this.#percentLabelEl = percentLabelEl;
    this.#progressFillEl = progressFillEl;
    this.#stageEl = stageEl;

    this.#vehicles = [];
    this.#currentStepIndex = 0;
    this.#answers = {};
    this.#isCompleted = false;
    this.#isBound = false;
  }

  /**
   * Conecta delegação de eventos e renderiza a etapa 1.
   */
  init() {
    if (this.#isBound || !this.#stageEl) return;

    this.#stageEl.addEventListener('click', (event) => {
      const optionBtn = event.target.closest('[data-concierge-option]');
      if (optionBtn) {
        const optionId = optionBtn.getAttribute('data-concierge-option');
        this.#handleSelectOption(optionId);
        return;
      }

      if (event.target.closest('[data-concierge-prev]')) {
        this.#goPrev();
        return;
      }

      if (event.target.closest('[data-concierge-restart]')) {
        this.reset();
        return;
      }

      const inspectBtn = event.target.closest('[data-concierge-inspect-id]');
      if (inspectBtn && this.#onInspectVehicle) {
        const id = inspectBtn.getAttribute('data-concierge-inspect-id');
        const found = this.#vehicles.find((v) => v.id === id);
        if (found) this.#onInspectVehicle(found);
      }
    });

    this.#isBound = true;
    this.#render();
  }

  /**
   * Recebe os veículos reais do repositório para cruzar com as respostas do cliente.
   */
  setVehicles(vehicles) {
    this.#vehicles = Array.isArray(vehicles) ? [...vehicles] : [];
    if (this.#isBound && this.#isCompleted) {
      this.#render();
    }
  }

  reset() {
    this.#currentStepIndex = 0;
    this.#answers = {};
    this.#isCompleted = false;
    this.#render();
  }

  // =========================================================================
  // LÓGICA DE NAVEGAÇÃO E MATCHING DE ESTOQUE
  // =========================================================================

  #handleSelectOption(optionId) {
    const step = QUIZ_STEPS[this.#currentStepIndex];
    if (!step) return;

    const option = step.options.find((item) => item.id === optionId);
    if (!option) return;

    this.#answers[step.key] = { id: option.id, label: option.label };

    if (this.#currentStepIndex < QUIZ_STEPS.length - 1) {
      this.#currentStepIndex += 1;
    } else {
      this.#isCompleted = true;
    }

    this.#render();
  }

  #goPrev() {
    if (this.#isCompleted) {
      this.#isCompleted = false;
      this.#currentStepIndex = QUIZ_STEPS.length - 1;
      this.#render();
      return;
    }

    if (this.#currentStepIndex > 0) {
      this.#currentStepIndex -= 1;
      this.#render();
    }
  }

  /**
   * Pontua os veículos disponíveis de acordo com uso, motorização e faixa de valor.
   */
  #findBestMatch() {
    const available = this.#vehicles.filter((v) => v.status !== 'vendido');
    if (available.length === 0) return null;

    const usageId = this.#answers.usage?.id || '';
    const powertrainId = this.#answers.powertrain?.id || '';
    const budgetId = this.#answers.budget?.id || '';

    let bestVehicle = null;
    let bestScore = -1;

    available.forEach((vehicle) => {
      let score = 0;
      const modelLower = String(vehicle.model || '').toLowerCase();

      // 1. Compatibilidade de uso
      if (usageId === 'seven-seats' && modelLower === 'xc90') score += 5;
      if (usageId === 'urban-agile' && modelLower === 'ex30') score += 5;
      if (usageId === 'sport-dynamic' && (modelLower === 's60' || vehicle.isOtherBrand)) score += 5;
      if (usageId === 'family-balanced' && (modelLower === 'xc60' || modelLower === 'v60')) score += 4;
      if (usageId === 'family-balanced' && vehicle.bodyType === 'suv') score += 2;

      // 2. Compatibilidade de motorização
      if (powertrainId !== 'open') {
        if (vehicle.powertrain === powertrainId) {
          score += 5;
        }
      } else {
        score += 1;
      }

      // 3. Compatibilidade de investimento
      if (budgetId === 'up-to-180' && vehicle.price <= 185000) score += 3;
      if (budgetId === '185-to-230' && vehicle.price >= 175000 && vehicle.price <= 230000) score += 3;
      if (budgetId === 'above-230' && vehicle.price >= 210000) score += 3;
      if (budgetId === 'flexible') score += 1;

      // Bônus leve para modelos Volvo quando o uso não pediu esportivo fora da marca
      if (!vehicle.isOtherBrand) score += 1;

      if (score > bestScore) {
        bestScore = score;
        bestVehicle = vehicle;
      }
    });

    return bestScore >= 4 ? bestVehicle : available[0];
  }

  // =========================================================================
  // RENDERIZAÇÃO SEGURA (ZERO innerHTML)
  // =========================================================================

  #updateProgress() {
    const total = QUIZ_STEPS.length;
    const percent = this.#isCompleted
      ? 100
      : Math.round(((this.#currentStepIndex + 1) / total) * 100);

    if (this.#stepLabelEl) {
      this.#stepLabelEl.textContent = this.#isCompleted
        ? 'Perfil concluído • Recomendação pronta'
        : `Etapa ${this.#currentStepIndex + 1} de ${total}`;
    }

    if (this.#percentLabelEl) {
      this.#percentLabelEl.textContent = `${percent}%`;
    }

    if (this.#progressFillEl) {
      this.#progressFillEl.style.width = `${percent}%`;
    }
  }

  #render() {
    if (!this.#stageEl) return;
    this.#updateProgress();

    if (this.#isCompleted) {
      this.#renderResult();
      return;
    }

    this.#renderStep(QUIZ_STEPS[this.#currentStepIndex]);
  }

  #renderStep(step) {
    const fragment = document.createDocumentFragment();

    const questionEl = document.createElement('h3');
    questionEl.className = 'concierge-question';
    questionEl.textContent = step.question;

    const optionsGrid = document.createElement('div');
    optionsGrid.className = 'concierge-options';

    const selectedId = this.#answers[step.key]?.id || '';

    step.options.forEach((option) => {
      const isSelected = option.id === selectedId;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `concierge-option-btn${isSelected ? ' is-selected' : ''}`;
      btn.setAttribute('data-concierge-option', option.id);
      btn.setAttribute('aria-pressed', String(isSelected));

      const titleSpan = document.createElement('span');
      titleSpan.className = 'concierge-option-btn__title';
      titleSpan.textContent = option.label;

      const hintSpan = document.createElement('span');
      hintSpan.className = 'concierge-option-btn__hint';
      hintSpan.textContent = option.hint;

      btn.append(titleSpan, hintSpan);
      optionsGrid.appendChild(btn);
    });

    const nav = document.createElement('div');
    nav.className = 'concierge-nav';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'btn btn--ghost btn--sm';
    prevBtn.setAttribute('data-concierge-prev', 'true');
    prevBtn.disabled = this.#currentStepIndex === 0;
    prevBtn.textContent = '← Voltar etapa';

    const hintNote = document.createElement('span');
    hintNote.className = 'form-hint';
    hintNote.textContent = 'Toque em uma opção para avançar';

    nav.append(prevBtn, hintNote);
    fragment.append(questionEl, optionsGrid, nav);

    this.#stageEl.replaceChildren(fragment);
  }

  #renderResult() {
    const bestMatch = this.#findBestMatch();

    const profileLabels = {
      usage: this.#answers.usage?.label || 'Não informado',
      powertrain: this.#answers.powertrain?.label || 'Não informado',
      budget: this.#answers.budget?.label || 'Não informado',
      tradeIn: this.#answers.tradeIn?.label || 'Não informado',
      location: this.#answers.location?.label || 'Não informado',
    };

    const wrapper = document.createElement('div');
    wrapper.className = 'concierge-result';

    // 1. Bloco de resumo do perfil
    const summaryBox = document.createElement('div');
    summaryBox.className = 'concierge-result__summary';

    const badge = document.createElement('span');
    badge.className = 'badge badge--champagne';
    badge.textContent = 'PERFIL ANALISADO • CONCIERGE MATELLI';

    const title = document.createElement('h3');
    title.className = 'concierge-question';
    title.style.marginTop = '12px';
    title.style.marginBottom = '6px';
    title.textContent = bestMatch
      ? `Exemplar mais compatível no estoque: ${bestMatch.title} (${bestMatch.year})`
      : 'Perfil pronto para busca personalizada na Matelli Motors';

    const tagsWrap = document.createElement('div');
    tagsWrap.className = 'concierge-result__tags';

    Object.values(profileLabels).forEach((value) => {
      const chip = document.createElement('span');
      chip.className = 'chip';
      chip.textContent = value;
      tagsWrap.appendChild(chip);
    });

    summaryBox.append(badge, title, tagsWrap);
    wrapper.appendChild(summaryBox);

    // 2. Cartão do veículo recomendado (se encontrado)
    if (bestMatch) {
      const matchCard = document.createElement('div');
      matchCard.className = 'concierge-result__match';

      const info = document.createElement('div');

      const matchName = document.createElement('strong');
      matchName.className = 'vehicle-card__title';
      matchName.textContent = `${bestMatch.title} • ${bestMatch.year}`;

      const matchSpecs = document.createElement('p');
      matchSpecs.className = 'vehicle-card__version';
      matchSpecs.style.marginTop = '4px';
      matchSpecs.textContent = `${bestMatch.powertrainLabel} • ${bestMatch.formattedKm} • ${bestMatch.formattedPrice}`;

      info.append(matchName, matchSpecs);

      const inspectBtn = document.createElement('button');
      inspectBtn.type = 'button';
      inspectBtn.className = 'btn btn--secondary btn--sm';
      inspectBtn.setAttribute('data-concierge-inspect-id', bestMatch.id);
      inspectBtn.textContent = 'Ver Raio-X deste modelo';

      matchCard.append(info, inspectBtn);
      wrapper.appendChild(matchCard);
    }

    // 3. Ações finais (WhatsApp já preenchido + Voltar + Refazer)
    const actions = document.createElement('div');
    actions.className = 'concierge-result__actions';

    const waBtn = document.createElement('a');
    waBtn.className = 'btn btn--whatsapp';
    waBtn.href = this.#whatsAppService.buildConciergeUrl(profileLabels, bestMatch);
    waBtn.target = '_blank';
    waBtn.rel = 'noopener noreferrer';
    waBtn.append(buildWhatsAppIcon(), document.createTextNode('Enviar meu Perfil no WhatsApp'));

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'btn btn--secondary btn--sm';
    prevBtn.setAttribute('data-concierge-prev', 'true');
    prevBtn.textContent = 'Alterar resposta';

    const restartBtn = document.createElement('button');
    restartBtn.type = 'button';
    restartBtn.className = 'btn btn--ghost btn--sm';
    restartBtn.setAttribute('data-concierge-restart', 'true');
    restartBtn.append(buildRefreshIcon(), document.createTextNode('Refazer Concierge'));

    actions.append(waBtn, prevBtn, restartBtn);
    wrapper.appendChild(actions);

    this.#stageEl.replaceChildren(wrapper);
  }
}