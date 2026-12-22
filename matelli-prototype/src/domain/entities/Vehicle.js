/**
 * Entidade de Domínio: Vehicle
 * Camada: Domain (pura — zero dependência de DOM, window ou banco de dados).
 * Responsabilidade: encapsular estado imutável, galeria Exterior/Interior,
 * regras de filtro, busca, formatação e sanitização de cada unidade do estoque.
 */

const ALLOWED_STATUS = Object.freeze(['disponivel', 'reservado', 'vendido']);
const ALLOWED_BODY_TYPES = Object.freeze(['suv', 'perua-sedan', 'outras-marcas']);
const ALLOWED_POWERTRAINS = Object.freeze(['hibrido-t8', 'eletrico', 'combustao']);

const STATUS_LABELS = Object.freeze({
  disponivel: 'Disponível',
  reservado: 'Reservado',
  vendido: 'Vendido',
});

const POWERTRAIN_LABELS = Object.freeze({
  'hibrido-t8': 'Híbrido Plug-in T8',
  eletrico: '100% Elétrico',
  combustao: 'Combustão Turbo',
});

const BODY_TYPE_LABELS = Object.freeze({
  suv: 'SUV',
  'perua-sedan': 'Perua / Sedan',
  'outras-marcas': 'Outras Marcas',
});

const CURRENCY_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});

const KM_FORMATTER = new Intl.NumberFormat('pt-BR');

/**
 * Sanitiza URLs de imagem contra injeção de protocolos maliciosos (OWASP XSS).
 * Aceita apenas URLs HTTPS/HTTP válidas ou caminhos relativos locais em assets/img/.
 */
function sanitizeImageUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (/^https?:\/\/[^\s"'<>]+$/i.test(trimmed)) {
    return trimmed;
  }

  if (/^assets\/img\/[a-zA-Z0-9._/-]+$/i.test(trimmed) && !trimmed.includes('..')) {
    return trimmed;
  }

  return null;
}

/**
 * Normaliza strings para comparação sem acentos e sem diferença de maiúsculas.
 */
function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Gera os 4 pontos padrão do Raio-X transparente caso a unidade ainda não
 * tenha pontos personalizados cadastrados no Supabase.
 */
function buildDefaultRaioXPoints({ title, powertrainLabel, color, interior, kmFormatted, year }) {
  return Object.freeze([
    Object.freeze({
      id: 1,
      x: 72,
      y: 54,
      tag: 'MECÂNICA & PREVENTIVA',
      title: 'Conjunto Mecânico & Revisão',
      summary: `${title} (${year}) com ${kmFormatted}, conjunto ${powertrainLabel} revisado e histórico preventivo documentado.`,
    }),
    Object.freeze({
      id: 2,
      x: 46,
      y: 26,
      tag: 'PROCEDÊNCIA',
      title: 'Histórico & Laudo Cautelar',
      summary:
        'Laudo cautelar 100% aprovado, verificação estrutural completa e transparência total de procedência antes da entrega.',
    }),
    Object.freeze({
      id: 3,
      x: 50,
      y: 44,
      tag: 'CABINE & CONFORTO',
      title: 'Interior & Acabamento',
      summary: `Cor externa ${color} combinada com ${interior}. Higienização técnica completa e hidratação de acabamento.`,
    }),
    Object.freeze({
      id: 4,
      x: 58,
      y: 72,
      tag: 'SIGNATURE MATELLI',
      title: 'Padrão Signature Matelli',
      summary:
        'Ceramic coating, PPF em quinas, conchas e soleiras, pinças pintadas, chassi e suspensão revisados com parafusos pintados e envernizados.',
    }),
  ]);
}

export class Vehicle {
  #id;
  #slug;
  #title;
  #brand;
  #model;
  #version;
  #year;
  #km;
  #price;
  #status;
  #bodyType;
  #powertrain;
  #isOtherBrand;
  #color;
  #interior;
  #imageUrl;
  #interiorImageUrl;
  #highlights;
  #raioxPoints;
  #displayOrder;
  #updatedAt;

  constructor(props) {
    if (!props || typeof props !== 'object') {
      throw new Error('Vehicle requer um objeto de propriedades válido.');
    }

    const title = String(props.title ?? '').trim();
    if (!title) {
      throw new Error('Vehicle requer um título obrigatório.');
    }

    const year = Number.parseInt(props.year, 10);
    if (!Number.isInteger(year) || year < 2000 || year > 2035) {
      throw new Error(`Ano inválido para o veículo "${title}".`);
    }

    const km = Math.max(0, Number.parseInt(props.km ?? 0, 10) || 0);
    const price = Math.max(0, Number(props.price ?? 0) || 0);

    const status = ALLOWED_STATUS.includes(props.status) ? props.status : 'disponivel';
    const bodyType = ALLOWED_BODY_TYPES.includes(props.bodyType) ? props.bodyType : 'suv';
    const powertrain = ALLOWED_POWERTRAINS.includes(props.powertrain) ? props.powertrain : 'combustao';
    const isOtherBrand = Boolean(props.isOtherBrand) || bodyType === 'outras-marcas';

    const brand = String(props.brand ?? (isOtherBrand ? 'Outra Marca' : 'Volvo')).trim();
    const model = String(props.model ?? title).trim();
    const version = String(props.version ?? '').trim();
    const color = String(props.color ?? 'Sob consulta').trim() || 'Sob consulta';
    const interior = String(props.interior ?? 'Acabamento premium').trim() || 'Acabamento premium';

    const highlights = Array.isArray(props.highlights)
      ? Object.freeze(
          props.highlights
            .map((item) => String(item ?? '').trim())
            .filter(Boolean)
            .slice(0, 6)
        )
      : Object.freeze([]);

    const kmFormatted = `${KM_FORMATTER.format(km)} km`;
    const powertrainLabel = POWERTRAIN_LABELS[powertrain];

    const customPoints =
      Array.isArray(props.raioxPoints) && props.raioxPoints.length > 0
        ? Object.freeze(
            props.raioxPoints.map((pt, index) =>
              Object.freeze({
                id: Number(pt.id) || index + 1,
                x: Math.min(92, Math.max(8, Number(pt.x) || 50)),
                y: Math.min(88, Math.max(12, Number(pt.y) || 50)),
                tag: String(pt.tag ?? 'INSPEÇÃO').trim(),
                title: String(pt.title ?? `Ponto ${index + 1}`).trim(),
                summary: String(pt.summary ?? '').trim(),
              })
            )
          )
        : buildDefaultRaioXPoints({
            title,
            powertrainLabel,
            color,
            interior,
            kmFormatted,
            year,
          });

    this.#id = String(props.id ?? props.slug ?? crypto.randomUUID());
    this.#slug = String(props.slug ?? Vehicle.createSlug(title, year, km));
    this.#title = title;
    this.#brand = brand;
    this.#model = model;
    this.#version = version;
    this.#year = year;
    this.#km = km;
    this.#price = price;
    this.#status = status;
    this.#bodyType = bodyType;
    this.#powertrain = powertrain;
    this.#isOtherBrand = isOtherBrand;
    this.#color = color;
    this.#interior = interior;
    this.#imageUrl = sanitizeImageUrl(props.imageUrl);
    this.#interiorImageUrl = sanitizeImageUrl(props.interiorImageUrl);
    this.#highlights = highlights;
    this.#raioxPoints = customPoints;
    this.#displayOrder = Number.parseInt(props.displayOrder ?? 99, 10) || 99;
    this.#updatedAt = props.updatedAt ? String(props.updatedAt) : null;

    Object.freeze(this);
  }

  /**
   * Factory Method: converte um registro do Supabase (snake_case) ou local (camelCase)
   * em uma instância imutável de Vehicle.
   */
  static fromRecord(record) {
    if (record instanceof Vehicle) return record;

    return new Vehicle({
      id: record.id,
      slug: record.slug,
      title: record.title,
      brand: record.brand,
      model: record.model,
      version: record.version,
      year: record.year,
      km: record.km,
      price: record.price,
      status: record.status,
      bodyType: record.body_type ?? record.bodyType,
      powertrain: record.powertrain,
      isOtherBrand: record.is_other_brand ?? record.isOtherBrand,
      color: record.color,
      interior: record.interior,
      imageUrl: record.image_url ?? record.imageUrl,
      interiorImageUrl: record.interior_image_url ?? record.interiorImageUrl,
      highlights: record.highlights,
      raioxPoints: record.raiox_points ?? record.raioxPoints,
      displayOrder: record.display_order ?? record.displayOrder,
      updatedAt: record.updated_at ?? record.updatedAt,
    });
  }

  static createSlug(title, year, km = 0) {
    const base = normalizeText(`${title}-${year}-${km}`)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return base || `veiculo-${Date.now()}`;
  }

  // --- Getters de Dados Puros ---
  get id() { return this.#id; }
  get slug() { return this.#slug; }
  get title() { return this.#title; }
  get brand() { return this.#brand; }
  get model() { return this.#model; }
  get version() { return this.#version; }
  get year() { return this.#year; }
  get km() { return this.#km; }
  get price() { return this.#price; }
  get status() { return this.#status; }
  get bodyType() { return this.#bodyType; }
  get powertrain() { return this.#powertrain; }
  get isOtherBrand() { return this.#isOtherBrand; }
  get color() { return this.#color; }
  get interior() { return this.#interior; }
  get imageUrl() { return this.#imageUrl; }
  get interiorImageUrl() { return this.#interiorImageUrl; }
  get highlights() { return this.#highlights; }
  get raioxPoints() { return this.#raioxPoints; }
  get displayOrder() { return this.#displayOrder; }
  get updatedAt() { return this.#updatedAt; }

  // --- Getters Computados (UI & Dashboard Admin) ---
  get hasPhoto() {
    return Boolean(this.#imageUrl);
  }

  get hasInteriorPhoto() {
    return Boolean(this.#interiorImageUrl);
  }

  get galleryPhotos() {
    const list = [];
    if (this.#imageUrl) {
      list.push(Object.freeze({ key: 'exterior', label: 'Exterior', url: this.#imageUrl }));
    }
    if (this.#interiorImageUrl) {
      list.push(Object.freeze({ key: 'interior', label: 'Interior', url: this.#interiorImageUrl }));
    }
    return Object.freeze(list);
  }

  get isAvailable() {
    return this.#status === 'disponivel';
  }

  get formattedPrice() {
    return this.#price > 0 ? CURRENCY_FORMATTER.format(this.#price) : 'Sob Consulta';
  }

  get formattedKm() {
    return `${KM_FORMATTER.format(this.#km)} km`;
  }

  get shortLabel() {
    return `${this.#model} ${this.#year} • ${Math.round(this.#km / 1000)}k km`;
  }

  get statusLabel() {
    return STATUS_LABELS[this.#status];
  }

  get powertrainLabel() {
    return POWERTRAIN_LABELS[this.#powertrain];
  }

  get bodyTypeLabel() {
    return BODY_TYPE_LABELS[this.#bodyType];
  }

  /**
   * Regra de negócio dos 6 filtros oficiais do Showroom.
   */
  matchesFilter(filterKey) {
    switch (filterKey) {
      case 'all':
        return true;
      case 'suvs':
        return this.#bodyType === 'suv' && !this.#isOtherBrand;
      case 'perua-sedan':
        return this.#bodyType === 'perua-sedan' && !this.#isOtherBrand;
      case 'hibrido-t8':
        return this.#powertrain === 'hibrido-t8';
      case 'eletrico':
        return this.#powertrain === 'eletrico';
      case 'outras-marcas':
        return this.#isOtherBrand || this.#bodyType === 'outras-marcas';
      default:
        return true;
    }
  }

  /**
   * Regra de busca textual usada na barra de pesquisa rápida do /admin.html.
   */
  matchesSearch(query) {
    const term = normalizeText(query);
    if (!term) return true;

    const haystack = normalizeText(
      `${this.#title} ${this.#brand} ${this.#model} ${this.#version} ${this.#year} ${this.#color} ${this.#interior} ${this.powertrainLabel} ${this.statusLabel}`
    );
    return haystack.includes(term);
  }

  /**
   * Serializa a entidade para o formato exato esperado pela tabela `vehicles` no Supabase.
   */
  toPersistencePayload() {
    return {
      slug: this.#slug,
      title: this.#title,
      brand: this.#brand,
      model: this.#model,
      version: this.#version,
      year: this.#year,
      km: this.#km,
      price: this.#price,
      status: this.#status,
      body_type: this.#bodyType,
      powertrain: this.#powertrain,
      is_other_brand: this.#isOtherBrand,
      color: this.#color,
      interior: this.#interior,
      image_url: this.#imageUrl,
      interior_image_url: this.#interiorImageUrl,
      highlights: [...this.#highlights],
      display_order: this.#displayOrder,
    };
  }
}