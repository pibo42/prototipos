/**
 * Cliente de Infraestrutura: SupabaseClient
 * Camada: Infrastructure (gateway HTTP nativo para PostgREST, Auth e Storage).
 * Responsabilidade: autenticar administrador, executar CRUD na tabela de veículos,
 * fazer upload validado de fotos e suportar chaves `sb_publishable_...` e `eyJ...`.
 */

const ALLOWED_IMAGE_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MIME_TO_EXTENSION = Object.freeze({
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
});

const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

const PLACEHOLDER_TOKENS = Object.freeze([
  'SUA_URL',
  'SEU-PROJETO',
  'SUA_CHAVE',
  'SUA-CHAVE',
  'YOUR_SUPABASE',
]);

function normalizeBaseUrl(rawUrl) {
  return String(rawUrl ?? '').trim().replace(/\/+$/, '');
}

function isPlaceholder(value) {
  const upper = String(value ?? '').toUpperCase();
  return PLACEHOLDER_TOKENS.some((token) => upper.includes(token));
}

function isLegacyJwt(key) {
  return typeof key === 'string' && /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key);
}

function sanitizeFileSlug(rawSlug) {
  const clean = String(rawSlug ?? 'veiculo')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  return clean || 'veiculo';
}

export class SupabaseClient {
  #url;
  #anonKey;
  #storageBucket;
  #sessionKey;

  constructor(options = {}, positionalAnonKey = null) {
    // Suporta injeção via objeto ({ url, anonKey, ... }), via { config } ou via SiteConfig direto
    const cfg = options?.config?.SUPABASE
      ? options.config
      : options?.SUPABASE
        ? options
        : null;

    const rawUrl =
      typeof options === 'string'
        ? options
        : options?.url ?? cfg?.SUPABASE?.URL ?? '';

    const rawAnonKey =
      typeof positionalAnonKey === 'string'
        ? positionalAnonKey
        : options?.anonKey ?? options?.key ?? cfg?.SUPABASE?.ANON_KEY ?? '';

    const rawBucket =
      options?.storageBucket ??
      options?.bucket ??
      cfg?.SUPABASE?.STORAGE_BUCKET ??
      'vehicle-photos';

    const rawSessionKey =
      options?.sessionStorageKey ??
      options?.sessionKey ??
      options?.storageKey ??
      cfg?.STORAGE_KEYS?.ADMIN_SESSION ??
      'matelli_admin_session_v1';

    this.#url = normalizeBaseUrl(rawUrl);
    this.#anonKey = String(rawAnonKey ?? '').trim();
    this.#storageBucket = String(rawBucket || 'vehicle-photos').trim();
    this.#sessionKey = String(rawSessionKey || 'matelli_admin_session_v1').trim();
  }

  /**
   * Valida se URL e chave pública (sb_publishable_... ou JWT anon) estão configuradas.
   */
  isConfigured() {
    if (!this.#url || !this.#anonKey) return false;
    if (isPlaceholder(this.#url) || isPlaceholder(this.#anonKey)) return false;

    const hasValidUrl = /^https:\/\/[^\s"'<>]+$/i.test(this.#url);
    const hasValidKey =
      /^sb_publishable_[A-Za-z0-9._-]{12,}$/.test(this.#anonKey) ||
      isLegacyJwt(this.#anonKey) ||
      this.#anonKey.length >= 24;

    return hasValidUrl && hasValidKey;
  }

  // =========================================================================
  // 1. AUTENTICAÇÃO E SESSÃO ADMINISTRATIVA
  // =========================================================================

  getSession() {
    try {
      const raw =
        window.sessionStorage.getItem(this.#sessionKey) ||
        window.localStorage.getItem(this.#sessionKey);
      if (!raw) return null;

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.access_token !== 'string') return null;

      // Valida expiração do JWT com margem de segurança de 15 segundos
      if (parsed.expires_at && Number(parsed.expires_at) * 1000 <= Date.now() + 15000) {
        this.#clearStoredSession();
        return null;
      }

      return parsed;
    } catch {
      this.#clearStoredSession();
      return null;
    }
  }

  isAuthenticated() {
    return Boolean(this.getSession()?.access_token);
  }

  async signIn(email, password) {
    if (!this.isConfigured()) {
      throw new Error('Configure URL e ANON_KEY do Supabase em src/config/site.config.js.');
    }

    const cleanEmail = String(email ?? '').trim().toLowerCase();
    const cleanPassword = String(password ?? '');

    if (!cleanEmail || !cleanPassword) {
      throw new Error('Informe e-mail e senha administrativos.');
    }

    const response = await fetch(`${this.#url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: this.#buildHeaders({ requireAuth: false, contentType: 'application/json' }),
      body: JSON.stringify({ email: cleanEmail, password: cleanPassword }),
    });

    const data = await this.#parseJsonSafe(response);

    if (!response.ok || !data?.access_token) {
      const message =
        data?.error_description ||
        data?.msg ||
        data?.message ||
        'E-mail ou senha inválidos.';
      throw new Error(message);
    }

    const expiresAt =
      data.expires_at ||
      Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600);

    const sessionPayload = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || null,
      expires_at: expiresAt,
      user: {
        id: data.user?.id || null,
        email: data.user?.email || cleanEmail,
      },
    };

    try {
      window.sessionStorage.setItem(this.#sessionKey, JSON.stringify(sessionPayload));
    } catch {
      // Fallback caso o navegador restrinja sessionStorage
    }

    return sessionPayload;
  }

  async signOut() {
    const session = this.getSession();

    if (this.isConfigured() && session?.access_token) {
      try {
        await fetch(`${this.#url}/auth/v1/logout`, {
          method: 'POST',
          headers: this.#buildHeaders({ requireAuth: true }),
        });
      } catch {
        // Encerramento local continua mesmo sem resposta da rede
      }
    }

    this.#clearStoredSession();
  }

  #clearStoredSession() {
    try {
      window.sessionStorage.removeItem(this.#sessionKey);
      window.localStorage.removeItem(this.#sessionKey);
    } catch {
      // Ignora erros de storage bloqueado
    }
  }

  // =========================================================================
  // 2. SAÚDE E OPERAÇÕES CRUD (POSTGREST)
  // =========================================================================

  async checkHealth(tableName = 'vehicles') {
    if (!this.isConfigured()) {
      return { ok: false, message: 'Modo Local (Supabase não configurado)' };
    }

    try {
      const response = await fetch(
        `${this.#url}/rest/v1/${encodeURIComponent(tableName)}?select=id&limit=1`,
        {
          method: 'GET',
          headers: this.#buildHeaders({ requireAuth: false }),
        }
      );

      if (response.ok) {
        return { ok: true, message: 'Supabase Online • Sincronizado' };
      }

      return { ok: false, message: `Supabase erro HTTP ${response.status}` };
    } catch {
      return { ok: false, message: 'Sem conexão com o Supabase' };
    }
  }

  async select(tableName, query = 'select=*') {
    if (!this.isConfigured()) {
      throw new Error('Supabase não configurado.');
    }

    const endpoint = `${this.#url}/rest/v1/${encodeURIComponent(tableName)}?${query}`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: this.#buildHeaders({ requireAuth: false }),
    });

    const data = await this.#parseJsonSafe(response);

    if (!response.ok) {
      throw new Error(this.#extractApiError(data, 'Falha ao consultar veículos no Supabase.'));
    }

    return Array.isArray(data) ? data : [];
  }

  async insert(tableName, payload) {
    const endpoint = `${this.#url}/rest/v1/${encodeURIComponent(tableName)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: this.#buildHeaders({
        requireAuth: true,
        contentType: 'application/json',
        prefer: 'return=representation',
      }),
      body: JSON.stringify(payload),
    });

    const data = await this.#parseJsonSafe(response);

    if (!response.ok) {
      throw new Error(this.#extractApiError(data, 'Não foi possível cadastrar o veículo.'));
    }

    return Array.isArray(data) ? data[0] : data;
  }

  async update(tableName, id, payload) {
    const endpoint = `${this.#url}/rest/v1/${encodeURIComponent(tableName)}?id=eq.${encodeURIComponent(id)}`;
    const response = await fetch(endpoint, {
      method: 'PATCH',
      headers: this.#buildHeaders({
        requireAuth: true,
        contentType: 'application/json',
        prefer: 'return=representation',
      }),
      body: JSON.stringify(payload),
    });

    const data = await this.#parseJsonSafe(response);

    if (!response.ok) {
      throw new Error(this.#extractApiError(data, 'Não foi possível atualizar o veículo.'));
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) {
      throw new Error('Registro não encontrado ou sem permissão para atualizar (verifique RLS).');
    }

    return row;
  }

  async remove(tableName, id) {
    const endpoint = `${this.#url}/rest/v1/${encodeURIComponent(tableName)}?id=eq.${encodeURIComponent(id)}`;
    const response = await fetch(endpoint, {
      method: 'DELETE',
      headers: this.#buildHeaders({ requireAuth: true }),
    });

    if (!response.ok) {
      const data = await this.#parseJsonSafe(response);
      throw new Error(this.#extractApiError(data, 'Não foi possível excluir o veículo.'));
    }

    return true;
  }

  // =========================================================================
  // 3. UPLOAD SEGURO DE FOTOS (SUPABASE STORAGE)
  // =========================================================================

  async uploadVehiclePhoto(file, slugPrefix = 'veiculo') {
    if (!this.isConfigured()) {
      throw new Error('Configure o Supabase antes de enviar fotos.');
    }

    if (!(file instanceof Blob)) {
      throw new Error('Selecione um arquivo de imagem válido.');
    }

    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type)) {
      throw new Error('Formato não permitido. Envie apenas JPG, PNG ou WebP.');
    }

    if (file.size > MAX_PHOTO_BYTES) {
      throw new Error('A imagem excede o limite de 2 MB. Comprima o arquivo antes de enviar.');
    }

    const ext = MIME_TO_EXTENSION[file.type] || 'jpg';
    const fileName = `${sanitizeFileSlug(slugPrefix)}-${Date.now()}.${ext}`;
    const bucket = encodeURIComponent(this.#storageBucket);
    const uploadEndpoint = `${this.#url}/storage/v1/object/${bucket}/${fileName}`;

    const headers = this.#buildHeaders({
      requireAuth: true,
      contentType: file.type,
    });
    headers['x-upsert'] = 'true';

    const response = await fetch(uploadEndpoint, {
      method: 'POST',
      headers,
      body: file,
    });

    if (!response.ok) {
      const data = await this.#parseJsonSafe(response);
      throw new Error(this.#extractApiError(data, 'Falha ao enviar foto para o Storage.'));
    }

    return `${this.#url}/storage/v1/object/public/${bucket}/${fileName}`;
  }

  // =========================================================================
  // 4. HELPERS INTERNOS DE CABEÇALHO E RESPOSTA
  // =========================================================================

  #buildHeaders({ requireAuth = false, contentType = null, prefer = null } = {}) {
    const headers = {
      apikey: this.#anonKey,
    };

    const session = this.getSession();

    if (requireAuth) {
      if (!session?.access_token) {
        throw new Error('Sessão administrativa expirada. Faça login novamente.');
      }
      headers.Authorization = `Bearer ${session.access_token}`;
    } else if (session?.access_token) {
      headers.Authorization = `Bearer ${session.access_token}`;
    } else if (isLegacyJwt(this.#anonKey)) {
      // Chaves novas sb_publishable_... NÃO devem ir em Authorization: Bearer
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

  async #parseJsonSafe(response) {
    try {
      const text = await response.text();
      return text ? JSON.parse(text) : null;
    } catch {
      return null;
    }
  }

  #extractApiError(data, fallbackMessage) {
    return (
      data?.message ||
      data?.error_description ||
      data?.details ||
      data?.hint ||
      data?.error ||
      fallbackMessage
    );
  }
}