/**
 * Repositório de Infraestrutura: VehicleRepository
 * Camada: Infrastructure (orquestra leitura/escrita no Supabase com fallback resiliente).
 * Responsabilidade: converter registros externos em entidades imutáveis `Vehicle`
 * (com galeria exterior/interior), suportar edição rápida inline, reordenação por
 * drag-and-drop, calcular KPIs do /admin.html e fornecer dados institucionais.
 */

import { Vehicle } from '../../domain/entities/Vehicle.js';

/**
 * Fallback local completo dos 10 veículos do estoque atual, todos com
 * galeria Exterior + Interior mapeada em `assets/img/veiculos/<pasta>/`.
 */
const FALLBACK_VEHICLES = Object.freeze([
  {
    id: 'local-xc60-t8-ultra-2025',
    slug: 'volvo-xc60-t8-ultra-2025',
    title: 'Volvo XC60 T8 Ultra',
    brand: 'Volvo',
    model: 'XC60',
    version: 'T8 Ultra Plug-in',
    year: 2025,
    km: 19000,
    price: 319000,
    status: 'disponivel',
    body_type: 'suv',
    powertrain: 'hibrido-t8',
    is_other_brand: false,
    color: 'Azul Denim',
    interior: 'Interior Claro Escandinavo',
    image_url: 'assets/img/veiculos/xc60-azul/exterior.jpg',
    interior_image_url: 'assets/img/veiculos/xc60-azul/interior.jpeg',
    highlights: ['Híbrido Plug-in T8 • 462 cv', '19.000 km originais', 'Padrão Signature Matelli'],
    display_order: 1,
  },
  {
    id: 'local-xc60-t8-hybrid-2021',
    slug: 'volvo-xc60-t8-hybrid-2021',
    title: 'Volvo XC60 T8 Hybrid',
    brand: 'Volvo',
    model: 'XC60',
    version: 'T8 Plug-in AWD',
    year: 2021,
    km: 68000,
    price: 189000,
    status: 'disponivel',
    body_type: 'suv',
    powertrain: 'hibrido-t8',
    is_other_brand: false,
    color: 'Cinza Osmium',
    interior: 'Couro Claro Blond',
    image_url: 'assets/img/veiculos/xc60-cinza/exterior.jpeg',
    interior_image_url: 'assets/img/veiculos/xc60-cinza/interior.jpeg',
    highlights: ['Híbrido Plug-in T8 • 407 cv', '68.000 km • Interior Claro', 'Padrão Signature Matelli'],
    display_order: 2,
  },
  {
    id: 'local-ex30-ultra-2024',
    slug: 'volvo-ex30-ultra-2024',
    title: 'Volvo EX30 Ultra',
    brand: 'Volvo',
    model: 'EX30',
    version: 'Ultra 100% Elétrico',
    year: 2024,
    km: 7000,
    price: 189000,
    status: 'disponivel',
    body_type: 'suv',
    powertrain: 'eletrico',
    is_other_brand: false,
    color: 'Branco Crystal',
    interior: 'Interior Claro Minimalista Nórdico',
    image_url: 'assets/img/veiculos/ex30-branco/exterior.jpeg',
    interior_image_url: 'assets/img/veiculos/ex30-branco/interior.jpeg',
    highlights: ['100% Elétrico • 272 cv', 'Apenas 7.000 km', 'Padrão Signature Matelli'],
    display_order: 3,
  },
  {
    id: 'local-s60-2020-t8-polestar',
    slug: 'volvo-s60-2020-t8-polestar',
    title: 'Volvo S60 T8 Polestar Engineered',
    brand: 'Volvo',
    model: 'S60',
    version: 'T8 Polestar',
    year: 2020,
    km: 57000,
    price: 210000,
    status: 'disponivel',
    body_type: 'perua-sedan',
    powertrain: 'hibrido-t8',
    is_other_brand: false,
    color: 'Branco Crystal',
    interior: 'Esportivo Preto • Cintos Amarelos Polestar',
    image_url: 'assets/img/veiculos/s60-polestar/exterior.jpg',
    interior_image_url: 'assets/img/veiculos/s60-polestar/interior.jpeg',
    highlights: ['Híbrido Plug-in T8 • 407 cv', 'Suspensão Öhlins + Freios Brembo', 'Padrão Signature Matelli'],
    display_order: 4,
  },
  {
    id: 'local-s60-2020-t5-preta',
    slug: 'volvo-s60-2020-t5-blond',
    title: 'Volvo S60 T5 Inscription',
    brand: 'Volvo',
    model: 'S60',
    version: 'T5 Turbo • Revisões Concessionária',
    year: 2020,
    km: 117000,
    price: 149000,
    status: 'disponivel',
    body_type: 'perua-sedan',
    powertrain: 'combustao',
    is_other_brand: false,
    color: 'Preto Onyx',
    interior: 'Couro Claro Blond',
    image_url: 'assets/img/veiculos/s60-preta/exterior.jpeg',
    interior_image_url: 'assets/img/veiculos/s60-preta/interior.jpeg',
    highlights: ['Todas as revisões em concessionária', 'Interior Claro Blond', 'Padrão Signature Matelli'],
    display_order: 5,
  },
  {
    id: 'local-xc90-2019-t8',
    slug: 'volvo-xc90-2019-t8',
    title: 'Volvo XC90 T8',
    brand: 'Volvo',
    model: 'XC90',
    version: 'T8 Hybrid • 7 Lugares',
    year: 2019,
    km: 130000,
    price: 189000,
    status: 'disponivel',
    body_type: 'suv',
    powertrain: 'hibrido-t8',
    is_other_brand: false,
    color: 'Cinza Osmium',
    interior: '7 Lugares • Couro Preto Charcoal',
    image_url: 'assets/img/veiculos/xc90-cinza/exterior.jpeg',
    interior_image_url: 'assets/img/veiculos/xc90-cinza/interior.jpeg',
    highlights: ['Híbrido Plug-in T8 • 407 cv', '7 Lugares reais', 'Histórico e revisão documentados'],
    display_order: 6,
  },
  {
    id: 'local-xc90-2020-t6',
    slug: 'volvo-xc90-2020-t6',
    title: 'Volvo XC90 T6',
    brand: 'Volvo',
    model: 'XC90',
    version: 'T6 AWD • 7 Lugares',
    year: 2020,
    km: 167000,
    price: 155000,
    status: 'disponivel',
    body_type: 'suv',
    powertrain: 'combustao',
    is_other_brand: false,
    color: 'Preto Onyx',
    interior: '7 Lugares • Couro Preto Charcoal',
    image_url: 'assets/img/veiculos/xc90-preta/exterior.jpeg',
    interior_image_url: 'assets/img/veiculos/xc90-preta/interior.jpeg',
    highlights: ['2.0 Turbo + Supercharger • 320 cv', 'Tração integral AWD', 'Inspeção preventiva completa'],
    display_order: 7,
  },
  {
    id: 'local-v60-2020-t5-67k',
    slug: 'volvo-v60-2020-t5-67k',
    title: 'Volvo V60 T5',
    brand: 'Volvo',
    model: 'V60',
    version: 'T5 Momentum/Inscription',
    year: 2020,
    km: 67000,
    price: 180000,
    status: 'disponivel',
    body_type: 'perua-sedan',
    powertrain: 'combustao',
    is_other_brand: false,
    color: 'Branco',
    interior: 'Couro Âmbar Terracota',
    image_url: 'assets/img/veiculos/v60-branca/exterior.jpg',
    interior_image_url: 'assets/img/veiculos/v60-branca/interior.jpeg',
    highlights: ['Motor 2.0 Turbo • 254 cv', '67.000 km • Interior Âmbar', 'Padrão Signature Matelli'],
    display_order: 8,
  },
  {
    id: 'local-v60-2020-t5-99k',
    slug: 'volvo-v60-2020-t5-99k',
    title: 'Volvo V60 T5',
    brand: 'Volvo',
    model: 'V60',
    version: 'T5 Momentum/Inscription',
    year: 2020,
    km: 99000,
    price: 180000,
    status: 'disponivel',
    body_type: 'perua-sedan',
    powertrain: 'combustao',
    is_other_brand: false,
    color: 'Cinza Osmium',
    interior: 'Couro Charcoal Preto',
    image_url: 'assets/img/veiculos/v60-cinza/exterior.jpg',
    interior_image_url: 'assets/img/veiculos/v60-cinza/interior.jpeg',
    highlights: ['Motor 2.0 Turbo • 254 cv', '99.000 km • Interior Preto', 'Padrão Signature Matelli'],
    display_order: 9,
  },
  {
    id: 'local-mini-jcw-clubman-2020',
    slug: 'mini-cooper-jcw-clubman-2020',
    title: 'Mini Cooper JCW Clubman',
    brand: 'Mini',
    model: 'Clubman',
    version: 'John Cooper Works ALL4',
    year: 2020,
    km: 61000,
    price: 165000,
    status: 'disponivel',
    body_type: 'outras-marcas',
    powertrain: 'combustao',
    is_other_brand: true,
    color: 'Cinza Moonwalk',
    interior: 'Esportivo Preto John Cooper Works',
    image_url: 'assets/img/veiculos/mini-jcw-cinza/exterior.jpeg',
    interior_image_url: 'assets/img/veiculos/mini-jcw-cinza/interior.jpeg',
    highlights: ['2.0 Turbo • 306 cv ALL4', 'Curadoria Outras Marcas', 'Padrão Signature Matelli'],
    display_order: 10,
  },
]);

/**
 * Fichas técnicas oficiais do Comparador (alinhadas ao mercado brasileiro e ao estoque real).
 */
const COMPARATOR_MODELS = Object.freeze({
  xc60: Object.freeze({
    id: 'xc60',
    name: 'Volvo XC60 T8 (Ultra / Hybrid)',
    category: 'SUV Médio Híbrido Plug-in',
    trunk: '468 litros',
    power: '407 cv a 462 cv • 0–100 km/h em 4,8 s (Ultra)',
    efficiency: 'Modo 100% elétrico diário + autonomia rodoviária a combustão',
    familyProfile: 'Casais e famílias que buscam equilíbrio entre cidade e estrada',
    technicalNote:
      'Verifique sempre a saúde da bateria de alta tensão, o histórico de trocas de fluidos e a integridade da suspensão.',
  }),
  xc90: Object.freeze({
    id: 'xc90',
    name: 'Volvo XC90 (T8 / T6)',
    category: 'SUV Grande • 7 Lugares',
    trunk: '680 litros (5 lugares) / 314 litros (7 lugares)',
    power: '407 cv (T8) ou 320 cv (T6) • Tração AWD',
    efficiency: 'Modo híbrido urbano no T8 ou condução linear rodoviária no T6',
    familyProfile: 'Famílias maiores e viagens longas com máximo espaço e segurança',
    technicalNote:
      'No T6 observe manutenção do supercharger e arrefecimento; no T8 confira o conjunto híbrido ERAD e revisão de fluidos.',
  }),
  ex30: Object.freeze({
    id: 'ex30',
    name: 'Volvo EX30 Ultra',
    category: 'SUV Compacto 100% Elétrico',
    trunk: '318 litros + porta-objetos dianteiro',
    power: '272 cv • 0–100 km/h em 5,3 s',
    efficiency: 'Zero emissões • Até 338 km (PBEV/Inmetro) com recarga rápida DC',
    familyProfile: 'Uso urbano ágil, baixo custo por km e tecnologia minimalista',
    technicalNote:
      'Avalie sempre o histórico de recarga, atualizações de software OTA e estado original de pneus específicos para elétricos.',
  }),
  s60: Object.freeze({
    id: 's60',
    name: 'Volvo S60 (T8 Polestar / T5)',
    category: 'Sedan Esportivo / Executivo',
    trunk: '390 litros (T8) / 442 litros (T5)',
    power: '407 cv (Polestar) ou 254 cv (T5)',
    efficiency: 'Performance híbrida no Polestar ou mecânica turbo previsível no T5',
    familyProfile: 'Quem busca dinâmica de sedan escandinavo com segurança referência',
    technicalNote:
      'No Polestar confira amortecedores Öhlins e freios Brembo; no T5 priorize histórico completo de revisões e fluido de câmbio.',
  }),
  v60: Object.freeze({
    id: 'v60',
    name: 'Volvo V60 T5',
    category: 'Station Wagon Turbo',
    trunk: '529 litros',
    power: '254 cv • 0–100 km/h em 6,7 s',
    efficiency: 'Mecânica 2.0 Turbo consagrada com excelente consumo rodoviário',
    familyProfile: 'Quem prefere estabilidade de sedan com porta-malas generoso de perua',
    technicalNote:
      'Motor T5 a combustão tem manutenção previsível; priorize exemplares com histórico completo de óleo, velas e fluido de câmbio.',
  }),
});

/**
 * Guia do Comprador & Perguntas Frequentes (SEO + AEO).
 */
const BUYER_FAQS = Object.freeze([
  Object.freeze({
    question: 'A Matelli Motors entrega veículos para qualquer lugar do Brasil?',
    answer:
      'Sim. Atendemos compradores em todos os estados brasileiros a partir da nossa loja física em Ribeirão Preto/SP. O transporte é feito com seguro total em caminhão plataforma/cegonha fechada, acompanhado de inspeção ao vivo por vídeo-chamada antes do embarque e transferência descomplicada.',
  }),
  Object.freeze({
    question: 'Qual a diferença prática entre Volvo T5, T6, D5 e T8 no Brasil?',
    answer:
      'O T5 é o motor 2.0 turbo a gasolina (254 cv), valorizado pela simplicidade mecânica. O T6 soma turbo e supercharger (320 cv com tração AWD). O D5 é o 2.0 turbodiesel focado em autonomia rodoviária. Já o T8 é o Híbrido Plug-in de alta performance (407 cv a 462 cv), combinando motor a combustão na dianteira e elétrico no eixo traseiro. Observação técnica importante: a motorização B5 Mild-Hybrid não foi comercializada oficialmente pela Volvo no Brasil.',
  }),
  Object.freeze({
    question: 'O que está incluído no Padrão Signature Matelli?',
    answer:
      'Nossa preparação vai muito além de uma lavagem comum: aplicamos ceramic coating na pintura, PPF protetivo em quinas de portas, conchas de maçaneta e soleiras, pintura técnica das pinças de freio, verificação minuciosa de chassi e suspensão no elevador, além de parafusos pintados e envernizados para acabamento de coleção.',
  }),
  Object.freeze({
    question: 'Manutenção de Volvo seminovo é cara ou é mito?',
    answer:
      'É mito quando o carro tem procedência real e revisão preventiva em dia. O que encarece qualquer carro premium é comprar um exemplar negligenciado pelo preço mais baixo do anúncio. Com manutenção preventiva correta (óleo dentro da especificação, fluidos e filtros em dia), os motores Drive-E da Volvo são extremamente confiáveis.',
  }),
  Object.freeze({
    question: 'Vocês aceitam carro na troca ou fazem garimpo sob encomenda?',
    answer:
      'Sim. Avaliamos veículos Volvo e de outras marcas selecionadas na troca com critério transparente, e também realizamos busca sob encomenda caso você procure uma combinação específica de modelo, cor externa e interior.',
  }),
]);

/**
 * Feedbacks reais do Instagram @matellimotors.
 */
const REAL_TESTIMONIALS = Object.freeze([
  Object.freeze({
    handle: '@andrethiagodealmeida',
    origin: 'Rio de Janeiro / RJ',
    text: 'Acompanho seu trabalho e posso dizer que é loja para donos exigentes e aqui no RJ não vejo 1 loja que faça igual ou parecido. Que Deus abençoe seu trabalho e faça o fruto do que você planta crescer mais e mais.',
  }),
  Object.freeze({
    handle: '@caruso.lleo',
    origin: 'Seguidor @matellimotors',
    text: 'Show, parabéns pela excelência que busca — realizar um sonho de tal nível e compatibilidade que de fato deve ser feita em carros desta prateleira, não ficar barganhando preços.',
  }),
  Object.freeze({
    handle: '@viniciusandr',
    origin: 'Seguidor @matellimotors',
    text: 'Convenceu, já estou seguindo. Assim que puder procuro para comprar o meu.',
  }),
  Object.freeze({
    handle: '@estevamsantosi',
    origin: 'Interessado em Volvo XC90',
    text: 'Quero ver todo esse cuidado quando for buscar minha Volvo XC90.',
  }),
]);

/**
 * 4 Pilares de Diferenciais da Loja (incluindo Padrão Signature Matelli).
 */
const STORE_PILLARS = Object.freeze([
  Object.freeze({
    id: 'signature',
    title: 'Padrão Signature Matelli',
    description:
      'Ceramic coating, PPF em quinas, conchas e soleiras, pinças de freio pintadas, verificação de chassi e suspensão, além de parafusos pintados e envernizados.',
  }),
  Object.freeze({
    id: 'shipping',
    title: 'Transporte 100% Segurado',
    description:
      'Envio em caminhão plataforma exclusivo com seguro total direto para a porta da sua casa em qualquer estado do Brasil.',
  }),
  Object.freeze({
    id: 'inspection',
    title: 'Inspeção Ao Vivo',
    description:
      'Veja o veículo no elevador por vídeo-chamada, confira suspensão, histórico preventivo e detalhes reais sem filtro com nossa equipe.',
  }),
  Object.freeze({
    id: 'docs',
    title: 'Documentação Descomplicada',
    description:
      'Laudo cautelar transparente e suporte completo na transferência interestadual para uma compra segura do início ao fim.',
  }),
]);

export class VehicleRepository {
  #client;
  #tableName;
  #cache;
  #source;

  constructor({ supabaseClient, tableName = 'vehicles' } = {}) {
    this.#client = supabaseClient || null;
    this.#tableName = tableName;
    this.#cache = [];
    this.#source = 'fallback';
  }

  get dataSource() {
    return this.#source;
  }

  get cachedVehicles() {
    return this.#cache;
  }

  /**
   * Carrega todos os veículos do Supabase ordenados por `display_order`.
   * Se o Supabase não estiver configurado ou falhar, carrega o fallback local.
   */
  async list({ forceRefresh = false } = {}) {
    if (!forceRefresh && this.#cache.length > 0) {
      return this.#cache;
    }

    if (this.#client && this.#client.isConfigured()) {
      try {
        const rows = await this.#client.select(
          this.#tableName,
          'select=*&order=display_order.asc,created_at.desc'
        );

        if (Array.isArray(rows) && rows.length > 0) {
          this.#cache = Object.freeze(
            rows
              .map((row) => Vehicle.fromRecord(row))
              .sort((a, b) => a.displayOrder - b.displayOrder)
          );
          this.#source = 'supabase';
          return this.#cache;
        }
      } catch (error) {
        console.warn(
          '[VehicleRepository] Falha ao ler Supabase; ativando fallback local:',
          error?.message
        );
      }
    }

    this.#cache = Object.freeze(
      FALLBACK_VEHICLES.map((item) => Vehicle.fromRecord(item)).sort(
        (a, b) => a.displayOrder - b.displayOrder
      )
    );
    this.#source = 'fallback';
    return this.#cache;
  }

  getById(id) {
    return this.#cache.find((vehicle) => vehicle.id === id || vehicle.slug === id) || null;
  }

  /**
   * Cria um novo veículo no Supabase (ou em memória no modo demonstração).
   */
  async create(rawData, { demo = false } = {}) {
    const entity = Vehicle.fromRecord({
      ...rawData,
      id: demo ? `demo-${Date.now()}` : rawData.id,
      slug: rawData.slug || Vehicle.createSlug(rawData.title, rawData.year, rawData.km),
    });

    if (demo || !this.#client || !this.#client.isConfigured()) {
      if (!demo) {
        throw new Error('Configure o Supabase em src/config/site.config.js para cadastrar veículos.');
      }
      this.#cache = Object.freeze(
        [...this.#cache, entity].sort((a, b) => a.displayOrder - b.displayOrder)
      );
      return entity;
    }

    const inserted = await this.#client.insert(this.#tableName, entity.toPersistencePayload());
    const createdVehicle = Vehicle.fromRecord(inserted);
    await this.list({ forceRefresh: true });
    return createdVehicle;
  }

  /**
   * Atualiza preço, km, ano, título, status, fotos ou ordem no Supabase (ou em memória no modo demo).
   */
  async update(id, rawData, { demo = false } = {}) {
    const existing = this.getById(id);
    if (!existing) {
      throw new Error('Veículo não encontrado no catálogo.');
    }

    const merged = Vehicle.fromRecord({
      ...existing.toPersistencePayload(),
      ...rawData,
      id: existing.id,
      slug: rawData.slug || existing.slug || Vehicle.createSlug(rawData.title, rawData.year, rawData.km),
    });

    if (demo || !this.#client || !this.#client.isConfigured()) {
      if (!demo) {
        throw new Error('Configure o Supabase em src/config/site.config.js para salvar alterações.');
      }
      this.#cache = Object.freeze(
        this.#cache
          .map((item) => (item.id === existing.id ? merged : item))
          .sort((a, b) => a.displayOrder - b.displayOrder)
      );
      return merged;
    }

    const updated = await this.#client.update(this.#tableName, id, merged.toPersistencePayload());
    const updatedVehicle = Vehicle.fromRecord(updated);
    await this.list({ forceRefresh: true });
    return updatedVehicle;
  }

  /**
   * Reordena os veículos do showroom conforme a lista de IDs após arrastar e soltar.
   * Persiste apenas os itens cuja posição realmente mudou (economia de requisições).
   */
  async reorder(orderedIds, { demo = false } = {}) {
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return this.#cache;
    }

    const byId = new Map(this.#cache.map((vehicle) => [vehicle.id, vehicle]));
    const nextList = [];
    const changedItems = [];

    orderedIds.forEach((id) => {
      const current = byId.get(id);
      if (!current) return;

      const nextOrder = nextList.length + 1;
      const updated =
        current.displayOrder === nextOrder
          ? current
          : Vehicle.fromRecord({
              ...current.toPersistencePayload(),
              id: current.id,
              display_order: nextOrder,
            });

      if (current.displayOrder !== nextOrder) {
        changedItems.push(updated);
      }

      nextList.push(updated);
      byId.delete(id);
    });

    // Preserva qualquer unidade fora da lista filtrada no fim da fila
    byId.forEach((remaining) => {
      const nextOrder = nextList.length + 1;
      const updated =
        remaining.displayOrder === nextOrder
          ? remaining
          : Vehicle.fromRecord({
              ...remaining.toPersistencePayload(),
              id: remaining.id,
              display_order: nextOrder,
            });
      if (remaining.displayOrder !== nextOrder) {
        changedItems.push(updated);
      }
      nextList.push(updated);
    });

    if (changedItems.length === 0) {
      return this.#cache;
    }

    // Atualização otimista imediata na memória para manter a UI instantânea
    const previousCache = this.#cache;
    this.#cache = Object.freeze(nextList);

    if (demo || !this.#client || !this.#client.isConfigured()) {
      return this.#cache;
    }

    try {
      await Promise.all(
        changedItems.map((vehicle) =>
          this.#client.update(this.#tableName, vehicle.id, {
            display_order: vehicle.displayOrder,
          })
        )
      );
      return this.#cache;
    } catch (error) {
      // Rollback seguro caso a gravação no banco falhe
      this.#cache = previousCache;
      throw error;
    }
  }

  /**
   * Remove um veículo do Supabase (ou da memória no modo demonstração).
   */
  async remove(id, { demo = false } = {}) {
    if (demo || !this.#client || !this.#client.isConfigured()) {
      if (!demo) {
        throw new Error('Configure o Supabase em src/config/site.config.js para remover veículos.');
      }
      this.#cache = Object.freeze(this.#cache.filter((item) => item.id !== id));
      return true;
    }

    await this.#client.remove(this.#tableName, id);
    await this.list({ forceRefresh: true });
    return true;
  }

  /**
   * Envia foto (exterior ou interior) para o Supabase Storage e retorna a URL pública.
   */
  async uploadPhoto(file, slug, variant = 'exterior') {
    if (!this.#client || !this.#client.isConfigured()) {
      throw new Error('Configure o Supabase para fazer upload de fotos.');
    }
    const safeVariant = variant === 'interior' ? 'interior' : 'exterior';
    return this.#client.uploadVehiclePhoto(file, `${slug}-${safeVariant}`);
  }

  /**
   * Calcula KPIs e distribuição para os cards e gráfico donut do painel /admin.html.
   */
  computeInventoryStats(vehicles = this.#cache) {
    const list = Array.isArray(vehicles) ? vehicles : [];

    const total = list.length;
    const available = list.filter((v) => v.status === 'disponivel').length;
    const reserved = list.filter((v) => v.status === 'reservado').length;
    const sold = list.filter((v) => v.status === 'vendido').length;
    const missingPhotos = list.filter((v) => !v.hasPhoto);
    const missingInteriorCount = list.filter((v) => v.hasPhoto && !v.hasInteriorPhoto).length;

    const totalAvailableValue = list
      .filter((v) => v.status !== 'vendido')
      .reduce((acc, v) => acc + v.price, 0);

    const distribution = Object.freeze([
      Object.freeze({
        key: 'hibrido-t8',
        label: 'Híbrido T8',
        count: list.filter((v) => v.powertrain === 'hibrido-t8').length,
        color: '#1C6BBA',
      }),
      Object.freeze({
        key: 'combustao',
        label: 'Combustão',
        count: list.filter((v) => v.powertrain === 'combustao' && !v.isOtherBrand).length,
        color: '#C8A96A',
      }),
      Object.freeze({
        key: 'eletrico',
        label: '100% Elétrico',
        count: list.filter((v) => v.powertrain === 'eletrico').length,
        color: '#16A34A',
      }),
      Object.freeze({
        key: 'outras-marcas',
        label: 'Outras Marcas',
        count: list.filter((v) => v.isOtherBrand).length,
        color: '#64748B',
      }),
    ]);

    return Object.freeze({
      total,
      available,
      reserved,
      sold,
      missingPhotoCount: missingPhotos.length,
      missingInteriorCount,
      missingPhotoTitles: Object.freeze(missingPhotos.map((v) => `${v.title} (${v.year})`)),
      totalAvailableValue,
      distribution,
    });
  }

  // --- Dados estáticos institucionais (imutáveis) ---
  getComparatorModels() {
    return COMPARATOR_MODELS;
  }

  getFaqs() {
    return BUYER_FAQS;
  }

  getTestimonials() {
    return REAL_TESTIMONIALS;
  }

  getStorePillars() {
    return STORE_PILLARS;
  }
}