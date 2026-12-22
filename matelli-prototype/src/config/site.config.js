/**
 * Configuração global da Matelli Motors (Single Source of Truth).
 * Camada: Config (sem dependência de DOM ou bibliotecas externas).
 */

function deepFreeze(obj) {
  Object.freeze(obj);
  Object.getOwnPropertyNames(obj).forEach((prop) => {
    const value = obj[prop];
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      deepFreeze(value);
    }
  });
  return obj;
}

export const SiteConfig = deepFreeze({
  // =========================================================================
  // FEATURE FLAGS — Troque CHRISTMAS_THEME para false em janeiro para desligar
  // =========================================================================
  FEATURES: {
    CHRISTMAS_THEME: true,
    DEFAULT_THEME: 'dark', // 'dark' (Obsidiana) | 'light' (Alabastro & Platina)
  },

  SEASONAL: {
    BANNER_BADGE: 'EDIÇÃO DE FIM DE ANO',
    BANNER_TEXT: 'Condição Especial de Natal e Fim de Ano — Entrega segurada para todo o Brasil.',
    BANNER_CTA: 'Consultar condições',
    WHATSAPP_SEASONAL_MSG:
      'Olá, equipe Matelli Motors! Vi a Condição Especial de Natal / Fim de Ano no site e gostaria de mais informações.',
  },

  // =========================================================================
  // SUPABASE (Somente URL + chave pública anon/publishable — NUNCA service_role)
  // =========================================================================
  SUPABASE: {
    URL: 'https://tjmnllntbeervrnfzten.supabase.co',
    ANON_KEY: 'sb_publishable_NAnxJBgymiMp9GVnbwg_-Q_SwrXdogf',
    TABLE_VEHICLES: 'vehicles',
    STORAGE_BUCKET: 'vehicle-photos',
  },

  // =========================================================================
  // IDENTIDADE E CONTATO OFICIAL (Sem menção pessoal)
  // =========================================================================
  BRAND: {
    NAME: 'Matelli Motors',
    TAGLINE: 'Loja Física 100% Volvo • Ribeirão Preto — Envio para todo o Brasil',
    WHATSAPP_NUMBER: '5516996569900',
    WHATSAPP_DISPLAY: '(16) 99656-9900',
    INSTAGRAM_HANDLE: '@matellimotors',
    INSTAGRAM_URL: 'https://www.instagram.com/matellimotors/',
    ADDRESS_LINE: 'Rua São Sebastião, 1766 — Centro, Ribeirão Preto/SP',
    CEP: '14020-023',
    HOURS: 'Segunda a Sexta: 9h às 18h • Sábado: 9h às 13h (ou sob agendamento)',
    GOOGLE_MAPS_URL:
      'https://www.google.com/maps/search/?api=1&query=Matelli+Motors+R.+S%C3%A3o+Sebasti%C3%A3o+1766+Ribeir%C3%A3o+Preto',
    GOOGLE_MAPS_EMBED:
      'https://maps.google.com/maps?q=Rua+S%C3%A3o+Sebasti%C3%A3o,+1766,+Ribeir%C3%A3o+Preto,+SP&t=&z=16&ie=UTF8&iwloc=&output=embed',
    AGENCY_CREDIT: 'Santane Growth',
  },

  // =========================================================================
  // FILTROS OFICIAIS DO SHOWROOM
  // =========================================================================
  FILTERS: [
    { key: 'all', label: 'Todos' },
    { key: 'suvs', label: 'SUVs' },
    { key: 'perua-sedan', label: 'Perua / Sedan' },
    { key: 'hibrido-t8', label: 'Híbrido T8' },
    { key: 'eletrico', label: 'Elétrico' },
    { key: 'outras-marcas', label: 'Outras Marcas' },
  ],

  STORAGE_KEYS: {
    THEME: 'matelli_theme_pref_v1',
    COOKIE_CONSENT: 'matelli_lgpd_consent_v1',
    ADMIN_SESSION: 'matelli_admin_session_v1',
  },
});