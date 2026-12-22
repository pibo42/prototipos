/**
 * Composition Root do Site Público: main.js
 * Camada: Bootstrap (conecta Config, Domain, Infrastructure e Presentation).
 * Responsabilidade: instanciar dependências com injeção limpa, hidratar seções
 * institucionais sem `innerHTML` e sincronizar o estoque em todos os controladores.
 */

import { SiteConfig } from './config/site.config.js';
import { WhatsAppService } from './domain/services/WhatsAppService.js';
import { SupabaseClient } from './infrastructure/clients/SupabaseClient.js';
import { VehicleRepository } from './infrastructure/repositories/VehicleRepository.js';
import { ThemeController } from './presentation/controllers/ThemeController.js';
import { HeroScrollController } from './presentation/controllers/HeroScrollController.js';
import { ShowroomController } from './presentation/controllers/ShowroomController.js';
import { RaioXController } from './presentation/controllers/RaioXController.js';
import { ComparatorController } from './presentation/controllers/ComparatorController.js';
import { ConciergeController } from './presentation/controllers/ConciergeController.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Helper seguro para construção de ícones SVG sem innerHTML (OWASP XSS).
 */
function createSvgIcon(viewBox, className, shapes = []) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);

  shapes.forEach(({ tag, attrs }) => {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([key, value]) => {
      node.setAttribute(key, String(value));
    });
    svg.appendChild(node);
  });

  return svg;
}

/**
 * Ícones dos 4 Pilares de Diferenciais da loja.
 */
function buildPillarIcon(pillarId) {
  switch (pillarId) {
    case 'signature':
      return createSvgIcon('0 0 24 24', '', [
        {
          tag: 'path',
          attrs: {
            d: 'M12 3l7 3v5.5c0 4.6-2.9 8.2-7 9.5-4.1-1.3-7-4.9-7-9.5V6l7-3Z',
            stroke: 'currentColor',
            'stroke-width': '1.8',
            'stroke-linejoin': 'round',
          },
        },
        {
          tag: 'path',
          attrs: {
            d: 'M9 12l2 2 4-4',
            stroke: 'currentColor',
            'stroke-width': '1.8',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          },
        },
      ]);
    case 'shipping':
      return createSvgIcon('0 0 24 24', '', [
        {
          tag: 'path',
          attrs: {
            d: 'M3 7h11v9H3V7Zm11 3h4l3 3v3h-7v-6Z',
            stroke: 'currentColor',
            'stroke-width': '1.8',
            'stroke-linejoin': 'round',
          },
        },
        {
          tag: 'circle',
          attrs: { cx: '7.5', cy: '17.5', r: '1.8', stroke: 'currentColor', 'stroke-width': '1.8' },
        },
        {
          tag: 'circle',
          attrs: { cx: '17.5', cy: '17.5', r: '1.8', stroke: 'currentColor', 'stroke-width': '1.8' },
        },
      ]);
    case 'inspection':
      return createSvgIcon('0 0 24 24', '', [
        {
          tag: 'rect',
          attrs: {
            x: '3',
            y: '6',
            width: '13',
            height: '12',
            rx: '2',
            stroke: 'currentColor',
            'stroke-width': '1.8',
          },
        },
        {
          tag: 'path',
          attrs: {
            d: 'M16 10l5-2.5v9L16 14v-4Z',
            stroke: 'currentColor',
            'stroke-width': '1.8',
            'stroke-linejoin': 'round',
          },
        },
      ]);
    default:
      return createSvgIcon('0 0 24 24', '', [
        {
          tag: 'path',
          attrs: {
            d: 'M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z',
            stroke: 'currentColor',
            'stroke-width': '1.8',
            'stroke-linejoin': 'round',
          },
        },
        {
          tag: 'path',
          attrs: {
            d: 'M14 3v5h5M9.5 14l1.8 1.8 3.7-3.8',
            stroke: 'currentColor',
            'stroke-width': '1.8',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          },
        },
      ]);
  }
}

function buildChevronDownIcon() {
  return createSvgIcon('0 0 24 24', 'faq-item__chevron', [
    {
      tag: 'path',
      attrs: {
        d: 'M6 9l6 6 6-6',
        stroke: 'currentColor',
        'stroke-width': '2',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      },
    },
  ]);
}

/**
 * Renderiza os 4 Pilares (com destaque visual no Padrão Signature Matelli).
 */
function renderPillars(pillars) {
  const container = document.getElementById('pillars-grid');
  if (!container || !Array.isArray(pillars)) return;

  const fragment = document.createDocumentFragment();

  pillars.forEach((pillar) => {
    const isFeatured = pillar.id === 'signature';

    const card = document.createElement('article');
    card.className = `pillar-card${isFeatured ? ' pillar-card--featured' : ''}`;

    const iconWrap = document.createElement('div');
    iconWrap.className = 'pillar-card__icon';
    iconWrap.appendChild(buildPillarIcon(pillar.id));

    const title = document.createElement('h3');
    title.className = 'pillar-card__title';
    title.textContent = pillar.title;

    const desc = document.createElement('p');
    desc.className = 'pillar-card__desc';
    desc.textContent = pillar.description;

    card.append(iconWrap, title, desc);
    fragment.appendChild(card);
  });

  container.replaceChildren(fragment);
}

/**
 * Renderiza os depoimentos reais da comunidade @matellimotors.
 */
function renderTestimonials(testimonials) {
  const container = document.getElementById('testimonials-grid');
  if (!container || !Array.isArray(testimonials)) return;

  const fragment = document.createDocumentFragment();

  testimonials.forEach((item) => {
    const card = document.createElement('article');
    card.className = 'testimonial-card';

    const quote = document.createElement('blockquote');
    quote.className = 'testimonial-card__quote';
    quote.textContent = `“${item.text}”`;

    const footer = document.createElement('div');
    footer.className = 'testimonial-card__footer';

    const handle = document.createElement('span');
    handle.className = 'testimonial-card__handle';
    handle.textContent = item.handle;

    const origin = document.createElement('span');
    origin.className = 'testimonial-card__origin';
    origin.textContent = item.origin;

    footer.append(handle, origin);
    card.append(quote, footer);
    fragment.appendChild(card);
  });

  container.replaceChildren(fragment);
}

/**
 * Renderiza o Guia do Comprador & Perguntas Frequentes (accordion nativo acessível).
 */
function renderFaqs(faqs) {
  const container = document.getElementById('faq-list');
  if (!container || !Array.isArray(faqs)) return;

  const fragment = document.createDocumentFragment();

  faqs.forEach((faq, index) => {
    const details = document.createElement('details');
    details.className = 'faq-item';
    if (index === 0) details.open = true;

    const summary = document.createElement('summary');
    summary.className = 'faq-item__summary';

    const questionSpan = document.createElement('span');
    questionSpan.textContent = faq.question;

    summary.append(questionSpan, buildChevronDownIcon());

    const body = document.createElement('div');
    body.className = 'faq-item__body';
    body.textContent = faq.answer;

    details.append(summary, body);
    fragment.appendChild(details);
  });

  container.replaceChildren(fragment);
}

/**
 * Padroniza todos os links externos (WhatsApp, Instagram e Google Maps) com segurança OWASP.
 */
function hydrateBrandLinks(config, whatsAppService) {
  const waMap = {
    general: whatsAppService.buildGeneralUrl(),
    visit: whatsAppService.buildVisitUrl(),
    seasonal: whatsAppService.buildSeasonalUrl(),
    custom: whatsAppService.buildCustomSearchUrl('um Volvo sob encomenda'),
  };

  document.querySelectorAll('[data-wa-action]').forEach((anchor) => {
    const action = anchor.getAttribute('data-wa-action') || 'general';
    anchor.setAttribute('href', waMap[action] || waMap.general);
    anchor.setAttribute('target', '_blank');
    anchor.setAttribute('rel', 'noopener noreferrer');
  });

  document.querySelectorAll('[data-brand-instagram]').forEach((anchor) => {
    anchor.setAttribute('href', config.BRAND.INSTAGRAM_URL);
    anchor.setAttribute('target', '_blank');
    anchor.setAttribute('rel', 'noopener noreferrer');
  });

  document.querySelectorAll('[data-brand-maps]').forEach((anchor) => {
    anchor.setAttribute('href', config.BRAND.GOOGLE_MAPS_URL);
    anchor.setAttribute('target', '_blank');
    anchor.setAttribute('rel', 'noopener noreferrer');
  });

  const mapIframe = document.getElementById('visit-map-iframe');
  if (mapIframe && !mapIframe.getAttribute('src')) {
    mapIframe.setAttribute('src', config.BRAND.GOOGLE_MAPS_EMBED);
  }

  const yearEl = document.getElementById('footer-year');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
}

/**
 * Inicialização principal da aplicação pública.
 */
async function bootstrapPublicSite() {
  // 1. Camada de Domínio e Infraestrutura
  const whatsAppService = new WhatsAppService({
    phoneNumber: SiteConfig.BRAND.WHATSAPP_NUMBER,
    brandName: SiteConfig.BRAND.NAME,
    seasonalMessage: SiteConfig.SEASONAL.WHATSAPP_SEASONAL_MSG,
  });

  const supabaseClient = new SupabaseClient({
    url: SiteConfig.SUPABASE.URL,
    anonKey: SiteConfig.SUPABASE.ANON_KEY,
    storageBucket: SiteConfig.SUPABASE.STORAGE_BUCKET,
    sessionKey: SiteConfig.STORAGE_KEYS.ADMIN_SESSION,
  });

  const vehicleRepository = new VehicleRepository({
    supabaseClient,
    tableName: SiteConfig.SUPABASE.TABLE_VEHICLES,
  });

  // 2. Camada de Apresentação — Controladores Globais
  const themeController = new ThemeController({
    config: SiteConfig,
    whatsAppService,
  });
  themeController.init();

  const heroScrollController = new HeroScrollController();
  heroScrollController.init();

  // 3. Controladores Interativos de Estoque
  const raioXController = new RaioXController({ whatsAppService });
  raioXController.init();

  const handleInspectVehicle = (vehicle) => {
    raioXController.inspectVehicle(vehicle, { scrollIntoView: true });
  };

  const showroomController = new ShowroomController({
    config: SiteConfig,
    whatsAppService,
    onInspectVehicle: handleInspectVehicle,
  });
  showroomController.init();
  showroomController.renderLoadingSkeletons(6);

  const comparatorController = new ComparatorController({
    models: vehicleRepository.getComparatorModels(),
    whatsAppService,
  });
  comparatorController.init();

  const conciergeController = new ConciergeController({
    whatsAppService,
    onInspectVehicle: handleInspectVehicle,
  });
  conciergeController.init();

  // 4. Hidratação de Conteúdo Institucional e Links Seguros
  renderPillars(vehicleRepository.getStorePillars());
  renderTestimonials(vehicleRepository.getTestimonials());
  renderFaqs(vehicleRepository.getFaqs());
  hydrateBrandLinks(SiteConfig, whatsAppService);

  // 5. Carga Assíncrona do Estoque (Supabase com fallback automático local)
  const vehicles = await vehicleRepository.list();
  const source = vehicleRepository.dataSource;

  showroomController.setVehicles(vehicles, source);
  raioXController.setVehicles(vehicles);
  comparatorController.setVehicles(vehicles);
  conciergeController.setVehicles(vehicles);
}

bootstrapPublicSite().catch((error) => {
  console.error('[Matelli Motors] Erro na inicialização do site:', error);
});