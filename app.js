// ============================================================================
// 1. PERSISTÊNCIA NUVEM / BACKEND POSTGRESQL + AUTENTICAÇÃO POR TOKEN + 2FA
// ============================================================================
const BACKEND_API_URL = 'https://grupo-mister-backend.onrender.com';

const STORAGE_KEYS = {
  PRODUCTS: 'gm_perfume_products_v5',
  CLIENTS: 'gm_perfume_clients_v5',
  SALES: 'gm_perfume_sales_v5',
  QUOTES: 'gm_perfume_quotes_v5',
  WARRANTIES: 'gm_perfume_warranties_v5',
  CASH_MOVES: 'gm_perfume_cash_v5',
  RATES: 'gm_perfume_rates_v5',
  RMA: 'gm_perfume_rma_v5',
  FINANCE: 'gm_perfume_fin_v5',
  COMMISSIONS: 'gm_perfume_commissions_v5',
  SESSION_USER: 'gm_perfume_session_user_v5',
  SESSION_TOKEN: 'gm_perfume_session_token_v5'
};

let authToken = localStorage.getItem(STORAGE_KEYS.SESSION_TOKEN) || null;
let activeAccount = JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSION_USER) || 'null');
let pendingTwoFactorToken = null;
let serverUsersList = [];

function isCurrentUserAdmin() {
  if (!activeAccount) return false;
  return Boolean(
    activeAccount.isAdmin === true ||
    activeAccount.is_admin === true ||
    String(activeAccount.role || '').toLowerCase() === 'admin' ||
    String(activeAccount.username || '').toLowerCase() === 'admin'
  );
}

function hasStockAccess() {
  if (!activeAccount) return false;
  if (isCurrentUserAdmin()) return true;
  const perms = Array.isArray(activeAccount.permissions) ? activeAccount.permissions : [];
  return perms.includes('estoque');
}

function getAuthHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
  return headers;
}

function formatDateSafe(dateStr, fallback = '-') {
  if (!dateStr) return fallback;
  const isoCandidate = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr).trim())
    ? `${String(dateStr).trim()}T00:00:00`
    : String(dateStr).trim();
  const d = new Date(isoCandidate);
  if (Number.isNaN(d.getTime())) return String(dateStr);
  return d.toLocaleDateString('pt-BR');
}

// ============================================================================
// IDENTIDADE VISUAL GLOBAL DO SISTEMA (CORES SEMÂNTICAS, BOTÃO AÇÕES & CARDS)
// ============================================================================
function injectLayoutAndActionStyles() {
  if (document.getElementById('gmPdvCompactAndGithubMenuStyles')) return;
  const style = document.createElement('style');
  style.id = 'gmPdvCompactAndGithubMenuStyles';
  style.textContent = `
    .content-section,
    .content-section .table-responsive,
    .modal-overlay .modal-content {
      max-width: 100% !important;
      box-sizing: border-box !important;
    }

    .content-section .table-responsive {
      width: 100% !important;
      overflow-x: auto !important;
      -webkit-overflow-scrolling: touch;
      border-radius: 10px;
    }

    .content-section table {
      width: 100% !important;
      border-collapse: collapse !important;
    }

    .content-section th,
    .content-section td {
      padding: 0.58rem 0.55rem !important;
      font-size: 0.82rem !important;
      vertical-align: middle !important;
      line-height: 1.38;
    }

    .content-section th {
      background: rgba(255, 255, 255, 0.03);
      border-bottom: 1px solid var(--border, #252a34);
      font-weight: 700;
      letter-spacing: 0.02em;
    }

    .content-section td {
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    }

    .content-section tbody tr:hover {
      background: rgba(255, 255, 255, 0.025);
    }

    .content-section .form-row,
    .content-section .grid-2,
    .content-section .grid-3,
    .content-section .pdv-layout,
    .modal-overlay .modal-content {
      flex-wrap: wrap !important;
      gap: 0.6rem !important;
    }

    .content-section input,
    .content-section select,
    .content-section textarea,
    .modal-overlay input,
    .modal-overlay select,
    .modal-overlay textarea {
      max-width: 100% !important;
      min-width: 0 !important;
      box-sizing: border-box !important;
      font-size: 0.86rem !important;
    }

    /* Escrita dos botões proporcional ao tamanho do campo */
    .btn-sm {
      font-size: 0.86rem !important;
      font-weight: 600 !important;
      padding: 0.42rem 0.78rem !important;
      line-height: 1.25 !important;
    }

    .btn-primary,
    .btn-danger,
    .btn-green,
    .btn-blue {
      font-size: 0.9rem !important;
      font-weight: 600 !important;
      line-height: 1.25 !important;
    }

    /* Histórico de vendas sempre apenas em cards */
    #btnToggleListModel,
    #salesTableView {
      display: none !important;
    }

    #salesCardsView {
      display: block !important;
    }

    #cardsSalesList {
      display: flex;
      flex-direction: column;
      gap: 0.7rem;
    }

    .sale-card-item {
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid var(--border, #252a34);
      border-left: 3px solid #60a5fa;
      border-radius: 10px;
      padding: 0.85rem 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
    }

    /* Badges semânticos globais para fácil identificação visual */
    .badge-tag {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      padding: 0.24rem 0.6rem;
      border-radius: 6px;
      font-size: 0.76rem;
      font-weight: 700;
      white-space: nowrap;
      border: 1px solid transparent;
    }

    .badge-tag.badge-receita {
      background: rgba(16, 185, 129, 0.16) !important;
      color: #34d399 !important;
      border-color: rgba(16, 185, 129, 0.4) !important;
    }

    .badge-tag.badge-despesa {
      background: rgba(239, 68, 68, 0.16) !important;
      color: #f87171 !important;
      border-color: rgba(239, 68, 68, 0.4) !important;
    }

    .badge-tag.badge-warning {
      background: rgba(245, 158, 11, 0.16) !important;
      color: #fbbf24 !important;
      border-color: rgba(245, 158, 11, 0.4) !important;
    }

    .badge-tag.badge-info {
      background: rgba(59, 130, 246, 0.16) !important;
      color: #60a5fa !important;
      border-color: rgba(59, 130, 246, 0.38) !important;
    }

    .badge-tag.badge-motoboy {
      background: rgba(168, 85, 247, 0.18) !important;
      color: #c084fc !important;
      border-color: rgba(168, 85, 247, 0.42) !important;
    }

    .badge-tag.badge-correios {
      background: rgba(14, 165, 233, 0.18) !important;
      color: #38bdf8 !important;
      border-color: rgba(14, 165, 233, 0.42) !important;
    }

    .badge-tag.badge-nuvem {
      background: rgba(99, 102, 241, 0.2) !important;
      color: #a5b4fc !important;
      border-color: rgba(99, 102, 241, 0.45) !important;
    }

    /* Seletor de status sem corte + cores distintas */
    .gm-status-cell-wrap {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      flex-wrap: nowrap;
      white-space: nowrap;
    }

    select.status-inline-select {
      min-width: 150px !important;
      width: auto !important;
      padding: 0.42rem 1.8rem 0.42rem 0.72rem !important;
      border-radius: 8px !important;
      font-size: 0.84rem !important;
      font-weight: 700 !important;
      line-height: 1.25 !important;
      white-space: nowrap !important;
      cursor: pointer;
      border: 1px solid transparent;
    }

    select.status-inline-select.st-separacao {
      background-color: rgba(245, 158, 11, 0.18) !important;
      color: #fbbf24 !important;
      border-color: rgba(245, 158, 11, 0.48) !important;
    }

    select.status-inline-select.st-separado {
      background-color: rgba(59, 130, 246, 0.2) !important;
      color: #60a5fa !important;
      border-color: rgba(59, 130, 246, 0.48) !important;
    }

    select.status-inline-select.st-enviado {
      background-color: rgba(168, 85, 247, 0.2) !important;
      color: #c084fc !important;
      border-color: rgba(168, 85, 247, 0.48) !important;
    }

    select.status-inline-select.st-entregue {
      background-color: rgba(16, 185, 129, 0.2) !important;
      color: #34d399 !important;
      border-color: rgba(16, 185, 129, 0.48) !important;
    }

    .gm-sep-tag {
      display: inline-flex;
      align-items: center;
      white-space: nowrap;
      flex-shrink: 0;
    }

    /* Botão "Ações ▾" e caixa seletora proporcional alinhada à esquerda */
    .gm-gh-action-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
    }

    .gm-gh-pencil-btn {
      display: inline-flex;
      align-items: center;
      justify-content: flex-start;
      gap: 0.45rem;
      height: 36px;
      padding: 0 0.85rem;
      border-radius: 8px;
      border: 1px solid #30363d;
      background: #181d26;
      color: #f3f4f6;
      font-size: 0.9rem;
      font-weight: 600;
      letter-spacing: 0.01em;
      white-space: nowrap;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease;
    }

    .gm-gh-pencil-btn:hover {
      background: #232a36;
      border-color: #60a5fa;
    }

    .gm-gh-dropdown {
      display: none;
      position: fixed;
      width: max-content;
      min-width: 158px;
      max-width: 220px;
      background: #161b22;
      border: 1px solid #30363d;
      border-radius: 10px;
      box-shadow: 0 14px 34px rgba(0, 0, 0, 0.78);
      padding: 5px;
      z-index: 99999;
      text-align: left;
    }

    .gm-gh-dropdown.open {
      display: block;
    }

    .gm-gh-dropdown-item {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: flex-start;
      gap: 8px;
      padding: 8px 11px;
      border: none;
      background: transparent;
      color: #e6edf3;
      font-size: 0.88rem;
      font-weight: 600;
      text-align: left;
      border-radius: 7px;
      cursor: pointer;
    }

    .gm-gh-dropdown-item:hover {
      background: #21262d;
    }

    .gm-gh-dropdown-item.danger-item {
      color: #f87171;
    }

    .gm-gh-dropdown-item.danger-item:hover {
      background: rgba(239, 68, 68, 0.14);
    }

    .gm-gh-dropdown-divider {
      height: 1px;
      background: #262c36;
      margin: 4px 2px;
    }

    /* Segmented filter toggles (estilo referência sem IMEI) */
    .gm-seg-filters-row {
      display: flex;
      flex-wrap: wrap;
      gap: 1rem 1.25rem;
      align-items: flex-end;
      margin-top: 0.75rem;
      padding-top: 0.75rem;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
    }

    .gm-seg-group {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    .gm-seg-group label {
      font-size: 0.78rem;
      font-weight: 600;
      color: #cbd5e1;
      margin: 0;
    }

    .gm-seg-pills {
      display: inline-flex;
      flex-wrap: wrap;
      background: #10151f;
      border: 1px solid #283142;
      border-radius: 8px;
      padding: 2px;
      gap: 2px;
    }

    .gm-seg-btn {
      border: none;
      background: transparent;
      color: #9ca3af;
      font-size: 0.79rem;
      font-weight: 600;
      padding: 0.34rem 0.64rem;
      border-radius: 6px;
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.14s ease;
    }

    .gm-seg-btn:hover {
      color: #f3f4f6;
      background: rgba(255, 255, 255, 0.04);
    }

    .gm-seg-btn.active {
      background: #3b82f6;
      color: #ffffff;
    }

    /* Identidade unificada dos modais e blocos do modal de edição */
    .gm-modal-section-card {
      background: #1b2230;
      border: 1px solid #2a3344;
      border-left: 3px solid #60a5fa;
      border-radius: 8px;
      padding: 0.72rem 0.85rem;
      margin-bottom: 0.75rem;
    }

    .gm-modal-section-card.accent-amber {
      border-left-color: #fbbf24;
    }

    .gm-modal-section-card.accent-emerald {
      border-left-color: #34d399;
    }

    .gm-modal-section-title {
      font-size: 0.78rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #cbd5e1;
      margin-bottom: 0.55rem;
      display: flex;
      align-items: center;
      gap: 0.35rem;
    }

    .gm-edit-sale-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
      gap: 0.6rem;
    }

    .gm-sale-item-row {
      display: grid;
      grid-template-columns: minmax(140px, 1.8fr) 74px 105px 95px 34px;
      gap: 0.45rem;
      align-items: center;
      margin-bottom: 0.45rem;
      background: #141923;
      padding: 0.42rem 0.5rem;
      border-radius: 6px;
      border: 1px solid #2a3344;
    }

    .gm-sale-item-row input {
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
      font-size: 0.84rem;
      padding: 0.38rem 0.5rem;
    }

    .gm-edit-sale-card {
      max-width: 760px !important;
      width: 95% !important;
      max-height: 90vh;
      overflow-y: auto;
      background: #141923 !important;
      border: 1px solid #2d3545 !important;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.88) !important;
      opacity: 1 !important;
    }

    /* Opacidade / fundo sólido nos modais de visualização e edição */
    #editSaleModalOverlay.modal-overlay,
    #viewSaleModalOverlay.modal-overlay,
    #viewStockProductModalOverlay.modal-overlay,
    #finEntryModalOverlay.modal-overlay,
    #viewFinEntryModalOverlay.modal-overlay,
    #clientFormModalOverlay.modal-overlay,
    #viewClientModalOverlay.modal-overlay {
      background: rgba(7, 10, 16, 0.9) !important;
      backdrop-filter: blur(4px);
      z-index: 100000 !important;
    }

    .gm-view-modal-card {
      max-width: 780px !important;
      width: 95% !important;
      max-height: 90vh;
      overflow-y: auto;
      background: #141923 !important;
      border: 1px solid #2d3545 !important;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.88) !important;
      opacity: 1 !important;
    }

    .gm-view-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 0.65rem;
      margin-bottom: 0.85rem;
    }

    .gm-view-box {
      background: #1b2230 !important;
      border: 1px solid #2a3344 !important;
      border-left: 3px solid #60a5fa !important;
      border-radius: 8px;
      padding: 0.65rem 0.8rem;
      opacity: 1 !important;
    }

    .gm-view-box small {
      display: block;
      color: #9ca3af !important;
      font-size: 0.74rem;
      margin-bottom: 0.22rem;
    }

    .gm-view-box strong {
      font-size: 0.92rem;
      color: #f3f4f6 !important;
      word-break: break-word;
    }

    .gm-fin-subgrid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(310px, 1fr));
      gap: 0.85rem;
      margin-bottom: 1rem;
    }

    .gm-client-address-preview {
      background: rgba(59, 130, 246, 0.12);
      border: 1px solid rgba(96, 165, 250, 0.35);
      border-radius: 8px;
      padding: 0.6rem 0.75rem;
      font-size: 0.82rem;
      color: #dbeafe;
      margin-top: 0.5rem;
    }
  `;
  document.head.appendChild(style);
}

// ============================================================================
// 2. DADOS INICIAIS
// ============================================================================
const DEFAULT_PRODUCTS = [];

const DEFAULT_CLIENTS = [
  {
    cod: 'CLI-001',
    name: 'MARCELO SOUZA',
    cpf: '384.910.228-40',
    phone: '(11) 98765-4321',
    birthDate: '1995-11-24',
    cep: '13201-000',
    street: 'Rua do Rosário',
    number: '450',
    complement: 'Apto 42',
    neighborhood: 'Centro',
    city: 'Jundiaí',
    state: 'SP',
    category: 'VIP / Recorrente',
    notes: 'Colecionador de árabes e nichos'
  },
  {
    cod: 'CLI-002',
    name: 'JULIANA ALMEIDA',
    cpf: '291.445.882-19',
    phone: '(11) 99412-3308',
    birthDate: '1998-06-14',
    cep: '13208-050',
    street: 'Av. Nove de Julho',
    number: '1200',
    complement: '',
    neighborhood: 'Anhanguera',
    city: 'Jundiaí',
    state: 'SP',
    category: 'Cliente Final',
    notes: 'Ama decants 10ml e gourmands'
  },
  {
    cod: 'CLI-003',
    name: 'RODRIGO CASTRO',
    cpf: '412.889.104-55',
    phone: '(11) 99123-7744',
    birthDate: '1991-09-02',
    cep: '13214-000',
    street: 'Rua Barão de Jundiaí',
    number: '88',
    complement: 'Bloco B',
    neighborhood: 'Centro',
    city: 'Jundiaí',
    state: 'SP',
    category: 'VIP / Recorrente',
    notes: 'Comprador de Creed e Tom Ford'
  }
];

const DEFAULT_SALES = [];
const DEFAULT_WARRANTIES = [];
const DEFAULT_QUOTES = [];
const DEFAULT_RMA = [];
const DEFAULT_FINANCE = [];
const DEFAULT_RATES = [0, 3.49, 4.99, 5.89, 6.79, 7.69, 8.59, 9.49, 10.39, 11.29, 12.19, 12.99, 13.89];

function loadJsonKey(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

let products = loadJsonKey(STORAGE_KEYS.PRODUCTS, DEFAULT_PRODUCTS);
let clients = loadJsonKey(STORAGE_KEYS.CLIENTS, DEFAULT_CLIENTS);
let sales = loadJsonKey(STORAGE_KEYS.SALES, DEFAULT_SALES);
let warranties = loadJsonKey(STORAGE_KEYS.WARRANTIES, DEFAULT_WARRANTIES);
let quotes = loadJsonKey(STORAGE_KEYS.QUOTES, DEFAULT_QUOTES);
let cashMoves = loadJsonKey(STORAGE_KEYS.CASH_MOVES, []);
let cardRates = loadJsonKey(STORAGE_KEYS.RATES, DEFAULT_RATES);
let rmaList = loadJsonKey(STORAGE_KEYS.RMA, DEFAULT_RMA);
let finEntries = loadJsonKey(STORAGE_KEYS.FINANCE, DEFAULT_FINANCE);
let sellerCommissionRates = loadJsonKey(STORAGE_KEYS.COMMISSIONS, {});

// Estado dos filtros do Financeiro
let finTypeFilter = 'todos';         // 'todos' | 'Receita' | 'Despesa'
let finStatusFilter = 'todos';       // 'todos' | 'Pago' | 'Pendente'
let finChannelFilter = 'todos';      // 'todos' | 'Venda Presencial' | 'Online / Nuvemshop'
let finChannelSort = 'revenue_desc'; // 'revenue_desc' | 'orders_desc'
let finSupplierFilter = 'todos';     // 'todos' ou nome do fornecedor
let finSellerFilter = 'todos';       // 'todos' ou nome do vendedor

// Estado dos filtros da aba de Clientes
let clientSearchScope = 'all';       // 'all' | 'name' | 'phone' | 'order'

// Estado dos filtros segmentados do Estoque (estilo referência sem IMEI)
let stockOnlyInStockFilter = 'no';      // 'no' | 'yes'
let stockSupplierFilter = 'all';        // 'all' | 'yes' | 'no'
let stockLowStockFilter = 'no';         // 'no' | 'yes'
let stockFormatFilter = 'all';          // 'all' | 'decant' | 'bottle'
let stockExpiryAlertFilter = 'all';     // 'all' | 'expiring'
let stockHasCostFilter = 'all';         // 'all' | 'yes' | 'no'

// Estado da subaba "Consulta de Estoque" dentro de "Comercial" (somente leitura, sem custo/margem)
let commercialCatalogFormatFilter = 'all';   // 'all' | 'decant' | 'bottle'
let commercialCatalogOnlyAvailable = true;   // true | false
let commercialCatalogMaxPrice = '';          // string numérica opcional
let commercialCatalogSortBy = 'default';     // 'default' | 'price_asc' | 'price_desc'

function isDecantProduct(prod) {
  if (!prod) return false;
  const cat = String(prod.condition || '').toLowerCase();
  const name = String(prod.name || '').toLowerCase();
  const vol = String(prod.battery || '').toLowerCase();
  if (cat.includes('decant') || name.includes('decant') || vol.includes('decant')) return true;
  if (/\b(2ml|5ml|10ml)\b/.test(name) || /\b(2ml|5ml|10ml)\b/.test(vol)) return true;
  return false;
}

function getDaysUntilExpiry(expiryStr) {
  if (!expiryStr) return null;
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(String(expiryStr).trim())
    ? `${String(expiryStr).trim()}T00:00:00`
    : String(expiryStr).trim();
  const expDate = new Date(iso);
  if (Number.isNaN(expDate.getTime())) return null;
  return Math.ceil((expDate - new Date()) / (1000 * 60 * 60 * 24));
}

function isExpiringOrExpiredProduct(prod) {
  const daysLeft = getDaysUntilExpiry(prod?.expiry);
  if (daysLeft === null) return false;
  return daysLeft <= 60;
}

function renderCriticalExpiryBadge(expiryStr) {
  const daysLeft = getDaysUntilExpiry(expiryStr);
  if (daysLeft === null) return '';
  if (daysLeft < 0) {
    return `<span class="badge-tag badge-despesa" style="margin-left:0.35rem;">Vencido</span>`;
  }
  if (daysLeft <= 30) {
    return `<span class="badge-tag badge-warning" style="margin-left:0.35rem;">Vence em ${daysLeft}d</span>`;
  }
  return '';
}

window.copyCommercialItemSummary = async function (prodId) {
  const prod = products.find(p => p.id === prodId);
  if (!prod) return;
  const volParts = [prod.condition, prod.battery].filter(Boolean).join(' • ');
  const summary = volParts
    ? `${prod.name} (${volParts}) — ${fmtBRL(prod.price)}`
    : `${prod.name} — ${fmtBRL(prod.price)}`;

  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(summary);
    } else {
      const ta = document.createElement('textarea');
      ta.value = summary;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast(`Copiado: ${summary}`);
  } catch (_) {
    showToast('Não foi possível copiar automaticamente.');
  }
};

function parseSaleItemsStringToArray(itemsStr = '') {
  const clean = String(itemsStr || '').trim();
  if (!clean) return [];
  return clean.split(',').map(part => {
    const seg = part.trim();
    const match = seg.match(/^(.*?)\s*\((\d+)x\)$/i);
    if (match) {
      return {
        name: match[1].trim(),
        qty: Math.max(1, parseInt(match[2], 10) || 1),
        price: 0
      };
    }
    return { name: seg, qty: 1, price: 0 };
  }).filter(it => it.name);
}

function formatSaleItemsArrayToString(rawItems = []) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) return '';
  return rawItems
    .filter(it => it && String(it.name || '').trim())
    .map(it => `${String(it.name).trim()} (${Math.max(1, parseInt(it.qty, 10) || 1)}x)`)
    .join(', ');
}

function normalizeSalesArray() {
  if (!Array.isArray(sales)) sales = [];
  sales.forEach(s => {
    if (!s.orderStatus) s.orderStatus = s.shippingPacked ? 'Entregue' : 'Em Separação';
    if (typeof s.observation !== 'string') s.observation = '';
    if (typeof s.trackingCode !== 'string') s.trackingCode = '';
    if (!s.type) s.type = 'Venda Presencial';
    if (!s.seller) s.seller = 'ADMIN';
    if (!Array.isArray(s.rawItems) || s.rawItems.length === 0) {
      s.rawItems = parseSaleItemsStringToArray(s.items);
    }
    if (!s.items && Array.isArray(s.rawItems) && s.rawItems.length > 0) {
      s.items = formatSaleItemsArrayToString(s.rawItems);
    }
  });
}
normalizeSalesArray();

const seenShippingOrderIds = new Set(
  sales
    .filter(s => (s.orderStatus || 'Em Separação') === 'Em Separação' && s.shippingMethod && s.shippingMethod !== 'Retirada na Loja')
    .map(s => String(s.id))
);

let modalCart = [];
let quoteCart = [];
let thermalLabelQueue = [];
let parsedNuvemItems = [];
let salesViewMode = 'cards';
let editingSaleItemsDraft = [];

function persistLocalOnly() {
  localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
  localStorage.setItem(STORAGE_KEYS.CLIENTS, JSON.stringify(clients));
  localStorage.setItem(STORAGE_KEYS.SALES, JSON.stringify(sales));
  localStorage.setItem(STORAGE_KEYS.WARRANTIES, JSON.stringify(warranties));
  localStorage.setItem(STORAGE_KEYS.QUOTES, JSON.stringify(quotes));
  localStorage.setItem(STORAGE_KEYS.CASH_MOVES, JSON.stringify(cashMoves));
  localStorage.setItem(STORAGE_KEYS.RATES, JSON.stringify(cardRates));
  localStorage.setItem(STORAGE_KEYS.RMA, JSON.stringify(rmaList));
  localStorage.setItem(STORAGE_KEYS.FINANCE, JSON.stringify(finEntries));
  localStorage.setItem(STORAGE_KEYS.COMMISSIONS, JSON.stringify(sellerCommissionRates));
}

const BRAND_LOGO_PATH = 'logo-grupo-mister.png';

function applyBrandLogoEverywhere() {
  let favicon = document.querySelector('link[rel="icon"]');
  if (!favicon) {
    favicon = document.createElement('link');
    favicon.rel = 'icon';
    document.head.appendChild(favicon);
  }
  favicon.href = BRAND_LOGO_PATH;

  document.querySelectorAll('img.sidebar-brand-logo, img.topbar-brand-logo, #loginScreenOverlay img').forEach((img) => {
    img.src = BRAND_LOGO_PATH;
    img.style.display = 'block';
    img.style.objectFit = 'contain';
  });
}

function saveAll() {
  if (typeof syncSalesToFinanceEntries === 'function') {
    syncSalesToFinanceEntries();
  }
  if (typeof persistLocalOnly === 'function') {
    persistLocalOnly();
  }
  if (window.CloudSyncEngine && typeof CloudSyncEngine.pushState === 'function') {
    CloudSyncEngine.pushState({
      products: typeof products !== 'undefined' ? products : [],
      clients: typeof clients !== 'undefined' ? clients : [],
      sales: typeof sales !== 'undefined' ? sales : [],
      warranties: typeof warranties !== 'undefined' ? warranties : [],
      quotes: typeof quotes !== 'undefined' ? quotes : [],
      finEntries: typeof finEntries !== 'undefined' ? finEntries : []
    });
  }
}

const fmtBRL = (val) => Number(val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

let toastTimeoutId = null;
function showToast(msg) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  if (toastTimeoutId) clearTimeout(toastTimeoutId);
  toastTimeoutId = setTimeout(() => toast.classList.remove('show'), 3400);
}

// ============================================================================
// BOTÃO DE MENU MOBILE / SIDEBAR RESPONSIVA
// ============================================================================
function setMobileSidebarOpen(open) {
  const sidebar = document.getElementById('appSidebar') || document.querySelector('aside, .sidebar, .sidenav, .app-sidebar');
  const overlay = document.getElementById('mobileSidebarOverlay');
  if (!sidebar) return;

  if (open && window.innerWidth <= 900) {
    sidebar.classList.add('open');
    if (overlay) {
      overlay.classList.add('active');
      overlay.style.display = 'block';
    }
  } else {
    sidebar.classList.remove('open');
    if (overlay) {
      overlay.classList.remove('active');
      overlay.style.display = 'none';
    }
  }
}

function initMobileSidebarToggle() {
  const btnOpen = document.getElementById('btnMobileMenuToggle');
  const btnClose = document.getElementById('btnCloseMobileSidebar');
  const overlay = document.getElementById('mobileSidebarOverlay');

  btnOpen?.addEventListener('click', (e) => {
    e.stopPropagation();
    const sidebar = document.getElementById('appSidebar') || document.querySelector('aside, .sidebar, .sidenav, .app-sidebar');
    const isOpen = sidebar?.classList.contains('open');
    setMobileSidebarOpen(!isOpen);
  });

  btnClose?.addEventListener('click', (e) => {
    e.stopPropagation();
    setMobileSidebarOpen(false);
  });

  overlay?.addEventListener('click', () => {
    setMobileSidebarOpen(false);
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 900) {
      setMobileSidebarOpen(false);
    }
  });
}

// ============================================================================
// SINCRONIZAÇÃO COM POSTGRESQL / NUVEMSHOP (SEM POLLING DE 15s + CONECTADO)
// ============================================================================
let cloudKeepAliveTimerId = null;
let isPullingCloudState = false;
let manualOfflineModeEnabled = false;

function setCloudPillOnline(pill, label = 'PostgreSQL Sincronizado') {
  if (!pill) return;
  pill.className = 'badge-tag badge-receita';
  pill.innerHTML = `<i class="ph ph-cloud-check"></i> ${label}`;
}

function setCloudPillSyncing(pill, label = 'Sincronizando PostgreSQL...') {
  if (!pill) return;
  pill.className = 'badge-tag badge-info';
  pill.innerHTML = `<i class="ph ph-arrows-clockwise"></i> ${label}`;
}

window.setOfflineMode = function (enabled = false) {
  manualOfflineModeEnabled = Boolean(enabled);
  const pill = document.getElementById('cloudSyncPill');
  if (typeof persistLocalOnly === 'function') {
    persistLocalOnly();
  }
  if (!manualOfflineModeEnabled && authToken) {
    CloudSyncEngine.pullState(true);
  } else {
    setCloudPillOnline(pill, 'PostgreSQL Conectado');
  }
};

window.isOfflineModeActive = function () {
  return false;
};

async function pingBackendKeepAlive() {
  if (typeof BACKEND_API_URL === 'undefined' || !BACKEND_API_URL) return;
  if (typeof authToken === 'undefined' || !authToken) return;
  try {
    await fetch(`${BACKEND_API_URL}/api/state`, {
      method: 'GET',
      headers: typeof getAuthHeaders === 'function' ? getAuthHeaders() : {},
      cache: 'no-store'
    });
  } catch (_) {}
}

const CloudSyncEngine = {
  async pullState(notifyNewNuvem = false) {
    if (!authToken || isPullingCloudState) return false;
    isPullingCloudState = true;
    const pill = document.getElementById('cloudSyncPill');

    setCloudPillSyncing(pill, 'Sincronizando PostgreSQL...');

    try {
      const res = await fetch(`${BACKEND_API_URL}/api/state`, {
        headers: getAuthHeaders(),
        cache: 'no-store'
      });

      if (res.status === 401) {
        logoutCurrentSession(false);
        return false;
      }

      if (res.ok) {
        const data = await res.json();
        const p = data ? (data.state || data.payload) : null;
        if (p && typeof p === 'object') {
          if (Array.isArray(p.products)) products = p.products;
          if (Array.isArray(p.clients)) clients = p.clients;
          else if (Array.isArray(p.customers)) clients = p.customers;
          if (Array.isArray(p.sales)) sales = p.sales;
          if (Array.isArray(p.warranties)) warranties = p.warranties;
          if (Array.isArray(p.quotes)) quotes = p.quotes;
          if (Array.isArray(p.finEntries)) finEntries = p.finEntries;

          if (typeof normalizeSalesArray === 'function') normalizeSalesArray();
          if (typeof syncSalesToFinanceEntries === 'function') syncSalesToFinanceEntries();
          if (typeof persistLocalOnly === 'function') persistLocalOnly();
          if (typeof renderAll === 'function') renderAll();

          const pendingShippingSales = (Array.isArray(sales) ? sales : []).filter(
            s => (s.orderStatus || 'Em Separação') === 'Em Separação' && s.shippingMethod && s.shippingMethod !== 'Retirada na Loja'
          );

          if (typeof seenShippingOrderIds !== 'undefined' && seenShippingOrderIds) {
            if (notifyNewNuvem) {
              const brandNewOrders = pendingShippingSales.filter(s => !seenShippingOrderIds.has(String(s.id)));
              brandNewOrders.forEach(order => {
                seenShippingOrderIds.add(String(order.id));
                if (typeof triggerNewShippingNotification === 'function') {
                  triggerNewShippingNotification(order);
                }
              });
            } else {
              pendingShippingSales.forEach(order => seenShippingOrderIds.add(String(order.id)));
            }
          }
        }

        setCloudPillOnline(pill, 'PostgreSQL Sincronizado');
        return true;
      }

      if (typeof persistLocalOnly === 'function') persistLocalOnly();
      setCloudPillOnline(pill, 'PostgreSQL Conectado');
      return false;
    } catch (_) {
      if (typeof persistLocalOnly === 'function') persistLocalOnly();
      setCloudPillOnline(pill, 'PostgreSQL Conectado');
      return false;
    } finally {
      isPullingCloudState = false;
    }
  },

  async pushState(payload) {
    const pill = document.getElementById('cloudSyncPill');
    if (typeof persistLocalOnly === 'function') {
      persistLocalOnly();
    }
    if (!authToken) return false;

    try {
      const res = await fetch(`${BACKEND_API_URL}/api/state`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ state: payload })
      });

      if (res.status === 401) {
        logoutCurrentSession(false);
        return false;
      }

      if (res.ok) {
        setCloudPillOnline(pill, 'PostgreSQL Sincronizado');
        return true;
      }

      setCloudPillOnline(pill, 'PostgreSQL Conectado');
      return false;
    } catch (_) {
      setCloudPillOnline(pill, 'PostgreSQL Conectado');
      return false;
    }
  }
};

if (!cloudKeepAliveTimerId) {
  pingBackendKeepAlive();
  cloudKeepAliveTimerId = setInterval(pingBackendKeepAlive, 240000);
}

// ============================================================================
// NOTIFICAÇÃO DE ENVIOS
// ============================================================================
function playShippingNotificationSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch (_) {}
}

function triggerNewShippingNotification(sale) {
  if (!sale || !sale.shippingMethod || sale.shippingMethod === 'Retirada na Loja') return;
  if (typeof seenShippingOrderIds !== 'undefined' && seenShippingOrderIds) {
    seenShippingOrderIds.add(String(sale.id));
  }
  playShippingNotificationSound();
  const banner = document.getElementById('newShippingAlertBanner');
  const titleEl = document.getElementById('shippingBannerTitle');
  const textEl = document.getElementById('shippingBannerText');
  const originLabel = sale.type === 'Online / Nuvemshop' ? ' [NUVEMSHOP]' : '';
  if (banner && titleEl && textEl) {
    titleEl.textContent = `Novo pedido #${sale.id}${originLabel} para envio via ${sale.shippingMethod.toUpperCase()}!`;
    textEl.textContent = `Cliente: ${sale.client} • Itens: ${sale.items}${sale.shippingNotes ? ' • Destino: ' + sale.shippingNotes : ''}`;
    banner.style.display = 'flex';
  }
  if (typeof showToast === 'function') {
    showToast(`🔔 Novo envio (${sale.shippingMethod})${originLabel} na fila de Separação!`);
  }
}

window.dismissShippingBanner = function () {
  const banner = document.getElementById('newShippingAlertBanner');
  if (banner) banner.style.display = 'none';
};

// ============================================================================
// 3. AUTENTICAÇÃO (2FA POR E-MAIL + RECUPERAÇÃO DE SENHA + OLHINHO DE SENHA)
// ============================================================================
function getAllowedPermissionsForAccount(account) {
  if (!account) return ['dashboard'];
  if (isCurrentUserAdmin()) {
    return [
      'dashboard', 'pdv', 'consulta_estoque', 'envios', 'clientes', 'historico_vendas', 'estoque',
      'ferramentas', 'etiquetas', 'recompra', 'orcamentos', 'garantias',
      'trocas', 'financeiro', 'admin_only'
    ];
  }
  const base = (Array.isArray(account.permissions) ? account.permissions : ['dashboard']).filter(p => p !== 'admin_only');
  if ((base.includes('pdv') || base.includes('clientes') || base.includes('historico_vendas')) && !base.includes('consulta_estoque')) {
    base.push('consulta_estoque');
  }
  return base;
}

function setLoginOverlayVisible(visible) {
  const overlay = document.getElementById('loginScreenOverlay');
  if (!overlay) return;
  if (visible) {
    overlay.classList.add('active');
    overlay.style.display = 'flex';
  } else {
    overlay.classList.remove('active');
    overlay.style.display = 'none';
  }
}

function showLoginStep(step) {
  const formLogin = document.getElementById('formLoginSystem');
  const form2fa = document.getElementById('formVerifyTwoFactor');
  const forgotBox = document.getElementById('forgotPasswordBox');
  const confirmResetForm = document.getElementById('formConfirmPasswordReset');

  if (formLogin) formLogin.style.display = step === 'login' ? 'block' : 'none';
  if (form2fa) form2fa.style.display = step === '2fa' ? 'block' : 'none';
  if (forgotBox) forgotBox.style.display = step === 'forgot' ? 'block' : 'none';

  if (step === 'forgot' && confirmResetForm) {
    confirmResetForm.style.display = 'none';
  }
}

function injectPasswordEyeAnd2faBox() {
  const passInput = document.getElementById('loginPasswordInput');
  if (passInput && !document.getElementById('gmTogglePasswordEye')) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative; display:flex; align-items:center; width:100%;';
    passInput.parentNode.insertBefore(wrap, passInput);
    wrap.appendChild(passInput);
    passInput.style.paddingRight = '40px';
    passInput.style.width = '100%';

    const eyeBtn = document.createElement('button');
    eyeBtn.id = 'gmTogglePasswordEye';
    eyeBtn.type = 'button';
    eyeBtn.title = 'Mostrar ou ocultar senha';
    eyeBtn.innerHTML = '🔓';
    eyeBtn.style.cssText = `
      position:absolute; right:8px; background:transparent; border:none;
      color:#9ca3af; cursor:pointer; font-size:15px; padding:4px;
    `;
    eyeBtn.addEventListener('click', () => {
      const isPwd = passInput.type === 'password';
      passInput.type = isPwd ? 'text' : 'password';
      eyeBtn.textContent = isPwd ? '🔒' : '🔓';
    });
    wrap.appendChild(eyeBtn);
  }

  const form2fa = document.getElementById('formVerifyTwoFactor');
  const code2faInput = document.getElementById('twoFactorCodeInput');
  form2fa?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = (code2faInput?.value || '').trim();
    const btnConfirm = document.getElementById('btnConfirmTwoFactor');
    if (!pendingTwoFactorToken || code.length < 4) {
      return showToast('Digite o código enviado para o seu e-mail.');
    }
    if (btnConfirm) {
      btnConfirm.disabled = true;
      btnConfirm.innerHTML = '<i class="ph ph-spinner"></i> Verificando código...';
    }
    try {
      const res = await fetch(`${BACKEND_API_URL}/api/auth/verify-2fa`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tempToken: pendingTwoFactorToken, code })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token || !data.user) {
        return showToast(data.error || 'Código 2FA inválido ou expirado.');
      }
      pendingTwoFactorToken = null;
      showLoginStep('login');
      await completeLoginSession(data.token, data.user);
    } catch (_) {
      showToast('Erro ao validar código 2FA.');
    } finally {
      if (btnConfirm) {
        btnConfirm.disabled = false;
        btnConfirm.innerHTML = '<i class="ph ph-check-circle"></i> Confirmar Código e Entrar';
      }
    }
  });

  document.getElementById('btnBackToLoginFrom2fa')?.addEventListener('click', (e) => {
    e.preventDefault();
    pendingTwoFactorToken = null;
    if (code2faInput) code2faInput.value = '';
    showLoginStep('login');
  });

  document.getElementById('btnOpenForgotPassword')?.addEventListener('click', (e) => {
    e.preventDefault();
    const currentUserVal = document.getElementById('loginUsernameInput')?.value.trim() || '';
    const forgotInp = document.getElementById('forgotUserOrEmailInput');
    if (forgotInp && currentUserVal) forgotInp.value = currentUserVal;
    showLoginStep('forgot');
  });

  document.getElementById('btnBackToLoginFromForgot')?.addEventListener('click', (e) => {
    e.preventDefault();
    showLoginStep('login');
  });

  document.getElementById('formRequestPasswordReset')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const identifier = (document.getElementById('forgotUserOrEmailInput')?.value || '').trim();
    const btnSend = document.getElementById('btnSendResetCode');
    if (!identifier) return showToast('Informe seu usuário ou e-mail.');

    if (btnSend) {
      btnSend.disabled = true;
      btnSend.innerHTML = '<i class="ph ph-spinner"></i> Enviando código...';
    }
    try {
      const res = await fetch(`${BACKEND_API_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, username: identifier, email: identifier })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return showToast(data.error || 'Não foi possível enviar o código de recuperação.');
      }
      const confirmForm = document.getElementById('formConfirmPasswordReset');
      const hintEl = document.getElementById('resetCodeSentHint');
      if (confirmForm) confirmForm.style.display = 'block';
      if (hintEl) hintEl.textContent = data.message || 'Código enviado para o e-mail cadastrado. Preencha abaixo para redefinir.';
      document.getElementById('resetCodeInput')?.focus();
      showToast('Código de recuperação enviado!');
    } catch (_) {
      showToast('Erro de conexão com o servidor.');
    } finally {
      if (btnSend) {
        btnSend.disabled = false;
        btnSend.innerHTML = '<i class="ph ph-paper-plane-tilt"></i> Enviar Código por E-mail';
      }
    }
  });

  document.getElementById('formConfirmPasswordReset')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const identifier = (document.getElementById('forgotUserOrEmailInput')?.value || '').trim();
    const code = (document.getElementById('resetCodeInput')?.value || '').trim();
    const newPassword = document.getElementById('resetNewPasswordInput')?.value || '';
    const btnReset = document.getElementById('btnConfirmPasswordReset');

    if (newPassword.length < 4) {
      return showToast('A nova senha deve ter pelo menos 4 caracteres.');
    }
    if (btnReset) {
      btnReset.disabled = true;
      btnReset.innerHTML = '<i class="ph ph-spinner"></i> Redefinindo...';
    }
    try {
      const res = await fetch(`${BACKEND_API_URL}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, username: identifier, email: identifier, code, newPassword })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return showToast(data.error || 'Código inválido ou expirado.');
      }
      e.target.reset();
      document.getElementById('formRequestPasswordReset')?.reset();
      showLoginStep('login');
      const loginUserInp = document.getElementById('loginUsernameInput');
      if (loginUserInp && identifier && !identifier.includes('@')) {
        loginUserInp.value = identifier;
      }
      document.getElementById('loginPasswordInput')?.focus();
      showToast('Senha redefinida com sucesso! Faça login com a nova senha.');
    } catch (_) {
      showToast('Erro de conexão com o servidor.');
    } finally {
      if (btnReset) {
        btnReset.disabled = false;
        btnReset.innerHTML = '<i class="ph ph-lock-key-open"></i> Redefinir Senha';
      }
    }
  });
}

async function completeLoginSession(token, user) {
  authToken = token;
  activeAccount = user;
  localStorage.setItem(STORAGE_KEYS.SESSION_TOKEN, authToken);
  localStorage.setItem(STORAGE_KEYS.SESSION_USER, JSON.stringify(activeAccount));

  const uInp = document.getElementById('loginUsernameInput');
  const pInp = document.getElementById('loginPasswordInput');
  const cInp = document.getElementById('twoFactorCodeInput');
  if (uInp) uInp.value = '';
  if (pInp) pInp.value = '';
  if (cInp) cInp.value = '';

  showLoginStep('login');
  setLoginOverlayVisible(false);
  applyAccountVisibility(activeAccount);
  await CloudSyncEngine.pullState(false);
  if (isCurrentUserAdmin()) await fetchServerUsers();
  renderAll();
  showToast(`Bem-vindo(a), ${activeAccount.displayName || activeAccount.username}!`);
}

function logoutCurrentSession(showMsg = true) {
  activeAccount = null;
  authToken = null;
  pendingTwoFactorToken = null;
  serverUsersList = [];
  localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
  localStorage.removeItem(STORAGE_KEYS.SESSION_TOKEN);
  setMobileSidebarOpen(false);

  const userInput = document.getElementById('loginUsernameInput');
  const passInput = document.getElementById('loginPasswordInput');
  const codeInput = document.getElementById('twoFactorCodeInput');
  if (userInput) userInput.value = '';
  if (passInput) passInput.value = '';
  if (codeInput) codeInput.value = '';

  showLoginStep('login');
  setLoginOverlayVisible(true);
  userInput?.focus();
  if (showMsg) showToast('Logout realizado com sucesso.');
}

async function fetchServerUsers() {
  if (!authToken || !isCurrentUserAdmin()) return;
  try {
    const res = await fetch(`${BACKEND_API_URL}/api/users`, { headers: getAuthHeaders() });
    if (res.status === 401) {
      logoutCurrentSession(false);
      return;
    }
    if (res.ok) {
      const data = await res.json();
      serverUsersList = Array.isArray(data) ? data : (Array.isArray(data.users) ? data.users : []);
      renderAccountsTable();
    }
  } catch (_) {}
}

function initLoginByCredentials() {
  injectPasswordEyeAnd2faBox();
  showLoginStep('login');

  const form = document.getElementById('formLoginSystem');
  const btnSwitch = document.getElementById('btnSwitchUser');
  const btnLogout = document.getElementById('btnLogoutSystem');

  if (activeAccount && authToken) {
    setLoginOverlayVisible(false);
    applyAccountVisibility(activeAccount);
    CloudSyncEngine.pullState(false).then(async () => {
      if (isCurrentUserAdmin()) await fetchServerUsers();
      renderAll();
    });
  } else {
    setLoginOverlayVisible(true);
  }

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('loginUsernameInput').value.trim();
    const password = document.getElementById('loginPasswordInput').value;
    const btnSubmit = document.getElementById('btnSubmitLogin');

    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.innerHTML = '<i class="ph ph-spinner"></i> Autenticando no servidor...';
    }

    try {
      const res = await fetch(`${BACKEND_API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        showToast(data.error || 'Usuário ou senha inválidos.');
      } else if (data.requires2FA && data.tempToken) {
        pendingTwoFactorToken = data.tempToken;
        const hint = document.getElementById('twoFactorDestinationHint');
        const codeInp = document.getElementById('twoFactorCodeInput');
        if (hint) {
          hint.textContent = data.message || `Enviamos um código de 6 dígitos para ${data.maskedEmail || 'o seu e-mail cadastrado'}.`;
        }
        if (codeInp) codeInp.value = '';
        showLoginStep('2fa');
        codeInp?.focus();
        showToast('Código 2FA enviado para seu e-mail!');
      } else if (data.token && data.user) {
        await completeLoginSession(data.token, data.user);
      } else {
        showToast('Resposta inesperada do servidor.');
      }
    } catch (_) {
      showToast('Servidor offline ou acordando. Aguarde 15s e tente novamente.');
    } finally {
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = '<i class="ph ph-sign-in"></i> Entrar no Sistema';
      }
    }
  });

  btnSwitch?.addEventListener('click', () => logoutCurrentSession(false));
  btnLogout?.addEventListener('click', () => logoutCurrentSession(true));

  document.getElementById('btnForceCloudSync')?.addEventListener('click', async () => {
    const ok = await CloudSyncEngine.pushState({ products, clients, sales, warranties, quotes, finEntries });
    showToast(ok ? 'Dados salvos no PostgreSQL!' : 'Salvo localmente (Modo Preview).');
  });

  document.getElementById('btnPullFromCloud')?.addEventListener('click', async () => {
    const ok = await CloudSyncEngine.pullState(true);
    showToast(ok ? 'Pedidos e estoque atualizados da Nuvem!' : 'Não foi possível conectar ao servidor.');
  });

  document.getElementById('formChangeOwnPassword')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const currentPassword = document.getElementById('ownCurrentPassword').value;
    const newPassword = document.getElementById('ownNewPassword').value;
    try {
      const res = await fetch(`${BACKEND_API_URL}/api/users/me/password`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return showToast(data.error || 'Erro ao alterar senha.');
      e.target.reset();
      showToast('Senha atualizada com segurança no banco de dados!');
    } catch (_) {
      showToast('Erro de conexão com o servidor.');
    }
  });

  initAdminAccountCreation();
}

function applyAccountVisibility(account) {
  if (!account) return;
  const adminFlag = isCurrentUserAdmin();
  const stockFlag = hasStockAccess();
  const nameEl = document.getElementById('loggedUserName');
  const roleEl = document.getElementById('loggedUserRole');
  if (nameEl) nameEl.textContent = account.displayName || account.username;
  if (roleEl) roleEl.textContent = adminFlag ? 'Administrador' : (stockFlag ? 'Gerente / Estoque' : 'Vendedor');

  const allowed = getAllowedPermissionsForAccount(account);

  document.querySelectorAll('#sidebarNavMenu [data-perm]').forEach(btn => {
    const reqPerm = btn.getAttribute('data-perm');
    btn.style.display = allowed.includes(reqPerm) ? 'flex' : 'none';
  });

  document.querySelectorAll('.admin-only-metric').forEach(el => {
    el.style.display = adminFlag ? '' : 'none';
  });
  document.querySelectorAll('.admin-only-col').forEach(el => {
    el.style.display = adminFlag ? '' : 'none';
  });

  const anySalesSubVisible = Array.from(document.querySelectorAll('.submenu [data-perm]')).some(
    sub => sub.style.display !== 'none'
  );
  const dropdown = document.querySelector('.nav-dropdown');
  if (dropdown) {
    dropdown.style.display = anySalesSubVisible ? 'flex' : 'none';
  }

  ['modalSellerSelect', 'fastPdvSeller', 'quoteSellerSelect'].forEach(id => {
    const inp = document.getElementById(id);
    if (inp) inp.value = (account.displayName || account.username).toUpperCase();
  });

  navigateToSection('dashboard', 'Dashboard');
}

function initAdminAccountCreation() {
  const form = document.getElementById('formCreateLoginAccount');
  const btnClear = document.getElementById('btnCancelEditAccount');

  if (form && !document.getElementById('accEmailInput')) {
    const nameInput = document.getElementById('accDisplayNameInput');
    const emailGroup = document.createElement('div');
    emailGroup.className = 'form-group';
    emailGroup.innerHTML = `<label for="accEmailInput">E-mail do Usuário (para 2FA e recuperação):</label><input type="email" id="accEmailInput" placeholder="usuario@gmail.com" />`;
    if (nameInput?.parentElement) {
      nameInput.parentElement.insertAdjacentElement('afterend', emailGroup);
    }
  }

  btnClear?.addEventListener('click', () => {
    form?.reset();
    const editIdEl = document.getElementById('editAccountId');
    if (editIdEl) editIdEl.value = '';
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!isCurrentUserAdmin()) return showToast('Apenas o Administrador pode criar ou editar logins.');

    const editId = document.getElementById('editAccountId')?.value || '';
    const username = document.getElementById('accUsernameInput').value.trim();
    const password = document.getElementById('accPasswordInput').value;
    const displayName = document.getElementById('accDisplayNameInput').value.trim() || username;
    const email = (document.getElementById('accEmailInput')?.value || '').trim();
    const isAdmin = document.getElementById('accRoleTypeInput').value === 'admin';

    if (!editId && !password) return showToast('Defina uma senha para o novo usuário.');

    const checkedPerms = Array.from(document.querySelectorAll('.acc-perm-chk:checked')).map(c => c.value);
    const permissions = isAdmin
      ? ['dashboard', 'pdv', 'consulta_estoque', 'envios', 'clientes', 'historico_vendas', 'estoque', 'ferramentas', 'etiquetas', 'recompra', 'orcamentos', 'garantias', 'trocas', 'financeiro', 'admin_only']
      : checkedPerms.filter(p => p !== 'admin_only');

    try {
      const url = editId
        ? `${BACKEND_API_URL}/api/users/${editId}/permissions`
        : `${BACKEND_API_URL}/api/users`;
      const method = editId ? 'PUT' : 'POST';
      const bodyPayload = editId
        ? { displayName, email, permissions }
        : { username, password, displayName, email, isAdmin, permissions };

      const res = await fetch(url, {
        method,
        headers: getAuthHeaders(),
        body: JSON.stringify(bodyPayload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return showToast(data.error || 'Erro ao salvar usuário.');

      showToast(editId ? 'Usuário atualizado no PostgreSQL!' : 'Novo login criado com segurança no PostgreSQL!');
      form.reset();
      const editIdEl = document.getElementById('editAccountId');
      if (editIdEl) editIdEl.value = '';
      await fetchServerUsers();
    } catch (_) {
      showToast('Erro de conexão com o servidor.');
    }
  });
}

function renderAccountsTable() {
  const tbody = document.getElementById('tableAccountsList');
  if (!tbody) return;
  if (!Array.isArray(serverUsersList) || serverUsersList.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">Nenhum usuário adicional cadastrado no PostgreSQL.</td></tr>';
    return;
  }
  const esc = typeof escapeHtml === 'function'
    ? escapeHtml
    : (v) => String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

  tbody.innerHTML = serverUsersList.map(acc => `
    <tr>
      <td><strong>${esc(acc.username)}</strong><br><small style="color:var(--text-muted);">${esc(acc.email) || 'Sem e-mail 2FA'}</small></td>
      <td>${esc(acc.displayName)}</td>
      <td>${acc.isAdmin ? '<span class="badge-tag badge-warning">Administrador</span>' : '<span class="badge-tag badge-info">Usuário</span>'}</td>
      <td>${(acc.permissions || []).filter(p => p !== 'admin_only').map(p => `<span class="badge-tag badge-info">${esc(String(p).toUpperCase())}</span>`).join(' ')}</td>
      <td style="display:flex; gap:0.35rem;">
        <button type="button" class="btn-sm btn-blue" onclick="editLoginAccount(${Number(acc.id)})">Editar</button>
        ${String(acc.username || '').toLowerCase() !== 'admin' ? `<button type="button" class="btn-sm btn-danger" onclick="removeLoginAccount(${Number(acc.id)})">Excluir</button>` : ''}
      </td>
    </tr>
  `).join('');
}

window.editLoginAccount = function (id) {
  if (!isCurrentUserAdmin()) return;
  const acc = serverUsersList.find(a => Number(a.id) === Number(id));
  if (!acc) return;
  const editIdEl = document.getElementById('editAccountId');
  if (editIdEl) editIdEl.value = acc.id;
  document.getElementById('accUsernameInput').value = acc.username;
  document.getElementById('accPasswordInput').value = '';
  document.getElementById('accDisplayNameInput').value = acc.displayName;
  const emailInp = document.getElementById('accEmailInput');
  if (emailInp) emailInp.value = acc.email || '';
  document.getElementById('accRoleTypeInput').value = acc.isAdmin ? 'admin' : 'user';
  document.querySelectorAll('.acc-perm-chk').forEach(chk => {
    chk.checked = (acc.permissions || []).includes(chk.value);
  });
};

window.removeLoginAccount = async function (id) {
  if (!isCurrentUserAdmin()) return;
  if (!confirm('Deseja realmente excluir este usuário?')) return;
  try {
    const res = await fetch(`${BACKEND_API_URL}/api/users/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });
    if (res.ok) {
      showToast('Usuário removido.');
      await fetchServerUsers();
    } else {
      const data = await res.json().catch(() => ({}));
      showToast(data.error || 'Não foi possível excluir o usuário.');
    }
  } catch (_) {
    showToast('Erro de conexão com o servidor.');
  }
};
window.closeAllGithubActionMenus = function () {
  document.querySelectorAll('.gm-gh-dropdown.open').forEach((menu) => {
    menu.classList.remove('open');
  });
};

// ============================================================================
// 4. INICIALIZAÇÃO GERAL
// ============================================================================
function initGlobalKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (typeof window.closeAllGithubActionMenus === 'function') {
        window.closeAllGithubActionMenus();
      }
      document.querySelectorAll('.modal-overlay.active').forEach(modal => {
        if (modal.id !== 'loginScreenOverlay') {
          modal.classList.remove('active');
        }
      });
      setMobileSidebarOpen(false);
    }
  });
}

function safeCall(fnName, ...args) {
  const fn = window[fnName] ?? (typeof globalThis[fnName] === 'function' ? globalThis[fnName] : null);
  if (typeof fn === 'function') {
    return fn(...args);
  }
}

function startApp() {
  safeCall('injectLayoutAndActionStyles');
  safeCall('applyBrandLogoEverywhere');
  safeCall('initMobileSidebarToggle');
  safeCall('initGlobalKeyboardShortcuts');
  safeCall('initLoginByCredentials');
  safeCall('ensureCommercialStockSubtabInMenuAndSection');
  safeCall('initNavigation');
  safeCall('initSalesAndPdv');
  safeCall('initEditSaleModule');
  safeCall('initViewSaleModule');
  safeCall('initViewStockProductModule');
  safeCall('initOrderObsModule');
  safeCall('initOrderTrackingModule');
  safeCall('initShipmentsModule');
  safeCall('initNuvemshopImportModule');
  safeCall('initThermalLabelsModule');
  safeCall('initQuotesModule');
  safeCall('initWarrantiesAndFiscalModule');
  safeCall('initSimulators');
  safeCall('initClientsModule');
  safeCall('initStockModule');
  safeCall('initCommercialStockCatalogModule');
  safeCall('initRmaModule');
  safeCall('initFinanceModule');
  safeCall('initCashAndTools');
  safeCall('syncSalesToFinanceEntries');
  safeCall('renderAll');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startApp);
} else {
  startApp();
}

function renderAll() {
  safeCall('renderDashboard');
  safeCall('renderShipments');
  safeCall('renderSales');
  safeCall('renderQuickStock');
  safeCall('renderCommercialStockCatalog');
  safeCall('renderRecompraAndBatches');
  safeCall('renderQuotes');
  safeCall('renderWarranties');
  safeCall('renderClients');
  safeCall('renderStock');
  safeCall('renderRma');
  safeCall('renderFinance');
  safeCall('renderAccountsTable');
  safeCall('populateSelectDropdowns');
  safeCall('updateTaxSimulator');
  safeCall('updateUpgradeSimulator');
}

// ============================================================================
// SUBABA "CONSULTA DE ESTOQUE" DENTRO DA ABA "COMERCIAL" (SEM EDIÇÃO / CUSTO / MARGEM)
// ============================================================================
function ensureCommercialStockSubtabInMenuAndSection() {
  const submenu = document.querySelector('.nav-dropdown .submenu');
  if (submenu && !submenu.querySelector('[data-target="consulta_estoque"]')) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'submenu-item';
    btn.setAttribute('data-target', 'consulta_estoque');
    btn.setAttribute('data-perm', 'consulta_estoque');
    btn.innerHTML = `<i class="ph ph-magnifying-glass"></i><span>Consulta de Estoque</span>`;

    const pdvBtn = submenu.querySelector('[data-target="pdv"]');
    if (pdvBtn) {
      pdvBtn.insertAdjacentElement('afterend', btn);
    } else {
      submenu.prepend(btn);
    }
  }

  const mainContainer = document.getElementById('pdv')?.parentElement
    || document.querySelector('.content-section')?.parentElement
    || document.querySelector('main');

  if (mainContainer && !document.getElementById('consulta_estoque')) {
    const sec = document.createElement('section');
    sec.id = 'consulta_estoque';
    sec.className = 'content-section';
    sec.innerHTML = `
      <div class="section-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.6rem; margin-bottom:0.85rem;">
        <div>
          <h3 style="margin:0; font-size:1.05rem;">Consulta de Estoque (Visão Comercial)</h3>
          <small style="color:var(--text-muted);">Consulta somente leitura de itens disponíveis, categorias, volumes e validades.</small>
        </div>
        <span class="badge-tag badge-info"><i class="ph ph-eye"></i> Somente Consulta</span>
      </div>

      <div class="grid-3" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:0.7rem; margin-bottom:0.85rem;">
        <div class="stat-card" style="background:rgba(255,255,255,0.02); border:1px solid var(--border, #252a34); border-left:3px solid #34d399; border-radius:10px; padding:0.75rem 0.9rem;">
          <small style="color:var(--text-muted); display:block; font-size:0.75rem;">Itens Disponíveis</small>
          <strong id="comStockAvailSkus" style="font-size:1.25rem; color:#34d399;">0</strong>
        </div>
        <div class="stat-card" style="background:rgba(255,255,255,0.02); border:1px solid var(--border, #252a34); border-left:3px solid #60a5fa; border-radius:10px; padding:0.75rem 0.9rem;">
          <small style="color:var(--text-muted); display:block; font-size:0.75rem;">Unidades em Estoque</small>
          <strong id="comStockAvailUnits" style="font-size:1.25rem; color:#f3f4f6;">0</strong>
        </div>
        <div class="stat-card" style="background:rgba(255,255,255,0.02); border:1px solid var(--border, #252a34); border-left:3px solid #fbbf24; border-radius:10px; padding:0.75rem 0.9rem;">
          <small style="color:var(--text-muted); display:block; font-size:0.75rem;">Decantes Disponíveis</small>
          <strong id="comStockDecantsCount" style="font-size:1.25rem; color:#fbbf24;">0</strong>
        </div>
      </div>

      <div class="card" style="background:rgba(255,255,255,0.02); border:1px solid var(--border, #252a34); border-radius:10px; padding:0.85rem; margin-bottom:0.85rem;">
        <div class="form-row" style="display:flex; gap:0.6rem; flex-wrap:wrap; align-items:flex-end;">
          <div class="form-group" style="flex:1 1 200px; margin:0;">
            <label for="comStockSearchInput">Buscar fragrância ou código:</label>
            <input type="text" id="comStockSearchInput" placeholder="Ex: Creed, 10ml, Árabe..." />
          </div>
          <div class="form-group" style="min-width:155px; margin:0;">
            <label for="comStockCategoryFilter">Categoria:</label>
            <select id="comStockCategoryFilter">
              <option value="todos">Todas as categorias</option>
              <option value="Decant">Decant</option>
              <option value="Árabe">Árabe</option>
              <option value="Nicho">Nicho</option>
              <option value="Importado">Importado</option>
            </select>
          </div>
          <div class="form-group" style="width:135px; margin:0;">
            <label for="comStockMaxPriceInput">Até R$ (Máx.):</label>
            <input type="number" id="comStockMaxPriceInput" min="0" step="1" placeholder="Ex: 250" />
          </div>
          <div class="form-group" style="min-width:160px; margin:0;">
            <label for="comStockSortSelect">Ordenar preço:</label>
            <select id="comStockSortSelect">
              <option value="default">Padrão</option>
              <option value="price_asc">Menor preço</option>
              <option value="price_desc">Maior preço</option>
            </select>
          </div>
          <button type="button" id="btnClearComStockFilters" class="btn-sm">Limpar</button>
        </div>

        <div class="gm-seg-filters-row">
          <div class="gm-seg-group">
            <label>Tipo de Produto</label>
            <div class="gm-seg-pills" id="comCatalogFormatPills">
              <button type="button" class="gm-seg-btn ${commercialCatalogFormatFilter === 'all' ? 'active' : ''}" data-val="all">Todos</button>
              <button type="button" class="gm-seg-btn ${commercialCatalogFormatFilter === 'decant' ? 'active' : ''}" data-val="decant">Decantes</button>
              <button type="button" class="gm-seg-btn ${commercialCatalogFormatFilter === 'bottle' ? 'active' : ''}" data-val="bottle">Frascos Completos</button>
            </div>
          </div>

          <div class="gm-seg-group">
            <label>Disponibilidade</label>
            <div class="gm-seg-pills" id="comCatalogAvailPills">
              <button type="button" class="gm-seg-btn ${commercialCatalogOnlyAvailable ? 'active' : ''}" data-val="yes">Apenas Disponíveis (&gt; 0)</button>
              <button type="button" class="gm-seg-btn ${!commercialCatalogOnlyAvailable ? 'active' : ''}" data-val="all">Mostrar Esgotados</button>
            </div>
          </div>
        </div>
      </div>

      <div class="table-responsive">
        <table>
          <thead>
            <tr>
              <th>CÓD.</th>
              <th>FRAGRÂNCIA / DECANT</th>
              <th>FORMATO</th>
              <th>CATEGORIA / VOL.</th>
              <th>VALIDADE</th>
              <th>PREÇO VENDA</th>
              <th>DISPONÍVEL</th>
              <th>AÇÕES</th>
            </tr>
          </thead>
          <tbody id="tableCommercialStockCatalog"></tbody>
        </table>
      </div>
    `;
    mainContainer.appendChild(sec);
  }
}

function initCommercialStockCatalogModule() {
  ensureCommercialStockSubtabInMenuAndSection();

  document.getElementById('comStockSearchInput')?.addEventListener('input', renderCommercialStockCatalog);
  document.getElementById('comStockCategoryFilter')?.addEventListener('change', renderCommercialStockCatalog);
  document.getElementById('comStockMaxPriceInput')?.addEventListener('input', (e) => {
    commercialCatalogMaxPrice = e.target.value;
    renderCommercialStockCatalog();
  });
  document.getElementById('comStockSortSelect')?.addEventListener('change', (e) => {
    commercialCatalogSortBy = e.target.value || 'default';
    renderCommercialStockCatalog();
  });

  document.querySelectorAll('#comCatalogFormatPills .gm-seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      commercialCatalogFormatFilter = btn.getAttribute('data-val') || 'all';
      document.querySelectorAll('#comCatalogFormatPills .gm-seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderCommercialStockCatalog();
    });
  });

  document.querySelectorAll('#comCatalogAvailPills .gm-seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      commercialCatalogOnlyAvailable = (btn.getAttribute('data-val') || 'yes') === 'yes';
      document.querySelectorAll('#comCatalogAvailPills .gm-seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderCommercialStockCatalog();
    });
  });

  document.getElementById('btnClearComStockFilters')?.addEventListener('click', () => {
    const sInp = document.getElementById('comStockSearchInput');
    const cSel = document.getElementById('comStockCategoryFilter');
    const pInp = document.getElementById('comStockMaxPriceInput');
    const sortSel = document.getElementById('comStockSortSelect');
    if (sInp) sInp.value = '';
    if (cSel) cSel.value = 'todos';
    if (pInp) pInp.value = '';
    if (sortSel) sortSel.value = 'default';
    commercialCatalogMaxPrice = '';
    commercialCatalogSortBy = 'default';
    commercialCatalogFormatFilter = 'all';
    commercialCatalogOnlyAvailable = true;
    document.querySelectorAll('#comCatalogFormatPills .gm-seg-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-val') === 'all'));
    document.querySelectorAll('#comCatalogAvailPills .gm-seg-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-val') === 'yes'));
    renderCommercialStockCatalog();
  });
}

function renderCommercialStockCatalog() {
  ensureCommercialStockSubtabInMenuAndSection();
  const tbody = document.getElementById('tableCommercialStockCatalog');
  if (!tbody) return;

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const availItems = products.filter(p => (Number(p.qty) || 0) > 0);
  const availUnits = availItems.reduce((acc, p) => acc + (Number(p.qty) || 0), 0);
  const availDecants = availItems.filter(p => isDecantProduct(p)).length;

  setTxt('comStockAvailSkus', availItems.length);
  setTxt('comStockAvailUnits', availUnits);
  setTxt('comStockDecantsCount', availDecants);

  const term = (document.getElementById('comStockSearchInput')?.value || '').toLowerCase().trim();
  const cat = document.getElementById('comStockCategoryFilter')?.value || 'todos';
  const maxPriceRaw = String(commercialCatalogMaxPrice || '').replace(',', '.').trim();
  const maxPriceNum = maxPriceRaw !== '' ? parseFloat(maxPriceRaw) : null;
  const hasMaxPrice = maxPriceNum !== null && Number.isFinite(maxPriceNum) && maxPriceNum >= 0;

  const filtered = products.filter(p => {
    const qtyNum = Number(p.qty) || 0;
    const priceNum = Number(p.price) || 0;
    const isDecant = isDecantProduct(p);

    const matchTerm = !term
      || String(p.name || '').toLowerCase().includes(term)
      || String(p.id || '').toLowerCase().includes(term)
      || String(p.condition || '').toLowerCase().includes(term)
      || String(p.battery || '').toLowerCase().includes(term);

    const matchCat = cat === 'todos' || p.condition === cat;
    const matchFormat = commercialCatalogFormatFilter === 'all'
      || (commercialCatalogFormatFilter === 'decant' && isDecant)
      || (commercialCatalogFormatFilter === 'bottle' && !isDecant);
    const matchAvail = !commercialCatalogOnlyAvailable || qtyNum > 0;
    const matchMaxPrice = !hasMaxPrice || priceNum <= maxPriceNum;

    return matchTerm && matchCat && matchFormat && matchAvail && matchMaxPrice;
  });

  if (commercialCatalogSortBy === 'price_asc') {
    filtered.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
  } else if (commercialCatalogSortBy === 'price_desc') {
    filtered.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:var(--text-muted); padding:1.2rem;">Nenhuma fragrância disponível para o filtro selecionado.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(p => {
    const qtyNum = Number(p.qty) || 0;
    const isDecant = isDecantProduct(p);
    const formatBadge = isDecant
      ? `<span class="badge-tag badge-warning">Decant</span>`
      : `<span class="badge-tag badge-info">Frasco Completo</span>`;
    const qtyBadge = qtyNum > 0
      ? `<span class="badge-tag badge-receita">${qtyNum} un.</span>`
      : `<span class="badge-tag badge-despesa">Esgotado</span>`;
    const expiryBadge = renderCriticalExpiryBadge(p.expiry);

    return `
      <tr>
        <td><strong>${p.id}</strong></td>
        <td><strong>${p.name}</strong></td>
        <td>${formatBadge}</td>
        <td>
          <span>${p.condition || 'Produto'}</span>
          ${p.battery ? `<small style="color:var(--text-muted); margin-left:4px;">• ${p.battery}</small>` : ''}
        </td>
        <td style="white-space:nowrap;">${formatDateSafe(p.expiry)}${expiryBadge}</td>
        <td><strong style="color:#34d399;">${fmtBRL(p.price)}</strong></td>
        <td>${qtyBadge}</td>
        <td style="white-space:nowrap; display:flex; gap:0.35rem; align-items:center;">
          <button type="button" class="btn-sm" title="Copiar resumo para WhatsApp" onclick="copyCommercialItemSummary('${p.id}')">
            <i class="ph ph-copy"></i> Copiar
          </button>
          <button type="button" class="btn-sm btn-green" ${qtyNum <= 0 ? 'disabled' : ''} onclick="quickAddToPdv('${p.id}')">
            <i class="ph ph-shopping-cart"></i> Vender
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

// ============================================================================
// 5. NAVEGAÇÃO SPA
// ============================================================================
function openFinanceSubmenu() {
  const finSub = document.querySelector('#sidebarNavMenu [data-target="financeiro"]');
  const finDropdown = finSub?.closest('.nav-dropdown');
  const finSubmenu = finDropdown?.querySelector('.submenu');

  if (finDropdown) {
    finDropdown.classList.add('open');
  }
  if (finSubmenu) {
    finSubmenu.style.display = 'flex';
    finSubmenu.style.flexDirection = 'column';
    finSubmenu.querySelectorAll('.submenu-item').forEach(item => {
      item.style.display = 'flex';
    });
  }
}

function applyFinanceSubtab(finSubtab) {
  const mode = finSubtab === 'control' ? 'control' : 'overview';
  const overviewPart = document.getElementById('gmFinanceOverviewPart');
  const controlPart = document.getElementById('gmFinanceControlSubtab');

  if (overviewPart) {
    overviewPart.classList.toggle('active-part', mode === 'overview');
    overviewPart.style.display = mode === 'overview' ? 'block' : 'none';
  }
  if (controlPart) {
    controlPart.classList.toggle('active-part', mode === 'control');
    controlPart.style.display = mode === 'control' ? 'block' : 'none';
  }
}

window.navigateToSection = function (targetId, labelText, finSubtab) {
  if (!targetId) return;

  document.querySelectorAll('.nav-item, .submenu-item').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.content-section').forEach(s => {
    s.classList.remove('active');
    s.style.display = 'none';
  });

  let activeBtn = null;
  if (targetId === 'financeiro' && finSubtab) {
    activeBtn = document.querySelector(`.submenu-item[data-target="financeiro"][data-fin-nav="${finSubtab}"]`);
  }
  if (!activeBtn) {
    activeBtn = document.querySelector(`.nav-item[data-target="${targetId}"], .submenu-item[data-target="${targetId}"]`);
  }

  if (activeBtn) {
    activeBtn.classList.add('active');
    const parentDropdown = activeBtn.closest('.nav-dropdown');
    if (parentDropdown) {
      parentDropdown.classList.add('open');
      const sub = parentDropdown.querySelector('.submenu');
      if (sub) {
        sub.style.display = 'flex';
        sub.style.flexDirection = 'column';
      }
    }
  }

  const targetSection = document.getElementById(targetId);
  if (targetSection) {
    targetSection.classList.add('active');
    targetSection.style.display = 'block';
  }

  const pageTitle = document.getElementById('pageTitle');
  if (pageTitle && labelText) pageTitle.textContent = labelText;

  if (typeof setMobileSidebarOpen === 'function') {
    setMobileSidebarOpen(false);
  }

  if (targetId === 'estoque' && typeof renderStock === 'function') renderStock();
  if (targetId === 'consulta_estoque' && typeof renderCommercialStockCatalog === 'function') renderCommercialStockCatalog();
  if (targetId === 'clientes' && typeof renderClients === 'function') renderClients();
  if (targetId === 'financeiro') {
    const resolvedSubtab = finSubtab || activeBtn?.getAttribute('data-fin-nav') || 'overview';
    if (typeof syncSalesToFinanceEntries === 'function') syncSalesToFinanceEntries();
    if (typeof renderFinance === 'function') renderFinance();
    applyFinanceSubtab(resolvedSubtab);
    openFinanceSubmenu();

    document.querySelectorAll('#sidebarNavMenu .nav-item, #sidebarNavMenu .submenu-item').forEach(el => {
      el.classList.remove('active');
    });
    const targetSubBtn = document.querySelector(
      `#sidebarNavMenu .submenu-item[data-target="financeiro"][data-fin-nav="${resolvedSubtab}"]`
    );
    if (targetSubBtn) {
      targetSubBtn.classList.add('active');
    }
  }
};

function initNavigation() {
  document.querySelectorAll('.dropdown-toggle').forEach(toggle => {
    if (toggle.dataset.navBound === '1') return;
    toggle.dataset.navBound = '1';

    toggle.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();

      const dropdown = toggle.closest('.nav-dropdown');
      const finSub = dropdown?.querySelector('[data-target="financeiro"]');

      if (finSub) {
        openFinanceSubmenu();
        const subtab = finSub.getAttribute('data-fin-nav') || 'overview';
        const span = finSub.querySelector('span');
        const label = span ? span.textContent.trim() : 'Visão Geral & Extrato';
        window.navigateToSection('financeiro', label, subtab);
        openFinanceSubmenu();
        return;
      }

      if (dropdown) {
        const willOpen = !dropdown.classList.contains('open');
        dropdown.classList.toggle('open', willOpen);
        const sub = dropdown.querySelector('.submenu');
        if (sub) {
          sub.style.display = willOpen ? 'flex' : 'none';
          sub.style.flexDirection = 'column';
        }
      }
    }, true);
  });

  document.querySelectorAll('.nav-item[data-target], .submenu-item[data-target]').forEach(btn => {
    if (btn.dataset.navBound === '1') return;
    btn.dataset.navBound = '1';

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const targetId = btn.getAttribute('data-target');
      const finSubtab = btn.getAttribute('data-fin-nav') || undefined;
      const span = btn.querySelector('span');
      const label = span ? span.textContent.trim() : 'GRUPO MISTER';
      window.navigateToSection(targetId, label, finSubtab);
    });
  });

  const sidebarSearchInput = document.getElementById('sidebarMenuSearch');
  if (sidebarSearchInput && sidebarSearchInput.dataset.navBound !== '1') {
    sidebarSearchInput.dataset.navBound = '1';

    sidebarSearchInput.addEventListener('input', () => {
      const q = sidebarSearchInput.value.toLowerCase().trim();
      if (q) {
        document.querySelectorAll('#sidebarNavMenu .nav-dropdown').forEach(dropdown => {
          dropdown.classList.add('open');
          const sub = dropdown.querySelector('.submenu');
          if (sub) {
            sub.style.display = 'flex';
            sub.style.flexDirection = 'column';
          }
        });
      }
      const allowed = typeof getAllowedPermissionsForAccount === 'function'
        ? getAllowedPermissionsForAccount(activeAccount)
        : [];

      document.querySelectorAll('#sidebarNavMenu .nav-item[data-target], #sidebarNavMenu .submenu-item').forEach(btn => {
        const reqPerm = btn.getAttribute('data-perm');
        if (reqPerm && allowed.length && !allowed.includes(reqPerm)) {
          btn.style.display = 'none';
          return;
        }
        const text = btn.textContent.toLowerCase();
        btn.style.display = (!q || text.includes(q)) ? 'flex' : 'none';
      });
    });
  }
}

// ============================================================================
// STATUS, OBSERVAÇÃO, RASTREIO & EXCLUSÃO DE VENDA
// ============================================================================
function getOrderStatusClass(status) {
  switch (status) {
    case 'Separado': return 'st-separado';
    case 'Enviado': return 'st-enviado';
    case 'Entregue': return 'st-entregue';
    default: return 'st-separacao';
  }
}

function getOrderStatusBadgeClass(status) {
  switch (status) {
    case 'Separado': return 'badge-info';
    case 'Enviado': return 'badge-motoboy';
    case 'Entregue': return 'badge-receita';
    default: return 'badge-warning';
  }
}

function renderStatusSelectControl(saleId, status) {
  const st = status || 'Em Separação';
  return `
    <select class="status-inline-select ${getOrderStatusClass(st)}" onchange="updateSaleOrderStatus('${saleId}', this.value)">
      <option value="Em Separação" ${st === 'Em Separação' ? 'selected' : ''}>Em Separação</option>
      <option value="Separado" ${st === 'Separado' ? 'selected' : ''}>Separado</option>
      <option value="Enviado" ${st === 'Enviado' ? 'selected' : ''}>Enviado</option>
      <option value="Entregue" ${st === 'Entregue' ? 'selected' : ''}>Entregue</option>
    </select>
  `;
}

window.updateSaleOrderStatus = function (saleId, newStatus) {
  const sale = sales.find(s => String(s.id) === String(saleId));
  if (!sale) return;
  sale.orderStatus = newStatus;
  sale.shippingPacked = (newStatus !== 'Em Separação');
  saveAll();
  renderAll();
  showToast(`Pedido #${sale.id} atualizado para "${newStatus}".`);
};

window.deleteSaleRecord = async function (saleId) {
  if (!confirm(`Deseja realmente apagar a compra/venda #${saleId}?`)) return;
  const restore = confirm('Deseja devolver os itens dessa compra para o estoque?');

  if (authToken) {
    try {
      const res = await fetch(`${BACKEND_API_URL}/api/sales/${encodeURIComponent(saleId)}?restoreStock=${restore ? 'true' : 'false'}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      if (!res.ok) {
        showToast('Não foi possível apagar a venda no servidor.');
        return;
      }
      await CloudSyncEngine.pullState(false);
    } catch (_) {
      showToast('Erro de conexão ao apagar a venda no servidor.');
      return;
    }
  } else {
    sales = sales.filter(s => String(s.id) !== String(saleId));
    finEntries = finEntries.filter(f => String(f.autoSaleId || '') !== String(saleId));
    persistLocalOnly();
  }

  renderAll();
  showToast(`Venda #${saleId} removida.`);
};

function initOrderObsModule() {
  const overlay = document.getElementById('orderObsModalOverlay');
  document.getElementById('btnCloseObsModal')?.addEventListener('click', () => overlay.classList.remove('active'));
  document.getElementById('btnCancelObsModal')?.addEventListener('click', () => overlay.classList.remove('active'));

  document.getElementById('formOrderObs')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const saleId = document.getElementById('obsSaleId').value;
    const sale = sales.find(s => String(s.id) === String(saleId));
    if (!sale) return;
    sale.observation = document.getElementById('obsSaleTextarea').value.trim();
    saveAll();
    renderAll();
    overlay.classList.remove('active');
    showToast(`Observação salva no pedido #${sale.id}!`);
  });
}

window.openOrderObsModal = function (saleId) {
  const sale = sales.find(s => String(s.id) === String(saleId));
  if (!sale) return;
  document.getElementById('obsSaleHeaderId').textContent = sale.id;
  document.getElementById('obsSaleId').value = sale.id;
  document.getElementById('obsSaleTextarea').value = sale.observation || '';
  document.getElementById('orderObsModalOverlay').classList.add('active');
};

function initOrderTrackingModule() {
  const overlay = document.getElementById('trackingModalOverlay');
  document.getElementById('btnCloseTrackingModal')?.addEventListener('click', () => overlay.classList.remove('active'));
  document.getElementById('btnCancelTrackingModal')?.addEventListener('click', () => overlay.classList.remove('active'));

  document.getElementById('formOrderTracking')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const saleId = document.getElementById('trackingSaleId').value;
    const sale = sales.find(s => String(s.id) === String(saleId));
    if (!sale) return;
    sale.trackingCode = document.getElementById('trackingCodeInput').value.trim().toUpperCase();
    saveAll();
    renderAll();
    overlay.classList.remove('active');
    showToast(`Rastreio salvo no pedido #${sale.id}!`);
  });
}

window.openOrderTrackingModal = function (saleId) {
  const sale = sales.find(s => String(s.id) === String(saleId));
  if (!sale) return;
  document.getElementById('trackingSaleHeaderId').textContent = sale.id;
  document.getElementById('trackingSaleId').value = sale.id;
  document.getElementById('trackingCodeInput').value = sale.trackingCode || '';
  document.getElementById('trackingModalOverlay').classList.add('active');
};

// ============================================================================
// MÓDULO DE ENVIOS & SEPARAÇÃO
// ============================================================================
function initShipmentsModule() {
  ['shippingSearchInput', 'shippingMethodFilter', 'shippingStatusFilter'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', renderShipments);
    document.getElementById(id)?.addEventListener('change', renderShipments);
  });
}

function renderShipments() {
  const shippingOrders = sales.filter(s => s.shippingMethod === 'Motoboy' || s.shippingMethod === 'Correios');
  const pendingOrders = shippingOrders.filter(s => (s.orderStatus || 'Em Separação') === 'Em Separação');
  const pendingMotoboy = pendingOrders.filter(s => s.shippingMethod === 'Motoboy').length;
  const pendingCorreios = pendingOrders.filter(s => s.shippingMethod === 'Correios').length;
  const doneOrders = shippingOrders.filter(s => (s.orderStatus || 'Em Separação') !== 'Em Separação').length;

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('shipMetricPending', pendingOrders.length);
  setTxt('shipMetricMotoboy', pendingMotoboy);
  setTxt('shipMetricCorreios', pendingCorreios);
  setTxt('shipMetricDone', doneOrders);
  setTxt('dashPendingShipments', `${pendingOrders.length} pedido(s)`);

  const sideBadge = document.getElementById('sidebarEnviosBadge');
  const topBtn = document.getElementById('btnTopbarShippingAlert');
  const topCount = document.getElementById('topbarShippingCount');
  const allowed = getAllowedPermissionsForAccount(activeAccount);

  if (sideBadge) {
    sideBadge.textContent = pendingOrders.length;
    sideBadge.style.display = pendingOrders.length > 0 ? 'inline-block' : 'none';
  }
  if (topBtn && topCount) {
    topCount.textContent = pendingOrders.length;
    topBtn.style.display = (pendingOrders.length > 0 && allowed.includes('envios')) ? 'inline-flex' : 'none';
  }

  const term = (document.getElementById('shippingSearchInput')?.value || '').toLowerCase();
  const methodFilter = document.getElementById('shippingMethodFilter')?.value || 'todos';
  const statusFilter = document.getElementById('shippingStatusFilter')?.value || 'todos';

  const filtered = shippingOrders.filter(s => {
    const st = s.orderStatus || 'Em Separação';
    const matchTerm = String(s.id).includes(term) || (s.client || '').toLowerCase().includes(term) || (s.items || '').toLowerCase().includes(term) || (s.trackingCode || '').toLowerCase().includes(term);
    const matchMethod = methodFilter === 'todos' || s.shippingMethod === methodFilter;
    const matchStatus = statusFilter === 'todos'
      || (statusFilter === 'pendentes' && st === 'Em Separação')
      || (statusFilter === 'separados' && st !== 'Em Separação');
    return matchTerm && matchMethod && matchStatus;
  });

  const tbody = document.getElementById('tableShipmentsList');
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:var(--text-muted); padding:1.25rem;">Nenhum pedido de envio encontrado para este filtro.</td></tr>`;
    return;
  }

  const toSeparateRows = filtered.filter(s => (s.orderStatus || 'Em Separação') === 'Em Separação');
  const alreadySeparatedRows = filtered.filter(s => (s.orderStatus || 'Em Separação') !== 'Em Separação');

  const renderShipmentRow = (s) => {
    const st = s.orderStatus || 'Em Separação';
    const methodBadge = s.shippingMethod === 'Motoboy'
      ? `<span class="badge-tag badge-motoboy"><i class="ph ph-moped"></i> Motoboy</span>`
      : `<span class="badge-tag badge-correios"><i class="ph ph-package"></i> Correios</span>`;
    const channelBadge = s.type === 'Online / Nuvemshop'
      ? `<span class="badge-tag badge-nuvem">Nuvemshop</span>`
      : `<span class="badge-tag badge-info">Loja Física</span>`;
    const hasTrack = Boolean(s.trackingCode && s.trackingCode.trim().length > 0);
    const sepTag = st === 'Em Separação'
      ? `<span class="badge-tag badge-warning gm-sep-tag">A Separar</span>`
      : `<span class="badge-tag badge-receita gm-sep-tag">Separado</span>`;

    return `
      <tr>
        <td>
          <div class="gm-status-cell-wrap">
            ${renderStatusSelectControl(s.id, st)}
            ${sepTag}
          </div>
        </td>
        <td style="white-space:nowrap;"><strong>#${s.id}</strong></td>
        <td style="white-space:nowrap;">${channelBadge}</td>
        <td style="white-space:nowrap;">${s.date}</td>
        <td style="white-space:nowrap;">${methodBadge}</td>
        <td>
          <strong>${s.client}</strong>
          ${s.shippingNotes ? `<div style="font-size:0.74rem; color:var(--text-muted);">${s.shippingNotes}</div>` : ''}
          ${s.observation ? `<div style="font-size:0.72rem; color:#fbbf24; margin-top:2px;"><i class="ph ph-note"></i> ${s.observation}</div>` : ''}
        </td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn-sm ${hasTrack ? 'btn-green' : ''}" onclick="openOrderTrackingModal('${s.id}')">
            <i class="ph ph-barcode"></i> ${hasTrack ? `<code>${s.trackingCode}</code>` : '+ Rastreio'}
          </button>
        </td>
        <td><strong>${s.items}</strong></td>
      </tr>
    `;
  };

  let html = '';
  if (toSeparateRows.length > 0) {
    html += `<tr><td colspan="8" style="background:rgba(245,158,11,0.14); color:#fbbf24; font-weight:700;">⏳ PARA SEPARAR (${toSeparateRows.length})</td></tr>`;
    html += toSeparateRows.map(renderShipmentRow).join('');
  }
  if (alreadySeparatedRows.length > 0) {
    html += `<tr><td colspan="8" style="background:rgba(16,185,129,0.14); color:#34d399; font-weight:700;">✅ JÁ SEPARADO / EM ANDAMENTO (${alreadySeparatedRows.length})</td></tr>`;
    html += alreadySeparatedRows.map(renderShipmentRow).join('');
  }

  tbody.innerHTML = html;
}

// ============================================================================
// IMPORTADOR NUVEMSHOP (API + CSV / PDF)
// ============================================================================
function extractVolumeAndExpiryFromText(rawText = '') {
  const clean = String(rawText || '');
  const volMatch = clean.match(/\b(\d+(?:[.,]\d+)?\s*(?:ml|mL|ML))\b/);
  const concMatch = clean.match(/\b(extrait|elixir|parfum|edp|edt|eau de parfum|eau de toilette)\b/i);

  let battery = '';
  if (volMatch && concMatch) {
    battery = `${concMatch[1].toUpperCase()} ${volMatch[1].replace(/\s+/g, '').toLowerCase()}`;
  } else if (volMatch) {
    battery = volMatch[1].replace(/\s+/g, '').toLowerCase();
  } else if (concMatch) {
    battery = concMatch[1].toUpperCase();
  }

  let expiry = '';
  const brDateMatch = clean.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/);
  const isoDateMatch = clean.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (brDateMatch) {
    expiry = `${brDateMatch[3]}-${brDateMatch[2]}-${brDateMatch[1]}`;
  } else if (isoDateMatch) {
    expiry = `${isoDateMatch[1]}-${isoDateMatch[2]}-${isoDateMatch[3]}`;
  }

  return { battery, expiry };
}

function parseMoneyValueSmart(rawVal) {
  if (rawVal === null || rawVal === undefined) return 0;
  let s = String(rawVal).replace(/R\$/gi, '').trim();
  if (!s) return 0;
  if (s.includes(',') && s.includes('.')) {
    s = s.replace(/,/g, '');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const num = parseFloat(s);
  return Number.isFinite(num) ? num : 0;
}

function detectCategoryFromNuvemData(rawCategory = '', productName = '', volumeText = '') {
  const c = String(rawCategory || '').toLowerCase();
  const n = String(productName || '').toLowerCase();
  const v = String(volumeText || '').toLowerCase();

  if (c.includes('decant') || n.includes('decant') || /\b(2ml|5ml|10ml)\b/.test(v)) {
    return 'Decant';
  }
  if (c.includes('nicho') || n.includes('nicho')) {
    return 'Nicho';
  }
  if (c.includes('arabe') || c.includes('árabe') || n.includes('arabe') || n.includes('árabe')) {
    return 'Árabe';
  }
  return 'Importado';
}

function isDescriptionNoiseText(txt = '') {
  const s = String(txt || '').trim();
  if (!s) return true;
  if (/<[a-z][\s\S]*>/i.test(s)) return true;
  if (s.includes(';;;;')) return true;
  if (s.length > 110) return true;
  const lower = s.toLowerCase();
  const noisePhrases = [
    'a escolha perfeita para',
    'que desejam transmitir',
    'que nunca sai de moda',
    'fragrância marcante',
    'ideal para ocasiões',
    'notas de topo',
    'notas de coração',
    'notas de fundo',
    'familia olfativa',
    'família olfativa'
  ];
  return noisePhrases.some(p => lower.includes(p));
}

function sanitizeVariationValue(rawVar = '') {
  const v = String(rawVar || '').trim();
  if (!v) return '';
  if (v.includes(';') || /<[^>]+>/.test(v) || v.length > 28) return '';
  return v;
}

function parseCsvMatrixRfc4180(text) {
  const clean = String(text || '').replace(/^\uFEFF/, '');
  let inQuotes = false;
  let semiCount = 0;
  let commaCount = 0;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && (ch === '\n' || ch === '\r')) break;
    else if (!inQuotes && ch === ';') semiCount++;
    else if (!inQuotes && ch === ',') commaCount++;
  }
  const delimiter = semiCount >= commaCount ? ';' : ',';

  const rows = [];
  let row = [];
  let cell = '';
  inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (ch === '"') {
      if (inQuotes && next === '"') {
        cell += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      row.push(cell.trim());
      cell = '';
    } else if ((ch === '\n' || (ch === '\r' && next === '\n')) && !inQuotes) {
      if (ch === '\r') i++;
      row.push(cell.trim());
      if (row.some(c => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell.trim());
    if (row.some(c => c !== '')) rows.push(row);
  }
  return rows;
}

function normalizeHeaderKey(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

async function readCsvFileWithEncoding(file) {
  const buffer = await file.arrayBuffer();
  try {
    return new TextDecoder('windows-1252').decode(buffer);
  } catch (_) {
    return new TextDecoder('utf-8').decode(buffer);
  }
}

function initNuvemshopImportModule() {
  const overlay = document.getElementById('nuvemImportModalOverlay');
  const fileInput = document.getElementById('nuvemImportFileInput');
  const btnConfirm = document.getElementById('btnConfirmNuvemImport');
  const openBtn = document.getElementById('btnOpenNuvemImportModal')
    || document.querySelector('[data-open-nuvem-import], #btnImportNuvemshop, #btnNuvemImport');

  openBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    if (!hasStockAccess()) return showToast('Você não tem permissão para importar estoque.');
    parsedNuvemItems = [];
    if (fileInput) fileInput.value = '';
    const previewBox = document.getElementById('nuvemImportPreviewBox');
    if (previewBox) previewBox.style.display = 'none';
    if (btnConfirm) btnConfirm.disabled = true;
    overlay?.classList.add('active');
  });

  document.getElementById('btnCloseNuvemImport')?.addEventListener('click', () => overlay?.classList.remove('active'));
  document.getElementById('btnCancelNuvemImport')?.addEventListener('click', () => overlay?.classList.remove('active'));

  fileInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.name.toLowerCase().endsWith('.csv')) {
      const text = await readCsvFileWithEncoding(file);
      parsedNuvemItems = parseNuvemshopCsv(text);
    } else if (file.name.toLowerCase().endsWith('.pdf')) {
      parsedNuvemItems = await parseNuvemshopPdf(file);
    } else {
      return showToast('Formato não suportado. Use .CSV ou .PDF.');
    }

    const previewBox = document.getElementById('nuvemImportPreviewBox');
    const previewTbody = document.getElementById('nuvemImportPreviewTable');
    const countLabel = document.getElementById('nuvemImportCountLabel');

    if (previewBox) previewBox.style.display = 'block';
    if (countLabel) countLabel.textContent = `${parsedNuvemItems.length} item(ns) identificado(s) automaticamente`;
    if (btnConfirm) btnConfirm.disabled = parsedNuvemItems.length === 0;

    if (previewTbody) {
      previewTbody.innerHTML = parsedNuvemItems.slice(0, 80).map(item => {
        const meta = extractVolumeAndExpiryFromText(`${item.name} ${item.imei || ''} ${item.expiry || ''}`);
        const volLabel = item.battery || meta.battery || '-';
        return `
          <tr>
            <td>
              <strong>${item.name}</strong>
              <div style="font-size:0.74rem; color:var(--text-muted);">Vol/Conc: ${volLabel}</div>
            </td>
            <td><span class="badge-tag badge-info">${item.category || 'Importado'}</span></td>
            <td><code>${item.imei || '-'}</code></td>
            <td><strong>${fmtBRL(item.price)}</strong></td>
            <td>${item.qty} un.</td>
          </tr>
        `;
      }).join('');
    }
  });

  btnConfirm?.addEventListener('click', () => {
    if (parsedNuvemItems.length === 0) return;

    parsedNuvemItems.forEach(item => {
      const meta = extractVolumeAndExpiryFromText(`${item.name} ${item.imei || ''} ${item.expiry || ''}`);
      const category = item.category || detectCategoryFromNuvemData('', item.name, item.battery || meta.battery);
      const isDecant = category === 'Decant';
      const detectedBattery = item.battery || meta.battery || (isDecant ? 'Decant Vidro' : 'Frasco');
      const detectedExpiry = item.expiry || meta.expiry || '';

      const existing = products.find(p => p.name.toLowerCase() === item.name.toLowerCase());
      if (existing) {
        existing.qty = item.qty;
        existing.price = item.price || existing.price;
        if (category) existing.condition = category;
        if (item.cost !== undefined && item.cost !== null && Number(item.cost) > 0) {
          existing.cost = item.cost;
        }
        if (item.supplier && !existing.supplier) {
          existing.supplier = item.supplier;
        }
        if (detectedBattery && (!existing.battery || existing.battery === 'Frasco' || existing.battery === 'Decant')) {
          existing.battery = detectedBattery;
        }
        if (detectedExpiry && !existing.expiry) {
          existing.expiry = detectedExpiry;
        }
      } else {
        products.unshift({
          id: 'PRD-' + String(products.length + 1).padStart(3, '0'),
          name: item.name,
          supplier: item.supplier || 'Nuvemshop',
          imei: item.imei || ('NUV-' + Math.floor(1000 + Math.random() * 9000)),
          expiry: detectedExpiry,
          condition: category,
          battery: detectedBattery,
          cost: item.cost || 0,
          price: item.price || 0,
          qty: item.qty || 0,
          nuvemId: '',
          nuvemVarId: ''
        });
      }
    });

    saveAll();
    renderAll();
    overlay?.classList.remove('active');
    showToast(`${parsedNuvemItems.length} produto(s) importados com categorias automáticas!`);
  });
}

function parseNuvemshopCsv(csvText) {
  const rows = parseCsvMatrixRfc4180(csvText);
  if (rows.length < 2) return [];

  const headers = rows[0].map(normalizeHeaderKey);

  const findCol = (exactList, partialList = []) => {
    for (const name of exactList) {
      const idx = headers.indexOf(normalizeHeaderKey(name));
      if (idx >= 0) return idx;
    }
    for (const part of partialList) {
      const idx = headers.findIndex(h => h.includes(normalizeHeaderKey(part)));
      if (idx >= 0) return idx;
    }
    return -1;
  };

  const idxUrl = findCol(['identificador url', 'handle', 'url'], ['identificador']);
  const idxName = findCol(['nome', 'name', 'produto'], ['nome']);
  const idxCat = findCol(['categorias', 'categoria', 'category'], ['categor']);
  const idxVarVal = findCol(['valor da variacao 1', 'variacao 1', 'option1 value'], ['valor da variacao']);
  const idxPrice = findCol(['preco', 'price'], ['preco']);
  const idxPromoPrice = findCol(['preco promocional', 'promotional price'], ['promocional']);
  const idxCost = findCol(['custo', 'cost'], ['custo']);
  const idxStock = findCol(['estoque', 'stock', 'quantidade'], ['estoque']);
  const idxSku = findCol(['sku', 'codigo'], ['sku']);
  const idxSupplier = findCol(['marca', 'fornecedor', 'supplier', 'brand'], ['fornecedor', 'marca']);

  let lastUrl = '';
  let lastName = '';
  let lastCategory = '';
  const items = [];

  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i];
    if (!cols || cols.every(c => !c)) continue;

    const urlId = idxUrl >= 0 ? String(cols[idxUrl] || '').trim() : '';
    const rawCellName = idxName >= 0 ? String(cols[idxName] || '').trim() : '';
    const cellName = isDescriptionNoiseText(rawCellName) ? '' : rawCellName;
    const rawCellCat = idxCat >= 0 ? String(cols[idxCat] || '').trim() : '';
    const cellCat = isDescriptionNoiseText(rawCellCat) ? '' : rawCellCat;
    const varVal = sanitizeVariationValue(idxVarVal >= 0 ? cols[idxVarVal] : '');

    if (!urlId && !cellName && !varVal) continue;

    if (urlId && urlId !== lastUrl) {
      lastUrl = urlId;
      lastName = cellName || '';
      lastCategory = cellCat || '';
    } else {
      if (cellName) lastName = cellName;
      if (cellCat) lastCategory = cellCat;
    }

    const baseName = (cellName || lastName || '').trim();
    if (!baseName || isDescriptionNoiseText(baseName)) continue;
    if (baseName.toLowerCase().includes('frete')) continue;

    const fullName = varVal ? `${baseName} (${varVal})` : baseName;
    const category = detectCategoryFromNuvemData(lastCategory, fullName, varVal);

    let price = parseMoneyValueSmart(idxPrice >= 0 ? cols[idxPrice] : 0);
    if (price <= 0 && idxPromoPrice >= 0) {
      price = parseMoneyValueSmart(cols[idxPromoPrice]);
    }
    if (price > 50000) price = 0;

    const cost = parseMoneyValueSmart(idxCost >= 0 ? cols[idxCost] : 0);
    const qtyRaw = idxStock >= 0 ? String(cols[idxStock] || '').trim() : '';
    const qtyNum = parseMoneyValueSmart(qtyRaw);
    const qty = qtyRaw === '' ? 0 : Math.max(0, Math.min(5000, parseInt(qtyNum, 10) || 0));
    const sku = idxSku >= 0 ? String(cols[idxSku] || '').trim() : '';
    const cleanSku = sku.length > 40 ? '' : sku;
    const supRaw = idxSupplier >= 0 ? String(cols[idxSupplier] || '').trim() : '';
    const supplier = (supRaw && !isDescriptionNoiseText(supRaw) && supRaw.length <= 50) ? supRaw : 'Nuvemshop';

    items.push({
      name: fullName,
      supplier,
      category,
      battery: varVal || '',
      price,
      cost: cost > 50000 ? 0 : cost,
      qty,
      imei: cleanSku
    });
  }

  return items;
}

async function parseNuvemshopPdf(file) {
  try {
    if (!window.pdfjsLib) return [];
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      fullText += content.items.map(it => it.str).join(' ') + '\n';
    }
    const items = [];
    const regex = /([A-Za-zÀ-ÿ0-9\s\-—\(\)\/]+?)\s+R\$\s*([\d.,]+)\s+(\d+)\s*(?:un|unid|estoque)?/gi;
    let match;
    while ((match = regex.exec(fullText)) !== null) {
      const name = match[1].trim();
      const price = parseMoneyValueSmart(match[2]);
      const qty = parseInt(match[3], 10) || 1;
      if (name.length > 3 && price > 0) {
        items.push({
          name,
          supplier: 'Catálogo PDF',
          category: detectCategoryFromNuvemData('', name, name),
          price,
          cost: 0,
          qty,
          imei: ''
        });
      }
    }
    return items;
  } catch (_) {
    return [];
  }
}

// ============================================================================
// 6. ETIQUETAS TÉRMICAS 50x30mm
// ============================================================================
function addProductToLabelQueue(prod, qty = 1) {
  if (!prod) return;
  const expInput = document.getElementById('labelExpiryDate');
  const expiryVal = prod.expiry || expInput?.value || '';
  const vol = prod.battery || (prod.condition === 'Decant' ? 'Decant 10ml' : 'Frasco Original');
  const note = prod.condition || 'Perfumaria';
  const count = Math.min(100, Math.max(1, parseInt(qty, 10) || 1));

  for (let i = 0; i < count; i++) {
    thermalLabelQueue.push({
      code: prod.imei || prod.id,
      name: prod.name,
      volume: vol,
      note,
      expiry: expiryVal ? formatDateSafe(expiryVal, '12 meses') : '12 meses',
      price: fmtBRL(prod.price)
    });
  }
  renderThermalLabelQueue();
}

window.generateLabelForStockProduct = function (prodId) {
  const prod = products.find(p => p.id === prodId);
  if (!prod) return;
  addProductToLabelQueue(prod, 1);
  navigateToSection('etiquetas', 'Etiquetas 50×30mm');
  showToast(`Etiqueta 50×30mm gerada na fila para "${prod.name}"!`);
};

function initThermalLabelsModule() {
  const expInput = document.getElementById('labelExpiryDate');
  if (expInput) {
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    expInput.value = nextYear.toISOString().split('T')[0];
  }

  document.getElementById('btnAddLabelToQueue')?.addEventListener('click', () => {
    const prod = products.find(p => p.id === document.getElementById('labelProductSelect').value);
    if (!prod) return showToast('Selecione uma fragrância!');
    const vol = document.getElementById('labelVolumeSelect').value;
    const expiry = document.getElementById('labelExpiryDate').value;
    const note = document.getElementById('labelOlfactoryNote').value.trim() || prod.condition;
    const qty = Math.min(100, Math.max(1, parseInt(document.getElementById('labelPrintQty').value, 10) || 1));

    for (let i = 0; i < qty; i++) {
      thermalLabelQueue.push({
        code: prod.imei || prod.id,
        name: prod.name,
        volume: vol,
        note,
        expiry: expiry ? formatDateSafe(expiry, '12 meses') : '12 meses',
        price: fmtBRL(prod.price)
      });
    }
    renderThermalLabelQueue();
    showToast(`${qty} etiqueta(s) na fila 50×30mm!`);
  });

  document.getElementById('btnAddAllDecantsToQueue')?.addEventListener('click', () => {
    const decants = products.filter(p => p.condition === 'Decant');
    decants.forEach(d => {
      thermalLabelQueue.push({
        code: d.imei || d.id,
        name: d.name,
        volume: d.battery || 'Decant 10ml',
        note: 'Decant Original Fracionado',
        expiry: d.expiry ? formatDateSafe(d.expiry, '12 meses') : '12 meses',
        price: fmtBRL(d.price)
      });
    });
    renderThermalLabelQueue();
  });

  document.getElementById('btnClearLabelQueue')?.addEventListener('click', () => { thermalLabelQueue = []; renderThermalLabelQueue(); });
  document.getElementById('btnPrintThermalLabels')?.addEventListener('click', () => {
    if (thermalLabelQueue.length === 0) return showToast('Fila de etiquetas vazia!');
    window.print();
  });
}

function renderThermalLabelQueue() {
  const container = document.getElementById('thermalLabelsPreviewArea');
  if (!container) return;
  if (thermalLabelQueue.length === 0) {
    container.innerHTML = `<div style="grid-column:1/-1; text-align:center; color:var(--text-muted); padding:1.5rem;">Fila vazia. Adicione fragrâncias acima.</div>`;
    return;
  }
  container.innerHTML = thermalLabelQueue.map(lbl => `
    <div class="thermal-label-card">
      <div class="thermal-label-header"><span>GRUPO MISTER</span><span>${lbl.volume}</span></div>
      <div class="thermal-label-title">${lbl.name}</div>
      <div class="thermal-label-sub">${lbl.note} • Val: ${lbl.expiry}</div>
      <div class="thermal-barcode">*${lbl.code}*</div>
      <div class="thermal-label-footer"><span>${lbl.code}</span><span>${lbl.price}</span></div>
    </div>
  `).join('');
}

// ============================================================================
// 7. RECOMPRA & VALIDADES
// ============================================================================
function itemsToSearchText(items) {
  if (!items) return '';
  if (typeof items === 'string') return items;
  if (Array.isArray(items)) {
    return items
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          return [item.name, item.title, item.nome, item.sku].filter(Boolean).join(' ');
        }
        return '';
      })
      .join(' ');
  }
  if (typeof items === 'object') {
    return JSON.stringify(items);
  }
  return String(items);
}

function computeRecompraAlerts() {
  const today = new Date();
  const alerts = [];
  sales.forEach(s => {
    const itemsStr = itemsToSearchText(s.items).toLowerCase();
    let estDays = 90;
    let suggestion = 'Oferecer segundo frasco ou decant de viagem';
    if (itemsStr.includes('5ml')) { estDays = 18; suggestion = 'Upgrade p/ Decant 10ml ou Frasco Lacrado'; }
    else if (itemsStr.includes('10ml') || itemsStr.includes('decant')) { estDays = 30; suggestion = 'Reposição Decant 10ml ou Frasco 100ml c/ 10% OFF'; }
    const saleDate = s.isoDate ? new Date(`${s.isoDate}T00:00:00`) : today;
    const validSaleDate = Number.isNaN(saleDate.getTime()) ? today : saleDate;
    const elapsed = Math.floor((today - validSaleDate) / (1000 * 60 * 60 * 24));
    const remaining = estDays - elapsed;

    if (remaining <= 7 && s.client !== 'CONSUMIDOR BALCÃO') {
      alerts.push({
        client: s.client,
        phone: s.phone || clients.find(c => c.name === s.client)?.phone || '',
        items: s.items,
        date: String(s.date || '').split(' ')[0] || '-',
        elapsed,
        remaining,
        suggestion,
        estValue: s.total
      });
    }
  });
  return alerts;
}

function renderRecompraAndBatches() {
  const alerts = computeRecompraAlerts();
  const today = new Date();
  let expiringLots = 0;

  const batchTbody = document.getElementById('tableBatchExpiry');
  if (batchTbody) {
    batchTbody.innerHTML = products.map(p => {
      const expDate = p.expiry ? new Date(`${p.expiry}T00:00:00`) : null;
      const validExp = expDate && !Number.isNaN(expDate.getTime());
      const daysLeft = validExp ? Math.ceil((expDate - today) / (1000 * 60 * 60 * 24)) : 365;
      if (daysLeft <= 60) expiringLots++;
      const badge = daysLeft < 0 ? `<span class="badge-tag badge-despesa">Vencido</span>` : daysLeft <= 60 ? `<span class="badge-tag badge-warning">Vence em ${daysLeft}d</span>` : `<span class="badge-tag badge-receita">Válido (${daysLeft}d)</span>`;
      return `<tr><td>${p.id}</td><td><strong>${p.name}</strong></td><td><code>${p.imei || '-'}</code></td><td>${validExp ? expDate.toLocaleDateString('pt-BR') : '-'}</td><td>${badge}</td><td><strong>${p.qty} un.</strong></td></tr>`;
    }).join('');
  }

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('dashRecompraCount', `${alerts.length} cliente(s)`);
  setTxt('recMetricDue', alerts.length);
  setTxt('recMetricExpiringLots', expiringLots);
  setTxt('recMetricPotential', fmtBRL(alerts.reduce((acc, a) => acc + Number(a.estValue || 0), 0)));

  const tbody = document.getElementById('tableRecompraAlerts');
  if (tbody) {
    tbody.innerHTML = alerts.map(a => {
      const statusLabel = a.remaining <= 0 ? `<span class="badge-tag badge-despesa">Provavelmente acabou (${a.elapsed}d)</span>` : `<span class="badge-tag badge-warning">Acaba em ~${a.remaining}d</span>`;
      const msg = `Olá *${a.client}*! Tudo bem? Aqui é da *GRUPO MISTER Perfumaria*. Notamos que seu *${a.items}* já deve estar no finalzinho! Preparamos uma condição especial para você repor ou garantir o frasco lacrado.`;
      const digits = (a.phone || '').replace(/\D/g, '');
      const waHref = digits ? `https://wa.me/55${digits}?text=${encodeURIComponent(msg)}` : '#';
      return `<tr><td><strong>${a.client}</strong></td><td>${a.items}</td><td>${a.date}</td><td>${statusLabel}</td><td><span class="badge-tag badge-info">${a.suggestion}</span></td><td><a href="${waHref}" target="_blank" class="btn-sm btn-green" style="text-decoration:none;"><i class="ph ph-whatsapp-logo"></i> Cobrar Recompra</a></td></tr>`;
    }).join('');
  }
}

// ============================================================================
// 8. DASHBOARD, PDV, BOTÃO AÇÕES ▾, EDIÇÃO ITEM POR ITEM & VISUALIZAÇÃO
// ============================================================================
function renderDashboard() {
  const adminFlag = isCurrentUserAdmin();
  const totalVendas = sales.reduce((acc, s) => acc + Number(s.total || 0), 0);
  const totalQty = sales.length;
  const ticketMedio = totalQty > 0 ? totalVendas / totalQty : 0;

  const vendasPresenciais = sales.filter(s => s.type !== 'Online / Nuvemshop');
  const vendasOnline = sales.filter(s => s.type === 'Online / Nuvemshop');
  const totalPresencialVal = vendasPresenciais.reduce((acc, s) => acc + Number(s.total || 0), 0);
  const totalOnlineVal = vendasOnline.reduce((acc, s) => acc + Number(s.total || 0), 0);

  const sharePresencial = totalVendas > 0 ? Number(((totalPresencialVal / totalVendas) * 100).toFixed(1)) : 0;
  const shareOnline = totalVendas > 0 ? Number(((totalOnlineVal / totalVendas) * 100).toFixed(1)) : 0;

  const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  setText('dashReceita', adminFlag ? fmtBRL(totalVendas) : 'Restrito');
  setText('dashTotalQty', `${totalQty} pedido(s)`);
  setText('dashTicketMedio', adminFlag ? fmtBRL(ticketMedio) : 'Restrito');
  setText('dashPresencialCount', `${vendasPresenciais.length} pedidos`);
  setText('dashOnlineCount', `${vendasOnline.length} pedidos`);

  const barPres = document.getElementById('chartBarPresencial');
  const barOnl = document.getElementById('chartBarOnline');
  if (barPres) barPres.style.width = `${sharePresencial}%`;
  if (barOnl) barOnl.style.width = `${shareOnline}%`;
  setText('chartBarPresencialLabel', `${fmtBRL(totalPresencialVal)} (${sharePresencial}%)`);
  setText('chartBarOnlineLabel', `${fmtBRL(totalOnlineVal)} (${shareOnline}%)`);

  const tbody = document.getElementById('dashTableSales');
  if (tbody) {
    tbody.innerHTML = sales.slice(0, 6).map(s => {
      const shipLabel = s.shippingMethod || 'Retirada na Loja';
      const shipBadge = shipLabel === 'Motoboy'
        ? `<span class="badge-tag badge-motoboy">Motoboy</span>`
        : shipLabel === 'Correios'
        ? `<span class="badge-tag badge-correios">Correios</span>`
        : `<span class="badge-tag badge-info">Loja</span>`;
      const channelBadge = s.type === 'Online / Nuvemshop'
        ? `<span class="badge-tag badge-nuvem">Nuvemshop</span>`
        : `<span class="badge-tag badge-info">Loja</span>`;
      const st = s.orderStatus || 'Em Separação';

      return `
        <tr>
          <td>${s.date}</td>
          <td><strong>#${s.id}</strong></td>
          <td>${channelBadge}</td>
          <td>${s.items || 'Venda PDV'}</td>
          <td>${shipBadge}</td>
          <td><span class="badge-tag ${getOrderStatusBadgeClass(st)}">${st}</span></td>
          <td><span class="badge-tag badge-info">${s.payment || 'Pix'}</span></td>
          ${adminFlag ? `<td><strong style="color:#34d399;">${fmtBRL(s.total)}</strong></td>` : ''}
        </tr>
      `;
    }).join('');
  }
}

async function pushStockToNuvemshop(product) {
  if (!product || !product.nuvemId || !product.nuvemVarId || !authToken) return false;
  try {
    const res = await fetch(`${BACKEND_API_URL}/api/nuvemshop/sync-stock`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ productId: product.nuvemId, variantId: product.nuvemVarId, newQty: product.qty })
    });
    return res.ok;
  } catch (_) { return false; }
}

function populateSelectDropdowns() {
  const clientOptions = `<option value="">Consumidor Balcão / Avulso</option>` + clients.map(c => `<option value="${c.cod}">${c.name} (${c.cpf || c.phone || c.cod})</option>`).join('');
  const modalClientSel = document.getElementById('modalClientSelect');
  if (modalClientSel) modalClientSel.innerHTML = clientOptions;

  const availableProducts = products.filter(p => p.qty > 0);
  const prodOptions = `<option value="">Selecionar fragrância...</option>` + availableProducts.map(p => `<option value="${p.id}" data-price="${p.price}">${p.name} — ${fmtBRL(p.price)} (${p.qty} un.)</option>`).join('');
  ['modalProductSelect', 'quoteProductSelect', 'upgTargetStockSelect'].forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = prodOptions; });

  const labelSel = document.getElementById('labelProductSelect');
  if (labelSel) labelSel.innerHTML = products.map(p => `<option value="${p.id}">${p.name} (${p.imei || p.id})</option>`).join('');

  const fastSel = document.getElementById('fastPdvItemSelect');
  if (fastSel) fastSel.innerHTML = `<option value="">Selecionar item...</option>` + availableProducts.map(p => `<option value="${p.id}" data-price="${p.price}">${p.name} (${fmtBRL(p.price)})</option>`).join('') + `<option value="CUSTOM">+ Item Avulso</option>`;

  const salesOptions = `<option value="">Avulso / Sem vínculo</option>` + sales.map(s => `<option value="${s.id}">#${s.id} — ${s.client} (${s.items})</option>`).join('');
  ['warSaleSelect', 'rmaSaleSelect'].forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = salesOptions; });
}

function getNowBrDateTime() {
  const now = new Date();
  return now.toLocaleDateString('pt-BR') + ' ' + now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function syncPdvLiveClockBadge() {
  const pdvSection = document.getElementById('pdv');
  if (pdvSection && !document.getElementById('gmPdvDateTimeBanner')) {
    const banner = document.createElement('div');
    banner.id = 'gmPdvDateTimeBanner';
    banner.style.cssText = 'margin-bottom:10px; padding:7px 10px; border-radius:8px; background:#181c24; border:1px solid #252a34; border-left:3px solid #fbbf24; font-size:12px; color:#fbbf24; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;';
    banner.innerHTML = `<span><strong>Data/Hora:</strong> <span id="gmPdvLiveDateTime">${getNowBrDateTime()}</span></span><span style="color:#9ca3af;">PDV GRUPO MISTER</span>`;
    pdvSection.prepend(banner);
  }
  const liveEl = document.getElementById('gmPdvLiveDateTime');
  if (liveEl) liveEl.textContent = getNowBrDateTime();
}

setInterval(syncPdvLiveClockBadge, 30000);

function updateFastPdvTotal() {
  const qty = parseInt(document.getElementById('fastPdvQty')?.value, 10) || 1;
  const price = parseFloat(document.getElementById('fastPdvPrice')?.value) || 0;
  const discount = parseFloat(document.getElementById('fastPdvDiscount')?.value) || 0;
  const total = Math.max(0, qty * price - discount);
  const el = document.getElementById('fastPdvTotalDisplay');
  if (el) el.textContent = fmtBRL(total);
}

function normalizePdvSearchText(str = '') {
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function selectPdvSearchedProduct(prod) {
  const searchInput = document.getElementById('modalProductSearch');
  const resultsList = document.getElementById('modalProductResults');
  const hiddenSelect = document.getElementById('modalProductSelect');
  const priceInput = document.getElementById('modalProductDisplayPrice');

  if (!prod) return;

  if (searchInput) searchInput.value = prod.name;
  if (priceInput) {
    priceInput.value = Number(prod.price || 0);
    priceInput.dispatchEvent(new Event('input', { bubbles: true }));
    priceInput.dispatchEvent(new Event('change', { bubbles: true }));
  }

  if (hiddenSelect) {
    let opt = Array.from(hiddenSelect.options).find(o => String(o.value) === String(prod.id));
    if (!opt) {
      opt = document.createElement('option');
      opt.value = prod.id;
      opt.textContent = prod.name;
      opt.setAttribute('data-price', String(prod.price || 0));
      hiddenSelect.appendChild(opt);
    }
    hiddenSelect.value = prod.id;
    hiddenSelect.dispatchEvent(new Event('change', { bubbles: true }));
  }

  if (resultsList) {
    resultsList.style.display = 'none';
  }
}

function getPdvAvailableProductsList() {
  const source =
    Array.isArray(typeof products !== 'undefined' ? products : null)
      ? products
      : Array.isArray(window.products)
        ? window.products
        : [];
  return source.filter((p) => Number(p.qty ?? p.stock ?? 1) > 0);
}

function renderPdvProductSearchResults(query = '') {
  const resultsList = document.getElementById('modalProductResults');
  const searchInput = document.getElementById('modalProductSearch');
  const hiddenSelect = document.getElementById('modalProductSelect');
  if (!resultsList || !searchInput || !hiddenSelect) return;

  const group = document.getElementById('pdvProductSearchGroup');
  if (group && group.parentElement) {
    group.parentElement.style.overflow = 'visible';
  }

  const available = getPdvAvailableProductsList();
  const normQuery = normalizePdvSearchText(query);
  const terms = normQuery ? normQuery.split(/\s+/) : [];

  const matches =
    terms.length === 0
      ? available
      : available.filter((p) => {
          const hay = normalizePdvSearchText(
            `${p.name || ''} ${p.condition || ''} ${p.battery || ''} ${p.id || ''}`
          );
          return terms.every((t) => hay.includes(t));
        });

  resultsList.innerHTML = '';

  if (matches.length === 0) {
    resultsList.innerHTML = `<li style="padding:8px 10px; color:#9ca3af; font-size:0.84rem;">${
      available.length === 0
        ? 'Nenhum produto carregado no estoque'
        : 'Nenhuma fragrância encontrada'
    }</li>`;
    resultsList.style.setProperty('display', 'block', 'important');
    return;
  }

  matches.slice(0, 30).forEach((prod) => {
    const li = document.createElement('li');
    li.style.cssText =
      'padding:8px 10px; cursor:pointer; font-size:0.84rem; color:#f3f4f6; border-bottom:1px solid rgba(255,255,255,0.06);';
    const precoFormatado = typeof fmtBRL === 'function'
      ? fmtBRL(prod.price)
      : `R$ ${Number(prod.price || 0).toFixed(2).replace('.', ',')}`;
    const qtdDisp = prod.qty ?? prod.stock ?? '';
    li.textContent = qtdDisp !== ''
      ? `${prod.name} — ${precoFormatado} (${qtdDisp} un.)`
      : `${prod.name} — ${precoFormatado}`;

    li.addEventListener('mouseenter', () => {
      li.style.background = '#232a36';
    });
    li.addEventListener('mouseleave', () => {
      li.style.background = 'transparent';
    });
    li.addEventListener('mousedown', (e) => {
      e.preventDefault();
      selectPdvSearchedProduct(prod);
    });
    resultsList.appendChild(li);
  });

  resultsList.style.setProperty('display', 'block', 'important');
}

function initSalesAndPdv() {
  if (typeof syncPdvLiveClockBadge === 'function') syncPdvLiveClockBadge();
  const pdvOverlay = document.getElementById('pdvModalOverlay');
  const searchInput = document.getElementById('modalProductSearch');
  const resultsList = document.getElementById('modalProductResults');
  const prodSel = document.getElementById('modalProductSelect');
  const priceInput = document.getElementById('modalProductDisplayPrice');
  const qtyInput = document.getElementById('modalProductQty');
  const discountInput = document.getElementById('modalProductDiscount');
  const addItemBtn = document.getElementById('btnAddModalProduct');
  const channelSelect = document.getElementById('modalContactChannel');
  const shippingNotesHidden = document.getElementById('modalShippingNotes');
  const confirmBtn = document.getElementById('btnModalConfirmSale');

  const syncChannelToNotes = () => {
    const canal = channelSelect?.value || 'Loja';
    if (shippingNotesHidden) {
      shippingNotesHidden.value = `Canal: ${canal}`;
    }
    return canal;
  };

  document.getElementById('btnOpenPdvModal')?.addEventListener('click', () => {
    if (typeof modalCart !== 'undefined') modalCart = [];
    const genDisc = document.getElementById('modalGeneralDiscount');
    if (genDisc) genDisc.value = '0';
    if (typeof renderModalCart === 'function') renderModalCart();
    const shipMethod = document.getElementById('modalShippingMethod');
    if (shipMethod) shipMethod.value = 'Retirada na Loja';
    if (channelSelect) channelSelect.value = 'Loja';
    syncChannelToNotes();
    const obs = document.getElementById('modalOrderObservation');
    if (obs) obs.value = '';
    const saleDate = document.getElementById('modalSaleDate');
    if (saleDate && typeof getNowBrDateTime === 'function') saleDate.value = getNowBrDateTime();
    if (searchInput) searchInput.value = '';
    if (prodSel) prodSel.value = '';
    if (priceInput) priceInput.value = '';
    if (qtyInput) qtyInput.value = '1';
    if (discountInput) discountInput.value = '0';
    if (resultsList) resultsList.style.setProperty('display', 'none', 'important');
    pdvOverlay?.classList.add('active');
  });

  document.getElementById('btnClosePdvModal')?.addEventListener('click', () => pdvOverlay?.classList.remove('active'));
  document.getElementById('btnModalCancelSale')?.addEventListener('click', () => pdvOverlay?.classList.remove('active'));
  document.getElementById('modalGeneralDiscount')?.addEventListener('input', () => {
    if (typeof renderModalCart === 'function') renderModalCart();
  });

  prodSel?.addEventListener('change', () => {
    const opt = prodSel.options[prodSel.selectedIndex];
    if (priceInput) {
      priceInput.value = opt ? (opt.getAttribute('data-price') || '0') : '0';
    }
  });

  if (searchInput && !searchInput.dataset.bound) {
    searchInput.dataset.bound = 'true';
    searchInput.addEventListener('focus', () => {
      renderPdvProductSearchResults(searchInput.value);
    });
    searchInput.addEventListener('click', () => {
      renderPdvProductSearchResults(searchInput.value);
    });
    searchInput.addEventListener('input', () => {
      if (prodSel) prodSel.value = '';
      renderPdvProductSearchResults(searchInput.value);
    });
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const firstItem = resultsList?.querySelector('li');
        if (firstItem && resultsList.style.display !== 'none') {
          e.preventDefault();
          firstItem.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        }
      }
    });
  }

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#pdvProductSearchGroup') && resultsList) {
      resultsList.style.setProperty('display', 'none', 'important');
    }
  });

  if (addItemBtn && !addItemBtn.dataset.searchBound) {
    addItemBtn.dataset.searchBound = 'true';
    addItemBtn.addEventListener('click', () => {
      const list = getPdvAvailableProductsList();
      if (!prodSel?.value && searchInput?.value && list.length > 0) {
        const normTyped = normalizePdvSearchText(searchInput.value);
        const exactOrFirst =
          list.find((p) => normalizePdvSearchText(p.name) === normTyped) ||
          list.find((p) => normalizePdvSearchText(p.name).includes(normTyped));
        if (exactOrFirst) {
          selectPdvSearchedProduct(exactOrFirst);
        }
      }

      setTimeout(() => {
        if (searchInput) searchInput.value = '';
        if (prodSel) prodSel.value = '';
        if (priceInput) priceInput.value = '';
        if (qtyInput) qtyInput.value = '1';
        if (discountInput) discountInput.value = '0';
        if (resultsList) resultsList.style.setProperty('display', 'none', 'important');
      }, 0);
    }, true);
  }

  if (channelSelect && !channelSelect.dataset.bound) {
    channelSelect.dataset.bound = 'true';
    syncChannelToNotes();
    channelSelect.addEventListener('change', syncChannelToNotes);
  }

  if (confirmBtn && !confirmBtn.dataset.channelBound) {
    confirmBtn.dataset.channelBound = 'true';
    confirmBtn.addEventListener('click', () => {
      const canal = syncChannelToNotes();
      setTimeout(() => {
        if (typeof sales !== 'undefined' && Array.isArray(sales) && sales.length > 0) {
          const targetSale = sales.find((s) => s.contactChannel === undefined || s.contactChannel === null) || sales[0];
          targetSale.contactChannel = canal;
          targetSale.shippingNotes = `Canal: ${canal}`;
          if (typeof persistLocalOnly === 'function') persistLocalOnly();
          if (typeof renderSales === 'function') renderSales();
        }
      }, 50);
    }, true);
  }

  document.getElementById('btnAddModalProduct')?.addEventListener('click', () => {
    if (prodSel && !prodSel.value && searchInput?.value) {
      const normTyped = normalizePdvSearchText(searchInput.value);
      const list = getPdvAvailableProductsList();
      const matched =
        list.find((p) => normalizePdvSearchText(p.name) === normTyped) ||
        list.find((p) => normalizePdvSearchText(p.name).includes(normTyped));
      if (matched) {
        let opt = Array.from(prodSel.options).find((o) => String(o.value) === String(matched.id));
        if (!opt) {
          opt = document.createElement('option');
          opt.value = matched.id;
          opt.textContent = matched.name;
          opt.setAttribute('data-price', String(matched.price || 0));
          prodSel.appendChild(opt);
        }
        prodSel.value = matched.id;
        if (priceInput && !priceInput.value) {
          priceInput.value = Number(matched.price || 0);
        }
      }
    }

    const prod = products.find((p) => String(p.id) === String(prodSel?.value || ''));
    const qty = parseInt(document.getElementById('modalProductQty').value, 10) || 1;
    if (!prod || qty > prod.qty) return showToast('Estoque insuficiente!');
    const unitPrice = parseFloat(document.getElementById('modalProductDisplayPrice').value) || prod.price;
    const discount = parseFloat(document.getElementById('modalProductDiscount').value) || 0;
    modalCart.push({
      prodId: prod.id,
      name: prod.name,
      qty,
      unitPrice,
      total: Math.max(0, unitPrice * qty - discount)
    });
    renderModalCart();

    if (searchInput) searchInput.value = '';
    if (prodSel) prodSel.value = '';
    if (priceInput) priceInput.value = '';
    if (qtyInput) qtyInput.value = '1';
    if (discountInput) discountInput.value = '0';
    if (resultsList) resultsList.style.setProperty('display', 'none', 'important');
  });

  document.getElementById('btnModalConfirmSale')?.addEventListener('click', () => {
    if (modalCart.length === 0) return showToast('Carrinho vazio!');
    const canal = syncChannelToNotes();
    const clientObj = clients.find((c) => c.cod === document.getElementById('modalClientSelect').value);
    const grossSale = modalCart.reduce((acc, i) => acc + i.total, 0);
    const generalDiscount = parseFloat(document.getElementById('modalGeneralDiscount').value) || 0;
    const totalSale = Math.max(0, grossSale - generalDiscount);
    const newId = String(9054500 + sales.length + 1);
    const shippingMethod = document.getElementById('modalShippingMethod').value;
    const shippingNotes = document.getElementById('modalShippingNotes').value.trim() || `Canal: ${canal}`;
    const observation = document.getElementById('modalOrderObservation').value.trim();
    const saleDateStr = document.getElementById('modalSaleDate').value || getNowBrDateTime();

    modalCart.forEach(item => {
      const prod = products.find(p => p.id === item.prodId);
      if (prod) { prod.qty = Math.max(0, prod.qty - item.qty); pushStockToNuvemshop(prod); }
    });

    const isStorePickup = shippingMethod === 'Retirada na Loja';
    const newSale = {
      id: newId,
      client: clientObj ? clientObj.name : 'CONSUMIDOR BALCÃO',
      phone: clientObj ? clientObj.phone : '',
      seller: document.getElementById('modalSellerSelect').value || (activeAccount?.displayName || activeAccount?.username || 'ADMIN'),
      date: saleDateStr,
      isoDate: new Date().toISOString().split('T')[0],
      type: 'Venda Presencial',
      contactChannel: canal,
      shippingMethod,
      shippingNotes,
      trackingCode: '',
      orderStatus: isStorePickup ? 'Entregue' : 'Em Separação',
      observation,
      shippingPacked: isStorePickup,
      payment: document.getElementById('modalPayMethod').value,
      discount: generalDiscount,
      items: modalCart.map(i => `${i.name} (${i.qty}x)`).join(', '),
      rawItems: modalCart.map(i => ({ productId: i.prodId, name: i.name, qty: i.qty, price: i.unitPrice })),
      total: totalSale,
      status: 'Concluído'
    };

    sales.unshift(newSale);
    saveAll();
    renderAll();
    pdvOverlay.classList.remove('active');
    showToast(`Venda #${newId} concluída!`);
    triggerNewShippingNotification(newSale);
  });

  const fastOverlay = document.getElementById('fastPdvModalOverlay');
  document.getElementById('btnOpenFastPdvModal')?.addEventListener('click', () => {
    document.getElementById('fastPdvShippingMethod').value = 'Retirada na Loja';
    document.getElementById('fastPdvShippingNotes').value = '';
    document.getElementById('fastPdvObservation').value = '';
    document.getElementById('fastPdvDiscount').value = '0';
    updateFastPdvTotal();
    fastOverlay.classList.add('active');
  });
  document.getElementById('btnCloseFastPdv')?.addEventListener('click', () => fastOverlay.classList.remove('active'));
  document.getElementById('btnCancelFastPdv')?.addEventListener('click', () => fastOverlay.classList.remove('active'));

  const fastSel = document.getElementById('fastPdvItemSelect');
  fastSel?.addEventListener('change', () => {
    const isCustom = fastSel.value === 'CUSTOM';
    document.getElementById('fastPdvCustomDescGroup').style.display = isCustom ? 'block' : 'none';
    const opt = fastSel.options[fastSel.selectedIndex];
    document.getElementById('fastPdvPrice').value = !isCustom && opt ? (opt.getAttribute('data-price') || '0') : '';
    updateFastPdvTotal();
  });

  ['fastPdvQty', 'fastPdvPrice', 'fastPdvDiscount'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', updateFastPdvTotal);
  });

  document.getElementById('formFastPdv')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const qty = parseInt(document.getElementById('fastPdvQty').value, 10) || 1;
    const price = parseFloat(document.getElementById('fastPdvPrice').value) || 0;
    const discount = parseFloat(document.getElementById('fastPdvDiscount').value) || 0;
    const newId = String(9054500 + sales.length + 1);
    const prod = products.find(p => p.id === fastSel.value);
    const shippingMethod = document.getElementById('fastPdvShippingMethod').value;
    const shippingNotes = document.getElementById('fastPdvShippingNotes').value.trim();
    const observation = document.getElementById('fastPdvObservation').value.trim();
    const itemDesc = prod ? `${prod.name} (${qty}x)` : `${document.getElementById('fastPdvCustomDesc').value} (${qty}x)`;

    if (prod) { prod.qty = Math.max(0, prod.qty - qty); pushStockToNuvemshop(prod); }

    const isStorePickup = shippingMethod === 'Retirada na Loja';
    const newSale = {
      id: newId,
      client: 'CONSUMIDOR BALCÃO',
      seller: document.getElementById('fastPdvSeller').value,
      date: getNowBrDateTime(),
      isoDate: new Date().toISOString().split('T')[0],
      type: 'Venda Presencial',
      shippingMethod,
      shippingNotes,
      trackingCode: '',
      orderStatus: isStorePickup ? 'Entregue' : 'Em Separação',
      observation,
      shippingPacked: isStorePickup,
      payment: document.getElementById('fastPdvPayMethod').value,
      discount,
      items: itemDesc,
      rawItems: prod ? [{ productId: prod.id, name: prod.name, qty, price }] : [{ name: document.getElementById('fastPdvCustomDesc').value || 'Item Avulso', qty, price }],
      total: Math.max(0, qty * price - discount),
      status: 'Concluído'
    };

    sales.unshift(newSale);
    saveAll();
    renderAll();
    fastOverlay.classList.remove('active');
    showToast(`Venda Express #${newId} registrada!`);
    triggerNewShippingNotification(newSale);
  });

  salesViewMode = 'cards';
  const tableViewEl = document.getElementById('salesTableView');
  const cardsViewEl = document.getElementById('salesCardsView');
  if (tableViewEl) tableViewEl.style.display = 'none';
  if (cardsViewEl) cardsViewEl.style.display = 'block';

  document.getElementById('salesStatusFilter')?.addEventListener('change', renderSales);
  document.getElementById('salesChannelFilter')?.addEventListener('change', renderSales);
  document.getElementById('quickStockSearch')?.addEventListener('input', renderQuickStock);
  document.getElementById('quickStockCondition')?.addEventListener('change', renderQuickStock);
}

// ============================================================================
// MÓDULO FINANCEIRO, CONTROLE, FORNECEDORES & LIMPEZA DE SESSÃO (LGPD)
// ============================================================================
function getFinanceSafeEsc() {
  if (typeof escapeHtml === 'function') return escapeHtml;
  if (typeof esc === 'function') return esc;
  return (v) => String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function syncSalesToFinanceEntries() {
  if (!Array.isArray(finEntries)) finEntries = [];
  if (!Array.isArray(sales)) return;

  sales.forEach(s => {
    if (!s || !s.id) return;
    const autoId = `AUTO_SALE_${s.id}`;
    const existing = finEntries.find(f => f.id === autoId || String(f.autoSaleId || '') === String(s.id));
    const totalNum = Number(s.total || 0);
    const channel = s.type === 'Online / Nuvemshop' ? 'Online / Nuvemshop' : 'Venda Presencial';

    if (existing) {
      existing.amount = totalNum;
      existing.description = `Venda #${s.id} - ${s.client || 'CONSUMIDOR BALCÃO'}`;
      existing.channel = channel;
      existing.seller = s.seller || existing.seller || 'ADMIN';
      existing.date = s.date || existing.date;
    } else {
      finEntries.push({
        id: autoId,
        autoSaleId: String(s.id),
        type: 'Receita',
        status: 'Pago',
        category: 'Vendas',
        channel,
        supplier: '',
        seller: s.seller || 'ADMIN',
        description: `Venda #${s.id} - ${s.client || 'CONSUMIDOR BALCÃO'}`,
        amount: totalNum,
        date: s.date || getNowBrDateTime(),
        isAutoSale: true
      });
    }
  });
}

function ensureFinanceModalOverlay() {
  if (document.getElementById('gmFinanceActionModalOverlay')) return;
  const overlay = document.createElement('div');
  overlay.id = 'gmFinanceActionModalOverlay';
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal-content gm-view-modal-card">
      <div class="modal-header">
        <h3><i class="ph ph-wallet" style="color:#34d399;"></i> <span id="gmFinModalTitle">Lançamento Financeiro</span></h3>
        <button type="button" id="btnCloseGmFinModal" class="btn-close">&times;</button>
      </div>
      <form id="formGmFinanceAction" class="modal-body">
        <input type="hidden" id="gmFinModalMode" value="control" />
        <div class="gm-edit-sale-grid">
          <div class="form-group" style="margin:0;">
            <label for="gmFinTypeInput">Tipo:</label>
            <select id="gmFinTypeInput">
              <option value="Despesa">Despesa</option>
              <option value="Receita">Receita</option>
            </select>
          </div>
          <div class="form-group" style="margin:0;">
            <label for="gmFinStatusInput">Status:</label>
            <select id="gmFinStatusInput">
              <option value="Pago">Pago</option>
              <option value="Pendente">Pendente</option>
            </select>
          </div>
          <div class="form-group" style="margin:0;">
            <label for="gmFinSupplierInput">Fornecedor / Origem:</label>
            <input type="text" id="gmFinSupplierInput" placeholder="Ex: Fornecedor / Nuvemshop / Loja" />
          </div>
          <div class="form-group" style="margin:0;">
            <label for="gmFinAmountInput">Valor (R$):</label>
            <input type="number" id="gmFinAmountInput" step="0.01" min="0" required />
          </div>
        </div>
        <div class="form-group" style="margin-top:0.65rem;">
          <label for="gmFinDescInput">Descrição:</label>
          <input type="text" id="gmFinDescInput" required placeholder="Ex: Reposição de estoque, frete, embalagem..." />
        </div>
        <div class="modal-footer" style="display:flex; justify-content:flex-end; gap:0.5rem; margin-top:1rem;">
          <button type="button" id="btnCancelGmFinModal" class="btn-sm">Cancelar</button>
          <button type="submit" class="btn-primary"><i class="ph ph-check"></i> Salvar Lançamento</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(overlay);

  const closeModal = () => overlay.classList.remove('active');
  document.getElementById('btnCloseGmFinModal')?.addEventListener('click', closeModal);
  document.getElementById('btnCancelGmFinModal')?.addEventListener('click', closeModal);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });

  document.getElementById('formGmFinanceAction')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const mode = document.getElementById('gmFinModalMode').value;
    const type = document.getElementById('gmFinTypeInput').value;
    const status = document.getElementById('gmFinStatusInput').value;
    const supplier = document.getElementById('gmFinSupplierInput').value.trim();
    const amount = Math.max(0, parseFloat(document.getElementById('gmFinAmountInput').value) || 0);
    const description = document.getElementById('gmFinDescInput').value.trim();

    if (!description) return showToast('Informe a descrição do lançamento.');

    finEntries.unshift({
      id: 'FIN-' + String(Date.now()).slice(-6),
      type,
      status,
      category: mode === 'supplier' ? 'Fornecedores' : 'Controle Financeiro',
      channel: 'Venda Presencial',
      supplier: supplier || (mode === 'supplier' ? 'Fornecedor' : ''),
      seller: activeAccount?.displayName || activeAccount?.username || 'ADMIN',
      description,
      amount,
      date: getNowBrDateTime()
    });

    saveAll();
    renderFinance();
    closeModal();
    showToast('Lançamento financeiro salvo!');
  });
}

function openFinanceModalByMode(mode, param) {
  ensureFinanceModalOverlay();
  if (typeof navigateToSection === 'function') {
    navigateToSection('financeiro', 'Controle Financeiro', 'control');
  }
  const overlay = document.getElementById('gmFinanceActionModalOverlay');
  const titleEl = document.getElementById('gmFinModalTitle');
  const modeEl = document.getElementById('gmFinModalMode');
  const supInp = document.getElementById('gmFinSupplierInput');
  const descInp = document.getElementById('gmFinDescInput');
  const amtInp = document.getElementById('gmFinAmountInput');

  if (modeEl) modeEl.value = mode;
  if (titleEl) {
    titleEl.textContent = mode === 'supplier'
      ? 'Fornecedor / Compras Financeiras'
      : 'Controle Financeiro — Novo Lançamento';
  }
  if (supInp) {
    supInp.value = typeof param === 'string' ? param : '';
  }
  if (descInp) descInp.value = '';
  if (amtInp) amtInp.value = '';

  overlay?.classList.add('active');
}

window.openFinanceControlModal = function (modeOrId) {
  openFinanceModalByMode('control', modeOrId);
};

window.openFinanceSupplierModal = function (supplierId) {
  openFinanceModalByMode('supplier', supplierId);
};

function renderFinance() {
  const esc = getFinanceSafeEsc();
  syncSalesToFinanceEntries();

  const entries = Array.isArray(finEntries) ? finEntries : [];
  const receitas = entries
    .filter(f => f.type === 'Receita')
    .reduce((acc, f) => acc + Number(f.amount || 0), 0);
  const despesas = entries
    .filter(f => f.type === 'Despesa')
    .reduce((acc, f) => acc + Number(f.amount || 0), 0);
  const saldo = receitas - despesas;

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  setTxt('finMetricReceitas', fmtBRL(receitas));
  setTxt('finMetricDespesas', fmtBRL(despesas));
  setTxt('finMetricSaldo', fmtBRL(saldo));
  setTxt('dashSaldoLiquido', fmtBRL(saldo));

  const tbody = document.getElementById('tableFinanceEntries') || document.getElementById('tableFinanceList');
  if (!tbody) return;

  const filtered = entries.filter(f => {
    const matchType = finTypeFilter === 'todos' || f.type === finTypeFilter;
    const matchStatus = finStatusFilter === 'todos' || f.status === finStatusFilter;
    const matchChannel = finChannelFilter === 'todos' || f.channel === finChannelFilter;
    const matchSupplier = finSupplierFilter === 'todos' || String(f.supplier || '') === finSupplierFilter;
    const matchSeller = finSellerFilter === 'todos' || String(f.seller || '') === finSellerFilter;
    return matchType && matchStatus && matchChannel && matchSupplier && matchSeller;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:1.1rem;">Nenhum lançamento financeiro encontrado.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.slice(0, 80).map(f => {
    const isRec = f.type === 'Receita';
    const badgeCls = isRec ? 'badge-receita' : 'badge-despesa';
    return `
      <tr>
        <td>${esc(f.date || '-')}</td>
        <td><span class="badge-tag ${badgeCls}">${esc(f.type || 'Receita')}</span></td>
        <td>
          <strong>${esc(f.description || '-')}</strong>
          ${f.supplier ? `<div style="font-size:0.74rem; color:#9ca3af;">Fornecedor: ${esc(f.supplier)}</div>` : ''}
        </td>
        <td><span class="badge-tag badge-info">${esc(f.status || 'Pago')}</span></td>
        <td><strong style="color:${isRec ? '#34d399' : '#f87171'};">${fmtBRL(f.amount || 0)}</strong></td>
        <td>
          ${f.isAutoSale
            ? `<span style="color:#9ca3af; font-size:0.78rem;">Automático</span>`
            : `<button type="button" class="btn-sm btn-danger" onclick="deleteFinanceEntryItem('${esc(f.id)}')">Excluir</button>`}
        </td>
      </tr>
    `;
  }).join('');
}

window.deleteFinanceEntryItem = function (id) {
  if (!confirm('Deseja excluir este lançamento financeiro?')) return;
  finEntries = finEntries.filter(f => String(f.id) !== String(id));
  saveAll();
  renderFinance();
  showToast('Lançamento removido.');
};

function initFinanceModule() {
  ensureFinanceModalOverlay();
  syncSalesToFinanceEntries();
  renderFinance();
}

const _originalLogoutBeforeLgpd = typeof logoutCurrentSession === 'function' ? logoutCurrentSession : null;
logoutCurrentSession = function (showMsg = true) {
  products = [];
  clients = [];
  sales = [];
  warranties = [];
  quotes = [];
  cashMoves = [];
  rmaList = [];
  finEntries = [];

  [
    STORAGE_KEYS.PRODUCTS,
    STORAGE_KEYS.CLIENTS,
    STORAGE_KEYS.SALES,
    STORAGE_KEYS.WARRANTIES,
    STORAGE_KEYS.QUOTES,
    STORAGE_KEYS.CASH_MOVES,
    STORAGE_KEYS.RMA,
    STORAGE_KEYS.FINANCE
  ].forEach(key => {
    if (key) localStorage.removeItem(key);
  });

  if (typeof _originalLogoutBeforeLgpd === 'function') {
    return _originalLogoutBeforeLgpd(showMsg);
  }
};

document.addEventListener('click', (e) => {
  if (!e.target.closest('.gm-gh-action-wrap') && !e.target.closest('.gm-gh-dropdown')) {
    window.closeAllGithubActionMenus();
  }
});

function positionGithubMenu(menu, triggerEl) {
  menu.classList.add('open');
  const rect = triggerEl.getBoundingClientRect();
  const menuWidth = menu.offsetWidth || 168;
  const menuHeight = menu.offsetHeight || 200;
  const leftPos = Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.left));
  const topPos = (rect.bottom + menuHeight + 8 > window.innerHeight)
    ? Math.max(8, rect.top - menuHeight - 4)
    : rect.bottom + 4;
  menu.style.left = `${leftPos}px`;
  menu.style.top = `${topPos}px`;
}

window.toggleSaleGithubMenu = function (event, saleId) {
  event.stopPropagation();
  const menuId = `gmSaleMenu_${String(saleId).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  let menu = document.getElementById(menuId);
  const wasOpen = menu?.classList.contains('open');
  closeAllGithubActionMenus();

  if (!menu) {
    menu = document.createElement('div');
    menu.id = menuId;
    menu.className = 'gm-gh-dropdown';
    menu.innerHTML = `
      <button type="button" class="gm-gh-dropdown-item" onclick="closeAllGithubActionMenus(); openEditSaleModal('${saleId}')">
        <i class="ph ph-pencil-simple" style="color:#60a5fa; font-size:15px;"></i>
        <span>Editar</span>
      </button>
      <button type="button" class="gm-gh-dropdown-item" onclick="closeAllGithubActionMenus(); openViewSaleModal('${saleId}')">
        <i class="ph ph-eye" style="color:#34d399; font-size:15px;"></i>
        <span>Visualizar</span>
      </button>
      <button type="button" class="gm-gh-dropdown-item" onclick="closeAllGithubActionMenus(); openOrderTrackingModal('${saleId}')">
        <i class="ph ph-barcode" style="color:#38bdf8; font-size:15px;"></i>
        <span>Rastreio</span>
      </button>
      <button type="button" class="gm-gh-dropdown-item" onclick="closeAllGithubActionMenus(); openOrderObsModal('${saleId}')">
        <i class="ph ph-note-pencil" style="color:#fbbf24; font-size:15px;"></i>
        <span>Obs.</span>
      </button>
      <button type="button" class="gm-gh-dropdown-item" onclick="closeAllGithubActionMenus(); openReceiptModal('${saleId}')">
        <i class="ph ph-printer" style="color:#c084fc; font-size:15px;"></i>
        <span>Recibo</span>
      </button>
      <div class="gm-gh-dropdown-divider"></div>
      <button type="button" class="gm-gh-dropdown-item danger-item" onclick="closeAllGithubActionMenus(); deleteSaleRecord('${saleId}')">
        <i class="ph ph-trash" style="font-size:15px;"></i>
        <span>Apagar</span>
      </button>
    `;
    document.body.appendChild(menu);
  }

  if (!wasOpen) {
    positionGithubMenu(menu, event.currentTarget);
  }
};

function renderGithubPencilActionButton(saleId) {
  return `
    <div class="gm-gh-action-wrap">
      <button type="button"
        class="gm-gh-pencil-btn"
        title="Ações da venda"
        aria-label="Ações da venda"
        onclick="toggleSaleGithubMenu(event, '${saleId}')">
        <span>Ações</span>
        <i class="ph ph-caret-down" style="font-size:13px; color:#9ca3af;"></i>
      </button>
    </div>
  `;
}

// Menu "Ações ▾" específico do Estoque: Visualizar, Editar, Gerar Etiqueta e Apagar
window.toggleStockProductMenu = function (event, prodId) {
  event.stopPropagation();
  const menuId = `gmStockMenu_${String(prodId).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  let menu = document.getElementById(menuId);
  const wasOpen = menu?.classList.contains('open');
  closeAllGithubActionMenus();

  if (!menu) {
    menu = document.createElement('div');
    menu.id = menuId;
    menu.className = 'gm-gh-dropdown';
    menu.innerHTML = `
      <button type="button" class="gm-gh-dropdown-item" onclick="closeAllGithubActionMenus(); openViewStockProductModal('${prodId}')">
        <i class="ph ph-eye" style="color:#34d399; font-size:15px;"></i>
        <span>Visualizar</span>
      </button>
      <button type="button" class="gm-gh-dropdown-item" onclick="closeAllGithubActionMenus(); openEditProductModal('${prodId}')">
        <i class="ph ph-pencil-simple" style="color:#60a5fa; font-size:15px;"></i>
        <span>Editar</span>
      </button>
      <button type="button" class="gm-gh-dropdown-item" onclick="closeAllGithubActionMenus(); generateLabelForStockProduct('${prodId}')">
        <i class="ph ph-barcode" style="color:#fbbf24; font-size:15px;"></i>
        <span>Gerar Etiqueta</span>
      </button>
      <div class="gm-gh-dropdown-divider"></div>
      <button type="button" class="gm-gh-dropdown-item danger-item" onclick="closeAllGithubActionMenus(); deleteStockProductDirect('${prodId}')">
        <i class="ph ph-trash" style="font-size:15px;"></i>
        <span>Apagar</span>
      </button>
    `;
    document.body.appendChild(menu);
  }

  if (!wasOpen) {
    positionGithubMenu(menu, event.currentTarget);
  }
};

function renderClientsFilteredTail(filtered, matchingOrdersBySearch, clientSearchScope, tbody) {
  const safeEsc = (v) => {
    if (typeof escapeHtml === 'function') return escapeHtml(v);
    if (typeof esc === 'function') return esc(v);
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-muted); padding:1.2rem;">Nenhum cliente ou pedido encontrado para o filtro.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(c => {
    const clientOrders = getClientSalesHistory(c);
    const lastOrder = clientOrders[0];
    const age = calculateAgeFromBirthDate(c.birthDate);
    const bdayBadge = isBirthdayToday(c.birthDate)
      ? `<span class="badge-tag badge-warning" style="margin-left:0.35rem;">🎂 Hoje!</span>`
      : '';
    const birthLine = c.birthDate
      ? `<div style="font-size:0.73rem; color:#cbd5e1; margin-top:2px;"><i class="ph ph-cake"></i> Nasc.: ${safeEsc(formatDateSafe(c.birthDate))}${age !== null ? ` (${age} anos)` : ''}${bdayBadge}</div>`
      : '';
    const addrLine = formatFullClientAddress(c);
    const orderInfoLine = lastOrder
      ? `<div style="font-size:0.73rem; color:#60a5fa; margin-top:2px;"><i class="ph ph-receipt"></i> Último pedido: <strong>#${safeEsc(lastOrder.id)}</strong> (${clientOrders.length} compra${clientOrders.length > 1 ? 's' : ''})</div>`
      : '';

    return `
      <tr>
        <td><strong>${safeEsc(c.cod)}</strong></td>
        <td>
          <strong>${safeEsc(c.name)}</strong>
          ${birthLine}
          ${addrLine ? `<div style="font-size:0.73rem; color:#9ca3af; margin-top:2px;"><i class="ph ph-map-pin"></i> ${safeEsc(addrLine)}</div>` : ''}
          ${orderInfoLine}
        </td>
        <td style="white-space:nowrap;">${safeEsc(c.cpf || '-')}</td>
        <td style="white-space:nowrap;">${safeEsc(c.phone || '-')}</td>
        <td>${c.notes ? `<span style="color:#fbbf24;">${safeEsc(c.notes)}</span>` : '<span style="color:#9ca3af;">-</span>'}</td>
        <td><span class="badge-tag ${c.category === 'VIP / Recorrente' ? 'badge-warning' : 'badge-info'}">${safeEsc(c.category || 'Cliente Final')}</span></td>
        <td style="white-space:nowrap;">
          <div class="gm-gh-action-wrap">
            <button type="button"
              class="gm-gh-pencil-btn"
              title="Ações do cliente"
              aria-label="Ações do cliente"
              onclick="toggleClientActionMenu(event, '${safeEsc(c.cod)}')">
              <span>Ações</span>
              <i class="ph ph-caret-down" style="font-size:13px; color:#9ca3af;"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

window.openNewProductModal = function () {
  const overlay = document.getElementById('productModalOverlay');
  if (!overlay) return;

  const form = document.getElementById('formNewProduct');
  if (form) form.reset();

  const editIdEl = document.getElementById('editProdId');
  if (editIdEl) editIdEl.value = '';

  const titleEl = document.getElementById('productModalTitle');
  if (titleEl) {
    titleEl.innerHTML = `<i class="ph ph-package"></i> Cadastrar Fragrância`;
  }

  const delBtn = document.getElementById('btnDeleteProductInModal');
  if (delBtn) delBtn.style.display = 'none';

  overlay.classList.add('active');
  overlay.style.display = 'flex';

  const firstInput = document.getElementById('prodCodeDisplay') || document.getElementById('prodName');
  if (firstInput) {
    setTimeout(() => firstInput.focus(), 30);
  }
};

function renderStockActionButton(prodId) {
  return `
    <div class="gm-gh-action-wrap">
      <button type="button"
        class="gm-gh-pencil-btn"
        title="Ações do item"
        aria-label="Ações do item"
        onclick="toggleStockProductMenu(event, '${prodId}')">
        <span>Ações</span>
        <i class="ph ph-caret-down" style="font-size:13px; color:#9ca3af;"></i>
      </button>
    </div>
  `;
}

window.deleteStockProductDirect = function (prodId) {
  if (!hasStockAccess()) return showToast('Você não tem permissão para apagar itens do estoque.');
  const prod = products.find(p => p.id === prodId);
  if (!prod) return;
  if (!confirm(`Deseja realmente apagar "${prod.name}" (${prod.id}) do estoque?`)) return;
  products = products.filter(p => p.id !== prodId);
  saveAll();
  renderAll();
  showToast(`Item "${prod.name}" removido do estoque.`);
};

// ============================================================================
// MODAL DE VISUALIZAÇÃO DO ITEM DE ESTOQUE
// ============================================================================
function ensureViewStockProductModal() {
  if (document.getElementById('viewStockProductModalOverlay')) return;
  const overlay = document.createElement('div');
  overlay.id = 'viewStockProductModalOverlay';
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal-content gm-view-modal-card">
      <div class="modal-header">
        <h3><i class="ph ph-eye" style="color:#34d399;"></i> Detalhes do Produto <span id="viewStockProdHeaderId" style="color:#fbbf24;"></span></h3>
        <button type="button" id="btnCloseViewStockProdModal" class="btn-close">&times;</button>
      </div>
      <div id="viewStockProdModalBody" class="modal-body"></div>
      <div class="modal-footer" style="display:flex; justify-content:flex-end; gap:0.5rem; margin-top:1rem; flex-wrap:wrap;">
        <button type="button" id="btnViewStockProdLabel" class="btn-sm"><i class="ph ph-barcode"></i> Gerar Etiqueta</button>
        <button type="button" id="btnViewStockProdEdit" class="btn-primary"><i class="ph ph-pencil-simple"></i> Editar</button>
        <button type="button" id="btnCloseViewStockProdModalFooter" class="btn-sm">Fechar</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const closeFn = () => overlay.classList.remove('active');
  document.getElementById('btnCloseViewStockProdModal')?.addEventListener('click', closeFn);
  document.getElementById('btnCloseViewStockProdModalFooter')?.addEventListener('click', closeFn);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeFn();
  });
}

function initViewStockProductModule() {
  ensureViewStockProductModal();
}

window.openViewStockProductModal = function (prodId) {
  ensureViewStockProductModal();
  const p = products.find(item => item.id === prodId);
  if (!p) return;
  const canManage = hasStockAccess();

  document.getElementById('viewStockProdHeaderId').textContent = `(${p.id})`;
  document.getElementById('viewStockProdModalBody').innerHTML = `
    <div class="gm-view-grid">
      <div class="gm-view-box"><small>Código</small><strong>${p.id}</strong></div>
      <div class="gm-view-box"><small>Fragrância / Decant</small><strong>${p.name}</strong></div>
      <div class="gm-view-box"><small>Fornecedor</small><strong>${p.supplier || 'Sem fornecedor'}</strong></div>
      <div class="gm-view-box"><small>Formato</small><strong>${isDecantProduct(p) ? 'Decant' : 'Frasco Completo'}</strong></div>
      <div class="gm-view-box"><small>Categoria / Volume</small><strong>${p.condition || '-'} ${p.battery ? '• ' + p.battery : ''}</strong></div>
      <div class="gm-view-box"><small>Validade</small><strong>${formatDateSafe(p.expiry)}</strong></div>
      <div class="gm-view-box"><small>Quantidade em Estoque</small><strong>${p.qty} un.</strong></div>
      ${canManage ? `<div class="gm-view-box"><small>Custo Unitário</small><strong style="color:#fbbf24 !important;">${fmtBRL(p.cost || 0)}</strong></div>` : ''}
      <div class="gm-view-box"><small>Preço de Venda</small><strong style="color:#34d399 !important;">${fmtBRL(p.price || 0)}</strong></div>
    </div>
  `;

  const btnEdit = document.getElementById('btnViewStockProdEdit');
  if (btnEdit) {
    btnEdit.style.display = canManage ? 'inline-flex' : 'none';
    btnEdit.onclick = () => {
      document.getElementById('viewStockProductModalOverlay')?.classList.remove('active');
      openEditProductModal(p.id);
    };
  }

  const btnLbl = document.getElementById('btnViewStockProdLabel');
  if (btnLbl) {
    btnLbl.onclick = () => {
      document.getElementById('viewStockProductModalOverlay')?.classList.remove('active');
      generateLabelForStockProduct(p.id);
    };
  }

  document.getElementById('viewStockProductModalOverlay')?.classList.add('active');
};

// ============================================================================
// MODAL DE VISUALIZAÇÃO AMPLA DA VENDA (COM FUNDO OPACO PARA ALTA LEITURA)
// ============================================================================
function ensureViewSaleModal() {
  if (document.getElementById('viewSaleModalOverlay')) return;
  const overlay = document.createElement('div');
  overlay.id = 'viewSaleModalOverlay';
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal-content gm-view-modal-card">
      <div class="modal-header">
        <h3><i class="ph ph-eye" style="color:#34d399;"></i> Detalhes Completos da Venda <span id="viewSaleHeaderId" style="color:#fbbf24;"></span></h3>
        <button type="button" id="btnCloseViewSaleModal" class="btn-close">&times;</button>
      </div>
      <div id="viewSaleModalBody" class="modal-body"></div>
      <div class="modal-footer" style="display:flex; justify-content:flex-end; gap:0.5rem; margin-top:1rem;">
        <button type="button" id="btnViewSaleSwitchToEdit" class="btn-primary"><i class="ph ph-pencil-simple"></i> Editar Venda</button>
        <button type="button" id="btnCloseViewSaleModalFooter" class="btn-sm">Fechar</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const closeFn = () => overlay.classList.remove('active');
  document.getElementById('btnCloseViewSaleModal')?.addEventListener('click', closeFn);
  document.getElementById('btnCloseViewSaleModalFooter')?.addEventListener('click', closeFn);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeFn();
  });
}

window.openViewSaleModal = function (saleId) {
  ensureViewSaleModal();
  const s = sales.find(item => String(item.id) === String(saleId));
  if (!s) return;

  const itemsList = Array.isArray(s.rawItems) && s.rawItems.length > 0
    ? s.rawItems
    : parseSaleItemsStringToArray(s.items);

  const itemsHtml = itemsList.length > 0
    ? `
      <table style="width:100%; border-collapse:collapse; margin-top:0.4rem; background:#141923; border-radius:6px; overflow:hidden;">
        <thead>
          <tr style="background:#10141c;">
            <th style="text-align:left; padding:0.45rem 0.5rem; border-bottom:1px solid #2a3344; color:#cbd5e1;">Item / Fragrância</th>
            <th style="text-align:center; padding:0.45rem 0.5rem; border-bottom:1px solid #2a3344; color:#cbd5e1;">Qtd</th>
            <th style="text-align:right; padding:0.45rem 0.5rem; border-bottom:1px solid #2a3344; color:#cbd5e1;">Unitário</th>
            <th style="text-align:right; padding:0.45rem 0.5rem; border-bottom:1px solid #2a3344; color:#cbd5e1;">Subtotal</th>
          </tr>
        </thead>
        <tbody>
          ${itemsList.map(it => {
            const q = Math.max(1, parseInt(it.qty, 10) || 1);
            const pr = Number(it.price || 0);
            return `
              <tr>
                <td style="padding:0.45rem 0.5rem; border-bottom:1px solid rgba(255,255,255,0.06); color:#f3f4f6;"><strong>${it.name}</strong></td>
                <td style="text-align:center; padding:0.45rem 0.5rem; border-bottom:1px solid rgba(255,255,255,0.06); color:#e5e7eb;">${q}x</td>
                <td style="text-align:right; padding:0.45rem 0.5rem; border-bottom:1px solid rgba(255,255,255,0.06); color:#e5e7eb;">${pr > 0 ? fmtBRL(pr) : '-'}</td>
                <td style="text-align:right; padding:0.45rem 0.5rem; border-bottom:1px solid rgba(255,255,255,0.06); color:#34d399;"><strong>${pr > 0 ? fmtBRL(q * pr) : '-'}</strong></td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `
    : `<p style="margin:0.35rem 0 0; color:#f3f4f6;">${s.items || '-'}</p>`;

  document.getElementById('viewSaleHeaderId').textContent = `#${s.id}`;
  document.getElementById('viewSaleModalBody').innerHTML = `
    <div class="gm-view-grid">
      <div class="gm-view-box"><small>Cliente</small><strong>${s.client || 'CONSUMIDOR BALCÃO'}</strong></div>
      <div class="gm-view-box"><small>Data / Hora</small><strong>${s.date || '-'}</strong></div>
      <div class="gm-view-box"><small>Canal / Vendedor</small><strong>${s.type || 'Venda Presencial'} • ${s.seller || '-'}</strong></div>
      <div class="gm-view-box"><small>Pagamento</small><strong>${s.payment || '-'}</strong></div>
      <div class="gm-view-box"><small>Entrega / Status</small><strong>${s.shippingMethod || 'Retirada na Loja'} • <span class="badge-tag ${getOrderStatusBadgeClass(s.orderStatus)}">${s.orderStatus || 'Em Separação'}</span></strong></div>
      <div class="gm-view-box"><small>Código de Rastreio</small><strong>${s.trackingCode || 'Não informado'}</strong></div>
      <div class="gm-view-box"><small>Desconto</small><strong style="color:#fbbf24 !important;">${fmtBRL(s.discount || 0)}</strong></div>
      <div class="gm-view-box"><small>Total da Venda</small><strong style="color:#34d399 !important; font-size:1.05rem;">${fmtBRL(s.total || 0)}</strong></div>
    </div>
    <div class="gm-view-box" style="margin-bottom:0.75rem;">
      <small>Itens da Venda</small>
      ${itemsHtml}
    </div>
    <div class="gm-view-grid">
      <div class="gm-view-box"><small>Detalhes de Envio</small><strong>${s.shippingNotes || 'Nenhum'}</strong></div>
      <div class="gm-view-box"><small>Observação</small><strong>${s.observation || 'Nenhuma'}</strong></div>
    </div>
  `;

  const btnEdit = document.getElementById('btnViewSaleSwitchToEdit');
  if (btnEdit) {
    btnEdit.onclick = () => {
      document.getElementById('viewSaleModalOverlay')?.classList.remove('active');
      openEditSaleModal(s.id);
    };
  }

  document.getElementById('viewSaleModalOverlay')?.classList.add('active');
};

function initViewSaleModule() {
  ensureViewSaleModal();
}

// ============================================================================
// MODAL DE EDIÇÃO DE VENDA LANÇADA (PADRÃO DOS DEMAIS MODAIS + CORES POR BLOCO)
// ============================================================================
function ensureEditSaleModalStructure() {
  let overlay = document.getElementById('editSaleModalOverlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'editSaleModalOverlay';
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal-content gm-edit-sale-card">
        <div class="modal-header">
          <h3><i class="ph ph-pencil-simple" style="color:#60a5fa;"></i> Editar Venda <span id="editSaleHeaderId" style="color:#fbbf24;"></span></h3>
          <button type="button" id="btnCloseEditSaleModal" class="btn-close">&times;</button>
        </div>
        <form id="formEditSale" class="modal-body">
          <input type="hidden" id="editSaleId" />

          <div class="gm-modal-section-card">
            <div class="gm-modal-section-title"><i class="ph ph-user-list" style="color:#60a5fa;"></i> Dados do Pedido e Cliente</div>
            <div class="gm-edit-sale-grid">
              <div class="form-group" style="margin:0;">
                <label for="editSaleClient">Cliente:</label>
                <input type="text" id="editSaleClient" required />
              </div>
              <div class="form-group" style="margin:0;">
                <label for="editSaleSeller">Vendedor:</label>
                <input type="text" id="editSaleSeller" />
              </div>
              <div class="form-group" style="margin:0;">
                <label for="editSaleDate">Data / Hora:</label>
                <input type="text" id="editSaleDate" />
              </div>
              <div class="form-group" style="margin:0;">
                <label for="editSalePayment">Pagamento:</label>
                <select id="editSalePayment">
                  <option value="Pix">Pix</option>
                  <option value="Dinheiro">Dinheiro</option>
                  <option value="Crédito">Crédito</option>
                  <option value="Débito">Débito</option>
                  <option value="Link / Online">Link / Online</option>
                </select>
              </div>
            </div>
          </div>

          <div class="gm-modal-section-card accent-amber">
            <div class="gm-modal-section-title"><i class="ph ph-truck" style="color:#fbbf24;"></i> Envio, Status e Rastreio</div>
            <div class="gm-edit-sale-grid">
              <div class="form-group" style="margin:0;">
                <label for="editSaleShippingMethod">Modalidade de Envio:</label>
                <select id="editSaleShippingMethod">
                  <option value="Retirada na Loja">Retirada na Loja</option>
                  <option value="Motoboy">Motoboy</option>
                  <option value="Correios">Correios</option>
                </select>
              </div>
              <div class="form-group" style="margin:0;">
                <label for="editSaleOrderStatus">Status do Pedido:</label>
                <select id="editSaleOrderStatus">
                  <option value="Em Separação">Em Separação</option>
                  <option value="Separado">Separado</option>
                  <option value="Enviado">Enviado</option>
                  <option value="Entregue">Entregue</option>
                </select>
              </div>
              <div class="form-group" style="margin:0;">
                <label for="editSaleTrackingCode">Código de Rastreio:</label>
                <input type="text" id="editSaleTrackingCode" placeholder="Ex: BR123456789BR" />
              </div>
              <div class="form-group" style="margin:0;">
                <label for="editSaleShippingNotes">Endereço / Detalhes de Envio:</label>
                <input type="text" id="editSaleShippingNotes" />
              </div>
            </div>
          </div>

          <div class="form-group" style="display:none;">
            <label for="editSaleItems">Resumo dos Itens:</label>
            <input type="text" id="editSaleItems" />
          </div>

          <div class="gm-modal-section-card accent-emerald">
            <div class="gm-modal-section-title"><i class="ph ph-currency-circle-dollar" style="color:#34d399;"></i> Valores e Observações</div>
            <div class="gm-edit-sale-grid">
              <div class="form-group" style="margin:0;">
                <label for="editSaleDiscount">Desconto (R$):</label>
                <input type="number" id="editSaleDiscount" step="0.01" min="0" />
              </div>
              <div class="form-group" style="margin:0;">
                <label for="editSaleTotal">Total da Venda (R$):</label>
                <input type="number" id="editSaleTotal" step="0.01" min="0" required />
              </div>
            </div>
            <div class="form-group" style="margin-top:0.55rem; margin-bottom:0;">
              <label for="editSaleObservation">Observação Interna:</label>
              <input type="text" id="editSaleObservation" placeholder="Observações da venda ou entrega..." />
            </div>
          </div>

          <div class="modal-footer" style="display:flex; justify-content:flex-end; gap:0.5rem; margin-top:1rem;">
            <button type="button" id="btnCancelEditSaleModal" class="btn-sm">Cancelar</button>
            <button type="submit" class="btn-primary"><i class="ph ph-check"></i> Salvar Alterações</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(overlay);
  }
  ensureSaleItemsEditorInsideModal();
}

function ensureSaleItemsEditorInsideModal() {
  const form = document.getElementById('formEditSale');
  if (!form) return;

  let block = document.getElementById('gmSaleItemsEditorBlock');
  if (!block) {
    const itemsInput = document.getElementById('editSaleItems');
    block = document.createElement('div');
    block.id = 'gmSaleItemsEditorBlock';
    block.className = 'gm-modal-section-card';
    block.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.45rem; gap:0.5rem; flex-wrap:wrap;">
        <div class="gm-modal-section-title" style="margin:0;"><i class="ph ph-list-checks" style="color:#60a5fa;"></i> Itens Unitários (Item por Item)</div>
        <button type="button" id="gmBtnAddEditSaleItem" class="btn-sm btn-blue"><i class="ph ph-plus"></i> Adicionar Item</button>
      </div>
      <div style="display:grid; grid-template-columns:minmax(140px,1.8fr) 74px 105px 95px 34px; gap:0.45rem; font-size:0.74rem; color:var(--text-muted); padding:0 0.5rem 0.25rem;">
        <span>Item / Fragrância</span>
        <span>Qtd</span>
        <span>Unit. (R$)</span>
        <span>Subtotal</span>
        <span></span>
      </div>
      <div id="gmSaleItemsRowsContainer"></div>
    `;

    if (itemsInput?.parentElement) {
      itemsInput.parentElement.insertAdjacentElement('afterend', block);
    } else {
      form.prepend(block);
    }
  }

  const btnAdd = document.getElementById('gmBtnAddEditSaleItem');
  if (btnAdd && !btnAdd.dataset.bound) {
    btnAdd.dataset.bound = 'true';
    btnAdd.addEventListener('click', () => {
      editingSaleItemsDraft.push({ name: '', qty: 1, price: 0 });
      renderEditingSaleItemsRows(true);
    });
  }
}

function recalculateSaleTotalFromDraft(forceRecalcTotal = false) {
  const sumItems = editingSaleItemsDraft.reduce((acc, it) => {
    const q = Math.max(1, parseInt(it.qty, 10) || 1);
    const pr = Math.max(0, parseFloat(it.price) || 0);
    return acc + (q * pr);
  }, 0);

  const itemsInput = document.getElementById('editSaleItems');
  if (itemsInput) {
    itemsInput.value = formatSaleItemsArrayToString(editingSaleItemsDraft);
  }

  const totalInput = document.getElementById('editSaleTotal');
  const discInput = document.getElementById('editSaleDiscount');
  if (forceRecalcTotal && totalInput && sumItems > 0) {
    const disc = Math.max(0, parseFloat(discInput?.value) || 0);
    totalInput.value = Math.max(0, sumItems - disc).toFixed(2);
  }
}

function renderEditingSaleItemsRows(recalcTotal = false) {
  const container = document.getElementById('gmSaleItemsRowsContainer');
  if (!container) return;

  if (!Array.isArray(editingSaleItemsDraft) || editingSaleItemsDraft.length === 0) {
    container.innerHTML = `<div style="font-size:0.8rem; color:var(--text-muted); padding:0.35rem;">Nenhum item listado. Clique em "+ Adicionar Item".</div>`;
    recalculateSaleTotalFromDraft(recalcTotal);
    return;
  }

  container.innerHTML = editingSaleItemsDraft.map((it, idx) => {
    const q = Math.max(1, parseInt(it.qty, 10) || 1);
    const pr = Math.max(0, parseFloat(it.price) || 0);
    const sub = q * pr;
    return `
      <div class="gm-sale-item-row">
        <input type="text" value="${String(it.name || '').replace(/"/g, '&quot;')}" placeholder="Nome do item" oninput="updateDraftSaleItem(${idx}, 'name', this.value)" />
        <input type="number" min="1" step="1" value="${q}" oninput="updateDraftSaleItem(${idx}, 'qty', this.value)" />
        <input type="number" min="0" step="0.01" value="${pr}" oninput="updateDraftSaleItem(${idx}, 'price', this.value)" />
        <span style="font-size:0.8rem; font-weight:700; text-align:right; color:#34d399;">${sub > 0 ? fmtBRL(sub) : '-'}</span>
        <button type="button" class="btn-sm btn-danger" title="Remover item" onclick="removeDraftSaleItem(${idx})">&times;</button>
      </div>
    `;
  }).join('');

  recalculateSaleTotalFromDraft(recalcTotal);
}

window.updateDraftSaleItem = function (idx, field, val) {
  if (!editingSaleItemsDraft[idx]) return;
  if (field === 'qty') {
    editingSaleItemsDraft[idx].qty = Math.max(1, parseInt(val, 10) || 1);
  } else if (field === 'price') {
    editingSaleItemsDraft[idx].price = Math.max(0, parseFloat(val) || 0);
  } else {
    editingSaleItemsDraft[idx].name = val;
  }
  const hasAnyPrice = editingSaleItemsDraft.some(x => (parseFloat(x.price) || 0) > 0);
  recalculateSaleTotalFromDraft(hasAnyPrice);
  if (field !== 'name') {
    renderEditingSaleItemsRows(hasAnyPrice);
  }
};

window.removeDraftSaleItem = function (idx) {
  editingSaleItemsDraft.splice(idx, 1);
  renderEditingSaleItemsRows(true);
};

function initEditSaleModule() {
  ensureEditSaleModalStructure();
  const overlay = document.getElementById('editSaleModalOverlay');
  document.getElementById('btnCloseEditSaleModal')?.addEventListener('click', () => overlay.classList.remove('active'));
  document.getElementById('btnCancelEditSaleModal')?.addEventListener('click', () => overlay.classList.remove('active'));
  overlay?.addEventListener('click', (e) => {
    if (e.target === overlay) overlay.classList.remove('active');
  });

  document.getElementById('formEditSale')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const saleId = document.getElementById('editSaleId').value;
    const sale = sales.find(s => String(s.id) === String(saleId));
    if (!sale) return;

    const cleanDraft = editingSaleItemsDraft
      .map(it => ({
        name: String(it.name || '').trim(),
        qty: Math.max(1, parseInt(it.qty, 10) || 1),
        price: Math.max(0, parseFloat(it.price) || 0)
      }))
      .filter(it => it.name);

    sale.rawItems = cleanDraft;
    const formattedDraftStr = formatSaleItemsArrayToString(cleanDraft);

    sale.client = document.getElementById('editSaleClient').value.trim().toUpperCase() || sale.client;
    sale.seller = document.getElementById('editSaleSeller').value.trim().toUpperCase() || sale.seller;
    sale.date = document.getElementById('editSaleDate').value.trim() || sale.date;
    sale.payment = document.getElementById('editSalePayment').value;
    sale.items = formattedDraftStr || document.getElementById('editSaleItems').value.trim() || sale.items;
    sale.shippingMethod = document.getElementById('editSaleShippingMethod').value;
    sale.trackingCode = document.getElementById('editSaleTrackingCode').value.trim().toUpperCase();
    sale.shippingNotes = document.getElementById('editSaleShippingNotes').value.trim();
    sale.observation = document.getElementById('editSaleObservation').value.trim();
    sale.discount = parseFloat(document.getElementById('editSaleDiscount').value) || 0;
    sale.total = Math.max(0, parseFloat(document.getElementById('editSaleTotal').value) || 0);
    sale.orderStatus = document.getElementById('editSaleOrderStatus').value;
    sale.shippingPacked = (sale.orderStatus !== 'Em Separação');

    saveAll();
    renderAll();
    overlay.classList.remove('active');
    showToast(`Venda #${sale.id} e itens atualizados com sucesso!`);
  });
}

window.openEditSaleModal = function (saleId) {
  ensureEditSaleModalStructure();
  const s = sales.find(item => String(item.id) === String(saleId));
  if (!s) return;

  document.getElementById('editSaleHeaderId').textContent = `#${s.id}`;
  document.getElementById('editSaleId').value = s.id;
  document.getElementById('editSaleClient').value = s.client || '';
  document.getElementById('editSaleSeller').value = s.seller || '';
  document.getElementById('editSaleDate').value = s.date || '';
  document.getElementById('editSalePayment').value = s.payment || 'Pix';
  document.getElementById('editSaleItems').value = s.items || '';
  document.getElementById('editSaleShippingMethod').value = s.shippingMethod || 'Retirada na Loja';
  document.getElementById('editSaleTrackingCode').value = s.trackingCode || '';
  document.getElementById('editSaleShippingNotes').value = s.shippingNotes || '';
  document.getElementById('editSaleObservation').value = s.observation || '';
  document.getElementById('editSaleDiscount').value = Number(s.discount || 0);
  document.getElementById('editSaleTotal').value = Number(s.total || 0);
  document.getElementById('editSaleOrderStatus').value = s.orderStatus || 'Em Separação';

  const existingItems = Array.isArray(s.rawItems) && s.rawItems.length > 0
    ? s.rawItems
    : parseSaleItemsStringToArray(s.items);
  editingSaleItemsDraft = existingItems.map(it => ({
    name: it.name || '',
    qty: Math.max(1, parseInt(it.qty, 10) || 1),
    price: Number(it.price || 0)
  }));
  renderEditingSaleItemsRows(false);

  document.getElementById('editSaleModalOverlay').classList.add('active');
};

function renderModalCart() {
  const tbody = document.getElementById('modalCartTable');
  const payVal = document.getElementById('modalPayValue');
  if (!tbody) return;
  if (modalCart.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:var(--text-muted);">Carrinho vazio</td></tr>';
    if (payVal) payVal.value = 'R$ 0,00';
    return;
  }
  const gross = modalCart.reduce((acc, i) => acc + i.total, 0);
  const generalDisc = parseFloat(document.getElementById('modalGeneralDiscount')?.value) || 0;
  const finalTotal = Math.max(0, gross - generalDisc);
  tbody.innerHTML = modalCart.map(i => `<tr><td>${i.name}</td><td>${i.qty}</td><td>${fmtBRL(i.unitPrice)}</td><td><strong style="color:#34d399;">${fmtBRL(i.total)}</strong></td></tr>`).join('');
  if (payVal) payVal.value = fmtBRL(finalTotal);
}

function renderSales() {
  syncPdvLiveClockBadge();
  const statusFilter = document.getElementById('salesStatusFilter')?.value || 'todos';
  const channelFilter = document.getElementById('salesChannelFilter')?.value || 'todos';

  const tableViewEl = document.getElementById('salesTableView');
  const cardsViewEl = document.getElementById('salesCardsView');
  const toggleBtnEl = document.getElementById('btnToggleListModel');
  if (toggleBtnEl) toggleBtnEl.style.display = 'none';
  if (tableViewEl) tableViewEl.style.display = 'none';
  if (cardsViewEl) cardsViewEl.style.display = 'block';

  const filteredSales = sales.filter(s => {
    const st = s.orderStatus || 'Em Separação';
    const matchStatus = statusFilter === 'todos' || st === statusFilter;
    const matchChannel = channelFilter === 'todos' || (channelFilter === 'Online / Nuvemshop' ? s.type === 'Online / Nuvemshop' : s.type !== 'Online / Nuvemshop');
    return matchStatus && matchChannel;
  });

  const cards = document.getElementById('cardsSalesList');
  if (cards) cards.innerHTML = filteredSales.map(s => {
    const st = s.orderStatus || 'Em Separação';
    const ship = s.shippingMethod || 'Retirada na Loja';
    const shipBadge = ship === 'Motoboy'
      ? `<span class="badge-tag badge-motoboy">Motoboy</span>`
      : ship === 'Correios'
      ? `<span class="badge-tag badge-correios">Correios</span>`
      : `<span class="badge-tag badge-info">${ship}</span>`;

    return `
      <div class="sale-card-item">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
          <div style="display:inline-flex; align-items:center; gap:0.45rem; flex-wrap:wrap;">
            <strong>#${s.id} ${s.type === 'Online / Nuvemshop' ? '(Nuvemshop)' : ''}</strong>
            ${shipBadge}
          </div>
          ${renderStatusSelectControl(s.id, st)}
        </div>
        <div>
          <strong>${s.client}</strong>
          <small style="color:var(--text-muted); margin-left:0.35rem;">${s.date} • ${s.items}</small>
        </div>
        ${s.trackingCode ? `<small style="color:#34d399;"><i class="ph ph-barcode"></i> Rastreio: <strong>${s.trackingCode}</strong></small>` : ''}
        ${s.observation ? `<small style="color:#fbbf24;"><i class="ph ph-note"></i> ${s.observation}</small>` : ''}
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.4rem; margin-top:0.25rem;">
          <strong style="color:#34d399; font-size:0.98rem;">${fmtBRL(s.total)}</strong>
          ${renderGithubPencilActionButton(s.id)}
        </div>
      </div>
    `;
  }).join('');
}

function renderQuickStock() {
  const tbody = document.getElementById('tableQuickStock');
  if (!tbody) return;
  const term = (document.getElementById('quickStockSearch')?.value || '').toLowerCase();
  const cond = document.getElementById('quickStockCondition')?.value || 'todos';
  const filtered = products.filter(p => (p.name.toLowerCase().includes(term) || (p.imei || '').toLowerCase().includes(term)) && (cond === 'todos' || p.condition === cond));
  tbody.innerHTML = filtered.map(p => `<tr><td>${p.id}</td><td><strong>${p.name}</strong></td><td><code>${p.imei || '-'}</code></td><td><span class="badge-tag badge-info">${p.condition}</span> <small>${p.battery || ''}</small></td><td><strong style="color:#34d399;">${fmtBRL(p.price)}</strong></td><td>${p.qty > 0 ? `<span class="badge-tag badge-receita">${p.qty} un.</span>` : `<span class="badge-tag badge-despesa">Esgotado</span>`}</td><td><button type="button" class="btn-sm btn-green" ${p.qty <= 0 ? 'disabled' : ''} onclick="quickAddToPdv('${p.id}')">Vender</button></td></tr>`).join('');
}

window.quickAddToPdv = function (prodId) {
  const prod = products.find(p => p.id === prodId);
  if (!prod || prod.qty <= 0) return;
  modalCart = [{ prodId: prod.id, name: prod.name, qty: 1, unitPrice: prod.price, total: prod.price }];
  document.getElementById('modalGeneralDiscount').value = '0';
  renderModalCart();
  document.getElementById('modalShippingMethod').value = 'Retirada na Loja';
  document.getElementById('modalShippingNotes').value = '';
  document.getElementById('modalOrderObservation').value = '';
  document.getElementById('modalSaleDate').value = getNowBrDateTime();
  document.getElementById('pdvModalOverlay').classList.add('active');
};

function initQuotesModule() {
  const overlay = document.getElementById('quoteModalOverlay');
  document.getElementById('btnOpenNewQuoteModal')?.addEventListener('click', () => { quoteCart = []; renderQuoteCart(); overlay.classList.add('active'); });
  document.getElementById('btnCloseQuoteModal')?.addEventListener('click', () => overlay.classList.remove('active'));
  document.getElementById('btnCancelQuoteModal')?.addEventListener('click', () => overlay.classList.remove('active'));
  document.getElementById('btnAddQuoteItem')?.addEventListener('click', () => {
    const prod = products.find(p => p.id === document.getElementById('quoteProductSelect').value);
    const qty = parseInt(document.getElementById('quoteProductQty').value, 10) || 1;
    if (!prod) return;
    quoteCart.push({ prodId: prod.id, name: prod.name, qty, price: prod.price });
    renderQuoteCart();
  });
  document.getElementById('btnSaveQuote')?.addEventListener('click', () => {
    const clientName = document.getElementById('quoteClientName').value.trim().toUpperCase();
    if (!clientName || quoteCart.length === 0) return showToast('Preencha cliente e itens!');
    const gross = quoteCart.reduce((acc, i) => acc + i.price * i.qty, 0);
    const disc = parseFloat(document.getElementById('quoteTradeInVal').value) || 0;
    quotes.unshift({ cod: 'ORC-' + (501 + quotes.length), date: new Date().toLocaleDateString('pt-BR'), validUntil: '3 dias', clientName, clientPhone: document.getElementById('quoteClientPhone').value, seller: document.getElementById('quoteSellerSelect').value, items: [...quoteCart], tradeInVal: disc, netTotal: Math.max(0, gross - disc), status: 'Aberto' });
    saveAll(); renderQuotes(); overlay.classList.remove('active'); showToast('Orçamento salvo!');
  });
}

function renderQuoteCart() {
  const tbody = document.getElementById('quoteItemsTableBody');
  const totalEl = document.getElementById('quoteGrandTotalDisplay');
  const disc = parseFloat(document.getElementById('quoteTradeInVal')?.value) || 0;
  const gross = quoteCart.reduce((acc, i) => acc + i.price * i.qty, 0);
  if (tbody) tbody.innerHTML = quoteCart.map((i, idx) => `<tr><td>${i.name}</td><td>${i.qty}</td><td>${fmtBRL(i.price)}</td><td>${fmtBRL(i.price * i.qty)}</td><td><button type="button" class="btn-sm" onclick="quoteCart.splice(${idx},1);renderQuoteCart()">&times;</button></td></tr>`).join('');
  if (totalEl) totalEl.textContent = fmtBRL(Math.max(0, gross - disc));
}

function renderQuotes() {
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('quoteMetricTotal', quotes.length);
  setTxt('quoteMetricOpen', quotes.filter(q => q.status === 'Aberto').length);
  setTxt('quoteMetricApproved', quotes.filter(q => q.status === 'Aprovado').length);
  setTxt('quoteMetricValue', fmtBRL(quotes.filter(q => q.status === 'Aberto').reduce((acc, q) => acc + q.netTotal, 0)));
  const tbody = document.getElementById('tableQuotesList');
  if (tbody) tbody.innerHTML = quotes.map(q => `<tr><td><strong>${q.cod}</strong></td><td>${q.date}</td><td>${q.clientName}</td><td>${q.items.map(i => `${i.name} (${i.qty}x)`).join('<br>')}</td><td>${fmtBRL(q.tradeInVal)}</td><td><strong style="color:#34d399;">${fmtBRL(q.netTotal)}</strong></td><td><span class="badge-tag ${q.status === 'Aprovado' ? 'badge-receita' : 'badge-warning'}">${q.status}</span></td><td>${q.status === 'Aberto' ? `<button type="button" class="btn-sm btn-green" onclick="convertQuoteToSale('${q.cod}')">Converter</button>` : '-'}</td></tr>`).join('');
}

window.convertQuoteToSale = function (cod) {
  const q = quotes.find(item => item.cod === cod);
  if (!q) return;
  q.status = 'Aprovado';
  sales.unshift({ id: String(9054500 + sales.length + 1), client: q.clientName, phone: q.clientPhone, seller: q.seller, date: getNowBrDateTime(), isoDate: new Date().toISOString().split('T')[0], type: 'Venda Presencial', shippingMethod: 'Retirada na Loja', trackingCode: '', orderStatus: 'Em Separação', observation: `Convertido do orçamento ${q.cod}`, shippingPacked: false, payment: 'Pix', discount: q.tradeInVal || 0, items: q.items.map(i => `${i.name} (${i.qty}x)`).join(', '), rawItems: [...q.items], total: q.netTotal, status: 'Concluído' });
  saveAll(); renderAll(); showToast(`Orçamento ${cod} convertido em venda!`);
};

// ============================================================================
// MÓDULO DE GARANTIAS & FISCAL
// ============================================================================
function initWarrantiesAndFiscalModule() {
  const overlay = document.getElementById('warrantyModalOverlay');
  const form = document.getElementById('formNewWarranty');
  const saleSel = document.getElementById('warSaleSelect');

  document.getElementById('btnOpenNewWarrantyModal')?.addEventListener('click', () => {
    form?.reset();
    document.getElementById('warStartDate').value = new Date().toISOString().split('T')[0];
    overlay.classList.add('active');
  });

  document.getElementById('btnCloseWarrantyModal')?.addEventListener('click', () => overlay.classList.remove('active'));
  document.getElementById('btnCancelWarrantyModal')?.addEventListener('click', () => overlay.classList.remove('active'));

  saleSel?.addEventListener('change', () => {
    const s = sales.find(item => String(item.id) === String(saleSel.value));
    if (s) {
      document.getElementById('warClientName').value = s.client || '';
      document.getElementById('warClientPhone').value = s.phone || '';
      document.getElementById('warProductModel').value = s.items || '';
    }
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const termSel = document.getElementById('warTermSelect');
    const selectedOpt = termSel.options[termSel.selectedIndex];
    const days = parseInt(selectedOpt?.getAttribute('data-days'), 10) || 90;
    const saleId = saleSel.value || 'AVULSO';
    const linkedSale = sales.find(item => String(item.id) === String(saleId));

    const newWarranty = {
      cod: 'GAR-' + (1001 + warranties.length),
      saleId,
      clientName: document.getElementById('warClientName').value.trim().toUpperCase(),
      clientPhone: document.getElementById('warClientPhone').value.trim(),
      deviceModel: document.getElementById('warProductModel').value.trim(),
      imei: document.getElementById('warBatchCode').value.trim() || 'AUTENTICADO',
      term: termSel.value,
      startDate: document.getElementById('warStartDate').value,
      days,
      value: linkedSale ? linkedSale.total : 0,
      invoiceNumber: document.getElementById('warInvoiceNumber').value.trim() || 'Cupom Balcão'
    };

    warranties.unshift(newWarranty);
    saveAll();
    renderWarranties();
    overlay.classList.remove('active');
    showToast(`Certificado de garantia ${newWarranty.cod} emitido!`);
  });
}

function renderWarranties() {
  const tbody = document.getElementById('tableWarrantiesList');
  if (tbody) tbody.innerHTML = warranties.map(w => {
    const msg = `Olá *${w.clientName}*! Segue seu Certificado de Autenticidade *${w.cod}* da *GRUPO MISTER Perfumaria* referente a *${w.deviceModel}* (Lote: ${w.imei}) — Vigência: ${w.days} dias.`;
    const digits = (w.clientPhone || '').replace(/\D/g, '');
    const waHref = digits ? `https://wa.me/55${digits}?text=${encodeURIComponent(msg)}` : '#';
    return `
      <tr>
        <td><strong>${w.cod}</strong></td>
        <td>${w.clientName}</td>
        <td>${w.deviceModel}</td>
        <td><code>${w.imei}</code></td>
        <td><span class="badge-tag badge-info">${w.term}</span></td>
        <td>${w.invoiceNumber || 'Pendente'}</td>
        <td>${formatDateSafe(w.startDate)} (${w.days}d)</td>
        <td><span class="badge-tag badge-receita">Ativa</span></td>
        <td>
          <a href="${waHref}" target="_blank" class="btn-sm btn-green" style="text-decoration:none;" onclick="showToast('Abrindo certificado no WhatsApp...')">
            <i class="ph ph-whatsapp-logo"></i> Enviar
          </a>
        </td>
      </tr>
    `;
  }).join('');
}

function initSimulators() {
  document.getElementById('taxSimBaseValue')?.addEventListener('input', updateTaxSimulator);
  document.getElementById('taxSimMode')?.addEventListener('change', updateTaxSimulator);
  document.getElementById('btnSaveCustomRates')?.addEventListener('click', () => {
    document.querySelectorAll('.rate-input').forEach(inp => { cardRates[parseInt(inp.dataset.idx, 10)] = parseFloat(inp.value) || 0; });
    saveAll(); updateTaxSimulator(); showToast('Taxas salvas!');
  });
  document.getElementById('btnCopyTaxMsg')?.addEventListener('click', () => { navigator.clipboard?.writeText(document.getElementById('taxWhatsappPreview').textContent); showToast('Copiado!'); });

  document.getElementById('upgTargetStockSelect')?.addEventListener('change', (e) => {
    const prod = products.find(p => p.id === e.target.value);
    if (prod) { document.getElementById('upgTargetModel').value = prod.name; document.getElementById('upgTargetPrice').value = prod.price; updateUpgradeSimulator(); }
  });
  ['upgTargetModel', 'upgTargetPrice', 'upgTradeInModel', 'upgTradeInBase', 'upgCashDown'].forEach(id => document.getElementById(id)?.addEventListener('input', updateUpgradeSimulator));
  document.getElementById('btnCopyUpgradeMsg')?.addEventListener('click', () => { navigator.clipboard?.writeText(document.getElementById('upgWhatsappPreview').textContent); showToast('Proposta copiada!'); });
}

function updateTaxSimulator() {
  const base = parseFloat(document.getElementById('taxSimBaseValue')?.value) || 0;
  const mode = document.getElementById('taxSimMode')?.value || 'repasse';
  const tbody = document.getElementById('taxSimTableBody');
  const preview = document.getElementById('taxWhatsappPreview');
  if (!tbody) return;
  let html = '', lines = [`*SIMULAÇÃO GRUPO MISTER* — Pix: ${fmtBRL(base)}`];
  for (let i = 1; i <= 12; i++) {
    const rate = cardRates[i] ?? 0;
    const tot = mode === 'repasse' ? base / (1 - rate / 100) : base;
    const net = mode === 'repasse' ? base : base * (1 - rate / 100);
    html += `<tr><td>${i}x</td><td><input type="number" class="rate-input" data-idx="${i}" value="${rate}" step="0.01" style="width:60px;background:#0b0f17;border:1px solid var(--border);color:#fff;padding:2px;" />%</td><td><strong>${fmtBRL(tot / i)}</strong></td><td>${fmtBRL(tot)}</td><td style="color:#34d399;">${fmtBRL(net)}</td></tr>`;
    if ([1, 3, 6, 12].includes(i)) lines.push(`${i}x de ${fmtBRL(tot / i)}`);
  }
  tbody.innerHTML = html;
  if (preview) preview.textContent = lines.join('\n');
}

function updateUpgradeSimulator() {
  const m1 = document.getElementById('upgTargetModel')?.value || '';
  const p1 = parseFloat(document.getElementById('upgTargetPrice')?.value) || 0;
  const m2 = document.getElementById('upgTradeInModel')?.value || '';
  const p2 = parseFloat(document.getElementById('upgTradeInBase')?.value) || 0;
  const disc = parseFloat(document.getElementById('upgCashDown')?.value) || 0;
  const rem = Math.max(0, p1 + p2 - disc);
  const el = document.getElementById('upgRemainingDisplay');
  if (el) el.textContent = fmtBRL(rem);
  const prev = document.getElementById('upgWhatsappPreview');
  if (prev) prev.textContent = `*COMBO GRUPO MISTER*\n• ${m1} (${fmtBRL(p1)})\n• ${m2} (${fmtBRL(p2)})\n• Desconto Combo: -${fmtBRL(disc)}\n*Total no Pix: ${fmtBRL(rem)}*`;
}

// ============================================================================
// MÓDULO DE CLIENTES COMPLETO (BUSCA POR NOME/NÚMERO/PEDIDO, NASCIMENTO & CEP)
// ============================================================================
function normalizeDigits(val = '') {
  return String(val || '').replace(/\D/g, '');
}

function calculateAgeFromBirthDate(birthStr) {
  if (!birthStr) return null;
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(String(birthStr).trim())
    ? `${String(birthStr).trim()}T00:00:00`
    : String(birthStr).trim();
  const dob = new Date(iso);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const mDiff = now.getMonth() - dob.getMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

function isBirthdayToday(birthStr) {
  if (!birthStr) return false;
  const parts = String(birthStr).trim().split('-');
  if (parts.length !== 3) return false;
  const now = new Date();
  return Number(parts[1]) === (now.getMonth() + 1) && Number(parts[2]) === now.getDate();
}

function formatFullClientAddress(client) {
  if (!client) return '';
  const streetLine = [client.street, client.number].filter(Boolean).join(', ');
  const compLine = client.complement ? ` (${client.complement})` : '';
  const cityState = [client.city, client.state].filter(Boolean).join('/');
  const mainParts = [
    streetLine ? `${streetLine}${compLine}` : '',
    client.neighborhood || '',
    cityState,
    client.cep ? `CEP ${client.cep}` : ''
  ].filter(Boolean);
  return mainParts.join(' • ');
}

function getClientSalesHistory(client) {
  if (!client) return [];
  const cName = String(client.name || '').toLowerCase().trim();
  const cPhoneDigits = normalizeDigits(client.phone);

  return sales.filter(s => {
    const sName = String(s.client || '').toLowerCase().trim();
    const sPhoneDigits = normalizeDigits(s.phone);
    const matchName = Boolean(cName && sName && sName === cName);
    const matchPhone = Boolean(cPhoneDigits && sPhoneDigits && sPhoneDigits.includes(cPhoneDigits));
    return matchName || matchPhone;
  });
}

function ensureClientSearchCustomBar() {
  const clientSec = document.getElementById('clientes');
  const searchInp = document.getElementById('clientSearchInput');
  if (!clientSec || !searchInp) return;

  searchInp.placeholder = 'Buscar por nome, telefone ou Nº do pedido (ex: 9054501)...';

  if (!document.getElementById('gmClientSearchScopeGroup')) {
    const scopeWrap = document.createElement('div');
    scopeWrap.id = 'gmClientSearchScopeGroup';
    scopeWrap.className = 'form-group';
    scopeWrap.style.cssText = 'min-width:175px; margin:0;';
    scopeWrap.innerHTML = `
      <label for="clientSearchScopeSelect">Filtrar busca por:</label>
      <select id="clientSearchScopeSelect">
        <option value="all">Nome, Telefone ou Pedido</option>
        <option value="name">Apenas Nome / CPF</option>
        <option value="phone">Apenas Número (Telefone)</option>
        <option value="order">Apenas Nº do Pedido</option>
      </select>
    `;
    searchInp.insertAdjacentElement('afterend', scopeWrap);

    document.getElementById('clientSearchScopeSelect')?.addEventListener('change', (e) => {
      clientSearchScope = e.target.value || 'all';
      renderClients();
    });
  }
}

function ensureClientFormAndViewModals() {
  if (!document.getElementById('clientFormModalOverlay')) {
    const overlay = document.createElement('div');
    overlay.id = 'clientFormModalOverlay';
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal-content gm-view-modal-card">
        <div class="modal-header">
          <h3><i class="ph ph-user-plus" style="color:#60a5fa;"></i> <span id="clientFormModalTitle">Cadastrar Cliente</span></h3>
          <button type="button" id="btnCloseClientFormModal" class="btn-close">&times;</button>
        </div>
        <form id="formClientFull" class="modal-body">
          <input type="hidden" id="clientEditCod" />

          <div class="gm-modal-section-card">
            <div class="gm-modal-section-title"><i class="ph ph-identification-card" style="color:#60a5fa;"></i> Dados Pessoais</div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(185px, 1fr)); gap:0.6rem;">
              <div class="form-group" style="margin:0;">
                <label for="clientFormName">Nome Completo:</label>
                <input type="text" id="clientFormName" required placeholder="Ex: João Silva" />
              </div>
              <div class="form-group" style="margin:0;">
                <label for="clientFormPhone">Número / WhatsApp:</label>
                <input type="text" id="clientFormPhone" placeholder="(11) 99999-9999" />
              </div>
              <div class="form-group" style="margin:0;">
                <label for="clientFormCpf">CPF:</label>
                <input type="text" id="clientFormCpf" placeholder="000.000.000-00" />
              </div>
              <div class="form-group" style="margin:0;">
                <label for="clientFormBirthDate">Data de Nascimento:</label>
                <input type="date" id="clientFormBirthDate" />
              </div>
              <div class="form-group" style="margin:0;">
                <label for="clientFormCategory">Categoria:</label>
                <select id="clientFormCategory">
                  <option value="Cliente Final">Cliente Final</option>
                  <option value="VIP / Recorrente">VIP / Recorrente</option>
                </select>
              </div>
            </div>
            <div id="clientFormAgePreview" style="margin-top:0.45rem; font-size:0.78rem; color:#9ca3af;"></div>
          </div>

          <div class="gm-modal-section-card accent-amber">
            <div class="gm-modal-section-title"><i class="ph ph-map-pin" style="color:#fbbf24;"></i> Endereço & CEP Automático</div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:0.6rem;">
              <div class="form-group" style="margin:0;">
                <label for="clientFormCep">CEP:</label>
                <div style="display:flex; gap:0.35rem;">
                  <input type="text" id="clientFormCep" placeholder="00000-000" maxlength="9" />
                  <button type="button" id="btnLookupClientCep" class="btn-sm btn-blue" title="Buscar CEP"><i class="ph ph-magnifying-glass"></i></button>
                </div>
              </div>
              <div class="form-group" style="grid-column:span 2; margin:0;">
                <label for="clientFormStreet">Rua / Logradouro:</label>
                <input type="text" id="clientFormStreet" placeholder="Rua / Avenida" />
              </div>
              <div class="form-group" style="margin:0;">
                <label for="clientFormNumber">Número:</label>
                <input type="text" id="clientFormNumber" placeholder="Nº" />
              </div>
              <div class="form-group" style="margin:0;">
                <label for="clientFormComplement">Complemento:</label>
                <input type="text" id="clientFormComplement" placeholder="Apto, Casa..." />
              </div>
              <div class="form-group" style="margin:0;">
                <label for="clientFormNeighborhood">Bairro:</label>
                <input type="text" id="clientFormNeighborhood" placeholder="Bairro" />
              </div>
              <div class="form-group" style="margin:0;">
                <label for="clientFormCity">Cidade:</label>
                <input type="text" id="clientFormCity" placeholder="Cidade" />
              </div>
              <div class="form-group" style="margin:0;">
                <label for="clientFormState">UF:</label>
                <input type="text" id="clientFormState" placeholder="SP" maxlength="2" />
              </div>
            </div>
            <div id="clientFormAddressPreview" class="gm-client-address-preview">Sem endereço preenchido.</div>
          </div>

          <div class="gm-modal-section-card accent-emerald">
            <div class="gm-modal-section-title"><i class="ph ph-note" style="color:#34d399;"></i> Preferências / Observações</div>
            <div class="form-group" style="margin:0;">
              <textarea id="clientFormNotes" rows="2" placeholder="Preferências olfativas, notas favoritas, observações..."></textarea>
            </div>
          </div>

          <div class="modal-footer" style="display:flex; justify-content:flex-end; gap:0.5rem; margin-top:0.85rem;">
            <button type="button" id="btnCancelClientFormModal" class="btn-sm">Cancelar</button>
            <button type="submit" class="btn-primary"><i class="ph ph-check"></i> Salvar Cliente</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(overlay);

    const closeFormModal = () => overlay.classList.remove('active');
    document.getElementById('btnCloseClientFormModal')?.addEventListener('click', closeFormModal);
    document.getElementById('btnCancelClientFormModal')?.addEventListener('click', closeFormModal);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeFormModal();
    });

    const updateFormPreviews = () => {
      const dobVal = document.getElementById('clientFormBirthDate')?.value || '';
      const ageEl = document.getElementById('clientFormAgePreview');
      if (ageEl) {
        if (!dobVal) {
          ageEl.textContent = 'Data de nascimento não informada.';
        } else {
          const age = calculateAgeFromBirthDate(dobVal);
          const bday = isBirthdayToday(dobVal);
          ageEl.innerHTML = `Nascimento: <strong>${formatDateSafe(dobVal)}</strong>${age !== null ? ` • <strong>${age} anos</strong>` : ''}${bday ? ' • <span class="badge-tag badge-warning">🎂 Aniversariante hoje!</span>' : ''}`;
        }
      }

      const addrPreview = document.getElementById('clientFormAddressPreview');
      if (addrPreview) {
        const draftObj = {
          cep: document.getElementById('clientFormCep')?.value.trim(),
          street: document.getElementById('clientFormStreet')?.value.trim(),
          number: document.getElementById('clientFormNumber')?.value.trim(),
          complement: document.getElementById('clientFormComplement')?.value.trim(),
          neighborhood: document.getElementById('clientFormNeighborhood')?.value.trim(),
          city: document.getElementById('clientFormCity')?.value.trim(),
          state: document.getElementById('clientFormState')?.value.trim().toUpperCase()
        };
        const formatted = formatFullClientAddress(draftObj);
        addrPreview.innerHTML = formatted
          ? `<strong>Prévia do Endereço:</strong> ${formatted}`
          : 'Sem endereço preenchido.';
      }
    };

    ['clientFormBirthDate', 'clientFormCep', 'clientFormStreet', 'clientFormNumber', 'clientFormComplement', 'clientFormNeighborhood', 'clientFormCity', 'clientFormState']
      .forEach(id => {
        document.getElementById(id)?.addEventListener('input', updateFormPreviews);
        document.getElementById(id)?.addEventListener('change', updateFormPreviews);
      });

    const lookupCepFn = async (silent = false) => {
      const cepInp = document.getElementById('clientFormCep');
      const digits = normalizeDigits(cepInp?.value || '');
      if (digits.length !== 8) {
        if (!silent) showToast('Digite um CEP válido com 8 dígitos.');
        return;
      }
      if (cepInp) cepInp.value = `${digits.slice(0, 5)}-${digits.slice(5)}`;
      try {
        const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
        const data = await res.json();
        if (data && !data.erro) {
          if (data.logradouro && !document.getElementById('clientFormStreet').value) {
            document.getElementById('clientFormStreet').value = data.logradouro;
          }
          if (data.bairro && !document.getElementById('clientFormNeighborhood').value) {
            document.getElementById('clientFormNeighborhood').value = data.bairro;
          }
          if (data.localidade) {
            document.getElementById('clientFormCity').value = data.localidade;
          }
          if (data.uf) {
            document.getElementById('clientFormState').value = data.uf.toUpperCase();
          }
          updateFormPreviews();
          if (!silent) showToast('Endereço preenchido via CEP!');
        } else if (!silent) {
          showToast('CEP não encontrado. Preencha manualmente.');
        }
      } catch (_) {
        if (!silent) showToast('Não foi possível consultar o CEP agora.');
      }
    };

    document.getElementById('btnLookupClientCep')?.addEventListener('click', () => lookupCepFn(false));
    document.getElementById('clientFormCep')?.addEventListener('blur', () => {
      if (normalizeDigits(document.getElementById('clientFormCep')?.value || '').length === 8) {
        lookupCepFn(true);
      }
    });

    document.getElementById('formClientFull')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const editCod = document.getElementById('clientEditCod').value;
      const nameVal = document.getElementById('clientFormName').value.trim().toUpperCase();
      if (!nameVal) return showToast('Informe o nome do cliente.');

      const payload = {
        name: nameVal,
        phone: document.getElementById('clientFormPhone').value.trim(),
        cpf: document.getElementById('clientFormCpf').value.trim(),
        birthDate: document.getElementById('clientFormBirthDate').value || '',
        cep: document.getElementById('clientFormCep').value.trim(),
        street: document.getElementById('clientFormStreet').value.trim(),
        number: document.getElementById('clientFormNumber').value.trim(),
        complement: document.getElementById('clientFormComplement').value.trim(),
        neighborhood: document.getElementById('clientFormNeighborhood').value.trim(),
        city: document.getElementById('clientFormCity').value.trim(),
        state: document.getElementById('clientFormState').value.trim().toUpperCase(),
        category: document.getElementById('clientFormCategory').value,
        notes: document.getElementById('clientFormNotes').value.trim()
      };

      if (editCod) {
        const existing = clients.find(c => c.cod === editCod);
        if (existing) {
          Object.assign(existing, payload);
        }
        showToast(`Cliente "${nameVal}" atualizado!`);
      } else {
        clients.unshift({
          cod: 'CLI-' + String(clients.length + 1).padStart(3, '0'),
          ...payload
        });
        showToast(`Cliente "${nameVal}" cadastrado!`);
      }

      saveAll();
      renderAll();
      closeFormModal();
    });
  }

  if (!document.getElementById('viewClientModalOverlay')) {
    const viewOverlay = document.createElement('div');
    viewOverlay.id = 'viewClientModalOverlay';
    viewOverlay.className = 'modal-overlay';
    viewOverlay.innerHTML = `
      <div class="modal-content gm-view-modal-card">
        <div class="modal-header">
          <h3><i class="ph ph-eye" style="color:#34d399;"></i> Detalhes do Cliente <span id="viewClientHeaderCod" style="color:#fbbf24;"></span></h3>
          <button type="button" id="btnCloseViewClientModal" class="btn-close">&times;</button>
        </div>
        <div id="viewClientModalBody" class="modal-body"></div>
        <div class="modal-footer" style="display:flex; justify-content:flex-end; gap:0.5rem; margin-top:0.85rem; flex-wrap:wrap;">
          <button type="button" id="btnViewClientSell" class="btn-green"><i class="ph ph-shopping-cart"></i> Vender</button>
          <button type="button" id="btnViewClientEdit" class="btn-primary"><i class="ph ph-pencil-simple"></i> Editar</button>
          <button type="button" id="btnCloseViewClientModalFooter" class="btn-sm">Fechar</button>
        </div>
      </div>
    `;
    document.body.appendChild(viewOverlay);

    const closeView = () => viewOverlay.classList.remove('active');
    document.getElementById('btnCloseViewClientModal')?.addEventListener('click', closeView);
    document.getElementById('btnCloseViewClientModalFooter')?.addEventListener('click', closeView);
    viewOverlay.addEventListener('click', (e) => {
      if (e.target === viewOverlay) closeView();
    });
  }
}

window.openNewClientModal = function () {
  ensureClientFormAndViewModals();
  document.getElementById('clientEditCod').value = '';
  document.getElementById('clientFormModalTitle').textContent = 'Cadastrar Cliente';
  document.getElementById('formClientFull')?.reset();
  document.getElementById('clientFormAgePreview').textContent = 'Data de nascimento não informada.';
  document.getElementById('clientFormAddressPreview').innerHTML = 'Sem endereço preenchido.';
  document.getElementById('clientFormModalOverlay')?.classList.add('active');
};

window.openEditClientModal = function (cod) {
  ensureClientFormAndViewModals();
  const c = clients.find(item => item.cod === cod);
  if (!c) return;

  document.getElementById('clientEditCod').value = c.cod;
  document.getElementById('clientFormModalTitle').textContent = `Editar Cliente (${c.cod})`;
  document.getElementById('clientFormName').value = c.name || '';
  document.getElementById('clientFormPhone').value = c.phone || '';
  document.getElementById('clientFormCpf').value = c.cpf || '';
  document.getElementById('clientFormBirthDate').value = c.birthDate || '';
  document.getElementById('clientFormCategory').value = c.category || 'Cliente Final';
  document.getElementById('clientFormCep').value = c.cep || '';
  document.getElementById('clientFormStreet').value = c.street || '';
  document.getElementById('clientFormNumber').value = c.number || '';
  document.getElementById('clientFormComplement').value = c.complement || '';
  document.getElementById('clientFormNeighborhood').value = c.neighborhood || '';
  document.getElementById('clientFormCity').value = c.city || '';
  document.getElementById('clientFormState').value = c.state || '';
  document.getElementById('clientFormNotes').value = c.notes || '';

  document.getElementById('clientFormBirthDate')?.dispatchEvent(new Event('change'));
  document.getElementById('clientFormCep')?.dispatchEvent(new Event('input'));
  document.getElementById('clientFormModalOverlay')?.classList.add('active');
};

window.openViewClientModal = function (cod) {
  ensureClientFormAndViewModals();
  const c = clients.find(item => item.cod === cod);
  if (!c) return;

  const clientSales = getClientSalesHistory(c);
  const totalSpent = clientSales.reduce((acc, s) => acc + Number(s.total || 0), 0);
  const age = calculateAgeFromBirthDate(c.birthDate);
  const bdayBadge = isBirthdayToday(c.birthDate)
    ? `<span class="badge-tag badge-warning" style="margin-left:0.35rem;">🎂 Hoje!</span>`
    : '';
  const birthDisplay = c.birthDate
    ? `${formatDateSafe(c.birthDate)}${age !== null ? ` (${age} anos)` : ''}${bdayBadge}`
    : 'Não informado';
  const fullAddr = formatFullClientAddress(c) || 'Endereço não cadastrado';

  const recentOrdersHtml = clientSales.length > 0
    ? clientSales.slice(0, 6).map(s => `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; padding:0.42rem 0.55rem; border-radius:6px; background:#141923; border:1px solid #2a3344; margin-bottom:0.35rem;">
          <div>
            <strong>Pedido #${s.id}</strong>
            <small style="color:#9ca3af; margin-left:0.35rem;">${s.date} • ${s.items}</small>
          </div>
          <strong style="color:#34d399;">${fmtBRL(s.total)}</strong>
        </div>
      `).join('')
    : `<div style="font-size:0.82rem; color:#9ca3af;">Nenhuma compra vinculada até o momento.</div>`;

  document.getElementById('viewClientHeaderCod').textContent = `(${c.cod})`;
  document.getElementById('viewClientModalBody').innerHTML = `
    <div class="gm-view-grid">
      <div class="gm-view-box"><small>Nome</small><strong>${c.name}</strong></div>
      <div class="gm-view-box"><small>Número / WhatsApp</small><strong>${c.phone || '-'}</strong></div>
      <div class="gm-view-box"><small>CPF</small><strong>${c.cpf || '-'}</strong></div>
      <div class="gm-view-box"><small>Nascimento / Idade</small><strong>${birthDisplay}</strong></div>
      <div class="gm-view-box"><small>Categoria</small><strong>${c.category || 'Cliente Final'}</strong></div>
      <div class="gm-view-box"><small>Compras (${clientSales.length})</small><strong style="color:#34d399 !important;">${fmtBRL(totalSpent)}</strong></div>
    </div>
    <div class="gm-view-box" style="margin-bottom:0.75rem;">
      <small>Endereço</small>
      <strong>${fullAddr}</strong>
    </div>
    <div class="gm-view-box" style="margin-bottom:0.75rem;">
      <small>Observações</small>
      <strong>${c.notes || 'Nenhuma observação.'}</strong>
    </div>
    <div class="gm-view-box">
      <small>Histórico de Pedidos do Cliente</small>
      <div style="margin-top:0.35rem;">${recentOrdersHtml}</div>
    </div>
  `;

  const btnEdit = document.getElementById('btnViewClientEdit');
  if (btnEdit) {
    btnEdit.onclick = () => {
      document.getElementById('viewClientModalOverlay')?.classList.remove('active');
      openEditClientModal(c.cod);
    };
  }

  const btnSell = document.getElementById('btnViewClientSell');
  if (btnSell) {
    btnSell.onclick = () => {
      document.getElementById('viewClientModalOverlay')?.classList.remove('active');
      selectClientForSale(c.cod);
    };
  }

  document.getElementById('viewClientModalOverlay')?.classList.add('active');
};

window.deleteClientRecord = function (cod) {
  const c = clients.find(item => item.cod === cod);
  if (!c) return;
  if (!confirm(`Deseja realmente excluir o cliente "${c.name}" (${c.cod})?`)) return;
  clients = clients.filter(item => item.cod !== cod);
  saveAll();
  renderAll();
  showToast(`Cliente "${c.name}" removido.`);
};

window.toggleClientActionMenu = function (event, cod) {
  event.stopPropagation();
  const menuId = `gmClientMenu_${String(cod).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  let menu = document.getElementById(menuId);
  const wasOpen = menu?.classList.contains('open');
  closeAllGithubActionMenus();

  if (!menu) {
    menu = document.createElement('div');
    menu.id = menuId;
    menu.className = 'gm-gh-dropdown';
    menu.innerHTML = `
      <button type="button" class="gm-gh-dropdown-item" onclick="closeAllGithubActionMenus(); openViewClientModal('${cod}')">
        <i class="ph ph-eye" style="color:#34d399; font-size:15px;"></i>
        <span>Visualizar</span>
      </button>
      <button type="button" class="gm-gh-dropdown-item" onclick="closeAllGithubActionMenus(); openEditClientModal('${cod}')">
        <i class="ph ph-pencil-simple" style="color:#60a5fa; font-size:15px;"></i>
        <span>Editar</span>
      </button>
      <button type="button" class="gm-gh-dropdown-item" onclick="closeAllGithubActionMenus(); selectClientForSale('${cod}')">
        <i class="ph ph-shopping-cart" style="color:#fbbf24; font-size:15px;"></i>
        <span>Vender</span>
      </button>
      <div class="gm-gh-dropdown-divider"></div>
      <button type="button" class="gm-gh-dropdown-item danger-item" onclick="closeAllGithubActionMenus(); deleteClientRecord('${cod}')">
        <i class="ph ph-trash" style="font-size:15px;"></i>
        <span>Excluir</span>
      </button>
    `;
    document.body.appendChild(menu);
  }

  if (!wasOpen) {
    positionGithubMenu(menu, event.currentTarget);
  }
};

function initClientsModule() {
  ensureClientSearchCustomBar();
  ensureClientFormAndViewModals();

  if (typeof state === 'object' && state && !state.clients) {
    state.clients = clients;
  }

  const legacyOverlay = document.getElementById('clientModalOverlay');
  const openBtn = document.getElementById('btnOpenClientModal');

  const openClientCreationModal = () => {
    ensureClientFormAndViewModals();

    const formModal = document.getElementById('clientFormModalOverlay');
    if (formModal) {
      document.getElementById('clientEditCod').value = '';
      document.getElementById('clientFormModalTitle').textContent = 'Cadastrar Cliente';
      document.getElementById('formClientFull')?.reset();
      const agePreview = document.getElementById('clientFormAgePreview');
      const addrPreview = document.getElementById('clientFormAddressPreview');
      if (agePreview) agePreview.textContent = 'Data de nascimento não informada.';
      if (addrPreview) addrPreview.innerHTML = 'Sem endereço preenchido.';

      formModal.classList.add('active');
      formModal.style.display = 'flex';
      setTimeout(() => document.getElementById('clientFormName')?.focus(), 30);
      return;
    }

    if (legacyOverlay) {
      legacyOverlay.classList.add('active');
      legacyOverlay.style.display = 'flex';
    }
  };

  window.openNewClientModal = openClientCreationModal;

  if (openBtn && !openBtn.dataset.newClientBound) {
    openBtn.dataset.newClientBound = 'true';
    openBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      openClientCreationModal();
    }, true);
  }

  document.getElementById('btnCloseClientModal')?.addEventListener('click', () => legacyOverlay?.classList.remove('active'));
  document.getElementById('btnCancelClientModal')?.addEventListener('click', () => legacyOverlay?.classList.remove('active'));
  document.getElementById('formNewClient')?.addEventListener('submit', (e) => {
    e.preventDefault();
    clients.unshift({
      cod: 'CLI-' + String(clients.length + 1).padStart(3, '0'),
      name: document.getElementById('newClientName').value.trim().toUpperCase(),
      cpf: document.getElementById('newClientCpf').value.trim(),
      phone: document.getElementById('newClientPhone').value.trim(),
      category: document.getElementById('newClientCategory').value,
      notes: document.getElementById('newClientNotes').value.trim()
    });
    saveAll();
    renderAll();
    legacyOverlay?.classList.remove('active');
    showToast('Cliente cadastrado!');
  });

  document.getElementById('clientSearchInput')?.addEventListener('input', renderClients);
  document.getElementById('clientCategoryFilter')?.addEventListener('change', renderClients);
}

function renderClients() {
  ensureClientSearchCustomBar();
  ensureClientFormAndViewModals();

  const safeEsc = (v) => {
    if (typeof escapeHtml === 'function') return escapeHtml(v);
    if (typeof esc === 'function') return esc(v);
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  const rawTerm = (document.getElementById('clientSearchInput')?.value || '').trim();
  const term = rawTerm.toLowerCase();
  const termDigits = normalizeDigits(rawTerm);
  const cat = document.getElementById('clientCategoryFilter')?.value || 'todos';

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('metricTotalPessoas', clients.length);
  setTxt('metricTotalClientes', clients.length);
  setTxt('metricClientesVip', clients.filter(c => c.category === 'VIP / Recorrente').length);

  const matchingOrdersBySearch = rawTerm
    ? sales.filter(s => {
        const orderIdStr = String(s.id || '').toLowerCase();
        const cleanTerm = term.replace(/^#/, '');
        return Boolean(cleanTerm && orderIdStr.includes(cleanTerm));
      })
    : [];

  const filtered = clients.filter(c => {
    const matchCat = cat === 'todos' || c.category === cat;
    if (!matchCat) return false;
    if (!rawTerm) return true;

    const cName = String(c.name || '').toLowerCase();
    const cCpf = String(c.cpf || '').toLowerCase();
    const cCod = String(c.cod || '').toLowerCase();
    const cPhoneDigits = normalizeDigits(c.phone);
    const clientOrders = getClientSalesHistory(c);
    const matchedOrderForClient = clientOrders.some(s =>
      matchingOrdersBySearch.some(mo => String(mo.id) === String(s.id))
    );

    const byName = cName.includes(term) || cCpf.includes(term) || cCod.includes(term);
    const byPhone = Boolean(termDigits && cPhoneDigits.includes(termDigits));
    const byOrder = matchedOrderForClient;

    if (clientSearchScope === 'name') return byName;
    if (clientSearchScope === 'phone') return byPhone;
    if (clientSearchScope === 'order') return byOrder;
    return byName || byPhone || byOrder;
  });

  const tbody = document.getElementById('tableClientsDetailed') || document.getElementById('tableClientsList');
  if (!tbody) return;

  if (filtered.length === 0 && matchingOrdersBySearch.length > 0 && clientSearchScope !== 'name' && clientSearchScope !== 'phone') {
    tbody.innerHTML = matchingOrdersBySearch.map(ord => `
      <tr>
        <td><span class="badge-tag badge-warning">PEDIDO #${safeEsc(ord.id)}</span></td>
        <td>
          <strong>${safeEsc(ord.client || 'CONSUMIDOR BALCÃO')}</strong>
          <div style="font-size:0.74rem; color:#9ca3af;">${safeEsc(ord.items || '-')} • ${safeEsc(ord.date || '')}</div>
        </td>
        <td>${safeEsc(ord.phone || '-')}</td>
        <td><span class="badge-tag badge-info">${safeEsc(ord.type || 'Venda')}</span></td>
        <td><strong style="color:#34d399;">${fmtBRL(ord.total)}</strong></td>
        <td style="white-space:nowrap;">
          <button type="button" class="btn-sm btn-blue" onclick="openViewSaleModal('${safeEsc(ord.id)}')">
            <i class="ph ph-eye"></i> Ver Pedido
          </button>
        </td>
      </tr>
    `).join('');
    return;
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:1.2rem;">Nenhum cliente ou pedido encontrado para o filtro.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(c => {
    const clientOrders = getClientSalesHistory(c);
    const lastOrder = clientOrders[0];
    const age = calculateAgeFromBirthDate(c.birthDate);
    const bdayBadge = isBirthdayToday(c.birthDate)
      ? `<span class="badge-tag badge-warning" style="margin-left:0.35rem;">🎂 Hoje!</span>`
      : '';
    const birthLine = c.birthDate
      ? `<div style="font-size:0.73rem; color:#cbd5e1; margin-top:2px;"><i class="ph ph-cake"></i> Nasc.: ${safeEsc(formatDateSafe(c.birthDate))}${age !== null ? ` (${age} anos)` : ''}${bdayBadge}</div>`
      : '';
    const addrLine = formatFullClientAddress(c);
    const orderInfoLine = lastOrder
      ? `<div style="font-size:0.73rem; color:#60a5fa; margin-top:2px;"><i class="ph ph-receipt"></i> Último pedido: <strong>#${safeEsc(lastOrder.id)}</strong> (${clientOrders.length} compra${clientOrders.length > 1 ? 's' : ''})</div>`
      : '';

    return `
      <tr>
        <td><strong>${safeEsc(c.cod)}</strong></td>
        <td>
          <strong>${safeEsc(c.name)}</strong>
          ${birthLine}
          ${addrLine ? `<div style="font-size:0.73rem; color:#9ca3af; margin-top:2px;"><i class="ph ph-map-pin"></i> ${safeEsc(addrLine)}</div>` : ''}
          ${orderInfoLine}
          ${c.notes ? `<div style="font-size:0.72rem; color:#fbbf24; margin-top:2px;">${safeEsc(c.notes)}</div>` : ''}
        </td>
        <td style="white-space:nowrap;">${safeEsc(c.phone || '-')}</td>
        <td><span class="badge-tag ${c.category === 'VIP / Recorrente' ? 'badge-warning' : 'badge-info'}">${safeEsc(c.category)}</span></td>
        <td><strong style="color:#34d399;">${clientOrders.length} pedido(s)</strong></td>
        <td style="white-space:nowrap;">
          <div class="gm-gh-action-wrap">
            <button type="button"
              class="gm-gh-pencil-btn"
              title="Ações do cliente"
              aria-label="Ações do cliente"
              onclick="toggleClientActionMenu(event, '${safeEsc(c.cod)}')">
              <span>Ações</span>
              <i class="ph ph-caret-down" style="font-size:13px; color:#9ca3af;"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

window.selectClientForSale = function (cod) {
  const c = clients.find(item => item.cod === cod);
  if (!c) return;
  modalCart = [];
  document.getElementById('modalGeneralDiscount').value = '0';
  renderModalCart();
  const clientSel = document.getElementById('modalClientSelect');
  if (clientSel) clientSel.value = c.cod;
  document.getElementById('modalShippingMethod').value = 'Retirada na Loja';
  document.getElementById('modalShippingNotes').value = '';
  document.getElementById('modalOrderObservation').value = '';
  document.getElementById('modalSaleDate').value = getNowBrDateTime();
  document.getElementById('pdvModalOverlay').classList.add('active');
};
window.openFinanceControlModal = window.openFinanceControlModal || function (modeOrId) {
  if (typeof openFinanceModal === 'function') {
    return openFinanceModal(modeOrId);
  }
  if (typeof navigateToSection === 'function') {
    navigateToSection('financeiro', 'Controle Financeiro', 'control');
  }
  if (typeof showToast === 'function') {
    showToast('Controle financeiro aberto.');
  }
};

window.openFinanceSupplierModal = window.openFinanceSupplierModal || function (supplierId) {
  if (typeof openFinanceModal === 'function') {
    return openFinanceModal(supplierId);
  }
  if (typeof navigateToSection === 'function') {
    navigateToSection('financeiro', 'Controle Financeiro', 'control');
  }
  if (typeof showToast === 'function') {
    showToast('Gestão de fornecedores no módulo financeiro.');
  }
};

// ============================================================================
// MÓDULO COMPLETO DE "ESTOQUE & LOTES" (MÉTRICAS, CUSTO, MARGEM, QTD & EDIÇÃO)
// ============================================================================
function getStockSafeEsc() {
  if (typeof escapeHtml === 'function') return escapeHtml;
  if (typeof esc === 'function') return esc;
  return (v) => String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function updateStockTopMetrics(list) {
  const arr = Array.isArray(list) ? list : [];
  const totalUnits = arr.reduce((acc, p) => acc + (Number(p.qty) || 0), 0);
  const totalCost = arr.reduce((acc, p) => acc + ((Number(p.cost) || 0) * (Number(p.qty) || 0)), 0);
  const totalSalePotential = arr.reduce((acc, p) => acc + ((Number(p.price) || 0) * (Number(p.qty) || 0)), 0);
  const lowStockCount = arr.filter(p => (Number(p.qty) || 0) <= 2).length;

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setTxt('stockMetricTotalUnits', totalUnits);
  setTxt('stockMetricTotalCost', fmtBRL(totalCost));
  setTxt('stockMetricSalePotential', fmtBRL(totalSalePotential));
  setTxt('stockMetricLowStock', lowStockCount);
  setTxt('dashTotalStockUnits', `${totalUnits} un.`);

  // Garante atualização mesmo se os cards superiores do #estoque tiverem IDs diferentes
  const sec = document.getElementById('estoque');
  if (sec) {
    const statCards = Array.from(sec.querySelectorAll('.stat-card, .metric-card, .kpi-card'));
    statCards.forEach(card => {
      const txt = (card.textContent || '').toLowerCase();
      const valEl = card.querySelector('strong, h2, h3, .metric-value, .stat-value');
      if (!valEl) return;
      if (txt.includes('unidades totais')) valEl.textContent = String(totalUnits);
      else if (txt.includes('custo em estoque')) valEl.textContent = fmtBRL(totalCost);
      else if (txt.includes('potencial de venda')) valEl.textContent = fmtBRL(totalSalePotential);
      else if (txt.includes('estoque baixo')) valEl.textContent = String(lowStockCount);
    });
  }
}

function ensureStockQuickEditModal() {
  if (document.getElementById('gmStockQuickEditOverlay')) return;
  const overlay = document.createElement('div');
  overlay.id = 'gmStockQuickEditOverlay';
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal-content gm-view-modal-card">
      <div class="modal-header">
        <h3><i class="ph ph-pencil-simple" style="color:#60a5fa;"></i> Editar Item do Estoque <span id="gmStockEditHeaderId" style="color:#fbbf24;"></span></h3>
        <button type="button" id="btnCloseGmStockEditModal" class="btn-close">&times;</button>
      </div>
      <form id="formGmStockQuickEdit" class="modal-body">
        <input type="hidden" id="gmStockEditId" />
        <div class="gm-modal-section-card">
          <div class="gm-modal-section-title"><i class="ph ph-package" style="color:#60a5fa;"></i> Identificação</div>
          <div class="gm-edit-sale-grid">
            <div class="form-group" style="margin:0;">
              <label for="gmStockEditName">Fragrância / Decant:</label>
              <input type="text" id="gmStockEditName" required />
            </div>
            <div class="form-group" style="margin:0;">
              <label for="gmStockEditBatch">Batch / Lote / SKU:</label>
              <input type="text" id="gmStockEditBatch" />
            </div>
            <div class="form-group" style="margin:0;">
              <label for="gmStockEditCategory">Categoria:</label>
              <input type="text" id="gmStockEditCategory" placeholder="Ex: Importado, Decant, Árabe" />
            </div>
            <div class="form-group" style="margin:0;">
              <label for="gmStockEditVolume">Volume / Concentração:</label>
              <input type="text" id="gmStockEditVolume" placeholder="Ex: 250ml, 10ml" />
            </div>
          </div>
        </div>

        <div class="gm-modal-section-card accent-emerald">
          <div class="gm-modal-section-title"><i class="ph ph-currency-circle-dollar" style="color:#34d399;"></i> Estoque, Custo e Venda</div>
          <div class="gm-edit-sale-grid">
            <div class="form-group" style="margin:0;">
              <label for="gmStockEditQty">Quantidade (un.):</label>
              <input type="number" id="gmStockEditQty" min="0" step="1" required />
            </div>
            <div class="form-group" style="margin:0;">
              <label for="gmStockEditCost">Custo Unitário (R$):</label>
              <input type="number" id="gmStockEditCost" min="0" step="0.01" required />
            </div>
            <div class="form-group" style="margin:0;">
              <label for="gmStockEditPrice">Preço de Venda (R$):</label>
              <input type="number" id="gmStockEditPrice" min="0" step="0.01" required />
            </div>
            <div class="form-group" style="margin:0;">
              <label for="gmStockEditExpiry">Validade:</label>
              <input type="date" id="gmStockEditExpiry" />
            </div>
          </div>
        </div>

        <div class="modal-footer" style="display:flex; justify-content:flex-end; gap:0.5rem; margin-top:1rem;">
          <button type="button" id="btnCancelGmStockEditModal" class="btn-sm">Cancelar</button>
          <button type="submit" class="btn-primary"><i class="ph ph-check"></i> Salvar Alterações</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(overlay);

  const closeFn = () => overlay.classList.remove('active');
  document.getElementById('btnCloseGmStockEditModal')?.addEventListener('click', closeFn);
  document.getElementById('btnCancelGmStockEditModal')?.addEventListener('click', closeFn);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeFn();
  });

  document.getElementById('formGmStockQuickEdit')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const idVal = document.getElementById('gmStockEditId').value;
    const prod = products.find(item => String(item.id) === String(idVal));
    if (!prod) return;

    prod.name = document.getElementById('gmStockEditName').value.trim() || prod.name;
    prod.imei = document.getElementById('gmStockEditBatch').value.trim();
    prod.condition = document.getElementById('gmStockEditCategory').value.trim() || prod.condition || 'Importado';
    prod.battery = document.getElementById('gmStockEditVolume').value.trim();
    prod.qty = Math.max(0, parseInt(document.getElementById('gmStockEditQty').value, 10) || 0);
    prod.cost = Math.max(0, parseFloat(document.getElementById('gmStockEditCost').value) || 0);
    prod.price = Math.max(0, parseFloat(document.getElementById('gmStockEditPrice').value) || 0);
    prod.expiry = document.getElementById('gmStockEditExpiry').value || '';

    saveAll();
    renderAll();
    closeFn();
    showToast(`Item "${prod.name}" atualizado com sucesso!`);
  });
}

window.openEditProductModal = function (prodId) {
  ensureStockQuickEditModal();
  const prod = products.find(item => String(item.id) === String(prodId));
  if (!prod) return;

  document.getElementById('gmStockEditHeaderId').textContent = `(${prod.id})`;
  document.getElementById('gmStockEditId').value = prod.id;
  document.getElementById('gmStockEditName').value = prod.name || '';
  document.getElementById('gmStockEditBatch').value = prod.imei || '';
  document.getElementById('gmStockEditCategory').value = prod.condition || '';
  document.getElementById('gmStockEditVolume').value = prod.battery || '';
  document.getElementById('gmStockEditQty').value = Number(prod.qty || 0);
  document.getElementById('gmStockEditCost').value = Number(prod.cost || 0);
  document.getElementById('gmStockEditPrice').value = Number(prod.price || 0);
  document.getElementById('gmStockEditExpiry').value = /^\d{4}-\d{2}-\d{2}$/.test(String(prod.expiry || '').trim())
    ? String(prod.expiry).trim()
    : '';

  document.getElementById('gmStockQuickEditOverlay')?.classList.add('active');
};

function renderStock() {
  const esc = getStockSafeEsc();
  const list = Array.isArray(products) ? products : [];
  updateStockTopMetrics(list);

  const stockSection = document.getElementById('estoque');
  const searchInp = stockSection?.querySelector('input[type="text"], input[type="search"]')
    || document.getElementById('stockSearchInput');
  const selects = stockSection ? Array.from(stockSection.querySelectorAll('select')) : [];
  const catSel = document.getElementById('stockCategoryFilter') || selects[0] || null;
  const availSel = document.getElementById('stockAvailabilityFilter') || selects[1] || null;

  const term = String(searchInp?.value || '').toLowerCase().trim();
  const catVal = String(catSel?.value || 'todos').toLowerCase();
  const availVal = String(availSel?.value || 'todos').toLowerCase();

  const filtered = list.filter(p => {
    const qtyNum = Number(p.qty) || 0;
    const matchTerm = !term
      || String(p.id || '').toLowerCase().includes(term)
      || String(p.name || '').toLowerCase().includes(term)
      || String(p.imei || '').toLowerCase().includes(term)
      || String(p.supplier || '').toLowerCase().includes(term)
      || String(p.condition || '').toLowerCase().includes(term)
      || String(p.battery || '').toLowerCase().includes(term);

    const prodCat = String(p.condition || '').toLowerCase();
    const matchCat = !catVal || catVal === 'todos' || catVal === 'todas' || prodCat.includes(catVal);

    let matchAvail = true;
    if (availVal.includes('dispon') || availVal === 'yes' || availVal === 'em_estoque') {
      matchAvail = qtyNum > 0;
    } else if (availVal.includes('esgot') || availVal === 'out' || availVal === 'zero') {
      matchAvail = qtyNum <= 0;
    } else if (availVal.includes('baixo') || availVal === 'low') {
      matchAvail = qtyNum <= 2;
    }

    return matchTerm && matchCat && matchAvail;
  });

  const tbody = document.getElementById('tableStockList')
    || document.getElementById('tableStockProducts')
    || stockSection?.querySelector('tbody');

  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="10" style="text-align:center; color:var(--text-muted); padding:1.2rem;">
          ${list.length === 0
            ? 'Nenhum item no estoque. Importe uma planilha CSV/PDF ou clique em "+ Novo Produto".'
            : 'Nenhum item encontrado para o filtro selecionado.'}
        </td>
      </tr>
    `;
    return;
  }

  const fragment = document.createDocumentFragment();
  const tempTable = document.createElement('tbody');

  tempTable.innerHTML = filtered.slice(0, 250).map(p => {
    const qtyNum = Number(p.qty) || 0;
    const costNum = Number(p.cost) || 0;
    const priceNum = Number(p.price) || 0;
    const marginPct = priceNum > 0 ? (((priceNum - costNum) / priceNum) * 100).toFixed(1) : null;
    const marginLabel = marginPct !== null && costNum > 0 ? `${marginPct}%` : '-';

    const catVol = [p.condition, p.battery].filter(Boolean).join(' • ') || '-';
    const expiryBadge = typeof renderCriticalExpiryBadge === 'function'
      ? renderCriticalExpiryBadge(p.expiry)
      : '';
    const qtyBadge = qtyNum <= 0
      ? `<span class="badge-tag badge-despesa">0 un.</span>`
      : qtyNum <= 2
      ? `<span class="badge-tag badge-warning">${qtyNum} un.</span>`
      : `<span class="badge-tag badge-receita">${qtyNum} un.</span>`;
    const actionCell = typeof renderStockActionButton === 'function'
      ? renderStockActionButton(p.id)
      : `<button type="button" class="btn-sm btn-blue" onclick="openEditProductModal('${esc(p.id)}')">Editar</button>`;

    return `
      <tr>
        <td><strong>${esc(p.id)}</strong></td>
        <td>
          <strong>${esc(p.name)}</strong>
          ${p.supplier ? `<div style="font-size:0.73rem; color:#9ca3af;">${esc(p.supplier)}</div>` : ''}
        </td>
        <td><code>${esc(p.imei || '-')}</code></td>
        <td>${esc(catVol)}</td>
        <td style="white-space:nowrap;">${formatDateSafe(p.expiry)}${expiryBadge}</td>
        <td>${costNum > 0 ? `<span style="color:#fbbf24; font-weight:600;">${fmtBRL(costNum)}</span>` : '-'}</td>
        <td><strong style="color:#34d399;">${fmtBRL(priceNum)}</strong></td>
        <td>${marginLabel}</td>
        <td>${qtyBadge}</td>
        <td style="white-space:nowrap;">${actionCell}</td>
      </tr>
    `;
  }).join('');

  while (tempTable.firstChild) {
    fragment.appendChild(tempTable.firstChild);
  }

  tbody.innerHTML = '';
  tbody.appendChild(fragment);
}

(function bindStockTabFiltersOnce() {
  if (window.__gmStockFiltersBound) return;
  window.__gmStockFiltersBound = true;

  document.addEventListener('input', (e) => {
    if (e.target && e.target.closest('#estoque')) {
      renderStock();
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target && e.target.closest('#estoque')) {
      renderStock();
    }
  });
})();

// ============================================================================
// FORNECEDORES DO FINANCEIRO NO CADASTRO DE FRAGRÂNCIA (#productModalOverlay)
// ============================================================================
const GM_FIN_SUPPLIERS_KEY = 'gm_perfume_fin_suppliers_v5';

function getFinanceRegisteredSuppliers() {
  let saved = [];
  try {
    const raw = localStorage.getItem(GM_FIN_SUPPLIERS_KEY);
    saved = raw ? JSON.parse(raw) : [];
  } catch (_) {
    saved = [];
  }
  if (!Array.isArray(saved)) saved = [];

  const fromEntries = Array.isArray(finEntries)
    ? finEntries
        .filter(f => f && (f.category === 'Fornecedores' || String(f.id || '').startsWith('SUP-')))
        .map(f => String(f.supplier || '').trim())
        .filter(Boolean)
    : [];

  const uniqueNames = Array.from(
    new Set([...saved.map(s => String(s || '').trim()).filter(Boolean), ...fromEntries])
  );

  try {
    localStorage.setItem(GM_FIN_SUPPLIERS_KEY, JSON.stringify(uniqueNames));
  } catch (_) {}

  return uniqueNames;
}

function registerFinanceSupplierName(name) {
  const clean = String(name || '').trim();
  if (!clean) return;
  const current = getFinanceRegisteredSuppliers();
  if (!current.some(item => item.toLowerCase() === clean.toLowerCase())) {
    current.push(clean);
    try {
      localStorage.setItem(GM_FIN_SUPPLIERS_KEY, JSON.stringify(current));
    } catch (_) {}
  }
  populateProductSupplierSelect();
}

// Intercepta o envio do modal financeiro de fornecedor para registrar o fornecedor na lista oficial
(function hookFinanceSupplierRegistration() {
  if (window.__gmSupplierHookBound) return;
  window.__gmSupplierHookBound = true;

  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (!form || form.id !== 'formGmFinanceAction') return;
    const mode = document.getElementById('gmFinModalMode')?.value || '';
    const supVal = (document.getElementById('gmFinSupplierInput')?.value || '').trim();
    if (mode === 'supplier' && supVal) {
      registerFinanceSupplierName(supVal);
    }
  }, true);
})();

function populateProductSupplierSelect(selectedSupplier = '') {
  const sel = document.getElementById('prodSupplierSelect');
  if (!sel) return;

  const suppliers = getFinanceRegisteredSuppliers();
  const safeEscFn = getStockSafeEsc();

  if (suppliers.length === 0) {
    sel.innerHTML = `<option value="">Nenhum fornecedor cadastrado no Financeiro</option>`;
    sel.value = '';
    return;
  }

  sel.innerHTML =
    `<option value="">Selecione um fornecedor do Financeiro...</option>` +
    suppliers
      .map(name => `<option value="${safeEscFn(name)}">${safeEscFn(name)}</option>`)
      .join('');

  if (selectedSupplier && suppliers.includes(selectedSupplier)) {
    sel.value = selectedSupplier;
  } else {
    sel.value = '';
  }
}

function ensureProductSupplierFieldInModal() {
  const form = document.getElementById('formNewProduct');
  if (!form || document.getElementById('prodSupplierSelect')) return;

  const group = document.createElement('div');
  group.className = 'form-group';
  group.id = 'gmProdSupplierGroup';
  group.innerHTML = `
    <label for="prodSupplierSelect">Fornecedor (Financeiro):</label>
    <select id="prodSupplierSelect" name="prodSupplierSelect"></select>
    <small style="color:#9ca3af; font-size:0.72rem; display:block; margin-top:3px;">
      Apenas fornecedores cadastrados na aba Financeiro.
    </small>
  `;

  const targetAnchor = document.getElementById('prodName')?.closest('.form-group')
    || form.querySelector('.form-group');

  if (targetAnchor) {
    targetAnchor.insertAdjacentElement('afterend', group);
  } else {
    form.prepend(group);
  }

  populateProductSupplierSelect();
}

// Garante que ao abrir o modal de novo produto, o select esteja atualizado com o Financeiro
const _origOpenNewProductModal = typeof window.openNewProductModal === 'function'
  ? window.openNewProductModal
  : null;

window.openNewProductModal = function () {
  if (typeof _origOpenNewProductModal === 'function') {
    _origOpenNewProductModal();
  }
  ensureProductSupplierFieldInModal();
  populateProductSupplierSelect();
};

// Vincula o fornecedor escolhido ao produto criado no formulário #formNewProduct
(function hookNewProductSupplierSave() {
  if (window.__gmNewProductSupplierSaveBound) return;
  window.__gmNewProductSupplierSaveBound = true;

  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (!form || form.id !== 'formNewProduct') return;

    const chosenSupplier = (document.getElementById('prodSupplierSelect')?.value || '').trim();
    const nameInputVal = (document.getElementById('prodName')?.value || '').trim();

    setTimeout(() => {
      if (!Array.isArray(products) || products.length === 0) return;
      const targetProd = nameInputVal
        ? products.find(p => String(p.name || '').trim().toLowerCase() === nameInputVal.toLowerCase()) || products[0]
        : products[0];

      if (targetProd) {
        targetProd.supplier = chosenSupplier;
        saveAll();
        renderAll();
      }
    }, 20);
  }, true);
})();

(function initSupplierFieldOnReady() {
  ensureProductSupplierFieldInModal();
  populateProductSupplierSelect();
})();

// ============================================================================
// INTEGRAÇÃO FRONTEND -> BACKEND MELHOR ENVIO AO CADASTRAR VENDA
// ============================================================================
function resolveClientAddressForSale(sale) {
  const list = Array.isArray(clients) ? clients : [];
  const saleClientName = String(sale?.client || '').trim().toLowerCase();
  const salePhoneDigits = typeof normalizeDigits === 'function'
    ? normalizeDigits(sale?.phone || '')
    : String(sale?.phone || '').replace(/\D/g, '');

  const found = list.find(c => {
    const byName = saleClientName && String(c.name || '').trim().toLowerCase() === saleClientName;
    const cPhone = typeof normalizeDigits === 'function'
      ? normalizeDigits(c.phone || '')
      : String(c.phone || '').replace(/\D/g, '');
    const byPhone = salePhoneDigits && cPhone && cPhone.includes(salePhoneDigits);
    return byName || byPhone;
  });

  return {
    clientDocument: found?.cpf || '',
    address: {
      postalCode: found?.cep || '',
      street: found?.street || '',
      number: found?.number || '',
      complement: found?.complement || '',
      neighborhood: found?.neighborhood || '',
      city: found?.city || '',
      state: found?.state || ''
    }
  };
}

window.sendSaleToMelhorEnvio = async function (saleId, silentWhenMissingCep = false) {
  const sale = (Array.isArray(sales) ? sales : []).find(s => String(s.id) === String(saleId));
  if (!sale) return null;

  const clientInfo = resolveClientAddressForSale(sale);
  const cepDigits = String(clientInfo.address.postalCode || '').replace(/\D/g, '');

  if (cepDigits.length !== 8) {
    if (!silentWhenMissingCep) {
      showToast(`Venda #${sale.id}: cadastre o CEP do cliente para enviar ao Melhor Envio.`);
    }
    return null;
  }

  const parsedItems = Array.isArray(sale.rawItems) && sale.rawItems.length > 0
    ? sale.rawItems
    : (typeof parseSaleItemsStringToArray === 'function' ? parseSaleItemsStringToArray(sale.items) : []);

  try {
    const res = await fetch(`${BACKEND_API_URL}/api/shipping/melhor-envio/cart`, {
      method: 'POST',
      headers: typeof getAuthHeaders === 'function' ? getAuthHeaders() : { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        saleId: sale.id,
        clientName: sale.client,
        clientPhone: sale.phone,
        clientDocument: clientInfo.clientDocument,
        address: clientInfo.address,
        items: parsedItems,
        totalValue: Number(sale.total || 0)
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data?.error || `Falha ao enviar pedido #${sale.id} ao Melhor Envio.`);
      return null;
    }

    sale.melhorEnvioId = data.melhorEnvioId || sale.melhorEnvioId || '';
    sale.melhorEnvioProtocol = data.protocol || '';
    if (data.tracking && !sale.trackingCode) {
      sale.trackingCode = String(data.tracking).toUpperCase();
    }
    sale.melhorEnvioSyncedAt = new Date().toISOString();

    saveAll();
    renderAll();
    showToast(`Pedido #${sale.id} enviado para o carrinho do Melhor Envio!`);
    return data;
  } catch (_) {
    showToast('Erro de conexão ao enviar pedido para o Melhor Envio.');
    return null;
  }
};

(function hookSaleCreationToMelhorEnvio() {
  if (window.__gmMelhorEnvioSaleHookBound) return;
  window.__gmMelhorEnvioSaleHookBound = true;

  let lastProcessedSaleId = null;

  const triggerForLatestShippingSale = () => {
    setTimeout(() => {
      if (!Array.isArray(sales) || sales.length === 0) return;
      const latest = sales[0];
      if (!latest || !latest.id || String(latest.id) === String(lastProcessedSaleId)) return;

      const method = String(latest.shippingMethod || '');
      const shouldSend = method === 'Correios' || method === 'Motoboy' || method.toLowerCase().includes('envio');
      if (!shouldSend) return;

      lastProcessedSaleId = latest.id;
      window.sendSaleToMelhorEnvio(latest.id, true);
    }, 120);
  };

  document.addEventListener('click', (e) => {
    const btn = e.target?.closest?.('#btnModalConfirmSale');
    if (btn) triggerForLatestShippingSale();
  }, true);

  document.addEventListener('submit', (e) => {
    if (e.target && e.target.id === 'formFastPdv') {
      triggerForLatestShippingSale();
    }
  }, true);
})();
// ============================================================================
// BUSCA RÁPIDA DE CLIENTE NO MODAL DE VENDA ("NOVA VENDA PDV") — PADRÃO PRODUTO
// ============================================================================
(function initSaleClientSearchablePicker() {
  if (window.__gmSaleClientPickerBound) return;
  window.__gmSaleClientPickerBound = true;

  function findSaleClientSelect() {
    const modal = document.querySelector('.modal-overlay.active, #saleModalOverlay, #newSaleModal, #modalSale');
    const candidates = modal
      ? Array.from(modal.querySelectorAll('select'))
      : Array.from(document.querySelectorAll('select'));

    return candidates.find(sel => {
      if (sel.id === 'prodSupplierSelect') return false;
      const opts = Array.from(sel.options || []);
      const hasBalcao = opts.some(o =>
        (o.textContent || '').toLowerCase().includes('consumidor balcão') ||
        (o.textContent || '').toLowerCase().includes('avulso')
      );
      const hasManyClients = opts.length >= 3;
      const idOrName = `${sel.id || ''} ${sel.name || ''}`.toLowerCase();
      return (hasBalcao && hasManyClients) || idOrName.includes('client') || idOrName.includes('cliente');
    }) || null;
  }

  function escapeClientHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function ensureClientSearchBox(selectEl) {
    if (!selectEl) return null;
    const parent = selectEl.parentElement;
    if (!parent) return null;

    // Esconde o select nativo mantendo-o no DOM para o restante do sistema
    selectEl.style.display = 'none';

    let wrapper = document.getElementById('gmSaleClientSearchWrapper');
    if (!wrapper) {
      wrapper = document.createElement('div');
      wrapper.id = 'gmSaleClientSearchWrapper';
      wrapper.style.position = 'relative';
      wrapper.style.width = '100%';

      wrapper.innerHTML = `
        <div style="display:flex; gap:0.4rem; align-items:center;">
          <input
            type="text"
            id="gmSaleClientSearchInput"
            placeholder="Buscar cliente (nome, CPF/fone ou Balcão)..."
            autocomplete="off"
            style="flex:1; padding:0.55rem 0.7rem; border-radius:8px; border:1px solid #d97706; background:#141b26; color:#f9fafb; font-size:0.86rem; outline:none;"
          />
          <button
            type="button"
            id="gmSaleClientBalcaoBtn"
            class="btn-sm"
            title="Selecionar Consumidor Balcão / Avulso"
            style="white-space:nowrap; padding:0.5rem 0.65rem;"
          >Balcão</button>
        </div>
        <div
          id="gmSaleClientSearchDropdown"
          style="display:none; position:absolute; left:0; right:0; top:calc(100% + 4px); z-index:9999; max-height:230px; overflow-y:auto; background:#151c28; border:1px solid #2b3548; border-radius:8px; box-shadow:0 14px 28px rgba(0,0,0,0.7);"
        ></div>
      `;

      selectEl.insertAdjacentElement('afterend', wrapper);
    } else if (wrapper.previousElementSibling !== selectEl) {
      selectEl.insertAdjacentElement('afterend', wrapper);
    }

    const input = document.getElementById('gmSaleClientSearchInput');
    if (input && document.activeElement !== input && !input.value) {
      const selectedOpt = Array.from(selectEl.options || []).find(o => o.value === selectEl.value);
      if (selectedOpt && selectedOpt.textContent) {
        input.value = selectedOpt.textContent.trim();
      }
    }

    return wrapper;
  }

  function renderClientDropdown(selectEl, queryText) {
    const dropdown = document.getElementById('gmSaleClientSearchDropdown');
    if (!dropdown || !selectEl) return;

    const term = String(queryText || '').toLowerCase().trim();
    const options = Array.from(selectEl.options || []);

    // Se o usuário apagar ou digitar um termo, busca em qualquer parte do texto
    const matches = options.filter(opt => {
      const label = String(opt.textContent || '').trim();
      const val = String(opt.value || '').trim();
      if (!label) return false;
      if (!term) return true;
      return label.toLowerCase().includes(term) || val.toLowerCase().includes(term);
    }).slice(0, 40);

    if (matches.length === 0) {
      dropdown.innerHTML = `<div style="padding:0.65rem 0.8rem; color:#9ca3af; font-size:0.83rem;">Nenhum cliente encontrado para "${escapeClientHtml(term)}"</div>`;
      dropdown.style.display = 'block';
      return;
    }

    dropdown.innerHTML = matches.map(opt => {
      const rawLabel = String(opt.textContent || '').trim();
      const isSelected = opt.value === selectEl.value;
      const parts = rawLabel.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
      const mainText = parts ? parts[1] : rawLabel;
      const subText = parts ? parts[2] : '';

      return `
        <button
          type="button"
          data-client-val="${escapeClientHtml(opt.value || '')}"
          data-client-label="${escapeClientHtml(rawLabel)}"
          style="display:block; width:100%; text-align:left; padding:0.6rem 0.8rem; border:0; border-bottom:1px solid rgba(255,255,255,0.06); background:${isSelected ? 'rgba(217,119,6,0.16)' : 'transparent'}; color:#f3f4f6; cursor:pointer; transition:background 0.12s;"
          onmouseover="this.style.background='rgba(255,255,255,0.06)'"
          onmouseout="this.style.background='${isSelected ? 'rgba(217,119,6,0.16)' : 'transparent'}'"
        >
          <div style="font-size:0.85rem; font-weight:600; color:#f9fafb;">${escapeClientHtml(mainText)}</div>
          ${subText ? `<div style="font-size:0.76rem; color:#9ca3af; margin-top:2px;">${escapeClientHtml(subText)}</div>` : ''}
        </button>
      `;
    }).join('');

    dropdown.style.display = 'block';
  }

  function applyClientSelection(selectEl, value, labelOverride = '') {
    if (!selectEl) return;
    selectEl.value = value;
    selectEl.dispatchEvent(new Event('change', { bubbles: true }));

    const input = document.getElementById('gmSaleClientSearchInput');
    const dropdown = document.getElementById('gmSaleClientSearchDropdown');
    const selectedOpt = Array.from(selectEl.options || []).find(o => o.value === value);

    if (input) {
      input.value = labelOverride || (selectedOpt ? String(selectedOpt.textContent || '').trim() : '');
    }
    if (dropdown) {
      dropdown.style.display = 'none';
    }
  }

  document.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'gmSaleClientSearchInput') {
      const selectEl = findSaleClientSelect();
      renderClientDropdown(selectEl, e.target.value);
    }
  });

  document.addEventListener('focusin', (e) => {
    if (e.target && e.target.id === 'gmSaleClientSearchInput') {
      const selectEl = findSaleClientSelect();
      renderClientDropdown(selectEl, '');
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.target && e.target.id === 'gmSaleClientSearchInput' && e.key === 'Enter') {
      const dropdown = document.getElementById('gmSaleClientSearchDropdown');
      const firstBtn = dropdown?.querySelector('button[data-client-val]');
      if (firstBtn && dropdown.style.display !== 'none') {
        e.preventDefault();
        const selectEl = findSaleClientSelect();
        applyClientSelection(
          selectEl,
          firstBtn.getAttribute('data-client-val') || '',
          firstBtn.getAttribute('data-client-label') || ''
        );
      }
    }
  });

  document.addEventListener('click', (e) => {
    const optBtn = e.target?.closest?.('#gmSaleClientSearchDropdown button[data-client-val]');
    if (optBtn) {
      e.preventDefault();
      const selectEl = findSaleClientSelect();
      applyClientSelection(
        selectEl,
        optBtn.getAttribute('data-client-val') || '',
        optBtn.getAttribute('data-client-label') || ''
      );
      return;
    }

    if (e.target?.closest?.('#gmSaleClientBalcaoBtn')) {
      e.preventDefault();
      const selectEl = findSaleClientSelect();
      const balcaoOpt = Array.from(selectEl?.options || []).find(o =>
        (o.textContent || '').toLowerCase().includes('balcão') || (o.textContent || '').toLowerCase().includes('avulso')
      );
      applyClientSelection(selectEl, balcaoOpt ? balcaoOpt.value : '', balcaoOpt ? (balcaoOpt.textContent || '').trim() : 'Consumidor Balcão / Avulso');
      return;
    }

    if (!e.target?.closest?.('#gmSaleClientSearchWrapper')) {
      const dropdown = document.getElementById('gmSaleClientSearchDropdown');
      if (dropdown) dropdown.style.display = 'none';
    }
  });

  const observer = new MutationObserver(() => {
    const selectEl = findSaleClientSelect();
    if (selectEl && document.body.contains(selectEl)) {
      ensureClientSearchBox(selectEl);
    }
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
})();
// ============================================================================
// MÓDULO INTERATIVO: FINANCEIRO — VISÃO GERAL & EXTRATO (PERÍODO + TICKET MÉDIO)
// ============================================================================
(function initFinanceOverviewSpreadsheetModule() {
  if (window.__gmFinanceOverviewSpreadsheetBound) return;
  window.__gmFinanceOverviewSpreadsheetBound = true;

  const escFn = (v) => {
    if (typeof escapeHtml === 'function') return escapeHtml(v);
    if (typeof esc === 'function') return esc(v);
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  const fmtMoney = (n) => {
    if (typeof fmtBRL === 'function') return fmtBRL(Number(n) || 0);
    return (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  function getFinanceSection() {
    const headings = Array.from(document.querySelectorAll('h1, h2, h3, .page-title, .section-title'));
    const matchHeading = headings.find(h => (h.textContent || '').toLowerCase().includes('visão geral & extrato'));
    if (matchHeading) {
      return matchHeading.closest('section, .view-section, .tab-content, .page-content, main') || matchHeading.parentElement;
    }
    return document.getElementById('financeiro') || document.getElementById('finance') || null;
  }

  function parseDateFlexible(raw) {
    if (!raw) return null;
    const str = String(raw).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
      const [y, m, d] = str.slice(0, 10).split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      return Number.isNaN(dt.getTime()) ? null : dt;
    }
    if (/^\d{2}\/\d{2}\/\d{4}/.test(str)) {
      const [d, m, y] = str.slice(0, 10).split('/').map(Number);
      const dt = new Date(y, m - 1, d);
      return Number.isNaN(dt.getTime()) ? null : dt;
    }
    const dt = new Date(str);
    if (Number.isNaN(dt.getTime())) return null;
    return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
  }

  function isWithinSelectedPeriod(rawDate) {
    const preset = document.getElementById('gmFinPeriodPreset')?.value || 'all';
    if (preset === 'all') return true;

    const dt = parseDateFlexible(rawDate);
    if (!dt) return false;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (preset === 'today') {
      return dt.getTime() === today.getTime();
    }

    if (preset === '7d') {
      const start = new Date(today);
      start.setDate(today.getDate() - 6);
      return dt >= start && dt <= today;
    }

    if (preset === '30d') {
      const start = new Date(today);
      start.setDate(today.getDate() - 29);
      return dt >= start && dt <= today;
    }

    if (preset === 'month') {
      return dt.getFullYear() === today.getFullYear() && dt.getMonth() === today.getMonth();
    }

    if (preset === 'custom') {
      const fromDt = parseDateFlexible(document.getElementById('gmFinDateFrom')?.value || '');
      const toDt = parseDateFlexible(document.getElementById('gmFinDateTo')?.value || '');
      if (fromDt && dt < fromDt) return false;
      if (toDt && dt > toDt) return false;
      return true;
    }

    return true;
  }

  function getDueUrgency(item) {
    const statusText = String(item?.status || '').toLowerCase();
    const isSettled = statusText.includes('pago') || statusText.includes('recebido') || statusText.includes('conclu');
    if (isSettled) return { level: 'ok', label: '' };

    const rawDue = item?.dueDate || item?.vencimento || item?.due_date || item?.expiry || '';
    const dueDt = parseDateFlexible(rawDue);
    if (!dueDt) return { level: 'none', label: '' };

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const diffDays = Math.round((dueDt.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) {
      return { level: 'urgent', label: `Vencido há ${Math.abs(diffDays)}d` };
    }
    if (diffDays <= 7) {
      return { level: 'urgent', label: diffDays === 0 ? 'Vence hoje' : `Vence em ${diffDays}d` };
    }
    return { level: 'upcoming', label: `Vence em ${diffDays}d` };
  }

  function computeSaleCmv(sale) {
    const prodList = Array.isArray(products) ? products : [];
    const findProductCost = (itemName) => {
      const clean = String(itemName || '').toLowerCase().trim();
      if (!clean) return 0;
      const found = prodList.find(p => {
        const pName = String(p.name || '').toLowerCase().trim();
        return pName === clean || pName.includes(clean) || clean.includes(pName);
      });
      return Number(found?.cost || 0);
    };

    if (Array.isArray(sale?.rawItems) && sale.rawItems.length > 0) {
      return sale.rawItems.reduce((acc, it) => {
        const qty = Math.max(1, Number(it.qty || it.quantity || 1));
        const unitCost = Number(it.cost || 0) > 0 ? Number(it.cost) : findProductCost(it.name);
        return acc + (qty * unitCost);
      }, 0);
    }

    if (typeof parseSaleItemsStringToArray === 'function' && sale?.items) {
      const parsed = parseSaleItemsStringToArray(sale.items);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.reduce((acc, it) => {
          const qty = Math.max(1, Number(it.qty || 1));
          const unitCost = findProductCost(it.name);
          return acc + (qty * unitCost);
        }, 0);
      }
    }

    const estRatio = Number(sale?.cmv || 0);
    return estRatio > 0 ? estRatio : Number(sale?.total || 0) * 0.45;
  }

  function computeFinanceNumbers(filteredEntries) {
    const entries = Array.isArray(filteredEntries) ? filteredEntries : [];
    const salesList = Array.isArray(sales) ? sales : [];

    const validSales = salesList.filter(s => {
      const st = String(s?.status || '').toLowerCase();
      if (st.includes('cancel') || st.includes('estorn')) return false;
      const sDate = s?.date || s?.createdAt || s?.created_at || '';
      return isWithinSelectedPeriod(sDate);
    });

    const salesRevenue = validSales.reduce((acc, s) => acc + (Number(s?.total || 0) || 0), 0);
    const salesCmv = validSales.reduce((acc, s) => acc + computeSaleCmv(s), 0);

    let extraRevenue = 0;
    let extraRevenueCount = 0;
    let extraCmv = 0;
    let totalExpenses = 0;

    entries.forEach(item => {
      const val = Math.abs(Number(item?.amount ?? item?.value ?? item?.valor ?? 0) || 0);
      const typeStr = String(item?.type || item?.tipo || '').toLowerCase();
      const catStr = String(item?.category || item?.categoria || '').toLowerCase();

      if (typeStr.includes('receita') || typeStr.includes('entrada')) {
        extraRevenue += val;
        extraRevenueCount += 1;
      } else if (catStr.includes('cmv') || catStr.includes('custo mercadoria')) {
        extraCmv += val;
      } else {
        totalExpenses += val;
      }
    });

    const grossRevenue = salesRevenue + extraRevenue;
    const estimatedCmv = salesCmv + extraCmv;
    const netProfit = grossRevenue - estimatedCmv - totalExpenses;

    const avgTicket = validSales.length > 0
      ? salesRevenue / validSales.length
      : (extraRevenueCount > 0 ? extraRevenue / extraRevenueCount : 0);

    return {
      grossRevenue,
      estimatedCmv,
      totalExpenses,
      netProfit,
      avgTicket,
      salesCount: validSales.length
    };
  }

  function ensureTicketCard(section) {
    if (!section || document.getElementById('gmFinAvgTicketCard')) return;

    const lucroCard = Array.from(section.querySelectorAll('.card, .stat-card, .metric-card, .kpi-card, [class*="card"]'))
      .find(card => (card.textContent || '').toLowerCase().includes('lucro líquido') || (card.textContent || '').toLowerCase().includes('lucro liquido'));

    if (!lucroCard || !lucroCard.parentElement) return;

    const ticketCard = lucroCard.cloneNode(true);
    ticketCard.id = 'gmFinAvgTicketCard';

    const labels = Array.from(ticketCard.querySelectorAll('span, p, small, label, div')).filter(el => {
      const t = (el.textContent || '').trim().toLowerCase();
      return (t.includes('lucro líquido') || t.includes('lucro liquido')) && el.children.length === 0;
    });
    labels.forEach(lbl => {
      lbl.textContent = 'Ticket Médio';
    });

    const valNode = Array.from(ticketCard.querySelectorAll('h1, h2, h3, h4, strong, p, span, div')).find(el => {
      const t = (el.textContent || '').trim();
      return /^r\$\s*[\d.,]+/i.test(t) && el.children.length === 0;
    });
    if (valNode) {
      valNode.id = 'gmFinAvgTicketValue';
      valNode.style.color = '#fbbf24';
      valNode.textContent = fmtMoney(0);
    }

    lucroCard.insertAdjacentElement('afterend', ticketCard);
  }

  function ensureFinanceToolbarAndModal(section) {
    if (!section) return;

    ensureTicketCard(section);

    if (!document.getElementById('gmFinAlertStyle')) {
      const st = document.createElement('style');
      st.id = 'gmFinAlertStyle';
      st.textContent = `
        tr.gm-fin-row-urgent td {
          background: rgba(239, 68, 68, 0.14) !important;
          border-top: 1px solid rgba(248, 113, 113, 0.45) !important;
          border-bottom: 1px solid rgba(248, 113, 113, 0.45) !important;
        }
        tr.gm-fin-row-urgent td:first-child {
          border-left: 3px solid #ef4444 !important;
        }
        .gm-fin-due-urgent {
          color: #fca5a5;
          background: rgba(239, 68, 68, 0.22);
          border: 1px solid rgba(248, 113, 113, 0.45);
          padding: 2px 7px;
          border-radius: 999px;
          font-size: 0.72rem;
          font-weight: 700;
          display: inline-block;
          margin-top: 3px;
        }
        .gm-fin-toolbar {
          display: flex;
          flex-wrap: wrap;
          gap: 0.6rem;
          align-items: center;
          justify-content: space-between;
          margin: 0.85rem 0;
          padding: 0.7rem 0.85rem;
          border-radius: 10px;
          background: rgba(17, 24, 39, 0.75);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }
        .gm-fin-toolbar input,
        .gm-fin-toolbar select {
          padding: 0.45rem 0.65rem;
          border-radius: 8px;
          border: 1px solid #374151;
          background: #0f172a;
          color: #f9fafb;
          font-size: 0.83rem;
        }
        .gm-fin-inline-input {
          padding: 0.28rem 0.45rem;
          border-radius: 6px;
          border: 1px solid #374151;
          background: #0f172a;
          color: #f9fafb;
          font-size: 0.8rem;
          width: 118px;
        }
      `;
      document.head.appendChild(st);
    }

    const table = section.querySelector('table');
    if (table && !document.getElementById('gmFinSpreadsheetToolbar')) {
      const toolbar = document.createElement('div');
      toolbar.id = 'gmFinSpreadsheetToolbar';
      toolbar.className = 'gm-fin-toolbar';
      toolbar.innerHTML = `
        <div style="display:flex; flex-wrap:wrap; gap:0.5rem; align-items:center; flex:1;">
          <select id="gmFinPeriodPreset" title="Mensurar por período">
            <option value="all">Período: Todo o período</option>
            <option value="today">Hoje</option>
            <option value="7d">Últimos 7 dias</option>
            <option value="30d">Últimos 30 dias</option>
            <option value="month">Este mês</option>
            <option value="custom">Personalizado...</option>
          </select>
          <span id="gmFinCustomDatesWrap" style="display:none; align-items:center; gap:0.35rem;">
            <input type="date" id="gmFinDateFrom" title="Data inicial" />
            <span style="color:#9ca3af; font-size:0.78rem;">até</span>
            <input type="date" id="gmFinDateTo" title="Data final" />
          </span>
          <input type="text" id="gmFinSearchInput" placeholder="Buscar descrição, código, categoria ou obs..." style="min-width:210px; flex:1;" />
          <select id="gmFinTypeFilter">
            <option value="all">Tipo: Todos</option>
            <option value="receita">Receita</option>
            <option value="despesa">Despesa</option>
          </select>
          <select id="gmFinExpiryFilter">
            <option value="all">Vencimentos: Todos</option>
            <option value="urgent">Próximos de vencer / Vencidos (Vermelho)</option>
          </select>
          <button type="button" id="gmFinClearFiltersBtn" class="btn-sm">Limpar</button>
        </div>
        <div id="gmFinAlertSummary" style="font-size:0.8rem; color:#fca5a5; font-weight:600;"></div>
      `;
      table.insertAdjacentElement('beforebegin', toolbar);
    }

    if (!document.getElementById('gmFinAddModalOverlay')) {
      const modal = document.createElement('div');
      modal.id = 'gmFinAddModalOverlay';
      modal.className = 'modal-overlay';
      modal.innerHTML = `
        <div class="modal-content gm-view-modal-card" style="max-width:560px;">
          <div class="modal-header">
            <h3><i class="ph ph-plus-circle" style="color:#fbbf24;"></i> Novo Lançamento Financeiro</h3>
            <button type="button" id="gmFinCloseModalBtn" class="btn-close">&times;</button>
          </div>
          <form id="gmFinAddItemForm" class="modal-body">
            <div class="gm-edit-sale-grid">
              <div class="form-group">
                <label for="gmFinItemDesc">Descrição:</label>
                <input type="text" id="gmFinItemDesc" placeholder="Ex.: Compra de embalagens / Conta de luz" required />
              </div>
              <div class="form-group">
                <label for="gmFinItemType">Tipo:</label>
                <select id="gmFinItemType">
                  <option value="Despesa">Despesa</option>
                  <option value="Receita">Receita</option>
                </select>
              </div>
              <div class="form-group">
                <label for="gmFinItemCategory">Categoria:</label>
                <input type="text" id="gmFinItemCategory" list="gmFinCategorySuggestions" placeholder="Ex.: Fornecedores, Operacional, Frete" />
                <datalist id="gmFinCategorySuggestions">
                  <option value="Fornecedores"></option>
                  <option value="Operacional"></option>
                  <option value="Embalagens"></option>
                  <option value="Marketing"></option>
                  <option value="Taxas & Impostos"></option>
                  <option value="Vendas Extras"></option>
                </datalist>
              </div>
              <div class="form-group">
                <label for="gmFinItemValue">Valor (R$):</label>
                <input type="number" id="gmFinItemValue" min="0.01" step="0.01" placeholder="0,00" required />
              </div>
              <div class="form-group">
                <label for="gmFinItemDate">Data do Lançamento:</label>
                <input type="date" id="gmFinItemDate" required />
              </div>
              <div class="form-group">
                <label for="gmFinItemDueDate">Data de Vencimento (Alerta Vermelho):</label>
                <input type="date" id="gmFinItemDueDate" />
              </div>
              <div class="form-group">
                <label for="gmFinItemStatus">Status:</label>
                <select id="gmFinItemStatus">
                  <option value="Pendente">Pendente</option>
                  <option value="Pago">Pago</option>
                  <option value="Recebido">Recebido</option>
                </select>
              </div>
              <div class="form-group">
                <label for="gmFinItemObs">Observação:</label>
                <input type="text" id="gmFinItemObs" placeholder="Detalhes, NF, parcela..." />
              </div>
            </div>
            <div class="modal-footer" style="display:flex; justify-content:flex-end; gap:0.5rem; margin-top:1rem;">
              <button type="button" id="gmFinCancelModalBtn" class="btn-sm">Cancelar</button>
              <button type="submit" class="btn-primary">Salvar na Planilha</button>
            </div>
          </form>
        </div>
      `;
      document.body.appendChild(modal);

      const closeModal = () => modal.classList.remove('active');
      document.getElementById('gmFinCloseModalBtn')?.addEventListener('click', closeModal);
      document.getElementById('gmFinCancelModalBtn')?.addEventListener('click', closeModal);
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
      });

      document.getElementById('gmFinAddItemForm')?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!Array.isArray(window.finEntries)) window.finEntries = [];

        const desc = (document.getElementById('gmFinItemDesc')?.value || '').trim();
        const type = document.getElementById('gmFinItemType')?.value || 'Despesa';
        const category = (document.getElementById('gmFinItemCategory')?.value || 'Geral').trim();
        const amount = Math.max(0, parseFloat(document.getElementById('gmFinItemValue')?.value) || 0);
        const date = document.getElementById('gmFinItemDate')?.value || new Date().toISOString().slice(0, 10);
        const dueDate = document.getElementById('gmFinItemDueDate')?.value || '';
        const status = document.getElementById('gmFinItemStatus')?.value || 'Pendente';
        const obs = (document.getElementById('gmFinItemObs')?.value || '').trim();

        const nextNum = window.finEntries.length + 1;
        const newEntry = {
          id: `FIN-${String(nextNum).padStart(3, '0')}-${Date.now().toString().slice(-4)}`,
          date,
          dueDate,
          description: desc,
          category,
          type,
          amount,
          status,
          obs,
          notes: obs
        };

        window.finEntries.unshift(newEntry);
        if (typeof saveAll === 'function') saveAll();
        if (typeof renderAll === 'function') renderAll();
        else renderFinanceOverviewSpreadsheet();
        closeModal();
        if (typeof showToast === 'function') {
          showToast(`Lançamento "${desc}" adicionado ao Financeiro!`);
        }
      });
    }
  }

  function renderFinanceOverviewSpreadsheet() {
    const section = getFinanceSection();
    if (!section) return;

    ensureFinanceToolbarAndModal(section);

    const presetEl = document.getElementById('gmFinPeriodPreset');
    const customDatesWrap = document.getElementById('gmFinCustomDatesWrap');
    if (presetEl && customDatesWrap) {
      customDatesWrap.style.display = presetEl.value === 'custom' ? 'inline-flex' : 'none';
    }

    const allEntries = Array.isArray(finEntries) ? finEntries : [];
    const periodEntries = allEntries.filter(it => isWithinSelectedPeriod(it?.date || it?.data || ''));

    const { grossRevenue, estimatedCmv, totalExpenses, netProfit, avgTicket } = computeFinanceNumbers(periodEntries);

    const cards = Array.from(section.querySelectorAll('.card, .stat-card, .metric-card, .kpi-card, [class*="card"]'));
    cards.forEach(card => {
      if (card.id === 'gmFinAvgTicketCard') return;
      const rawTxt = (card.textContent || '').toLowerCase();
      const valNode = Array.from(card.querySelectorAll('h1, h2, h3, h4, strong, p, span, div')).find(el => {
        const t = (el.textContent || '').trim();
        return /^r\$\s*[\d.,]+/i.test(t) && el.children.length === 0;
      });
      if (!valNode) return;

      if (rawTxt.includes('receita bruta')) {
        valNode.textContent = fmtMoney(grossRevenue);
      } else if (rawTxt.includes('cmv estimado')) {
        valNode.textContent = fmtMoney(estimatedCmv);
      } else if (rawTxt.includes('despesas')) {
        valNode.textContent = fmtMoney(totalExpenses);
      } else if (rawTxt.includes('lucro líquido') || rawTxt.includes('lucro liquido')) {
        valNode.textContent = fmtMoney(netProfit);
        valNode.style.color = netProfit < 0 ? '#f87171' : '#34d399';
      }
    });

    const avgTicketEl = document.getElementById('gmFinAvgTicketValue');
    if (avgTicketEl) {
      avgTicketEl.textContent = fmtMoney(avgTicket);
    }

    const table = section.querySelector('table');
    const tbody = table?.querySelector('tbody');
    if (!tbody) return;

    const searchVal = String(document.getElementById('gmFinSearchInput')?.value || '').toLowerCase().trim();
    const typeVal = String(document.getElementById('gmFinTypeFilter')?.value || 'all').toLowerCase();
    const expiryVal = String(document.getElementById('gmFinExpiryFilter')?.value || 'all').toLowerCase();

    const urgentCount = periodEntries.filter(it => getDueUrgency(it).level === 'urgent').length;
    const summaryEl = document.getElementById('gmFinAlertSummary');
    if (summaryEl) {
      summaryEl.textContent = urgentCount > 0
        ? `⚠ ${urgentCount} lançamento(s) vencido(s) ou vencendo em até 7 dias`
        : '✓ Sem alertas críticos de vencimento';
    }

    const filtered = periodEntries.filter(it => {
      const urg = getDueUrgency(it);
      if (expiryVal === 'urgent' && urg.level !== 'urgent') return false;

      const tStr = String(it?.type || it?.tipo || '').toLowerCase();
      if (typeVal !== 'all' && !tStr.includes(typeVal)) return false;

      if (!searchVal) return true;
      const hay = [
        it?.id,
        it?.description,
        it?.desc,
        it?.category,
        it?.categoria,
        it?.type,
        it?.tipo,
        it?.status,
        it?.obs,
        it?.notes,
        it?.dueDate,
        it?.vencimento
      ].map(v => String(v || '').toLowerCase()).join(' ');
      return hay.includes(searchVal);
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align:center; color:#9ca3af; padding:1.25rem;">
            ${allEntries.length === 0
              ? 'Nenhum lançamento no extrato ainda. Clique em "+ Adicionar Item" para começar sua planilha.'
              : 'Nenhum lançamento encontrado para o período e filtros aplicados.'}
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = filtered.map((it, idx) => {
      const id = String(it?.id || `ITEM-${idx + 1}`);
      const dateStr = it?.date || it?.data || '-';
      const dueRaw = it?.dueDate || it?.vencimento || it?.due_date || it?.expiry || '';
      const urg = getDueUrgency(it);
      const isUrgent = urg.level === 'urgent';

      const descMain = it?.description || it?.desc || it?.supplier || 'Lançamento';
      const category = it?.category || it?.categoria || 'Geral';
      const type = it?.type || it?.tipo || 'Despesa';
      const valNum = Number(it?.amount ?? it?.value ?? it?.valor ?? 0) || 0;
      const status = it?.status || 'Pendente';
      const obs = it?.obs || it?.notes || '-';

      const dueLine = dueRaw
        ? `<div style="font-size:0.74rem; color:${isUrgent ? '#fca5a5' : '#9ca3af'}; margin-top:2px;">Venc.: ${escFn(dueRaw)}</div>`
        : '';
      const alertBadge = urg.level === 'urgent'
        ? `<span class="gm-fin-due-urgent">${escFn(urg.label)}</span>`
        : (urg.level === 'upcoming'
          ? `<div style="font-size:0.72rem; color:#fbbf24; margin-top:2px;">${escFn(urg.label)}</div>`
          : '');

      return `
        <tr class="${isUrgent ? 'gm-fin-row-urgent' : ''}">
          <td><strong>${escFn(id)}</strong></td>
          <td>
            <div>${escFn(dateStr)}</div>
            ${dueLine}
            ${alertBadge}
          </td>
          <td><strong>${escFn(descMain)}</strong></td>
          <td>${escFn(category)}</td>
          <td>${escFn(type)}</td>
          <td><strong style="color:${String(type).toLowerCase().includes('receita') ? '#34d399' : '#f87171'};">${fmtMoney(valNum)}</strong></td>
          <td>
            <select class="gm-fin-inline-input" data-gm-fin-status-id="${escFn(id)}" style="width:110px;">
              <option value="Pendente" ${status === 'Pendente' ? 'selected' : ''}>Pendente</option>
              <option value="Pago" ${status === 'Pago' ? 'selected' : ''}>Pago</option>
              <option value="Recebido" ${status === 'Recebido' ? 'selected' : ''}>Recebido</option>
            </select>
          </td>
          <td style="white-space:nowrap;">
            <span style="margin-right:0.4rem; color:#d1d5db;">${escFn(obs)}</span>
            <button type="button" class="btn-sm" data-gm-fin-del-id="${escFn(id)}" title="Excluir lançamento">Excluir</button>
          </td>
        </tr>
      `;
    }).join('');
  }

  document.addEventListener('click', (e) => {
    const addBtn = e.target?.closest?.('button');
    if (addBtn && (addBtn.textContent || '').toLowerCase().includes('adicionar item')) {
      const section = getFinanceSection();
      if (section && section.contains(addBtn)) {
        e.preventDefault();
        ensureFinanceToolbarAndModal(section);
        const dateInp = document.getElementById('gmFinItemDate');
        if (dateInp && !dateInp.value) {
          dateInp.value = new Date().toISOString().slice(0, 10);
        }
        document.getElementById('gmFinAddModalOverlay')?.classList.add('active');
        return;
      }
    }

    const delBtn = e.target?.closest?.('button[data-gm-fin-del-id]');
    if (delBtn && Array.isArray(window.finEntries)) {
      const targetId = delBtn.getAttribute('data-gm-fin-del-id');
      window.finEntries = window.finEntries.filter(item => String(item?.id) !== String(targetId));
      if (typeof saveAll === 'function') saveAll();
      if (typeof renderAll === 'function') renderAll();
      else renderFinanceOverviewSpreadsheet();
      return;
    }

    if (e.target?.id === 'gmFinClearFiltersBtn') {
      const pSel = document.getElementById('gmFinPeriodPreset');
      const dFrom = document.getElementById('gmFinDateFrom');
      const dTo = document.getElementById('gmFinDateTo');
      const sInp = document.getElementById('gmFinSearchInput');
      const tSel = document.getElementById('gmFinTypeFilter');
      const eSel = document.getElementById('gmFinExpiryFilter');
      if (pSel) pSel.value = 'all';
      if (dFrom) dFrom.value = '';
      if (dTo) dTo.value = '';
      if (sInp) sInp.value = '';
      if (tSel) tSel.value = 'all';
      if (eSel) eSel.value = 'all';
      renderFinanceOverviewSpreadsheet();
    }
  });

  document.addEventListener('change', (e) => {
    const statusSel = e.target?.closest?.('select[data-gm-fin-status-id]');
    if (statusSel && Array.isArray(window.finEntries)) {
      const targetId = statusSel.getAttribute('data-gm-fin-status-id');
      const found = window.finEntries.find(item => String(item?.id) === String(targetId));
      if (found) {
        found.status = statusSel.value;
        if (typeof saveAll === 'function') saveAll();
        if (typeof renderAll === 'function') renderAll();
        else renderFinanceOverviewSpreadsheet();
      }
      return;
    }

    if (
      e.target &&
      (
        e.target.id === 'gmFinPeriodPreset' ||
        e.target.id === 'gmFinDateFrom' ||
        e.target.id === 'gmFinDateTo' ||
        e.target.id === 'gmFinTypeFilter' ||
        e.target.id === 'gmFinExpiryFilter'
      )
    ) {
      renderFinanceOverviewSpreadsheet();
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'gmFinSearchInput') {
      renderFinanceOverviewSpreadsheet();
    }
  });

  if (typeof window.renderAll === 'function' && !window.__gmFinWrappedRenderAll) {
    window.__gmFinWrappedRenderAll = true;
    const prevRenderAll = window.renderAll;
    window.renderAll = function (...args) {
      const res = prevRenderAll.apply(this, args);
      renderFinanceOverviewSpreadsheet();
      return res;
    };
  }

  const observer = new MutationObserver(() => {
    const sec = getFinanceSection();
    if (sec && document.body.contains(sec)) {
      renderFinanceOverviewSpreadsheet();
    }
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
    renderFinanceOverviewSpreadsheet();
  }
})();
