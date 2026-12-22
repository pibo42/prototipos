/**
 * Cliente de Infraestrutura: SupabaseClient
 * Camada: Infrastructure (comunicação HTTP nativa via Fetch API).
 * Responsabilidade: encapsular chamadas REST (PostgREST), Auth (login admin)
 * e Storage (upload de fotos) sem depender de SDKs externos pesados.
 */

const REQUEST_TIMEOUT_MS = 12000;
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB (espelha a regra do bucket SQL)
const TOKEN_REFRESH_MARGIN_SEC = 60;

const ALLOWED_IMAGE_MIME_TO_EXT = Object.freeze({
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
});

/**
 * Gera nome de arquivo seguro baseado no slug do carro (OWASP File Upload).
 * Nunca confia na extensão original enviada pelo sistema operacional.
 */
function buildSafeStorageFilename(slug, mimeType) {
  const ext = ALLOWED_IMAGE_MIME_TO_EXT[mimeType];
  if (!ext) {
    throw new Error('Formato não permitido. Envie apenas imagens JPG, PNG ou WebP.');
  }

  const cleanSlug = String(slug ?? 'veiculo')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  return `${cleanSlug || 'veiculo'}-${Date.now()}.${ext}`;
}

/**
 * Executa fetch com timeout para evitar travamentos em conexões 4G instáveis.
 */
async function fetchWithTimeout(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (error) {
    if (error && error.name === 'AbortError') {
      throw new Error('Tempo limite excedido ao conectar com o Supabase. Verifique sua internet.');
    }
    throw error;
  } finally {
    clearTimeout(timerId);
  }
}

/**
 * Extrai mensagem de erro amigável a partir da resposta JSON do Supabase.
 */
async function extractErrorMessage(response, fallbackMessage) {
  try {
    const data = await response.json();
    const raw =
      data?.error_description ||
      data?.msg ||
      data?.message ||
      data?.error ||
      fallbackMessage;

    if (String(raw).toLowerCase().includes('invalid login credentials')) {
      return 'E-mail ou senha incorretos.';
    }
    return String(raw);
  } catch {
    return fallbackMessage;
  }
}

export class SupabaseClient {
  #baseUrl;
  #anonKey;
  #storageBucket;
  #sessionKey;

  constructor({ url, anonKey, storageBucket = 'vehicle-photos', sessionKey = 'matelli_admin_session_v1' } = {}) {
    this.#baseUrl = String(url ?? '').trim().replace(/\/+$/, '');
    this.#anonKey = String(anonKey ?? '').trim();
    this.#storageBucket = String(storageBucket ?? 'vehicle-photos').trim();
    this.#sessionKey = String(sessionKey ?? 'matelli_admin_session_v1').trim();
  }

  /**
   * Indica se as credenciais reais do projeto já foram preenchidas em site.config.js.
   */
  isConfigured() {
    if (!this.#baseUrl || !this.#anonKey) return false;
    if (this.#baseUrl.includes('SUA_URL_DO_SUPABASE')) return false;
    if (this.#anonKey.includes('SUA_CHAVE_ANON')) return false;
    return /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(this.#baseUrl);
  }

  /**
   * Monta cabeçalhos compatíveis tanto com chaves `sb_publishable_...` quanto com JWT `anon` legado.
   */
  #buildHeaders({ accessToken = null, contentType = null, prefer = null, extra = {} } = {}) {
    const headers = {
      apikey: this.#anonKey,
      ...extra,
    };

    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    } else if (this.#anonKey.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${this.#anonKey}`;
    }

    if (contentType) {
      headers['Content-Type'] = contentType;
    }

    if (prefer) {
      headers.Prefer = prefer;
    }

    return headers;
  }

  // =========================================================================
  // SESSÃO E AUTENTICAÇÃO ADMIN (sessionStorage = limpa ao fechar o navegador)
  // =========================================================================

  getSession() {
    try {
      const raw = sessionStorage.getItem(this.#sessionKey);
      if (!raw) return null;

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.accessToken !== 'string') {
        this.clearSession();
        return null;
      }
      return parsed;
    } catch {
      this.clearSession();
      return null;
    }
  }

  #saveSession(authPayload) {
    const expiresIn = Number(authPayload.expires_in) || 3600;
    const expiresAt = authPayload.expires_at
      ? Number(authPayload.expires_at)
      : Math.floor(Date.now() / 1000) + expiresIn;

    const session = {
      accessToken: authPayload.access_token,
      refreshToken: authPayload.refresh_token || null,
      expiresAt,
      user: {
        id: authPayload.user?.id || null,
        email: authPayload.user?.email || '',
      },
    };

    try {
      sessionStorage.setItem(this.#sessionKey, JSON.stringify(session));
    } catch {
      throw new Error('Não foi possível salvar a sessão no navegador. Verifique o modo privado.');
    }

    return session;
  }

  clearSession() {
    try {
      sessionStorage.removeItem(this.#sessionKey);
    } catch {
      // Ignora erro de acesso em ambientes restritos
    }
  }

  isAuthenticated() {
    const session = this.getSession();
    if (!session) return false;
    const nowSec = Math.floor(Date.now() / 1000);
    return session.expiresAt > nowSec || Boolean(session.refreshToken);
  }

  async signIn(email, password) {
    if (!this.isConfigured()) {
      throw new Error('Configure URL e ANON_KEY do Supabase em src/config/site.config.js.');
    }

    const cleanEmail = String(email ?? '').trim().toLowerCase();
    const cleanPassword = String(password ?? '');

    if (!cleanEmail || !cleanPassword) {
      throw new Error('Preencha e-mail e senha para entrar.');
    }

    const response = await fetchWithTimeout(`${this.#baseUrl}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: this.#buildHeaders({ contentType: 'application/json' }),
      body: JSON.stringify({ email: cleanEmail, password: cleanPassword }),
    });

    if (!response.ok) {
      const msg = await extractErrorMessage(response, 'Falha na autenticação.');
      throw new Error(msg);
    }

    const data = await response.json();
    return this.#saveSession(data);
  }

  async refreshSession() {
    const current = this.getSession();
    if (!current?.refreshToken || !this.isConfigured()) {
      this.clearSession();
      throw new Error('Sessão expirada. Faça login novamente.');
    }

    const response = await fetchWithTimeout(`${this.#baseUrl}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: this.#buildHeaders({ contentType: 'application/json' }),
      body: JSON.stringify({ refresh_token: current.refreshToken }),
    });

    if (!response.ok) {
      this.clearSession();
      throw new Error('Sessão expirada. Faça login novamente.');
    }

    const data = await response.json();
    return this.#saveSession(data);
  }

  async signOut() {
    const session = this.getSession();
    this.clearSession();

    if (!session?.accessToken || !this.isConfigured()) return;

    try {
      await fetchWithTimeout(
        `${this.#baseUrl}/auth/v1/logout`,
        {
          method: 'POST',
          headers: this.#buildHeaders({ accessToken: session.accessToken }),
        },
        5000
      );
    } catch {
      // Sessão local já foi encerrada com segurança
    }
  }

  async #requireValidAccessToken() {
    const session = this.getSession();
    if (!session) {
      throw new Error('Acesso restrito. Faça login como administrador.');
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (session.expiresAt - nowSec <= TOKEN_REFRESH_MARGIN_SEC) {
      const refreshed = await this.refreshSession();
      return refreshed.accessToken;
    }

    return session.accessToken;
  }

  // =========================================================================
  // OPERAÇÕES DE BANCO DE DADOS (PostgREST)
  // =========================================================================

  async select(table, queryString = 'select=*') {
    if (!this.isConfigured()) {
      throw new Error('Supabase não configurado.');
    }

    const session = this.getSession();
    const safeTable = encodeURIComponent(table);
    const url = `${this.#baseUrl}/rest/v1/${safeTable}?${queryString}`;

    const response = await fetchWithTimeout(url, {
      method: 'GET',
      headers: this.#buildHeaders({
        accessToken: session?.accessToken || null,
        extra: { Accept: 'application/json' },
      }),
    });

    if (!response.ok) {
      const msg = await extractErrorMessage(response, 'Erro ao consultar dados no Supabase.');
      throw new Error(msg);
    }

    return response.json();
  }

  async insert(table, payload) {
    const accessToken = await this.#requireValidAccessToken();
    const safeTable = encodeURIComponent(table);

    const response = await fetchWithTimeout(`${this.#baseUrl}/rest/v1/${safeTable}`, {
      method: 'POST',
      headers: this.#buildHeaders({
        accessToken,
        contentType: 'application/json',
        prefer: 'return=representation',
      }),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const msg = await extractErrorMessage(response, 'Erro ao cadastrar registro.');
      throw new Error(msg);
    }

    const rows = await response.json();
    return Array.isArray(rows) ? rows[0] : rows;
  }

  async update(table, id, payload) {
    if (!id) throw new Error('ID obrigatório para atualizar registro.');

    const accessToken = await this.#requireValidAccessToken();
    const safeTable = encodeURIComponent(table);
    const safeId = encodeURIComponent(String(id));

    const response = await fetchWithTimeout(`${this.#baseUrl}/rest/v1/${safeTable}?id=eq.${safeId}`, {
      method: 'PATCH',
      headers: this.#buildHeaders({
        accessToken,
        contentType: 'application/json',
        prefer: 'return=representation',
      }),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const msg = await extractErrorMessage(response, 'Erro ao atualizar registro.');
      throw new Error(msg);
    }

    const rows = await response.json();
    return Array.isArray(rows) ? rows[0] : rows;
  }

  async remove(table, id) {
    if (!id) throw new Error('ID obrigatório para excluir registro.');

    const accessToken = await this.#requireValidAccessToken();
    const safeTable = encodeURIComponent(table);
    const safeId = encodeURIComponent(String(id));

    const response = await fetchWithTimeout(`${this.#baseUrl}/rest/v1/${safeTable}?id=eq.${safeId}`, {
      method: 'DELETE',
      headers: this.#buildHeaders({ accessToken }),
    });

    if (!response.ok) {
      const msg = await extractErrorMessage(response, 'Erro ao remover registro.');
      throw new Error(msg);
    }

    return true;
  }

  // =========================================================================
  // STORAGE — UPLOAD SEGURO DE FOTOS DOS VEÍCULOS
  // =========================================================================

  async uploadVehiclePhoto(file, slug) {
    if (!(file instanceof File)) {
      throw new Error('Selecione um arquivo de imagem válido.');
    }

    if (!ALLOWED_IMAGE_MIME_TO_EXT[file.type]) {
      throw new Error('Formato inválido. Use apenas JPG, PNG ou WebP.');
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error('Imagem acima de 2 MB. Comprima no squoosh.app antes de enviar.');
    }

    const accessToken = await this.#requireValidAccessToken();
    const filePath = buildSafeStorageFilename(slug, file.type);
    const safeBucket = encodeURIComponent(this.#storageBucket);
    const uploadUrl = `${this.#baseUrl}/storage/v1/object/${safeBucket}/${filePath}`;

    const response = await fetchWithTimeout(
      uploadUrl,
      {
        method: 'POST',
        headers: this.#buildHeaders({
          accessToken,
          contentType: file.type,
          extra: {
            'x-upsert': 'true',
            'cache-control': '3600',
          },
        }),
        body: file,
      },
      20000
    );

    if (!response.ok) {
      const msg = await extractErrorMessage(response, 'Erro ao enviar foto para o Storage.');
      throw new Error(msg);
    }

    return `${this.#baseUrl}/storage/v1/object/public/${safeBucket}/${filePath}`;
  }

  // =========================================================================
  // SAÚDE DA CONEXÃO (Usado no indicador do painel /admin.html)
  // =========================================================================

  async checkHealth(table = 'vehicles') {
    if (!this.isConfigured()) {
      return {
        ok: false,
        configured: false,
        latencyMs: 0,
        message: 'Modo Demonstração (Supabase pendente em site.config.js)',
      };
    }

    const startedAt = performance.now();
    try {
      await this.select(table, 'select=id&limit=1');
      const latencyMs = Math.round(performance.now() - startedAt);
      return {
        ok: true,
        configured: true,
        latencyMs,
        message: `Supabase Online (${latencyMs} ms)`,
      };
    } catch (error) {
      const latencyMs = Math.round(performance.now() - startedAt);
      return {
        ok: false,
        configured: true,
        latencyMs,
        message: error?.message || 'Sem resposta do Supabase',
      };
    }
  }
}