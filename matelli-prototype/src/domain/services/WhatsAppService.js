/**
 * Serviço de Domínio: WhatsAppService
 * Camada: Domain (pura — zero dependência de DOM, window ou bibliotecas externas).
 * Responsabilidade: padronizar, sanitizar e gerar todas as URLs oficiais
 * wa.me com mensagens automáticas contextualizadas por veículo ou jornada.
 */

const WA_BASE_URL = 'https://wa.me/';
const MAX_MESSAGE_LENGTH = 900;

/**
 * Remove caracteres de controle invisíveis, normaliza espaços extras
 * e limita o comprimento para evitar payloads abusivos na URL.
 */
function sanitizeText(value, fallback = '') {
  if (value === null || value === undefined) return fallback;

  const cleaned = String(value)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned || fallback;
}

/**
 * Valida e extrai apenas dígitos do número internacional (DDI + DDD + número).
 */
function normalizePhoneNumber(rawPhone) {
  const digits = String(rawPhone ?? '').replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) {
    throw new Error(`Número de WhatsApp inválido: "${rawPhone}". Use DDI + DDD + número.`);
  }
  return digits;
}

export class WhatsAppService {
  #phoneNumber;
  #brandName;
  #seasonalMessage;

  constructor({ phoneNumber, brandName = 'Matelli Motors', seasonalMessage = '' } = {}) {
    this.#phoneNumber = normalizePhoneNumber(phoneNumber);
    this.#brandName = sanitizeText(brandName, 'Matelli Motors');
    this.#seasonalMessage = sanitizeText(
      seasonalMessage,
      `Olá, equipe ${this.#brandName}! Vi a Condição Especial de Natal / Fim de Ano no site e gostaria de mais informações.`
    );

    Object.freeze(this);
  }

  get phoneNumber() {
    return this.#phoneNumber;
  }

  /**
   * Método base que gera a URL oficial HTTPS com a mensagem codificada.
   */
  buildUrl(rawMessage) {
    const safeMessage = sanitizeText(rawMessage).slice(0, MAX_MESSAGE_LENGTH);
    if (!safeMessage) {
      return `${WA_BASE_URL}${this.#phoneNumber}`;
    }
    return `${WA_BASE_URL}${this.#phoneNumber}?text=${encodeURIComponent(safeMessage)}`;
  }

  /**
   * Contato geral (botão flutuante do WhatsApp e rodapé).
   */
  buildGeneralUrl(customMessage = '') {
    const message =
      sanitizeText(customMessage) ||
      `Olá, equipe ${this.#brandName}! Vim pelo site e gostaria de conversar sobre o estoque de seminovos.`;
    return this.buildUrl(message);
  }

  /**
   * Mensagem exclusiva para o botão "Tenho Interesse" de cada card de veículo.
   */
  buildVehicleUrl(vehicle) {
    if (!vehicle) return this.buildGeneralUrl();

    const title = sanitizeText(vehicle.title, 'Veículo do estoque');
    const year = sanitizeText(vehicle.year);
    const km = sanitizeText(vehicle.formattedKm);
    const price = sanitizeText(vehicle.formattedPrice, 'Sob Consulta');

    if (vehicle.status === 'vendido') {
      return this.buildUrl(
        `Olá, equipe ${this.#brandName}! Vi o ${title} (${year}) no portfólio do site e gostaria de consultar se há previsão ou garimpo de um exemplar semelhante.`
      );
    }

    const details = [year, km, price].filter(Boolean).join(' • ');
    return this.buildUrl(
      `Olá, equipe ${this.#brandName}! Tenho interesse no ${title} (${details}) anunciado no site. Pode me enviar mais detalhes e disponibilidade?`
    );
  }

  /**
   * Mensagem para agendamento de visita ou vídeo-chamada dentro do Raio-X do carro.
   */
  buildRaioXUrl(vehicle) {
    if (!vehicle) return this.buildVisitUrl();

    const title = sanitizeText(vehicle.title, 'Veículo selecionado');
    const year = sanitizeText(vehicle.year);
    const km = sanitizeText(vehicle.formattedKm);

    return this.buildUrl(
      `Olá, equipe ${this.#brandName}! Analisei o Raio-X do ${title} (${year} • ${km}) no site e gostaria de agendar uma visita ou vídeo-chamada para ver o veículo de perto.`
    );
  }

  /**
   * Mensagem estruturada gerada ao finalizar as 5 etapas do Concierge Volvo.
   */
  buildConciergeUrl(profile = {}, recommendedVehicle = null) {
    const usage = sanitizeText(profile.usage, 'Não informado');
    const powertrain = sanitizeText(profile.powertrain, 'Não informado');
    const budget = sanitizeText(profile.budget, 'Não informado');
    const tradeIn = sanitizeText(profile.tradeIn, 'Não informado');
    const location = sanitizeText(profile.location, 'Não informado');

    const parts = [
      `Olá, equipe ${this.#brandName}! Fiz o Concierge no site.`,
      `Meu perfil: ${usage} | Motorização: ${powertrain} | Faixa: ${budget} | Troca: ${tradeIn} | Local: ${location}.`,
    ];

    if (recommendedVehicle && recommendedVehicle.title) {
      parts.push(
        `Modelo sugerido no site: ${sanitizeText(recommendedVehicle.title)} (${sanitizeText(recommendedVehicle.year)}).`
      );
    }

    parts.push('Quero ver as melhores opções disponíveis.');
    return this.buildUrl(parts.join(' '));
  }

  /**
   * Mensagem para o banner sazonal de Natal / Fim de Ano.
   */
  buildSeasonalUrl() {
    return this.buildUrl(this.#seasonalMessage);
  }

  /**
   * Mensagem para a seção "Venha tomar um café conosco".
   */
  buildVisitUrl() {
    return this.buildUrl(
      `Olá, equipe ${this.#brandName}! Gostaria de agendar uma visita à loja em Ribeirão Preto para conhecer o estoque pessoalmente.`
    );
  }

  /**
   * Mensagem para encomenda sob medida (ex.: estado vazio de filtro ou Garimpo VIP).
   */
  buildCustomSearchUrl(categoryLabel = 'um Volvo específico') {
    const label = sanitizeText(categoryLabel, 'um veículo específico');
    return this.buildUrl(
      `Olá, equipe ${this.#brandName}! Estou procurando ${label} e gostaria de acionar o atendimento sob encomenda da loja.`
    );
  }
}