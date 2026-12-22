/**
 * Composition Root do Painel Administrativo: admin.js
 * Camada: Bootstrap (conecta Config, Infrastructure e Presentation do /admin.html).
 * Responsabilidade: instanciar dependências do painel com injeção limpa, ativar
 * o tema Claro/Escuro e inicializar o fluxo de autenticação e gestão de estoque.
 */

import { SiteConfig } from './config/site.config.js';
import { SupabaseClient } from './infrastructure/clients/SupabaseClient.js';
import { VehicleRepository } from './infrastructure/repositories/VehicleRepository.js';
import { ThemeController } from './presentation/controllers/ThemeController.js';
import { AdminController } from './presentation/controllers/AdminController.js';

/**
 * Exibe erro fatal de inicialização de forma segura (zero innerHTML).
 */
function displayFatalError(message) {
  const errorBox = document.getElementById('login-error');
  if (!errorBox) return;

  errorBox.textContent = message;
  errorBox.hidden = false;
}

/**
 * Inicialização principal do painel administrativo (/admin.html).
 */
async function bootstrapAdminPanel() {
  // 1. Camada de Infraestrutura (compartilhada com o site público sem duplicação)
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

  // 2. Tema Escuro/Claro compartilhado (reaproveita a preferência salva no navegador)
  const themeController = new ThemeController({
    config: SiteConfig,
  });
  themeController.init();

  // No painel /admin.html mantemos a topbar colada no topo (sem faixa sazonal)
  document.documentElement.setAttribute('data-christmas', 'false');

  // 3. Controlador principal do Painel (Login, KPIs, Donut, Alertas, CRUD e Upload)
  const adminController = new AdminController({
    config: SiteConfig,
    supabaseClient,
    vehicleRepository,
  });

  await adminController.init();
}

bootstrapAdminPanel().catch((error) => {
  console.error('[Matelli Admin] Erro na inicialização do painel:', error);
  displayFatalError(
    'Não foi possível iniciar o painel administrativo. Recarregue a página e tente novamente.'
  );
});