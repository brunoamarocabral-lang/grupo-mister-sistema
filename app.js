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

let finTypeFilter = 'todos';
let finStatusFilter = 'todos';
let finChannelFilter = 'todos';
let finChannelSort = 'revenue_desc';
let finSupplierFilter = 'todos';
let finSellerFilter = 'todos';

let clientSearchScope = 'all';

let stockOnlyInStockFilter = 'no';
let stockSupplierFilter = 'all';
let stockLowStockFilter = 'no';
let stockFormatFilter = 'all';
let stockExpiryAlertFilter = 'all';
let stockHasCostFilter = 'all';

let commercialCatalogFormatFilter = 'all';
let commercialCatalogOnlyAvailable = true;
let commercialCatalogMaxPrice = '';
let commercialCatalogSortBy = 'default';

const fmtBRL = (val) => Number(val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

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
// SINCRONIZAÇÃO COM POSTGRESQL / NUVEMSHOP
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
  const esc = (v) => String(v ?? '')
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
  if (typeof window.atualizarVisaoGeralMR === 'function') {
    window.atualizarVisaoGeralMR(window.__MR_EXTRATO_ITEMS__ || finEntries || []);
  }
}

// ============================================================================
// SUBABA "CONSULTA DE ESTOQUE" DENTRO DA ABA "COMERCIAL"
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

btnConfirm?.addEventListener('click', async () => {
  if (!Array.isArray(parsedNuvemItems) || parsedNuvemItems.length === 0) return;

  parsedNuvemItems.forEach((item, idx) => {
    const meta = typeof extractVolumeAndExpiryFromText === 'function'
      ? extractVolumeAndExpiryFromText(`${item.name} ${item.imei || ''} ${item.expiry || ''}`)
      : { battery: '', expiry: '' };
    const category = item.category || (typeof detectCategoryFromNuvemData === 'function'
      ? detectCategoryFromNuvemData('', item.name, item.battery || meta.battery)
      : 'Perfume');
    const isDecant = category === 'Decant';
    const detectedBattery = item.battery || meta.battery || (isDecant ? 'Decant Vidro' : 'Frasco');
    const detectedExpiry = item.expiry || meta.expiry || '';
    const itemPrice = Number(item.price) || 0;
    const itemCost = Number(item.cost) || 0;
    const itemQty = Math.max(0, parseInt(item.qty, 10) || 0);

    const existing = products.find(p => String(p.name || '').trim().toLowerCase() === String(item.name || '').trim().toLowerCase());
    if (existing) {
      existing.qty = itemQty;
      if (itemPrice > 0) existing.price = itemPrice;
      if (category) existing.condition = category;
      if (itemCost > 0) existing.cost = itemCost;
      if (item.supplier && !existing.supplier) existing.supplier = item.supplier;
      if (detectedBattery && (!existing.battery || existing.battery === 'Frasco' || existing.battery === 'Decant')) {
        existing.battery = detectedBattery;
      }
      if (detectedExpiry && !existing.expiry) existing.expiry = detectedExpiry;
    } else {
      const uniqueCode = 'PRD-' + String(Date.now()).slice(-5) + '-' + String(idx + 1).padStart(2, '0');
      products.unshift({
        id: uniqueCode,
        name: String(item.name || '').trim(),
        supplier: item.supplier || 'Nuvemshop',
        imei: item.imei || ('NUV-' + Math.floor(1000 + Math.random() * 9000)),
        expiry: detectedExpiry,
        condition: category,
        battery: detectedBattery,
        cost: itemCost,
        price: itemPrice,
        qty: itemQty,
        nuvemId: '',
        nuvemVarId: ''
      });
    }
  });

 if (typeof persistLocalOnly === 'function') {
    persistLocalOnly();
  }

  if (window.CloudSyncEngine && typeof CloudSyncEngine.pushState === 'function') {
    CloudSyncEngine.pushState({
      products,
      clients,
      sales,
      warranties,
      quotes,
      finEntries
    });
  }

  const totalImported = parsedNuvemItems.length;
  parsedNuvemItems = [];
  if (fileInput) fileInput.value = '';
  if (btnConfirm) btnConfirm.disabled = true;
  if (overlay) {
    overlay.classList.remove('active');
    overlay.style.display = 'none';
  }

  if (typeof renderAll === 'function') renderAll();
  if (typeof showToast === 'function') showToast(`${totalImported} produto(s) importados e salvos no estoque!`);
});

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
  const list = Array.isArray(sales) ? sales : [];
  const adminFlag = typeof isCurrentUserAdmin === 'function' ? isCurrentUserAdmin() : true;
  const money = (v) =>
    typeof fmtBRL === 'function'
      ? fmtBRL(v)
      : `R$ ${Number(v || 0).toFixed(2).replace('.', ',')}`;

  const totalVendas = list.reduce((acc, s) => acc + Number(s?.total || 0), 0);
  const totalQty = list.length;
  const ticketMedio = totalQty > 0 ? totalVendas / totalQty : 0;

  const vendasPresenciais = list.filter((s) => s?.type !== 'Online / Nuvemshop');
  const vendasOnline = list.filter((s) => s?.type === 'Online / Nuvemshop');
  const totalPresencialVal = vendasPresenciais.reduce((acc, s) => acc + Number(s?.total || 0), 0);
  const totalOnlineVal = vendasOnline.reduce((acc, s) => acc + Number(s?.total || 0), 0);

  const sharePresencial = totalVendas > 0 ? Number(((totalPresencialVal / totalVendas) * 100).toFixed(1)) : 0;
  const shareOnline = totalVendas > 0 ? Number(((totalOnlineVal / totalVendas) * 100).toFixed(1)) : 0;

  const pendingShipments = list.filter((s) => {
    const statusStr = `${s?.orderStatus || ''} ${s?.status || ''}`.toLowerCase();
    return statusStr.includes('separa') || statusStr.includes('pendente') || statusStr.includes('envio');
  }).length;

  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  setText('dashReceita', adminFlag ? money(totalVendas) : 'Restrito');
  setText('dashTotalQty', `${totalQty} pedido(s)`);
  setText('dashTicketMedio', adminFlag ? money(ticketMedio) : 'Restrito');
  setText('dashPendingShipments', `${pendingShipments} pedido(s)`);
  setText('dashPresencialCount', `${vendasPresenciais.length} pedidos`);
  setText('dashOnlineCount', `${vendasOnline.length} pedidos`);

  const clientList = Array.isArray(clients) ? clients : [];
  const recompraCount = clientList.filter((c) => {
    const orders = typeof getClientSalesHistory === 'function' ? getClientSalesHistory(c) : [];
    return orders.length > 1;
  }).length;
  setText('dashRecompraCount', `${recompraCount} cliente(s)`);

  const barPres = document.getElementById('chartBarPresencial');
  const barOnl = document.getElementById('chartBarOnline');
  if (barPres) barPres.style.width = `${sharePresencial}%`;
  if (barOnl) barOnl.style.width = `${shareOnline}%`;
  setText('chartBarPresencialLabel', `${money(totalPresencialVal)} (${sharePresencial}%)`);
  setText('chartBarOnlineLabel', `${money(totalOnlineVal)} (${shareOnline}%)`);

  const tbody = document.getElementById('dashTableSales');
  if (tbody) {
    tbody.innerHTML = list.slice(0, 6).map((s) => {
      const shipLabel = s?.shippingMethod || 'Retirada na Loja';
      const shipBadge =
        shipLabel === 'Motoboy'
          ? `<span class="badge-tag badge-motoboy">Motoboy</span>`
          : shipLabel === 'Correios'
          ? `<span class="badge-tag badge-correios">Correios</span>`
          : `<span class="badge-tag badge-info">Loja</span>`;
      const channelBadge =
        s?.type === 'Online / Nuvemshop'
          ? `<span class="badge-tag badge-nuvem">Nuvemshop</span>`
          : `<span class="badge-tag badge-info">Loja</span>`;
      const st = s?.orderStatus || 'Em Separação';
      const stBadgeClass =
        typeof getOrderStatusBadgeClass === 'function'
          ? getOrderStatusBadgeClass(st)
          : 'badge-info';

      return `
        <tr>
          <td>${s?.date || '—'}</td>
          <td><strong>#${s?.id || '—'}</strong></td>
          <td>${channelBadge}</td>
          <td>${s?.items || 'Venda PDV'}</td>
          <td>${shipBadge}</td>
          <td><span class="badge-tag ${stBadgeClass}">${st}</span></td>
          <td><span class="badge-tag badge-info">${s?.payment || 'Pix'}</span></td>
          ${adminFlag ? `<td><strong style="color:#34d399;">${money(s?.total)}</strong></td>` : ''}
        </tr>
      `;
    }).join('');
  }
}

window.renderDashboard = renderDashboard;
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
  const source = Array.isArray(products) ? products : [];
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
    const precoFormatado = fmtBRL(prod.price);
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

const setPdvOverlayVisible = (visible) => {
    if (!pdvOverlay) return;
    if (visible) {
      pdvOverlay.classList.add('active');
      pdvOverlay.style.setProperty('display', 'flex', 'important');
      pdvOverlay.style.setProperty('opacity', '1', 'important');
      pdvOverlay.style.setProperty('visibility', 'visible', 'important');
      pdvOverlay.style.setProperty('z-index', '99999', 'important');
    } else {
      pdvOverlay.classList.remove('active');
      pdvOverlay.style.setProperty('display', 'none', 'important');
      pdvOverlay.style.opacity = '';
      pdvOverlay.style.visibility = '';
      pdvOverlay.style.zIndex = '';
    }
  };

  document.getElementById('btnOpenPdvModal')?.addEventListener('click', () => {
    modalCart = [];
    const genDisc = document.getElementById('modalGeneralDiscount');
    if (genDisc) genDisc.value = '0';
    renderModalCart();
    const shipMethod = document.getElementById('modalShippingMethod');
    if (shipMethod) shipMethod.value = 'Retirada na Loja';
    if (channelSelect) channelSelect.value = 'Loja';
    syncChannelToNotes();
    const obs = document.getElementById('modalOrderObservation');
    if (obs) obs.value = '';
    const saleDate = document.getElementById('modalSaleDate');
    if (saleDate) saleDate.value = getNowBrDateTime();
    if (searchInput) searchInput.value = '';
    if (prodSel) prodSel.value = '';
    if (priceInput) priceInput.value = '';
    if (qtyInput) qtyInput.value = '1';
    if (discountInput) discountInput.value = '0';
    if (resultsList) resultsList.style.setProperty('display', 'none', 'important');
    setPdvOverlayVisible(true);
  });

  document.getElementById('btnClosePdvModal')?.addEventListener('click', () => setPdvOverlayVisible(false));
  document.getElementById('btnModalCancelSale')?.addEventListener('click', () => setPdvOverlayVisible(false));

  prodSel?.addEventListener('change', () => {
    const opt = prodSel.options[prodSel.selectedIndex];
    if (priceInput) {
      priceInput.value = opt ? (opt.getAttribute('data-price') || '0') : '0';
    }
  });

  if (searchInput && !searchInput.dataset.bound) {
    searchInput.dataset.bound = 'true';
    searchInput.addEventListener('focus', () => renderPdvProductSearchResults(searchInput.value));
    searchInput.addEventListener('click', () => renderPdvProductSearchResults(searchInput.value));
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

  if (channelSelect && !channelSelect.dataset.bound) {
    channelSelect.dataset.bound = 'true';
    syncChannelToNotes();
    channelSelect.addEventListener('change', syncChannelToNotes);
  }

  if (addItemBtn && !addItemBtn.dataset.mrBound) {
    addItemBtn.dataset.mrBound = 'true';
    addItemBtn.addEventListener('click', () => {
      if (prodSel && !prodSel.value && searchInput?.value) {
        const normTyped = normalizePdvSearchText(searchInput.value);
        const list = getPdvAvailableProductsList();
        const matched =
          list.find((p) => normalizePdvSearchText(p.name) === normTyped) ||
          list.find((p) => normalizePdvSearchText(p.name).includes(normTyped));
        if (matched) {
          selectPdvSearchedProduct(matched);
        }
      }

      const prod = products.find((p) => String(p.id) === String(prodSel?.value || ''));
      const qty = parseInt(qtyInput?.value, 10) || 1;
      if (!prod || qty > prod.qty) return showToast('Estoque insuficiente!');
      const unitPrice = parseFloat(priceInput?.value) || prod.price;
      const discount = parseFloat(discountInput?.value) || 0;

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
  }

  if (confirmBtn && !confirmBtn.dataset.mrBound) {
    confirmBtn.dataset.mrBound = 'true';
    confirmBtn.addEventListener('click', () => {
      if (modalCart.length === 0) return showToast('Carrinho vazio!');
      const canal = syncChannelToNotes();
      const clientObj = clients.find((c) => c.cod === document.getElementById('modalClientSelect')?.value);
      const grossSale = modalCart.reduce((acc, i) => acc + i.total, 0);
      const generalDiscount = parseFloat(document.getElementById('modalGeneralDiscount')?.value) || 0;
      const totalSale = Math.max(0, grossSale - generalDiscount);
      const newId = String(9054500 + sales.length + 1);
      const shippingMethod = document.getElementById('modalShippingMethod')?.value || 'Retirada na Loja';
      const shippingNotes = document.getElementById('modalShippingNotes')?.value.trim() || `Canal: ${canal}`;
      const observation = document.getElementById('modalOrderObservation')?.value.trim() || '';
      const saleDateStr = document.getElementById('modalSaleDate')?.value || getNowBrDateTime();

      modalCart.forEach(item => {
        const prod = products.find(p => p.id === item.prodId);
        if (prod) { prod.qty = Math.max(0, prod.qty - item.qty); pushStockToNuvemshop(prod); }
      });

      const isStorePickup = shippingMethod === 'Retirada na Loja';
      const newSale = {
        id: newId,
        client: clientObj ? clientObj.name : 'CONSUMIDOR BALCÃO',
        phone: clientObj ? clientObj.phone : '',
        seller: document.getElementById('modalSellerSelect')?.value || (activeAccount?.displayName || activeAccount?.username || 'ADMIN'),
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
        payment: document.getElementById('modalPayMethod')?.value || 'Pix',
        discount: generalDiscount,
        items: modalCart.map(i => `${i.name} (${i.qty}x)`).join(', '),
        rawItems: modalCart.map(i => ({ productId: i.prodId, name: i.name, qty: i.qty, price: i.unitPrice })),
        total: totalSale,
        status: 'Concluído'
      };

      sales.unshift(newSale);
      saveAll();
      renderAll();
      pdvOverlay?.classList.remove('active');
      showToast(`Venda #${newId} concluída!`);
      triggerNewShippingNotification(newSale);
    });
  }

  const fastOverlay = document.getElementById('fastPdvModalOverlay');
  document.getElementById('btnOpenFastPdvModal')?.addEventListener('click', () => {
    if (document.getElementById('fastPdvShippingMethod')) document.getElementById('fastPdvShippingMethod').value = 'Retirada na Loja';
    if (document.getElementById('fastPdvShippingNotes')) document.getElementById('fastPdvShippingNotes').value = '';
    if (document.getElementById('fastPdvObservation')) document.getElementById('fastPdvObservation').value = '';
    if (document.getElementById('fastPdvDiscount')) document.getElementById('fastPdvDiscount').value = '0';
    updateFastPdvTotal();
    fastOverlay?.classList.add('active');
  });
  document.getElementById('btnCloseFastPdv')?.addEventListener('click', () => fastOverlay?.classList.remove('active'));
  document.getElementById('btnCancelFastPdv')?.addEventListener('click', () => fastOverlay?.classList.remove('active'));

  const fastSel = document.getElementById('fastPdvItemSelect');
  fastSel?.addEventListener('change', () => {
    const isCustom = fastSel.value === 'CUSTOM';
    const customGrp = document.getElementById('fastPdvCustomDescGroup');
    if (customGrp) customGrp.style.display = isCustom ? 'block' : 'none';
    const opt = fastSel.options[fastSel.selectedIndex];
    if (document.getElementById('fastPdvPrice')) {
      document.getElementById('fastPdvPrice').value = !isCustom && opt ? (opt.getAttribute('data-price') || '0') : '';
    }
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
    const shippingMethod = document.getElementById('fastPdvShippingMethod')?.value || 'Retirada na Loja';
    const shippingNotes = document.getElementById('fastPdvShippingNotes')?.value.trim() || '';
    const observation = document.getElementById('fastPdvObservation')?.value.trim() || '';
    const itemDesc = prod ? `${prod.name} (${qty}x)` : `${document.getElementById('fastPdvCustomDesc')?.value || 'Item Avulso'} (${qty}x)`;

    if (prod) { prod.qty = Math.max(0, prod.qty - qty); pushStockToNuvemshop(prod); }

    const isStorePickup = shippingMethod === 'Retirada na Loja';
    const newSale = {
      id: newId,
      client: 'CONSUMIDOR BALCÃO',
      seller: document.getElementById('fastPdvSeller')?.value || 'ADMIN',
      date: getNowBrDateTime(),
      isoDate: new Date().toISOString().split('T')[0],
      type: 'Venda Presencial',
      shippingMethod,
      shippingNotes,
      trackingCode: '',
      orderStatus: isStorePickup ? 'Entregue' : 'Em Separação',
      observation,
      shippingPacked: isStorePickup,
      payment: document.getElementById('fastPdvPayMethod')?.value || 'Pix',
      discount,
      items: itemDesc,
      rawItems: prod ? [{ productId: prod.id, name: prod.name, qty, price }] : [{ name: document.getElementById('fastPdvCustomDesc')?.value || 'Item Avulso', qty, price }],
      total: Math.max(0, qty * price - discount),
      status: 'Concluído'
    };

    sales.unshift(newSale);
    saveAll();
    renderAll();
    fastOverlay?.classList.remove('active');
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

  const activeSaleIds = new Set(sales.map(s => String(s.id)));
  finEntries = finEntries.filter(f => !f.isAutoSale || activeSaleIds.has(String(f.autoSaleId)));

  sales.forEach(s => {
    if (!s || !s.id) return;
    const autoId = `AUTO_SALE_${s.id}`;
    const existing = finEntries.find(f => f.id === autoId || String(f.autoSaleId || '') === String(s.id));
    const totalNum = parseFloat(String(s.total ?? 0).replace(/[^\d.,-]/g, '').replace(',', '.')) || 0;
    const channel = s.type === 'Online / Nuvemshop' ? 'Online / Nuvemshop' : 'Venda Presencial';

    if (existing) {
      existing.amount = totalNum;
      existing.valor = totalNum;
      existing.type = 'Receita';
      existing.tipo = 'entrada';
      existing.description = `Venda #${s.id} - ${s.client || 'CONSUMIDOR BALCÃO'}`;
      existing.descricao = existing.description;
      existing.channel = channel;
      existing.seller = s.seller || existing.seller || 'ADMIN';
      existing.date = s.date || existing.date;
      existing.data = existing.date;
    } else {
      finEntries.push({
        id: autoId,
        autoSaleId: String(s.id),
        type: 'Receita',
        tipo: 'entrada',
        status: 'Pago',
        category: 'Vendas',
        categoria: 'Vendas',
        channel,
        supplier: '',
        seller: s.seller || 'ADMIN',
        description: `Venda #${s.id} - ${s.client || 'CONSUMIDOR BALCÃO'}`,
        descricao: `Venda #${s.id} - ${s.client || 'CONSUMIDOR BALCÃO'}`,
        amount: totalNum,
        valor: totalNum,
        date: s.date || (typeof getNowBrDateTime === 'function' ? getNowBrDateTime() : new Date().toLocaleString('pt-BR')),
        data: s.date || (typeof getNowBrDateTime === 'function' ? getNowBrDateTime() : new Date().toLocaleString('pt-BR')),
        isAutoSale: true
      });
    }
  });

  window.__MR_EXTRATO_ITEMS__ = finEntries;
}

function renderFinance() {
  const esc = typeof getFinanceSafeEsc === 'function'
    ? getFinanceSafeEsc()
    : (v => String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));

  syncSalesToFinanceEntries();

  const entries = Array.isArray(finEntries) ? finEntries : [];
  const receitas = entries
    .filter(f => String(f.type || f.tipo || '').toLowerCase().includes('receita') || String(f.tipo || '').toLowerCase().includes('entrada'))
    .reduce((acc, f) => acc + (parseFloat(String(f.amount ?? f.valor ?? 0).replace(/[^\d.,-]/g, '').replace(',', '.')) || 0), 0);

  const despesas = entries
    .filter(f => String(f.type || f.tipo || '').toLowerCase().includes('despesa') || String(f.tipo || '').toLowerCase().includes('saida') || String(f.tipo || '').toLowerCase().includes('saída'))
    .reduce((acc, f) => acc + (parseFloat(String(f.amount ?? f.valor ?? 0).replace(/[^\d.,-]/g, '').replace(',', '.')) || 0), 0);

  const cmvEstimado = Array.isArray(sales)
    ? sales.reduce((acc, s) => {
        const items = Array.isArray(s.rawItems) ? s.rawItems : [];
        const saleCmv = items.reduce((sumIt, it) => {
          const prod = Array.isArray(products)
            ? products.find(p =>
                (it.productId && String(p.id) === String(it.productId)) ||
                (it.name && String(p.name || '').toLowerCase() === String(it.name || '').toLowerCase())
              )
            : null;
          const unitCost = Number(prod?.cost ?? it.cost ?? 0) || 0;
          const qty = Math.max(1, parseInt(it.qty, 10) || 1);
          return sumIt + (unitCost * qty);
        }, 0);
        return acc + saleCmv;
      }, 0)
    : 0;

  const lucroLiquido = receitas - despesas - cmvEstimado;

  const setTxt = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setTxt('finMetricReceitas', fmtBRL(receitas));
  setTxt('finMetricDespesas', fmtBRL(despesas));
  setTxt('finMetricSaldo', fmtBRL(receitas - despesas));
  setTxt('dashSaldoLiquido', fmtBRL(lucroLiquido));

  setTxt('metric-faturamento', fmtBRL(receitas));
  setTxt('metric-entradas', fmtBRL(receitas));
  setTxt('metric-saidas', fmtBRL(despesas));
  setTxt('metric-saldo', fmtBRL(lucroLiquido));
  setTxt('metric-qtd-lancamentos', String(entries.length));

  if (typeof window.atualizarVisaoGeralMR === 'function') {
    window.atualizarVisaoGeralMR(entries);
  }

  const tbody = document.getElementById('tableFinanceEntries')
    || document.getElementById('tableFinanceList')
    || document.getElementById('mr-extrato-tbody');
  if (!tbody) return;

  const typeFilt = typeof finTypeFilter !== 'undefined' ? finTypeFilter : 'todos';
  const statusFilt = typeof finStatusFilter !== 'undefined' ? finStatusFilter : 'todos';
  const chanFilt = typeof finChannelFilter !== 'undefined' ? finChannelFilter : 'todos';
  const suppFilt = typeof finSupplierFilter !== 'undefined' ? finSupplierFilter : 'todos';
  const sellFilt = typeof finSellerFilter !== 'undefined' ? finSellerFilter : 'todos';

  const filtered = entries.filter(f => {
    const t = String(f.type || f.tipo || '').toLowerCase().includes('despesa') ? 'Despesa' : 'Receita';
    const matchType = typeFilt === 'todos' || t === typeFilt;
    const matchStatus = statusFilt === 'todos' || String(f.status || 'Pago') === statusFilt;
    const matchChannel = chanFilt === 'todos' || String(f.channel || '') === chanFilt;
    const matchSupplier = suppFilt === 'todos' || String(f.supplier || '') === suppFilt;
    const matchSeller = sellFilt === 'todos' || String(f.seller || '') === sellFilt;
    return matchType && matchStatus && matchChannel && matchSupplier && matchSeller;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:1.1rem;">Nenhum lançamento financeiro encontrado.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.slice(0, 80).map(f => {
    const isRec = !String(f.type || f.tipo || '').toLowerCase().includes('despesa');
    const badgeCls = isRec ? 'badge-receita' : 'badge-despesa';
    const valNum = parseFloat(String(f.amount ?? f.valor ?? 0).replace(/[^\d.,-]/g, '').replace(',', '.')) || 0;
    return `
      <tr>
        <td>${esc(f.date || f.data || '-')}</td>
        <td><span class="badge-tag ${badgeCls}">${esc(isRec ? 'Receita' : 'Despesa')}</span></td>
        <td>
          <strong>${esc(f.description || f.descricao || '-')}</strong>
          ${f.supplier ? `<div style="font-size:0.74rem; color:#9ca3af;">Fornecedor: ${esc(f.supplier)}</div>` : ''}
        </td>
        <td><span class="badge-tag badge-info">${esc(f.status || 'Pago')}</span></td>
        <td><strong style="color:${isRec ? '#34d399' : '#f87171'};">${fmtBRL(valNum)}</strong></td>
        <td>
          ${f.isAutoSale
            ? `<span style="color:#9ca3af; font-size:0.78rem;">Automático</span>`
            : `<button type="button" class="btn-sm btn-danger" onclick="deleteFinanceEntryItem('${esc(f.id)}')">Excluir</button>`}
        </td>
      </tr>
    `;
  }).join('');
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

(function wrapLogoutWithLgpdCleanup() {
  const originalLogout = typeof window.logoutCurrentSession === 'function'
    ? window.logoutCurrentSession
    : (typeof logoutCurrentSession === 'function' ? logoutCurrentSession : null);

  const lgpdLogout = function (showMsg = true) {
    if (Array.isArray(products)) products = [];
    if (Array.isArray(clients)) clients = [];
    if (Array.isArray(sales)) sales = [];
    if (Array.isArray(warranties)) warranties = [];
    if (Array.isArray(quotes)) quotes = [];
    if (Array.isArray(cashMoves)) cashMoves = [];
    if (Array.isArray(rmaList)) rmaList = [];
    if (Array.isArray(finEntries)) finEntries = [];

    if (typeof STORAGE_KEYS === 'object' && STORAGE_KEYS) {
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
    }

    if (typeof originalLogout === 'function') {
      return originalLogout.call(this, showMsg);
    }
  };

  window.logoutCurrentSession = lgpdLogout;
  try {
    logoutCurrentSession = lgpdLogout;
  } catch (_) {
    // Ignora caso não seja reatribuível no escopo atual
  }
})();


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
if (typeof window.closeAllGithubActionMenus !== 'function') {
  window.closeAllGithubActionMenus = function () {
    document.querySelectorAll('.gm-gh-dropdown.open').forEach(menu => {
      menu.classList.remove('open');
    });
  };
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
// MODAL DE VISUALIZAÇÃO AMPLA DA VENDA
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
// MODAL DE EDIÇÃO DE VENDA LANÇADA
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
  if (document.getElementById('modalGeneralDiscount')) document.getElementById('modalGeneralDiscount').value = '0';
  renderModalCart();
  if (document.getElementById('modalShippingMethod')) document.getElementById('modalShippingMethod').value = 'Retirada na Loja';
  if (document.getElementById('modalShippingNotes')) document.getElementById('modalShippingNotes').value = '';
  if (document.getElementById('modalOrderObservation')) document.getElementById('modalOrderObservation').value = '';
  if (document.getElementById('modalSaleDate')) document.getElementById('modalSaleDate').value = getNowBrDateTime();
  document.getElementById('pdvModalOverlay')?.classList.add('active');
};

function initQuotesModule() {
  const overlay = document.getElementById('quoteModalOverlay');
  document.getElementById('btnOpenNewQuoteModal')?.addEventListener('click', () => { quoteCart = []; renderQuoteCart(); overlay?.classList.add('active'); });
  document.getElementById('btnCloseQuoteModal')?.addEventListener('click', () => overlay?.classList.remove('active'));
  document.getElementById('btnCancelQuoteModal')?.addEventListener('click', () => overlay?.classList.remove('active'));
  document.getElementById('btnAddQuoteItem')?.addEventListener('click', () => {
    const prod = products.find(p => p.id === document.getElementById('quoteProductSelect')?.value);
    const qty = parseInt(document.getElementById('quoteProductQty')?.value, 10) || 1;
    if (!prod) return;
    quoteCart.push({ prodId: prod.id, name: prod.name, qty, price: prod.price });
    renderQuoteCart();
  });
  document.getElementById('btnSaveQuote')?.addEventListener('click', () => {
    const clientName = document.getElementById('quoteClientName')?.value.trim().toUpperCase();
    if (!clientName || quoteCart.length === 0) return showToast('Preencha cliente e itens!');
    const gross = quoteCart.reduce((acc, i) => acc + i.price * i.qty, 0);
    const disc = parseFloat(document.getElementById('quoteTradeInVal')?.value) || 0;
    quotes.unshift({ cod: 'ORC-' + (501 + quotes.length), date: new Date().toLocaleDateString('pt-BR'), validUntil: '3 dias', clientName, clientPhone: document.getElementById('quoteClientPhone')?.value || '', seller: document.getElementById('quoteSellerSelect')?.value || 'ADMIN', items: [...quoteCart], tradeInVal: disc, netTotal: Math.max(0, gross - disc), status: 'Aberto' });
    saveAll(); renderQuotes(); overlay?.classList.remove('active'); showToast('Orçamento salvo!');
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
    if (document.getElementById('warStartDate')) document.getElementById('warStartDate').value = new Date().toISOString().split('T')[0];
    overlay?.classList.add('active');
  });

  document.getElementById('btnCloseWarrantyModal')?.addEventListener('click', () => overlay?.classList.remove('active'));
  document.getElementById('btnCancelWarrantyModal')?.addEventListener('click', () => overlay?.classList.remove('active'));

  saleSel?.addEventListener('change', () => {
    const s = sales.find(item => String(item.id) === String(saleSel.value));
    if (s) {
      if (document.getElementById('warClientName')) document.getElementById('warClientName').value = s.client || '';
      if (document.getElementById('warClientPhone')) document.getElementById('warClientPhone').value = s.phone || '';
      if (document.getElementById('warProductModel')) document.getElementById('warProductModel').value = s.items || '';
    }
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const termSel = document.getElementById('warTermSelect');
    const selectedOpt = termSel?.options[termSel.selectedIndex];
    const days = parseInt(selectedOpt?.getAttribute('data-days'), 10) || 90;
    const saleId = saleSel?.value || 'AVULSO';
    const linkedSale = sales.find(item => String(item.id) === String(saleId));

    const newWarranty = {
      cod: 'GAR-' + (1001 + warranties.length),
      saleId,
      clientName: document.getElementById('warClientName')?.value.trim().toUpperCase() || '',
      clientPhone: document.getElementById('warClientPhone')?.value.trim() || '',
      deviceModel: document.getElementById('warProductModel')?.value.trim() || '',
      imei: document.getElementById('warBatchCode')?.value.trim() || 'AUTENTICADO',
      term: termSel?.value || '90 dias',
      startDate: document.getElementById('warStartDate')?.value || new Date().toISOString().split('T')[0],
      days,
      value: linkedSale ? linkedSale.total : 0,
      invoiceNumber: document.getElementById('warInvoiceNumber')?.value.trim() || 'Cupom Balcão'
    };

    warranties.unshift(newWarranty);
    saveAll();
    renderWarranties();
    overlay?.classList.remove('active');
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
  document.getElementById('btnCopyTaxMsg')?.addEventListener('click', () => { navigator.clipboard?.writeText(document.getElementById('taxWhatsappPreview')?.textContent || ''); showToast('Copiado!'); });

  document.getElementById('upgTargetStockSelect')?.addEventListener('change', (e) => {
    const prod = products.find(p => p.id === e.target.value);
    if (prod) {
      if (document.getElementById('upgTargetModel')) document.getElementById('upgTargetModel').value = prod.name;
      if (document.getElementById('upgTargetPrice')) document.getElementById('upgTargetPrice').value = prod.price;
      updateUpgradeSimulator();
    }
  });
  ['upgTargetModel', 'upgTargetPrice', 'upgTradeInModel', 'upgTradeInBase', 'upgCashDown'].forEach(id => document.getElementById(id)?.addEventListener('input', updateUpgradeSimulator));
  document.getElementById('btnCopyUpgradeMsg')?.addEventListener('click', () => { navigator.clipboard?.writeText(document.getElementById('upgWhatsappPreview')?.textContent || ''); showToast('Proposta copiada!'); });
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
// MÓDULO DE CLIENTES COMPLETO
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
        if (!res.ok) throw new Error('HTTP error');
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
    <div class="gm-view-box" style="margin-bottom:0.65rem;">
      <small>Endereço Completo</small>
      <strong>${fullAddr}</strong>
    </div>
    <div class="gm-view-box" style="margin-bottom:0.65rem;">
      <small>Preferências / Observações</small>
      <strong>${c.notes || 'Nenhuma observação'}</strong>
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
      sellToClientByCod(c.cod);
    };
  }

  document.getElementById('viewClientModalOverlay')?.classList.add('active');
};

window.sellToClientByCod = function (cod) {
  const c = clients.find(item => item.cod === cod);
  if (!c) return;
  modalCart = [];
  if (document.getElementById('modalGeneralDiscount')) document.getElementById('modalGeneralDiscount').value = '0';
  renderModalCart();
  const clientSel = document.getElementById('modalClientSelect');
  if (clientSel) clientSel.value = c.cod;
  if (document.getElementById('modalShippingMethod')) document.getElementById('modalShippingMethod').value = 'Retirada na Loja';
  if (document.getElementById('modalShippingNotes')) document.getElementById('modalShippingNotes').value = formatFullClientAddress(c);
  if (document.getElementById('modalOrderObservation')) document.getElementById('modalOrderObservation').value = '';
  if (document.getElementById('modalSaleDate')) document.getElementById('modalSaleDate').value = getNowBrDateTime();
  document.getElementById('pdvModalOverlay')?.classList.add('active');
  showToast(`Cliente ${c.name} selecionado no PDV!`);
};

window.deleteClientRecord = function (cod) {
  const c = clients.find(item => item.cod === cod);
  if (!c) return;
  if (!confirm(`Deseja realmente excluir o cliente "${c.name}" (${c.cod})?`)) return;
  clients = clients.filter(item => item.cod !== cod);
  saveAll();
  renderAll();
  showToast(`Cliente "${c.name}" excluído.`);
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
      <button type="button" class="gm-gh-dropdown-item" onclick="closeAllGithubActionMenus(); sellToClientByCod('${cod}')">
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

function extractNuvemshopClientsFromSales(salesList = [], currentClients = []) {
  if (!Array.isArray(salesList) || !Array.isArray(currentClients)) return currentClients;

  const existingNames = new Set(currentClients.map(c => String(c.name || '').trim().toUpperCase()));
  const existingPhones = new Set(currentClients.map(c => normalizeDigits(c.phone)).filter(Boolean));
  let nextIdx = currentClients.length + 1;

  salesList.forEach(s => {
    const isNuvem = s && (
      String(s.type || '').toLowerCase().includes('nuvem') ||
      String(s.channel || '').toLowerCase().includes('nuvem') ||
      String(s.origin || '').toLowerCase().includes('nuvem')
    );
    if (!isNuvem) return;

    const rawName = String(s.client || s.customerName || s.clientName || '').trim().toUpperCase();
    if (!rawName || rawName === 'CONSUMIDOR BALCÃO' || rawName === 'CONSUMIDOR FINAL') return;

    const rawPhone = String(s.phone || s.customerPhone || '').trim();
    const phoneDigits = normalizeDigits(rawPhone);

    const alreadyExists = existingNames.has(rawName) || (phoneDigits && existingPhones.has(phoneDigits));
    if (alreadyExists) return;

    const cod = 'CLI-NUV-' + String(nextIdx++).padStart(3, '0');
    currentClients.unshift({
      cod,
      name: rawName,
      cpf: String(s.cpf || s.customerCpf || '').trim(),
      phone: rawPhone,
      birthDate: '',
      cep: String(s.cep || '').trim(),
      street: String(s.street || '').trim(),
      number: String(s.number || '').trim(),
      complement: String(s.complement || '').trim(),
      neighborhood: String(s.neighborhood || '').trim(),
      city: String(s.city || '').trim(),
      state: String(s.state || '').trim().toUpperCase(),
      category: 'Online / Nuvemshop',
      notes: `Importado automaticamente da Nuvemshop (Pedido #${s.id || '-'})`
    });

    existingNames.add(rawName);
    if (phoneDigits) existingPhones.add(phoneDigits);
  });

  return currentClients;
}

window.openNewClientModal = function () {
  if (typeof ensureClientFormAndViewModals === 'function') ensureClientFormAndViewModals();
  const overlay = document.getElementById('clientFormModalOverlay');
  if (!overlay) return;

  const editCodEl = document.getElementById('clientEditCod');
  const titleEl = document.getElementById('clientFormModalTitle');
  const formEl = document.getElementById('formClientFull');
  const ageEl = document.getElementById('clientFormAgePreview');
  const addrEl = document.getElementById('clientFormAddressPreview');

  if (editCodEl) editCodEl.value = '';
  if (titleEl) titleEl.textContent = 'Cadastrar Cliente';
  if (formEl) formEl.reset();
  if (ageEl) ageEl.textContent = 'Data de nascimento não informada.';
  if (addrEl) addrEl.innerHTML = 'Sem endereço preenchido.';

  overlay.classList.add('active');
  overlay.style.display = 'flex';

  setTimeout(() => {
    document.getElementById('clientFormName')?.focus();
  }, 30);
};

function initClientsModule() {
  if (typeof ensureClientSearchCustomBar === 'function') ensureClientSearchCustomBar();
  if (typeof ensureClientFormAndViewModals === 'function') ensureClientFormAndViewModals();

  const btnNew = document.getElementById('btnOpenNewClientModal')
    || document.querySelector('[data-open-client-modal], #btnNewClient, #btnAddClient');

  if (btnNew && !btnNew.dataset.gmBound) {
    btnNew.dataset.gmBound = 'true';
    btnNew.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      window.openNewClientModal();
    }, true);
  }

  const closeFormModal = () => {
    const ov = document.getElementById('clientFormModalOverlay');
    if (ov) {
      ov.classList.remove('active');
      ov.style.display = 'none';
    }
  };
  document.getElementById('btnCloseClientFormModal')?.addEventListener('click', closeFormModal);
  document.getElementById('btnCancelClientFormModal')?.addEventListener('click', closeFormModal);

  const searchInp = document.getElementById('clientSearchInput');
  if (searchInp && !searchInp.dataset.gmBound) {
    searchInp.dataset.gmBound = 'true';
    searchInp.addEventListener('input', renderClients);
  }

  const catSel = document.getElementById('clientCategoryFilter');
  if (catSel && !catSel.dataset.gmBound) {
    catSel.dataset.gmBound = 'true';
    catSel.addEventListener('change', renderClients);
  }
}

function renderClients() {
  if (typeof ensureClientSearchCustomBar === 'function') {
    ensureClientSearchCustomBar();
  }

  if (typeof extractNuvemshopClientsFromSales === 'function' && Array.isArray(sales)) {
    clients = extractNuvemshopClientsFromSales(sales, Array.isArray(clients) ? clients : []);
  }

  const list = Array.isArray(clients) ? clients : [];
  const money = (v) =>
    typeof fmtBRL === 'function'
      ? fmtBRL(v)
      : `R$ ${Number(v || 0).toFixed(2).replace('.', ',')}`;
  const digits = (v) =>
    typeof normalizeDigits === 'function'
      ? normalizeDigits(v)
      : String(v || '').replace(/\D/g, '');

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  // Cartões do topo da tela de Clientes
  const totalBase = list.length;
  const ativosCount = list.filter(
    (c) => String(c.status || 'Ativo').toLowerCase() !== 'inativo'
  ).length;
  const vipCount = list.filter((c) => {
    const perfil = String(c.profile || c.perfil || c.category || '').toLowerCase();
    return perfil.includes('vip');
  }).length;

setText('metricTotalPessoas', totalBase);
setText('metricTotalClientes', totalBase);
setText('metricClientesAtivos', ativosCount);
setText('metricClientesVip', vipCount);

  const tbody = document.getElementById('tableClientsDetailed');
  if (!tbody) return;

  const rawTerm = (document.getElementById('clientSearchInput')?.value || '').trim();
  const term = rawTerm.toLowerCase();
  const digitsTerm = digits(rawTerm);
  const cat = document.getElementById('clientCategoryFilter')?.value || 'todos';
  const scope = typeof clientSearchScope !== 'undefined' ? clientSearchScope : 'all';

  const filtered = list.filter((c) => {
    const matchCat =
      cat === 'todos' || String(c.category || '').toLowerCase() === cat.toLowerCase();
    if (!matchCat) return false;
    if (!term) return true;

    const nameMatch = String(c.name || '').toLowerCase().includes(term);
    const cpfMatch = String(c.cpf || '').toLowerCase().includes(term);
    const codMatch = String(c.cod || '').toLowerCase().includes(term);
    const phoneMatch =
      Boolean(digitsTerm && digits(c.phone).includes(digitsTerm)) ||
      String(c.phone || '').toLowerCase().includes(term);

    const clientOrders =
      typeof getClientSalesHistory === 'function' ? getClientSalesHistory(c) : [];
    const orderMatch = clientOrders.some(
      (s) =>
        String(s.id || '').toLowerCase().includes(term) ||
        String(s.items || '').toLowerCase().includes(term)
    );

    if (scope === 'name') return nameMatch || cpfMatch || codMatch;
    if (scope === 'phone') return phoneMatch;
    if (scope === 'order') return orderMatch;
    return nameMatch || cpfMatch || codMatch || phoneMatch || orderMatch;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-muted); padding:1.2rem;">Nenhum cliente encontrado.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered
    .map((c) => {
      const clientOrders =
        typeof getClientSalesHistory === 'function' ? getClientSalesHistory(c) : [];
      const totalSpent = clientOrders.reduce((acc, s) => acc + Number(s.total || 0), 0);
      const addr =
        typeof formatFullClientAddress === 'function'
          ? formatFullClientAddress(c) || '—'
          : '—';
      const catBadge = String(c.category || '').toLowerCase().includes('nuvem')
        ? `<span class="badge-tag badge-nuvem">${c.category}</span>`
        : `<span class="badge-tag badge-info">${c.category || 'Cliente Final'}</span>`;
      const actionBtn =
        typeof renderClientActionButton === 'function'
          ? renderClientActionButton(c.cod)
          : `<button type="button" class="btn-sm btn-blue" onclick="openViewClientModal('${c.cod}')">Ver</button>`;

      return `
        <tr>
          <td><strong>${c.cod || ''}</strong></td>
          <td>
            <strong>${c.name || ''}</strong>
            <div style="margin-top:0.2rem;">${catBadge}</div>
          </td>
          <td>${c.phone || '—'}</td>
          <td style="max-width:240px;"><small>${addr}</small></td>
          <td>${clientOrders.length} pedido(s)</td>
          <td><strong style="color:#34d399;">${money(totalSpent)}</strong></td>
          <td style="white-space:nowrap;">${actionBtn}</td>
        </tr>
      `;
    })
    .join('');
}
(function bindOpenNewClientButton() {
  if (window.__gmNewClientBtnBound) return;
  window.__gmNewClientBtnBound = true;

  document.addEventListener('click', (event) => {
    const btn = event.target.closest('#btnOpenClientModal');
    if (!btn) return;
    event.preventDefault();
    if (typeof openNewClientModal === 'function') {
      openNewClientModal();
    }
  });
})();
// ============================================================================
// MÓDULO DE ESTOQUE COMPLETO
// ============================================================================
function renderStockFilteredTail(filtered, tbody) {
  const canManage = hasStockAccess();
  const safeEsc = (v) => {
    if (typeof escapeHtml === 'function') return escapeHtml(v);
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:var(--text-muted); padding:1.25rem;">Nenhum produto encontrado com os filtros selecionados.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(p => {
    const qtyNum = Number(p.qty) || 0;
    const isDecant = isDecantProduct(p);
    const formatBadge = isDecant
      ? `<span class="badge-tag badge-warning">Decant</span>`
      : `<span class="badge-tag badge-info">Frasco Completo</span>`;
    const expiryBadge = renderCriticalExpiryBadge(p.expiry);

    return `
      <tr>
        <td><strong>${safeEsc(p.id)}</strong></td>
        <td>
          <strong>${safeEsc(p.name)}</strong>
          <div style="margin-top:0.2rem;">${formatBadge}</div>
        </td>
        <td>${safeEsc(p.supplier || 'Sem fornecedor')}</td>
        <td><span class="badge-tag badge-info">${safeEsc(p.condition)}</span> <small>${safeEsc(p.battery || '')}</small></td>
        <td style="white-space:nowrap;">${safeEsc(formatDateSafe(p.expiry))}${expiryBadge}</td>
        ${canManage ? `<td>${fmtBRL(p.cost || 0)}</td>` : ''}
        <td><strong style="color:#34d399;">${fmtBRL(p.price || 0)}</strong></td>
        <td>${qtyNum > 0 ? `<span class="badge-tag badge-receita">${qtyNum} un.</span>` : `<span class="badge-tag badge-despesa">Esgotado</span>`}</td>
        <td style="white-space:nowrap;">${renderStockActionButton(p.id)}</td>
      </tr>
    `;
  }).join('');
}

function ensureStockSegmentedFiltersBar() {
  const stockSec = document.getElementById('estoque');
  const searchInp = document.getElementById('stockSearchInput');
  if (!stockSec || !searchInp) return;

  if (!document.getElementById('gmStockSupplierFilterGroup')) {
    const supGroup = document.createElement('div');
    supGroup.id = 'gmStockSupplierFilterGroup';
    supGroup.className = 'form-group';
    supGroup.style.cssText = 'min-width:165px; margin:0;';
    supGroup.innerHTML = `
      <label for="stockSupplierSelect">Fornecedor:</label>
      <select id="stockSupplierSelect">
        <option value="todos">Todos os fornecedores</option>
      </select>
    `;
    searchInp.insertAdjacentElement('afterend', supGroup);
    document.getElementById('stockSupplierSelect')?.addEventListener('change', renderStock);
  }

  if (!document.getElementById('gmStockSegmentedFilters')) {
    const filterCard = searchInp.closest('.card') || searchInp.closest('.form-row')?.parentElement;
    if (filterCard) {
      const segDiv = document.createElement('div');
      segDiv.id = 'gmStockSegmentedFilters';
      segDiv.className = 'gm-seg-filters-row';
      segDiv.innerHTML = `
        <div class="gm-seg-group">
          <label>Apenas com Estoque</label>
          <div class="gm-seg-pills" id="segStockInStock">
            <button type="button" class="gm-seg-btn ${stockOnlyInStockFilter === 'no' ? 'active' : ''}" data-val="no">Não (Todos)</button>
            <button type="button" class="gm-seg-btn ${stockOnlyInStockFilter === 'yes' ? 'active' : ''}" data-val="yes">Sim (&gt; 0)</button>
          </div>
        </div>

        <div class="gm-seg-group">
          <label>Com Fornecedor</label>
          <div class="gm-seg-pills" id="segStockSupplier">
            <button type="button" class="gm-seg-btn ${stockSupplierFilter === 'all' ? 'active' : ''}" data-val="all">Todos</button>
            <button type="button" class="gm-seg-btn ${stockSupplierFilter === 'yes' ? 'active' : ''}" data-val="yes">Sim</button>
            <button type="button" class="gm-seg-btn ${stockSupplierFilter === 'no' ? 'active' : ''}" data-val="no">Não</button>
          </div>
        </div>

        <div class="gm-seg-group">
          <label>Estoque Baixo (≤ 2)</label>
          <div class="gm-seg-pills" id="segStockLow">
            <button type="button" class="gm-seg-btn ${stockLowStockFilter === 'no' ? 'active' : ''}" data-val="no">Não</button>
            <button type="button" class="gm-seg-btn ${stockLowStockFilter === 'yes' ? 'active' : ''}" data-val="yes">Sim</button>
          </div>
        </div>

        <div class="gm-seg-group">
          <label>Tipo de Produto</label>
          <div class="gm-seg-pills" id="segStockFormat">
            <button type="button" class="gm-seg-btn ${stockFormatFilter === 'all' ? 'active' : ''}" data-val="all">Todos</button>
            <button type="button" class="gm-seg-btn ${stockFormatFilter === 'decant' ? 'active' : ''}" data-val="decant">Decantes</button>
            <button type="button" class="gm-seg-btn ${stockFormatFilter === 'bottle' ? 'active' : ''}" data-val="bottle">Frascos</button>
          </div>
        </div>

        <div class="gm-seg-group">
          <label>Validade Crítica</label>
          <div class="gm-seg-pills" id="segStockExpiry">
            <button type="button" class="gm-seg-btn ${stockExpiryAlertFilter === 'all' ? 'active' : ''}" data-val="all">Todos</button>
            <button type="button" class="gm-seg-btn ${stockExpiryAlertFilter === 'expiring' ? 'active' : ''}" data-val="expiring">Vencendo / Vencidos</button>
          </div>
        </div>

        <div class="gm-seg-group">
          <label>Possui Custo</label>
          <div class="gm-seg-pills" id="segStockHasCost">
            <button type="button" class="gm-seg-btn ${stockHasCostFilter === 'all' ? 'active' : ''}" data-val="all">Todos</button>
            <button type="button" class="gm-seg-btn ${stockHasCostFilter === 'yes' ? 'active' : ''}" data-val="yes">Sim</button>
            <button type="button" class="gm-seg-btn ${stockHasCostFilter === 'no' ? 'active' : ''}" data-val="no">Não</button>
          </div>
        </div>
      `;
      filterCard.appendChild(segDiv);

      const bindPillGroup = (containerId, setter) => {
        document.querySelectorAll(`#${containerId} .gm-seg-btn`).forEach(btn => {
          btn.addEventListener('click', () => {
            const val = btn.getAttribute('data-val');
            setter(val);
            document.querySelectorAll(`#${containerId} .gm-seg-btn`).forEach(b => b.classList.toggle('active', b === btn));
            renderStock();
          });
        });
      };

      bindPillGroup('segStockInStock', v => { stockOnlyInStockFilter = v; });
      bindPillGroup('segStockSupplier', v => { stockSupplierFilter = v; });
      bindPillGroup('segStockLow', v => { stockLowStockFilter = v; });
      bindPillGroup('segStockFormat', v => { stockFormatFilter = v; });
      bindPillGroup('segStockExpiry', v => { stockExpiryAlertFilter = v; });
      bindPillGroup('segStockHasCost', v => { stockHasCostFilter = v; });
    }
  }
}

function populateStockSupplierFilterOptions() {
  const sel = document.getElementById('stockSupplierSelect');
  if (!sel) return;
  const prevVal = sel.value || 'todos';
  const suppliers = Array.from(new Set(
    products.map(p => String(p.supplier || '').trim()).filter(Boolean)
  )).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  sel.innerHTML = `<option value="todos">Todos os fornecedores</option>` + suppliers.map(s => `<option value="${s}">${s}</option>`).join('');
  if (Array.from(sel.options).some(o => o.value === prevVal)) {
    sel.value = prevVal;
  }
}

function initStockModule() {
  ensureStockSegmentedFiltersBar();
  const overlay = document.getElementById('productModalOverlay');
  const form = document.getElementById('formNewProduct');
  const btnOpenNew = document.getElementById('btnOpenNewProductModal');

  if (btnOpenNew && !btnOpenNew.dataset.gmBound) {
    btnOpenNew.dataset.gmBound = 'true';
    btnOpenNew.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      openNewProductModal();
    }, true);
  }

  document.getElementById('btnCloseProductModal')?.addEventListener('click', () => overlay?.classList.remove('active'));
  document.getElementById('btnCancelProductModal')?.addEventListener('click', () => overlay?.classList.remove('active'));

  document.getElementById('btnDeleteProductInModal')?.addEventListener('click', () => {
    const editId = document.getElementById('editProdId')?.value;
    if (!editId || !hasStockAccess()) return;
    if (!confirm('Deseja realmente excluir este item do estoque?')) return;
    products = products.filter(p => p.id !== editId);
    saveAll(); renderAll(); overlay?.classList.remove('active'); showToast('Item removido do estoque!');
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!hasStockAccess()) return showToast('Você não tem permissão para alterar o estoque.');
    const editId = document.getElementById('editProdId')?.value;
    const name = document.getElementById('prodName')?.value.trim();
    const supplier = document.getElementById('prodSupplier')?.value.trim() || 'Fornecedor Padrão';
    const imei = document.getElementById('prodImei')?.value.trim();
    const expiry = document.getElementById('prodExpiry')?.value || '';
    const condition = document.getElementById('prodCondition')?.value || 'Importado';
    const battery = document.getElementById('prodBattery')?.value.trim();
    const cost = parseFloat(document.getElementById('prodCost')?.value) || 0;
    const price = parseFloat(document.getElementById('prodPrice')?.value) || 0;
    const qty = Math.max(0, parseInt(document.getElementById('prodQty')?.value, 10) || 0);

    if (editId) {
      const existing = products.find(p => p.id === editId);
      if (existing) {
        existing.name = name;
        existing.supplier = supplier;
        existing.imei = imei;
        existing.expiry = expiry;
        existing.condition = condition;
        existing.battery = battery;
        existing.cost = cost;
        existing.price = price;
        existing.qty = qty;
        pushStockToNuvemshop(existing);
      }
      showToast('Fragrância atualizada!');
    } else {
      const newProd = { id: 'PRD-' + String(products.length + 1).padStart(3, '0'), name, supplier, imei, expiry, condition, battery, cost, price, qty, nuvemId: '', nuvemVarId: '' };
      products.unshift(newProd);
      pushStockToNuvemshop(newProd);
      showToast('Fragrância cadastrada!');
    }
    saveAll(); renderAll(); overlay?.classList.remove('active');
  });

  document.getElementById('stockSearchInput')?.addEventListener('input', renderStock);
  document.getElementById('stockConditionFilter')?.addEventListener('change', renderStock);
}

window.openEditProductModal = function (prodId) {
  if (!hasStockAccess()) return showToast('Você não tem permissão para editar o estoque.');
  const p = products.find(item => item.id === prodId);
  if (!p) return;
  if (document.getElementById('editProdId')) document.getElementById('editProdId').value = p.id;
  if (document.getElementById('productModalTitle')) document.getElementById('productModalTitle').innerHTML = `<i class="ph ph-pencil-simple"></i> Editar Fragrância (${p.id})`;
  if (document.getElementById('prodName')) document.getElementById('prodName').value = p.name;
  if (document.getElementById('prodSupplier')) document.getElementById('prodSupplier').value = p.supplier || '';
  if (document.getElementById('prodImei')) document.getElementById('prodImei').value = p.imei || '';
  if (document.getElementById('prodExpiry')) document.getElementById('prodExpiry').value = p.expiry || '';
  if (document.getElementById('prodCondition')) document.getElementById('prodCondition').value = p.condition || 'Importado';
  if (document.getElementById('prodBattery')) document.getElementById('prodBattery').value = p.battery || '';
  if (document.getElementById('prodCost')) document.getElementById('prodCost').value = p.cost;
  if (document.getElementById('prodPrice')) document.getElementById('prodPrice').value = p.price;
  if (document.getElementById('prodQty')) document.getElementById('prodQty').value = p.qty;
  const delBtn = document.getElementById('btnDeleteProductInModal');
  if (delBtn) delBtn.style.display = 'inline-flex';
  document.getElementById('productModalOverlay')?.classList.add('active');
};

function renderStock() {
  ensureStockSegmentedFiltersBar();
  populateStockSupplierFilterOptions();

  const canManage = hasStockAccess();
  const tbody = document.getElementById('tableStockList');
  if (!tbody) return;

  const totalUnits = products.reduce((acc, p) => acc + (Number(p.qty) || 0), 0);
  const totalCost = products.reduce((acc, p) => acc + (Number(p.cost || 0) * (Number(p.qty) || 0)), 0);
  const totalSale = products.reduce((acc, p) => acc + (Number(p.price || 0) * (Number(p.qty) || 0)), 0);
  const decantsCount = products.filter(p => isDecantProduct(p) && (Number(p.qty) || 0) > 0).length;

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('stockTotalUnits', totalUnits);
  setTxt('stockTotalCost', canManage ? fmtBRL(totalCost) : 'Restrito');
  setTxt('stockTotalSale', canManage ? fmtBRL(totalSale) : 'Restrito');
  setTxt('stockTotalProfit', canManage ? fmtBRL(totalSale - totalCost) : 'Restrito');
  setTxt('stockDecantsCount', decantsCount);

  const term = (document.getElementById('stockSearchInput')?.value || '').toLowerCase();
  const cond = document.getElementById('stockConditionFilter')?.value || 'todos';
  const supSelected = document.getElementById('stockSupplierSelect')?.value || 'todos';

  const filtered = products.filter(p => {
    const qtyNum = Number(p.qty) || 0;
    const costNum = Number(p.cost) || 0;
    const supStr = String(p.supplier || '').trim();
    const isDecant = isDecantProduct(p);
    const isExpiring = isExpiringOrExpiredProduct(p);

    const matchTerm = String(p.name || '').toLowerCase().includes(term)
      || String(p.imei || '').toLowerCase().includes(term)
      || String(p.id || '').toLowerCase().includes(term)
      || supStr.toLowerCase().includes(term);

    const matchCond = cond === 'todos' || p.condition === cond;
    const matchSupSelect = supSelected === 'todos' || supStr === supSelected;
    const matchInStock = stockOnlyInStockFilter === 'no' || qtyNum > 0;
    const matchSupFlag = stockSupplierFilter === 'all'
      || (stockSupplierFilter === 'yes' && supStr.length > 0 && supStr.toLowerCase() !== 'sem fornecedor')
      || (stockSupplierFilter === 'no' && (!supStr || supStr.toLowerCase() === 'sem fornecedor'));
    const matchLowStock = stockLowStockFilter === 'no' || (qtyNum > 0 && qtyNum <= 2);
    const matchFormat = stockFormatFilter === 'all'
      || (stockFormatFilter === 'decant' && isDecant)
      || (stockFormatFilter === 'bottle' && !isDecant);
    const matchExpiry = stockExpiryAlertFilter === 'all' || isExpiring;
    const matchCost = stockHasCostFilter === 'all'
      || (stockHasCostFilter === 'yes' && costNum > 0)
      || (stockHasCostFilter === 'no' && costNum <= 0);

    return matchTerm && matchCond && matchSupSelect && matchInStock
      && matchSupFlag && matchLowStock && matchFormat && matchExpiry && matchCost;
  });

  renderStockFilteredTail(filtered, tbody);
}

// ============================================================================
// MÓDULO DE TROCAS & DEVOLUÇÕES (RMA)
// ============================================================================
function initRmaModule() {
  const overlay = document.getElementById('rmaModalOverlay');
  const form = document.getElementById('formNewRma');
  const saleSel = document.getElementById('rmaSaleSelect');

  document.getElementById('btnOpenNewRmaModal')?.addEventListener('click', () => { form?.reset(); overlay?.classList.add('active'); });
  document.getElementById('btnCloseRmaModal')?.addEventListener('click', () => overlay?.classList.remove('active'));
  document.getElementById('btnCancelRmaModal')?.addEventListener('click', () => overlay?.classList.remove('active'));

  saleSel?.addEventListener('change', () => {
    const s = sales.find(item => String(item.id) === String(saleSel.value));
    if (s) {
      if (document.getElementById('rmaClientName')) document.getElementById('rmaClientName').value = s.client || '';
      if (document.getElementById('rmaProductModel')) document.getElementById('rmaProductModel').value = s.items || '';
    }
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const saleId = saleSel?.value || 'AVULSO';
    const newRma = {
      cod: 'RMA-' + (301 + rmaList.length),
      saleId,
      clientName: document.getElementById('rmaClientName')?.value.trim().toUpperCase() || '',
      deviceModel: document.getElementById('rmaProductModel')?.value.trim() || '',
      reason: document.getElementById('rmaReason')?.value || 'Troca por outra fragrância',
      notes: document.getElementById('rmaNotes')?.value.trim() || '',
      status: 'Em Análise'
    };
    rmaList.unshift(newRma);
    saveAll();
    renderRma();
    overlay?.classList.remove('active');
    showToast(`Solicitação ${newRma.cod} registrada!`);
  });
}

function renderRma() {
  const tbody = document.getElementById('tableRmaList');
  if (tbody) tbody.innerHTML = rmaList.map(r => `<tr><td><strong>${r.cod}</strong></td><td>#${r.saleId}</td><td>${r.clientName}</td><td>${r.deviceModel}</td><td>${r.reason}</td><td><span class="badge-tag ${r.status === 'Concluído' ? 'badge-receita' : 'badge-warning'}">${r.status}</span></td><td>${r.status !== 'Concluído' ? `<button type="button" class="btn-sm btn-green" onclick="completeRma('${r.cod}')">Concluir</button>` : '-'}</td></tr>`).join('');
}

window.completeRma = function (cod) {
  const r = rmaList.find(item => item.cod === cod);
  if (!r) return;
  r.status = 'Concluído';
  saveAll(); renderRma(); showToast(`Troca/devolução ${cod} concluída!`);
};

function initCashAndTools() {
  const cashOverlay = document.getElementById('cashMoveModalOverlay');
  document.getElementById('btnOpenCashMoveModal')?.addEventListener('click', () => cashOverlay?.classList.add('active'));
  document.getElementById('btnCloseCashMoveModal')?.addEventListener('click', () => cashOverlay?.classList.remove('active'));
  document.getElementById('btnCancelCashMoveModal')?.addEventListener('click', () => cashOverlay?.classList.remove('active'));

  document.getElementById('formCashMove')?.addEventListener('submit', (e) => {
    e.preventDefault();
    cashMoves.unshift({ date: getNowBrDateTime(), type: document.getElementById('cashMoveType')?.value, reason: document.getElementById('cashMoveReason')?.value, amount: parseFloat(document.getElementById('cashMoveAmount')?.value) || 0 });
    saveAll(); cashOverlay?.classList.remove('active'); showToast('Movimentação registrada!');
  });

  document.getElementById('btnSaveCommissionRate')?.addEventListener('click', () => {
    const seller = document.getElementById('commSellerSelect')?.value;
    const rate = parseFloat(document.getElementById('commRateInput')?.value) || 0;
    if (seller) { sellerCommissionRates[seller] = rate; saveAll(); showToast(`Comissão de ${seller} ajustada para ${rate}%!`); }
  });

  document.getElementById('btnExportCsv')?.addEventListener('click', () => {
    const csv = ['ID,Cliente,Data,Canal,Pagamento,Total'].concat(sales.map(s => `"${s.id}","${s.client}","${s.date}","${s.type}","${s.payment}","${s.total}"`)).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' })); a.download = 'vendas_grupo_mister.csv'; a.click();
    showToast('CSV exportado!');
  });

  document.getElementById('btnResetDemoData')?.addEventListener('click', () => {
    if (!confirm('Restaurar dados padrão?')) return;
    products = [...DEFAULT_PRODUCTS]; clients = [...DEFAULT_CLIENTS]; sales = [...DEFAULT_SALES]; warranties = [...DEFAULT_WARRANTIES]; quotes = [...DEFAULT_QUOTES]; finEntries = [...DEFAULT_FINANCE]; rmaList = [...DEFAULT_RMA]; cashMoves = [];
    saveAll(); renderAll(); showToast('Dados restaurados!');
  });

  const recOverlay = document.getElementById('receiptModalOverlay');
  document.getElementById('btnCloseReceiptModal')?.addEventListener('click', () => recOverlay?.classList.remove('active'));
  document.getElementById('btnCloseReceiptFooter')?.addEventListener('click', () => recOverlay?.classList.remove('active'));
  document.getElementById('btnPrintReceipt')?.addEventListener('click', () => window.print());
}

window.openReceiptModal = function (saleId) {
  const s = sales.find(item => String(item.id) === String(saleId));
  if (!s) return;
  const body = document.getElementById('receiptModalBody');
  if (body) {
    body.innerHTML = `<div style="font-family:monospace; background:#0b0f17; padding:1rem; border-radius:8px; border:1px dashed var(--border);"><h4>GRUPO MISTER PERFUMARIA</h4><p>Pedido: #${s.id} • ${s.date}<br>Cliente: ${s.client}<br>Canal: ${s.type}<br>Pagamento: ${s.payment}<br>Status: ${s.orderStatus || 'Em Separação'}</p><hr style="border-color:var(--border); margin:0.5rem 0;"><p><strong>Itens:</strong> ${s.items}</p>${s.trackingCode ? `<p><strong>Rastreio:</strong> ${s.trackingCode}</p>` : ''}${s.observation ? `<p><strong>Obs:</strong> ${s.observation}</p>` : ''}<hr style="border-color:var(--border); margin:0.5rem 0;"><h3>TOTAL: ${fmtBRL(s.total)}</h3></div>`;
  }
  document.getElementById('receiptModalOverlay')?.classList.add('active');
};

// ============================================================================
// MELHOR ENVIO (API OFICIAL / BACKEND)
// ============================================================================
function getMelhorEnvioEnv() {
  const host = String(window.location?.hostname || '').toLowerCase();
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local');
  const saved = (localStorage.getItem('gm_melhor_envio_env') || '').toLowerCase();
  if (saved === 'sandbox' || saved === 'production') return saved;
  return isLocal ? 'sandbox' : 'production';
}

function getMelhorEnvioAuthHeaders() {
  const base = typeof getAuthHeaders === 'function' ? getAuthHeaders() : { 'Content-Type': 'application/json' };
  const env = getMelhorEnvioEnv();
  return {
    ...base,
    'X-Melhor-Envio-Env': env,
    'X-ME-Env': env
  };
}

function getMelhorEnvioItemsFromSale(sale) {
  const raw = Array.isArray(sale?.rawItems) && sale.rawItems.length > 0
    ? sale.rawItems
    : parseSaleItemsStringToArray(sale?.items || '');

  if (!raw.length) {
    return [{
      name: sale?.items || 'Produto Grupo Mister',
      quantity: 1,
      unitary_value: Number(sale?.total || 0)
    }];
  }

  return raw.map((it) => ({
    name: String(it.name || 'Produto Grupo Mister').trim(),
    quantity: Math.max(1, parseInt(it.qty, 10) || 1),
    unitary_value: Number(it.price || 0)
  }));
}

function resolveMelhorEnvioPayloadForSale(sale) {
  const clientName = String(sale?.client || 'CONSUMIDOR BALCÃO').trim();
  const matchedClient = Array.isArray(clients)
    ? clients.find(c => String(c.name || '').trim().toLowerCase() === clientName.toLowerCase())
    : null;

  const cepRaw = String(matchedClient?.cep || '').replace(/\D/g, '');
  const destCep = cepRaw.length === 8 ? cepRaw : '13201000';

  const items = getMelhorEnvioItemsFromSale(sale);
  const totalQty = items.reduce((acc, it) => acc + (Number(it.quantity) || 1), 0);
  const totalValue = items.reduce((acc, it) => acc + ((Number(it.quantity) || 1) * (Number(it.unitary_value) || 0)), 0)
    || Number(sale?.total || 0);

  return {
    saleId: String(sale?.id || ''),
    orderId: String(sale?.id || ''),
    from: {
      postal_code: '13201000',
      name: 'GRUPO MISTER',
      city: 'Jundiaí',
      state_abbr: 'SP'
    },
    to: {
      postal_code: destCep,
      name: clientName,
      phone: String(matchedClient?.phone || sale?.phone || '').replace(/\D/g, ''),
      address: String(matchedClient?.street || ''),
      number: String(matchedClient?.number || 'S/N'),
      complement: String(matchedClient?.complement || ''),
      district: String(matchedClient?.neighborhood || ''),
      city: String(matchedClient?.city || 'Jundiaí'),
      state_abbr: String(matchedClient?.state || 'SP')
    },
    products: items.map((it, idx) => ({
      id: `${sale?.id || 'ITEM'}-${idx + 1}`,
      name: it.name,
      quantity: it.quantity,
      unitary_value: it.unitary_value,
      weight: 0.25,
      width: 12,
      height: 8,
      length: 16
    })),
    package: {
      weight: Math.max(0.2, Number((totalQty * 0.25).toFixed(2))),
      width: 12,
      height: Math.max(6, Math.min(30, totalQty * 4 + 4)),
      length: 16
    },
    insurance_value: Number(totalValue.toFixed(2)),
    options: {
      receipt: false,
      own_hand: false,
      collect: false
    }
  };
}

function applyMelhorEnvioResponseToSale(sale, data) {
  if (!sale || !data || typeof data !== 'object') return;
  const shipment = data.shipment || data.order || data;

  const code = String(
    shipment.tracking_code ||
    shipment.tracking ||
    shipment.melhorenvio_tracking ||
    data.tracking_code ||
    ''
  ).trim().toUpperCase();

  const meId = String(
    shipment.id ||
    shipment.melhorenvio_id ||
    shipment.protocol ||
    data.id ||
    ''
  ).trim();

  if (code) {
    sale.trackingCode = code;
  }
  if (meId) {
    sale.melhorEnvioId = meId;
  }
  sale.melhorEnvioSyncedAt = getNowBrDateTime();
}

window.sendSaleToMelhorEnvio = async function (saleId) {
  const sale = Array.isArray(sales)
    ? sales.find(s => String(s.id) === String(saleId))
    : null;
  if (!sale) {
    if (typeof showToast === 'function') showToast('Pedido não encontrado para envio ao Melhor Envio.');
    return null;
  }

  const payload = resolveMelhorEnvioPayloadForSale(sale);
  const endpoints = [
    `${BACKEND_API_URL}/api/melhorenvio/cart`,
    `${BACKEND_API_URL}/api/melhorenvio/shipments`
  ];

  let lastError = 'Não foi possível enviar para o Melhor Envio.';

  for (const url of endpoints) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: getMelhorEnvioAuthHeaders(),
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        applyMelhorEnvioResponseToSale(sale, data);
        if (typeof saveAll === 'function') saveAll();
        if (typeof renderAll === 'function') renderAll();
        if (typeof showToast === 'function') {
          showToast(
            sale.trackingCode
              ? `Pedido #${sale.id} enviado ao Melhor Envio! Rastreio: ${sale.trackingCode}`
              : `Pedido #${sale.id} enviado ao Melhor Envio com sucesso!`
          );
        }
        return data;
      }

      if (res.status !== 404) {
        lastError = data.error || data.message || `Falha no Melhor Envio (${res.status}).`;
        break;
      }
    } catch (_) {
      lastError = 'Erro de conexão com o backend do Melhor Envio.';
    }
  }

  if (typeof showToast === 'function') showToast(lastError);
  return null;
};

// ============================================================================
// VISÃO GERAL MR (KPIs, FILTROS & EXTRATO)
// ============================================================================
(function () {
  function parsePtBrDate(str) {
    if (!str) return null;
    if (str instanceof Date) return isNaN(str.getTime()) ? null : str;
    const s = String(str).trim();

    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      const d = new Date(s.slice(0, 10) + 'T12:00:00');
      return isNaN(d.getTime()) ? null : d;
    }

    const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (m) {
      const d = new Date(`${m[3]}-${m[2]}-${m[1]}T12:00:00`);
      return isNaN(d.getTime()) ? null : d;
    }

    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }

  function parseCurrency(val) {
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    if (!val) return 0;
    const cleaned = String(val)
      .replace(/\s+/g, '')
      .replace(/R\$/gi, '')
      .replace(/\./g, '')
      .replace(',', '.');
    const n = parseFloat(cleaned);
    return isNaN(n) ? 0 : n;
  }

  function formatBRL(val) {
    const n = Number(val) || 0;
    return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function formatDateBR(d) {
    if (!d) return '—';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  function getDefaultItems() {
    if (Array.isArray(window.__MR_EXTRATO_ITEMS__) && window.__MR_EXTRATO_ITEMS__.length > 0) {
      return window.__MR_EXTRATO_ITEMS__;
    }
    if (typeof finEntries !== 'undefined' && Array.isArray(finEntries) && finEntries.length > 0) {
      return finEntries;
    }
    return [];
  }

  function normalizeItem(raw, idx) {
    const tipoRaw = String(raw.tipo || raw.type || raw.natureza || '').toLowerCase();
    const valorNum = parseCurrency(raw.valor ?? raw.amount ?? raw.total ?? 0);
    let tipo = 'entrada';
    if (
      tipoRaw.includes('saida') ||
      tipoRaw.includes('saída') ||
      tipoRaw.includes('despesa') ||
      tipoRaw.includes('pagar') ||
      valorNum < 0
    ) {
      tipo = 'saida';
    }

    const statusRaw = String(raw.status || raw.situacao || 'pago').toLowerCase();
    const status = (statusRaw.includes('pend') || statusRaw.includes('aberto') || statusRaw.includes('aguard'))
      ? 'pendente'
      : 'pago';

    const dataObj = parsePtBrDate(raw.data || raw.date || raw.dataCriacao || raw.createdAt);

    return {
      id: raw.id || `MR-${idx + 1}`,
      dataObj,
      dataLabel: dataObj ? formatDateBR(dataObj) : (raw.data || raw.date || '—'),
      descricao: raw.descricao || raw.description || raw.titulo || raw.cliente || raw.fornecedor || 'Lançamento MR',
      categoria: raw.categoria || raw.category || raw.origem || 'Geral',
      tipo,
      status,
      valor: Math.abs(valorNum)
    };
  }

  function getFiltrosAtuais() {
    const dtIniEl = document.getElementById('mr-data-inicio');
    const dtFimEl = document.getElementById('mr-data-fim');
    const tipoEl = document.getElementById('mr-filtro-tipo');
    const statusEl = document.getElementById('mr-filtro-status');
    const buscaEl = document.getElementById('mr-busca-extrato');

    let dtIni = dtIniEl?.value ? parsePtBrDate(dtIniEl.value) : null;
    let dtFim = dtFimEl?.value ? parsePtBrDate(dtFimEl.value) : null;

    if (dtIni) dtIni.setHours(0, 0, 0, 0);
    if (dtFim) dtFim.setHours(23, 59, 59, 999);

    return {
      dtIni,
      dtFim,
      tipo: (tipoEl?.value || 'todos').toLowerCase(),
      status: (statusEl?.value || 'todos').toLowerCase(),
      busca: (buscaEl?.value || '').trim().toLowerCase()
    };
  }

  function atualizarVisaoGeralMR(itensFonte) {
    const rawList = Array.isArray(itensFonte) ? itensFonte : getDefaultItems();
    const normalizados = rawList.map(normalizeItem);
    const filtros = getFiltrosAtuais();

    const filtrados = normalizados.filter((item) => {
      if (filtros.dtIni && item.dataObj && item.dataObj < filtros.dtIni) return false;
      if (filtros.dtFim && item.dataObj && item.dataObj > filtros.dtFim) return false;

      if (filtros.tipo === 'entradas' || filtros.tipo === 'entrada' || filtros.tipo === 'receita') {
        if (item.tipo !== 'entrada') return false;
      } else if (filtros.tipo === 'saidas' || filtros.tipo === 'saída' || filtros.tipo === 'saida' || filtros.tipo === 'despesa') {
        if (item.tipo !== 'saida') return false;
      }

      if (filtros.status !== 'todos' && item.status !== filtros.status) return false;

      if (filtros.busca) {
        const alvo = `${item.descricao} ${item.categoria} ${item.dataLabel} ${item.valor}`.toLowerCase();
        if (!alvo.includes(filtros.busca)) return false;
      }

      return true;
    });

    let totalEntradas = 0;
    let totalSaidas = 0;
    let totalPendente = 0;

    for (const it of filtrados) {
      if (it.tipo === 'entrada') totalEntradas += it.valor;
      else totalSaidas += it.valor;
      if (it.status === 'pendente') totalPendente += it.valor;
    }

    const saldoLiquido = totalEntradas - totalSaidas;
    const ticketMedio = filtrados.length > 0 ? totalEntradas / filtrados.length : 0;

    const setMetric = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    setMetric('metric-faturamento', formatBRL(totalEntradas));
    setMetric('metric-entradas', formatBRL(totalEntradas));
    setMetric('metric-saidas', formatBRL(totalSaidas));
    setMetric('metric-saldo', formatBRL(saldoLiquido));
    setMetric('metric-pendente', formatBRL(totalPendente));
    setMetric('metric-ticket', formatBRL(ticketMedio));
    setMetric('metric-qtd-lancamentos', String(filtrados.length));

    const tbody =
      document.getElementById('mr-extrato-tbody') ||
      document.querySelector('#visao-geral-mr tbody') ||
      document.querySelector('[data-mr-extrato] tbody');

    if (tbody) {
      if (filtrados.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" style="text-align:center; padding:18px; color:#8b949e;">
              Nenhum lançamento encontrado para os filtros selecionados.
            </td>
          </tr>
        `;
      } else {
        tbody.innerHTML = filtrados
          .map((it) => {
            const isEntrada = it.tipo === 'entrada';
            const sinal = isEntrada ? '+' : '-';
            const corValor = isEntrada ? '#3fb950' : '#f85149';
            const badgeTipo = isEntrada
              ? `<span style="background:rgba(63,185,80,0.15);color:#3fb950;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;">Entrada</span>`
              : `<span style="background:rgba(248,81,73,0.15);color:#f85149;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;">Saída</span>`;
            const badgeStatus = it.status === 'pago'
              ? `<span style="background:rgba(56,139,253,0.15);color:#58a6ff;padding:2px 8px;border-radius:999px;font-size:12px;">Pago</span>`
              : `<span style="background:rgba(210,153,34,0.15);color:#d29922;padding:2px 8px;border-radius:999px;font-size:12px;">Pendente</span>`;

            return `
              <tr>
                <td>${it.dataLabel}</td>
                <td>${it.descricao}</td>
                <td>${it.categoria}</td>
                <td>${badgeTipo} ${badgeStatus}</td>
                <td style="text-align:right;font-weight:600;color:${corValor};">${sinal} ${formatBRL(it.valor)}</td>
              </tr>
            `;
          })
          .join('');
      }
    }
  }

  function bindEventos() {
    const idsFiltro = ['mr-data-inicio', 'mr-data-fim', 'mr-filtro-tipo', 'mr-filtro-status', 'mr-busca-extrato'];
    idsFiltro.forEach((id) => {
      const el = document.getElementById(id);
      if (el && !el.dataset.mrBound) {
        el.dataset.mrBound = '1';
        el.addEventListener('input', () => atualizarVisaoGeralMR());
        el.addEventListener('change', () => atualizarVisaoGeralMR());
      }
    });

    const btnLimpar = document.getElementById('mr-btn-limpar-filtros');
    if (btnLimpar && !btnLimpar.dataset.mrBound) {
      btnLimpar.dataset.mrBound = '1';
      btnLimpar.addEventListener('click', () => {
        idsFiltro.forEach((id) => {
          const el = document.getElementById(id);
          if (!el) return;
          if (el.tagName === 'SELECT') el.value = 'todos';
          else el.value = '';
        });
        atualizarVisaoGeralMR();
      });
    }

    document.addEventListener('mr:dados-atualizados', (ev) => {
      atualizarVisaoGeralMR(ev.detail);
    });
  }

  window.atualizarVisaoGeralMR = atualizarVisaoGeralMR;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      bindEventos();
      atualizarVisaoGeralMR();
    });
  } else {
    bindEventos();
    atualizarVisaoGeralMR();
  }
})();
// =========================================================================
// MÓDULO FINANCEIRO, VENCIMENTOS E NOTIFICAÇÕES — GRUPO MISTER
// =========================================================================

const GM_FIN_KEYS = {
  entries: 'gm_finance_entries',
  control: 'gm_finance_control_items',
  suppliers: 'gm_finance_suppliers',
  itemCosts: 'gm_finance_item_costs'
};

function gmReadJson(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch (_) {
    return fallback;
  }
}

function gmWriteJson(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

function gmFormatCurrency(val) {
  return Number(val || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

function gmFormatDateBr(isoDate) {
  if (!isoDate) return '—';
  const str = String(isoDate).trim();
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return str;
}

function gmTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function gmNextMonthIso(isoDateStr) {
  if (!isoDateStr) return '';
  const parts = String(isoDateStr).split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return '';
  const [year, monthIndex, day] = [parts[0], parts[1], parts[2]];
  // monthIndex é 1..12; em JS Date(year, monthIndex, 0) seria fim do mês atual,
  // então Date(year, monthIndex, day) já avança 1 mês e ajusta dias como 31 -> fev
  const candidate = new Date(year, monthIndex, day);
  const targetMonth = (monthIndex % 12); // 0..11 do mês seguinte
  if (candidate.getMonth() !== targetMonth) {
    // Ex.: 31 de jan -> 28/29 de fev
    const lastDayNextMonth = new Date(year, monthIndex + 1, 0);
    return `${lastDayNextMonth.getFullYear()}-${String(lastDayNextMonth.getMonth() + 1).padStart(2, '0')}-${String(lastDayNextMonth.getDate()).padStart(2, '0')}`;
  }
  return `${candidate.getFullYear()}-${String(candidate.getMonth() + 1).padStart(2, '0')}-${String(candidate.getDate()).padStart(2, '0')}`;
}

function gmOpenOverlay(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
}

function gmCloseOverlay(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('active');
}

function updateFinanceItemCostPreview() {
  const qty = Number(document.getElementById('finItemCostQty')?.value || 1);
  const unit = Number(document.getElementById('finItemCostValue')?.value || 0);
  const el = document.getElementById('finItemCostTotalPreview');
  if (el) {
    el.textContent = gmFormatCurrency(qty * unit);
  }
}

// --- ABERTURA DOS MODAIS ---

function openGmFinanceAddModal() {
  const form = document.getElementById('formGmFinanceAdd');
  if (form) form.reset();

  const dateEl = document.getElementById('gmFinDate');
  const dueEl = document.getElementById('gmFinDueDate');
  const alertEl = document.getElementById('gmFinAlertDays');
  const statusEl = document.getElementById('gmFinStatus');
  const typeEl = document.getElementById('gmFinType');

  const today = gmTodayIso();
  if (dateEl) dateEl.value = today;
  if (dueEl) dueEl.value = today;
  if (alertEl) alertEl.value = '3';
  if (statusEl) statusEl.value = 'Pendente';
  if (typeEl) typeEl.value = 'Despesa';

  gmOpenOverlay('gmFinanceAddModalOverlay');
}

function openFinanceControlModal(kind = 'Custo Fixo', itemId = null) {
  const form = document.getElementById('formFinanceControl');
  if (form) form.reset();

  const editIdEl = document.getElementById('finCtrlEditId');
  const kindEl = document.getElementById('finCtrlKind');
  const titleEl = document.getElementById('financeControlModalTitle');
  const descEl = document.getElementById('finCtrlDesc');
  const catEl = document.getElementById('finCtrlCategory');
  const recEl = document.getElementById('finCtrlRecipient');
  const amtEl = document.getElementById('finCtrlAmount');
  const refDateEl = document.getElementById('finCtrlRefDate');
  const alertEl = document.getElementById('finCtrlAlertDays');
  const statusEl = document.getElementById('finCtrlStatus');
  const phoneEl = document.getElementById('finCtrlNotifyPhone');
  const recurEl = document.getElementById('finCtrlRecurringMonthly');
  const notesEl = document.getElementById('finCtrlNotes');

  const items = gmReadJson(GM_FIN_KEYS.control);
  const existing = itemId ? items.find(i => String(i.id) === String(itemId)) : null;

  const activeKind = existing ? (existing.kind || kind) : kind;
  if (editIdEl) editIdEl.value = existing ? existing.id : '';
  if (kindEl) kindEl.value = activeKind;
  if (titleEl) {
    titleEl.innerHTML = `<i class="ph ph-sliders-horizontal"></i> ${existing ? 'Editar' : 'Novo'} — ${activeKind}`;
  }

  if (existing) {
    if (descEl) descEl.value = existing.desc || '';
    if (catEl) catEl.value = existing.category || '';
    if (recEl) recEl.value = existing.recipient || '';
    if (amtEl) amtEl.value = existing.amount ?? '';
    if (refDateEl) refDateEl.value = existing.refDate || gmTodayIso();
    if (alertEl) alertEl.value = String(existing.alertDays ?? 3);
    if (statusEl) statusEl.value = existing.status || 'Pendente';
    if (phoneEl) phoneEl.value = existing.notifyPhone || '';
    if (recurEl) recurEl.checked = existing.recurringMonthly !== false;
    if (notesEl) notesEl.value = existing.notes || '';
  } else {
    if (refDateEl) refDateEl.value = gmTodayIso();
    if (alertEl) alertEl.value = '3';
    if (statusEl) statusEl.value = 'Pendente';
    if (recurEl) recurEl.checked = activeKind === 'Custo Fixo';
  }

  gmOpenOverlay('financeControlModalOverlay');
}

function openFinanceSupplierModal(supplierId = null) {
  const form = document.getElementById('formFinanceSupplier');
  if (form) form.reset();

  const suppliers = gmReadJson(GM_FIN_KEYS.suppliers);
  const existing = supplierId ? suppliers.find(s => String(s.id) === String(supplierId)) : null;

  document.getElementById('finSupEditId').value = existing ? existing.id : '';
  document.getElementById('finSupName').value = existing ? existing.name : '';
  document.getElementById('finSupCategory').value = existing ? (existing.category || '') : '';
  document.getElementById('finSupContact').value = existing ? (existing.contact || '') : '';
  document.getElementById('finSupPaymentKey').value = existing ? (existing.paymentKey || '') : '';
  document.getElementById('finSupLeadTime').value = existing ? (existing.leadTime || '') : '';
  document.getElementById('finSupNotes').value = existing ? (existing.notes || '') : '';

  gmOpenOverlay('financeSupplierModalOverlay');
}

function openFinanceItemCostModal(itemCostId = null) {
  const form = document.getElementById('formFinanceItemCost');
  if (form) form.reset();

  // Preenche select de produtos do estoque se existir variável global `stock` ou `products`
  const prodSelect = document.getElementById('finItemCostProductSelect');
  if (prodSelect) {
    const stockList = Array.isArray(window.stock) ? window.stock : (Array.isArray(window.products) ? window.products : []);
    prodSelect.innerHTML = `<option value="">— Item avulso / Insumo —</option>` +
      stockList.map(p => `<option value="${p.id || p.code || p.name}">${p.name || p.model || p.code}</option>`).join('');
  }

  // Preenche select de fornecedores
  const supSelect = document.getElementById('finItemCostSupplier');
  const suppliers = gmReadJson(GM_FIN_KEYS.suppliers);
  if (supSelect) {
    supSelect.innerHTML = `<option value="">Selecione um fornecedor...</option>` +
      suppliers.map(s => `<option value="${s.name}">${s.name}</option>`).join('');
  }

  const costs = gmReadJson(GM_FIN_KEYS.itemCosts);
  const existing = itemCostId ? costs.find(c => String(c.id) === String(itemCostId)) : null;

  document.getElementById('finItemCostEditId').value = existing ? existing.id : '';
  if (prodSelect && existing?.productId) prodSelect.value = existing.productId;
  document.getElementById('finItemCostName').value = existing ? existing.name : '';
  if (supSelect && existing?.supplier) supSelect.value = existing.supplier;
  document.getElementById('finItemCostUnit').value = existing ? (existing.unit || '') : 'unid.';
  document.getElementById('finItemCostQty').value = existing ? (existing.qty || 1) : 1;
  document.getElementById('finItemCostValue').value = existing ? (existing.unitCost ?? '') : '';
  document.getElementById('finItemCostDate').value = existing ? (existing.date || gmTodayIso()) : gmTodayIso();
  document.getElementById('finItemCostNotes').value = existing ? (existing.notes || '') : '';

  updateFinanceItemCostPreview();
  gmOpenOverlay('financeItemCostModalOverlay');
}

// --- CÁLCULO DE VENCIMENTO ---

function getDueStatusInfo(dueDateStr, alertDaysBefore = 3, status = 'Pendente') {
  if (!dueDateStr) return null;
  const normalizedStatus = String(status || '').toLowerCase();
  if (normalizedStatus === 'pago' || normalizedStatus === 'paid') return null;

  const match = String(dueDateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dueDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  dueDate.setHours(0, 0, 0, 0);

  const diffDays = Math.round((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const threshold = Number(alertDaysBefore ?? 3);

  if (diffDays < 0) {
    return {
      level: 'overdue',
      diffDays,
      badgeClass: 'badge-danger',
      label: `Atrasado ${Math.abs(diffDays)}d (${gmFormatDateBr(dueDateStr)})`
    };
  }
  if (diffDays === 0) {
    return {
      level: 'today',
      diffDays: 0,
      badgeClass: 'badge-danger',
      label: `Vence HOJE (${gmFormatDateBr(dueDateStr)})`
    };
  }
  if (diffDays <= threshold) {
    return {
      level: 'upcoming',
      diffDays,
      badgeClass: 'badge-warning',
      label: `Vence em ${diffDays}d (${gmFormatDateBr(dueDateStr)})`
    };
  }
  return null;
}

function collectAllFinanceAlerts() {
  const controlItems = gmReadJson(GM_FIN_KEYS.control);
  const finEntries = gmReadJson(GM_FIN_KEYS.entries);
  const alerts = [];

  controlItems.forEach(item => {
    const dueStr = item.refDate || item.dueDate;
    const info = getDueStatusInfo(dueStr, item.alertDays ?? 3, item.status);
    if (info) {
      alerts.push({
        id: item.id,
        source: 'control',
        kind: item.kind || 'Controle',
        desc: item.desc || 'Item Financeiro',
        category: item.category || item.kind || 'Controle',
        recipient: item.recipient || '',
        notifyPhone: item.notifyPhone || '',
        amount: Number(item.amount || 0),
        dueDate: dueStr,
        recurringMonthly: Boolean(item.recurringMonthly),
        ...info
      });
    }
  });

  finEntries.forEach(entry => {
    const dueStr = entry.dueDate || entry.date;
    const info = getDueStatusInfo(dueStr, entry.alertDays ?? 3, entry.status);
    if (info && entry.type === 'Despesa') {
      alerts.push({
        id: entry.id,
        source: 'entry',
        kind: entry.type,
        desc: entry.desc || 'Despesa',
        category: entry.category || 'Despesa',
        recipient: entry.recipient || '',
        notifyPhone: '',
        amount: Number(entry.amount || 0),
        dueDate: dueStr,
        recurringMonthly: Boolean(entry.recurringMonthly),
        ...info
      });
    }
  });

  alerts.sort((a, b) => a.diffDays - b.diffDays);
  return alerts;
}

// --- AÇÕES DE BAIXA, EDIÇÃO E EXCLUSÃO ---

function markFinanceControlAsPaid(itemId) {
  const items = gmReadJson(GM_FIN_KEYS.control);
  const idx = items.findIndex(i => String(i.id) === String(itemId));
  if (idx === -1) return;

  const current = items[idx];
  current.status = 'Pago';

  let generatedNext = false;
  if (current.recurringMonthly && current.refDate) {
    const nextIso = gmNextMonthIso(current.refDate);
    if (nextIso) {
      const alreadyExists = items.some(
        i => String(i.desc || '').trim().toLowerCase() === String(current.desc || '').trim().toLowerCase() &&
             i.refDate === nextIso
      );
      if (!alreadyExists) {
        items.push({
          ...current,
          id: 'FINCTRL-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
          refDate: nextIso,
          status: 'Pendente',
          createdAt: new Date().toISOString()
        });
        generatedNext = true;
      }
    }
  }

  gmWriteJson(GM_FIN_KEYS.control, items);
  renderAllFinanceModule();
  checkFinanceDueNotifications();

  if (typeof showToast === 'function') {
    showToast(
      generatedNext
        ? `Pago! Próximo vencimento agendado para ${gmFormatDateBr(gmNextMonthIso(current.refDate))}.`
        : 'Conta marcada como Paga!'
    );
  }
}

function deleteFinanceControlItem(itemId) {
  const items = gmReadJson(GM_FIN_KEYS.control).filter(i => String(i.id) !== String(itemId));
  gmWriteJson(GM_FIN_KEYS.control, items);
  renderAllFinanceModule();
  checkFinanceDueNotifications();
  if (typeof showToast === 'function') showToast('Item removido do controle financeiro.');
}

function deleteFinanceSupplier(supplierId) {
  const list = gmReadJson(GM_FIN_KEYS.suppliers).filter(s => String(s.id) !== String(supplierId));
  gmWriteJson(GM_FIN_KEYS.suppliers, list);
  renderAllFinanceModule();
  if (typeof showToast === 'function') showToast('Fornecedor removido.');
}

function deleteFinanceItemCost(costId) {
  const list = gmReadJson(GM_FIN_KEYS.itemCosts).filter(c => String(c.id) !== String(costId));
  gmWriteJson(GM_FIN_KEYS.itemCosts, list);
  renderAllFinanceModule();
  if (typeof showToast === 'function') showToast('Custo por item removido.');
}

// --- ENVIO DE LEMBRETE PARA A EQUIPE NO WHATSAPP ---

function sendFinanceDueSummaryWhatsApp(targetPhone = '') {
  const alerts = collectAllFinanceAlerts();
  if (alerts.length === 0) {
    if (typeof showToast === 'function') {
      showToast('Nenhuma conta pendente próxima do vencimento no momento.');
    }
    return;
  }

  let total = 0;
  const lines = alerts.map(a => {
    total += Number(a.amount || 0);
    const fav = a.recipient ? `\n  Favorecido: ${a.recipient}` : '';
    const obs = a.recurringMonthly ? '\n  Recorrência: Mensal' : '';
    return `• *${a.desc}* (${a.category})\n  Valor: *${gmFormatCurrency(a.amount)}* | ${a.label}${fav}${obs}`;
  });

  const message =
    `*GRUPO MISTER — Lembrete de Vencimentos*\n` +
    `Equipe Financeira, atenção aos pagamentos próximos:\n\n` +
    `${lines.join('\n\n')}\n\n` +
    `*Total a pagar:* *${gmFormatCurrency(total)}*`;

  const digits = String(targetPhone || '').replace(/\D/g, '');
  const phoneSegment = digits ? (digits.startsWith('55') ? digits : '55' + digits) : '';
  const url = phoneSegment
    ? `https://wa.me/${phoneSegment}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;

  window.open(url, '_blank');
}

// --- RENDERIZAÇÃO DAS TABELAS E MÉTRICAS ---

function renderFinanceEntriesTable() {
  const tbody = document.getElementById('tableFinEntries');
  if (!tbody) return;

  const entries = gmReadJson(GM_FIN_KEYS.entries);
  if (entries.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:var(--text-muted);">Nenhum lançamento financeiro registrado.</td></tr>`;
    return;
  }

  tbody.innerHTML = entries.map(e => {
    const dueInfo = e.type === 'Despesa'
      ? getDueStatusInfo(e.dueDate, e.alertDays ?? 3, e.status)
      : null;

    const dueCell = e.dueDate
      ? `<div>${gmFormatDateBr(e.dueDate)}</div>${dueInfo ? `<span class="badge-tag ${dueInfo.badgeClass}" style="font-size:0.68rem;">${dueInfo.label}</span>` : ''}`
      : '—';

    const typeBadge = e.type === 'Receita'
      ? `<span class="badge-tag badge-info">Receita</span>`
      : `<span class="badge-tag badge-warning">Despesa</span>`;

    const obsParts = [e.recipient ? `Fav.: ${e.recipient}` : '', e.payMethod || '', e.notes || ''].filter(Boolean);

    return `
      <tr>
        <td>${e.code || e.id}</td>
        <td>${gmFormatDateBr(e.date)}</td>
        <td>${dueCell}</td>
        <td><strong>${e.desc}</strong>${e.recurringMonthly ? ` <small style="color:var(--text-muted);">(Mensal)</small>` : ''}</td>
        <td>${e.category || '—'}</td>
        <td>${typeBadge}</td>
        <td><strong>${gmFormatCurrency(e.amount)}</strong></td>
        <td>${e.status || 'Pendente'}</td>
        <td>${obsParts.join(' • ') || '—'}</td>
      </tr>
    `;
  }).join('');
}

function renderFinanceControlTables() {
  const items = gmReadJson(GM_FIN_KEYS.control);

  const fixed = items.filter(i => i.kind === 'Custo Fixo');
  const variable = items.filter(i => i.kind === 'Custo Variável');
  const other = items.filter(i => i.kind !== 'Custo Fixo' && i.kind !== 'Custo Variável');

  const sumBy = arr => arr.reduce((acc, i) => acc + Number(i.amount || 0), 0);

  const elFixed = document.getElementById('finCtrlMetricFixed');
  const elVar = document.getElementById('finCtrlMetricVariable');
  const elRes = document.getElementById('finCtrlMetricReserve');
  const elSup = document.getElementById('finCtrlMetricSuppliers');
  const elItemCount = document.getElementById('finCtrlMetricItemCostsCount');

  if (elFixed) elFixed.textContent = gmFormatCurrency(sumBy(fixed));
  if (elVar) elVar.textContent = gmFormatCurrency(sumBy(variable));
  if (elRes) elRes.textContent = gmFormatCurrency(sumBy(other));

  const suppliers = gmReadJson(GM_FIN_KEYS.suppliers);
  const itemCosts = gmReadJson(GM_FIN_KEYS.itemCosts);
  if (elSup) elSup.textContent = String(suppliers.length);
  if (elItemCount) elItemCount.textContent = `${itemCosts.length} custo(s) por item`;

  const buildControlRow = (item, showChannelCol = false) => {
    const dueInfo = getDueStatusInfo(item.refDate, item.alertDays ?? 3, item.status);
    const dueText = item.refDate ? gmFormatDateBr(item.refDate) : '—';
    const alertText = dueInfo
      ? `<span class="badge-tag ${dueInfo.badgeClass}">${dueInfo.label}</span>`
      : `<small style="color:var(--text-muted);">${item.alertDays ?? 3}d antes</small>`;

    const subInfo = [
      item.recipient ? `Fav.: ${item.recipient}` : '',
      item.recurringMonthly ? 'Mensal' : '',
      item.notes || ''
    ].filter(Boolean).join(' • ');

    const descCol = showChannelCol
      ? `<strong>${item.desc}</strong>${subInfo ? `<br><small style="color:var(--text-muted);">${subInfo}</small>` : ''}`
      : `<strong>${item.desc}</strong>${subInfo ? `<br><small style="color:var(--text-muted);">${subInfo}</small>` : ''}`;

    const payBtn = String(item.status || '').toLowerCase() !== 'pago'
      ? `<button type="button" class="btn-sm btn-green" onclick="markFinanceControlAsPaid('${item.id}')" title="Marcar como Pago">Pago</button>`
      : '';

    const waBtn = item.notifyPhone
      ? `<button type="button" class="btn-sm" onclick="sendFinanceDueSummaryWhatsApp('${item.notifyPhone}')" title="Avisar no WhatsApp"><i class="ph ph-whatsapp-logo"></i></button>`
      : '';

    return `
      <tr>
        <td>${descCol}</td>
        <td>${item.category || '—'}</td>
        <td>${dueText}</td>
        <td>${alertText}</td>
        <td>${item.status || 'Pendente'}</td>
        <td><strong>${gmFormatCurrency(item.amount)}</strong></td>
        <td style="white-space:nowrap; display:flex; gap:0.25rem;">
          ${payBtn}
          ${waBtn}
          <button type="button" class="btn-sm" onclick="openFinanceControlModal('${item.kind || 'Custo Fixo'}', '${item.id}')" title="Editar"><i class="ph ph-pencil-simple"></i></button>
          <button type="button" class="btn-sm btn-danger" onclick="deleteFinanceControlItem('${item.id}')" title="Excluir"><i class="ph ph-trash"></i></button>
        </td>
      </tr>
    `;
  };

  const tbFixed = document.getElementById('tableFinFixedCosts');
  if (tbFixed) {
    tbFixed.innerHTML = fixed.length
      ? fixed.map(i => buildControlRow(i, false)).join('')
      : `<tr><td colspan="7" style="text-align:center; color:var(--text-muted);">Nenhum custo fixo cadastrado.</td></tr>`;
  }

  const tbVar = document.getElementById('tableFinVariableCosts');
  if (tbVar) {
    tbVar.innerHTML = variable.length
      ? variable.map(i => buildControlRow(i, true)).join('')
      : `<tr><td colspan="7" style="text-align:center; color:var(--text-muted);">Nenhum custo variável cadastrado.</td></tr>`;
  }

  const tbOther = document.getElementById('tableFinControlOther');
  if (tbOther) {
    tbOther.innerHTML = other.length
      ? other.map(i => buildControlRow(i, false)).join('')
      : `<tr><td colspan="7" style="text-align:center; color:var(--text-muted);">Nenhum item de controle cadastrado.</td></tr>`;
  }

  // Tabela Fornecedores
  const tbSup = document.getElementById('tableFinSuppliersList');
  if (tbSup) {
    tbSup.innerHTML = suppliers.length
      ? suppliers.map(s => {
          const extra = [s.paymentKey ? `Pix/Pgto: ${s.paymentKey}` : '', s.notes || ''].filter(Boolean).join(' • ');
          return `
            <tr>
              <td><strong>${s.name}</strong></td>
              <td>${s.category || '—'}</td>
              <td>${s.contact || '—'}</td>
              <td>${[s.leadTime || '', extra].filter(Boolean).join(' • ') || '—'}</td>
              <td style="white-space:nowrap;">
                <button type="button" class="btn-sm" onclick="openFinanceSupplierModal('${s.id}')"><i class="ph ph-pencil-simple"></i></button>
                <button type="button" class="btn-sm btn-danger" onclick="deleteFinanceSupplier('${s.id}')"><i class="ph ph-trash"></i></button>
              </td>
            </tr>
          `;
        }).join('')
      : `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">Nenhum fornecedor cadastrado.</td></tr>`;
  }

  // Tabela Custo por Item e Fornecedor
  const tbCosts = document.getElementById('tableFinItemSupplierCosts');
  if (tbCosts) {
    tbCosts.innerHTML = itemCosts.length
      ? itemCosts.map(c => {
          const qty = Number(c.qty || 1);
          const unitVal = Number(c.unitCost || 0);
          const totalVal = qty * unitVal;
          const origin = c.productId ? 'Estoque' : 'Avulso / Insumo';
          const costDisplay = qty > 1
            ? `<strong>${gmFormatCurrency(unitVal)}</strong> / ${c.unit || 'unid.'} <br><small style="color:var(--text-muted);">Lote (${qty}x): ${gmFormatCurrency(totalVal)}</small>`
            : `<strong>${gmFormatCurrency(unitVal)}</strong> ${c.unit ? `/ ${c.unit}` : ''}`;

          return `
            <tr>
              <td><strong>${c.name}</strong>${c.notes ? `<br><small style="color:var(--text-muted);">${c.notes}</small>` : ''}</td>
              <td>${c.supplier || '—'}</td>
              <td>${origin}</td>
              <td>${gmFormatDateBr(c.date)}</td>
              <td>${costDisplay}</td>
              <td style="white-space:nowrap;">
                <button type="button" class="btn-sm" onclick="openFinanceItemCostModal('${c.id}')"><i class="ph ph-pencil-simple"></i></button>
                <button type="button" class="btn-sm btn-danger" onclick="deleteFinanceItemCost('${c.id}')"><i class="ph ph-trash"></i></button>
              </td>
            </tr>
          `;
        }).join('')
      : `<tr><td colspan="6" style="text-align:center; color:var(--text-muted);">Nenhum custo por item registrado.</td></tr>`;
  }
}

function renderAllFinanceModule() {
  renderFinanceEntriesTable();
  renderFinanceControlTables();
}

// --- NOTIFICAÇÕES VISUAIS, BADGE E PUSH ---

function dismissFinanceDueBanner() {
  const banner = document.getElementById('financeDueAlertBanner');
  if (banner) banner.style.display = 'none';
}

function triggerBrowserPushNotification(alerts, formattedTotal) {
  if (!('Notification' in window)) return;

  const todayKey = 'gm_fin_push_notified_' + gmTodayIso();
  if (sessionStorage.getItem(todayKey)) return;

  const first = alerts[0];
  const firstVal = gmFormatCurrency(first.amount);
  const bodyText = `${alerts.length} conta(s) próxima(s) (${formattedTotal}). Ex.: ${first.desc} (${firstVal}) — ${first.label}.`;

  const dispatch = () => {
    try {
      new Notification('GRUPO MISTER — Alerta Financeiro', {
        body: bodyText,
        icon: 'logo-grupo-mister.png'
      });
      sessionStorage.setItem(todayKey, '1');
    } catch (_) {}
  };

  if (Notification.permission === 'granted') {
    dispatch();
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission().then(perm => {
      if (perm === 'granted') dispatch();
    }).catch(() => {});
  }
}

function checkFinanceDueNotifications() {
  if (typeof hasPermission === 'function' && !hasPermission('financeiro')) return;

  const alerts = collectAllFinanceAlerts();
  const totalAmount = alerts.reduce((acc, item) => acc + Number(item.amount || 0), 0);
  const formattedTotal = gmFormatCurrency(totalAmount);

  // 1. Badge no menu lateral
  const badge = document.getElementById('sidebarFinanceDueBadge');
  if (badge) {
    if (alerts.length > 0) {
      badge.textContent = String(alerts.length);
      badge.style.display = 'inline-block';
    } else {
      badge.style.display = 'none';
    }
  }

  // 2. Resumos internos nas abas do Financeiro
  const overviewSummary = document.getElementById('finOverviewDueSummary');
  const controlAlertBox = document.getElementById('finControlUpcomingAlertBox');

  if (alerts.length > 0) {
    const summaryText = `🔔 ${alerts.length} vencimento(s) no radar (${formattedTotal}) — Próximo: ${alerts[0].desc} (${alerts[0].label})`;
    if (overviewSummary) overviewSummary.innerHTML = `<span class="badge-tag badge-warning">${summaryText}</span>`;
    if (controlAlertBox) controlAlertBox.innerHTML = `<span class="badge-tag badge-danger">${summaryText}</span>`;
  } else {
    if (overviewSummary) overviewSummary.innerHTML = `<span style="color:var(--text-muted);">Sem contas críticas próximas do vencimento.</span>`;
    if (controlAlertBox) controlAlertBox.innerHTML = `<span style="color:var(--text-muted);">Tudo em dia com os prazos configurados.</span>`;
  }

  // 3. Banner no topo
  const banner = document.getElementById('financeDueAlertBanner');
  const titleEl = document.getElementById('financeDueBannerTitle');
  const textEl = document.getElementById('financeDueBannerText');

  if (banner) {
    if (alerts.length === 0) {
      banner.style.display = 'none';
    } else {
      const lines = alerts.slice(0, 4).map(a => {
        const fav = a.recipient ? ` [${a.recipient}]` : '';
        return `• <strong>${a.desc}</strong>${fav} — <strong>${gmFormatCurrency(a.amount)}</strong> (${a.label})`;
      });
      if (alerts.length > 4) {
        lines.push(`<em>+ ${alerts.length - 4} outro(s) pagamento(s) próximo(s)...</em>`);
      }
      if (titleEl) {
        titleEl.innerHTML = `<i class="ph ph-bell-ringing"></i> ${alerts.length} Pagamento(s) Próximo(s) do Vencimento — Total: ${formattedTotal}`;
      }
      if (textEl) {
        textEl.innerHTML = lines.join('<br>');
      }
      banner.style.display = 'flex';
      triggerBrowserPushNotification(alerts, formattedTotal);
    }
  }
}

// --- BIND DE EVENTOS DOS FORMULÁRIOS E BOTÕES ---

function initFinanceModuleBindings() {
  const btnOpenAdd = document.getElementById('gmBtnOpenFinanceAddModal');
  if (btnOpenAdd) btnOpenAdd.addEventListener('click', openGmFinanceAddModal);

  const btnCloseAdd = document.getElementById('btnCloseGmFinanceAddModal');
  const btnCancelAdd = document.getElementById('btnCancelGmFinanceAddModal');
  if (btnCloseAdd) btnCloseAdd.addEventListener('click', () => gmCloseOverlay('gmFinanceAddModalOverlay'));
  if (btnCancelAdd) btnCancelAdd.addEventListener('click', () => gmCloseOverlay('gmFinanceAddModalOverlay'));

  const btnCloseCtrl = document.getElementById('btnCloseFinanceControlModal');
  const btnCancelCtrl = document.getElementById('btnCancelFinanceControlModal');
  if (btnCloseCtrl) btnCloseCtrl.addEventListener('click', () => gmCloseOverlay('financeControlModalOverlay'));
  if (btnCancelCtrl) btnCancelCtrl.addEventListener('click', () => gmCloseOverlay('financeControlModalOverlay'));

  const btnCloseSup = document.getElementById('btnCloseFinanceSupplierModal');
  const btnCancelSup = document.getElementById('btnCancelFinanceSupplierModal');
  if (btnCloseSup) btnCloseSup.addEventListener('click', () => gmCloseOverlay('financeSupplierModalOverlay'));
  if (btnCancelSup) btnCancelSup.addEventListener('click', () => gmCloseOverlay('financeSupplierModalOverlay'));

  const btnCloseCost = document.getElementById('btnCloseFinanceItemCostModal');
  const btnCancelCost = document.getElementById('btnCancelFinanceItemCostModal');
  if (btnCloseCost) btnCloseCost.addEventListener('click', () => gmCloseOverlay('financeItemCostModalOverlay'));
  if (btnCancelCost) btnCancelCost.addEventListener('click', () => gmCloseOverlay('financeItemCostModalOverlay'));

  // Submit: Novo Lançamento no Extrato
  const formAdd = document.getElementById('formGmFinanceAdd');
  if (formAdd) {
    formAdd.addEventListener('submit', e => {
      e.preventDefault();
      const entries = gmReadJson(GM_FIN_KEYS.entries);
      const dueDateVal = document.getElementById('gmFinDueDate')?.value || '';
      const alertDaysVal = Number(document.getElementById('gmFinAlertDays')?.value || 3);
      const recurringVal = Boolean(document.getElementById('gmFinRecurringMonthly')?.checked);
      const statusVal = document.getElementById('gmFinStatus')?.value || 'Pendente';
      const descVal = document.getElementById('gmFinDesc')?.value?.trim() || '';
      const amountVal = Number(document.getElementById('gmFinAmount')?.value || 0);
      const categoryVal = document.getElementById('gmFinCategory')?.value?.trim() || '';
      const recipientVal = document.getElementById('gmFinRecipient')?.value?.trim() || '';

      const newEntry = {
        id: 'FIN-' + Date.now(),
        code: 'FIN-' + String(entries.length + 1).padStart(3, '0'),
        type: document.getElementById('gmFinType')?.value || 'Despesa',
        desc: descVal,
        category: categoryVal,
        recipient: recipientVal,
        amount: amountVal,
        payMethod: document.getElementById('gmFinPayMethod')?.value || 'Pix',
        date: document.getElementById('gmFinDate')?.value || gmTodayIso(),
        dueDate: dueDateVal,
        alertDays: alertDaysVal,
        recurringMonthly: recurringVal,
        status: statusVal,
        notes: document.getElementById('gmFinNotes')?.value?.trim() || ''
      };

      entries.unshift(newEntry);

      // Se marcado como recorrente mensal e tiver data de vencimento, já agenda o próximo mês como Pendente
      if (recurringVal && dueDateVal) {
        const nextDue = gmNextMonthIso(dueDateVal);
        if (nextDue) {
          entries.unshift({
            ...newEntry,
            id: 'FIN-' + (Date.now() + 1),
            code: 'FIN-' + String(entries.length + 1).padStart(3, '0'),
            date: nextDue,
            dueDate: nextDue,
            status: 'Pendente'
          });
        }
      }

      gmWriteJson(GM_FIN_KEYS.entries, entries);
      gmCloseOverlay('gmFinanceAddModalOverlay');
      renderAllFinanceModule();
      checkFinanceDueNotifications();
      if (typeof showToast === 'function') showToast('Lançamento financeiro salvo!');
    });
  }

  // Submit: Controle Financeiro (Custo Fixo / Variável / Item de Controle)
  const formCtrl = document.getElementById('formFinanceControl');
  if (formCtrl) {
    formCtrl.addEventListener('submit', e => {
      e.preventDefault();
      const items = gmReadJson(GM_FIN_KEYS.control);
      const editId = document.getElementById('finCtrlEditId')?.value || '';
      const payload = {
        id: editId || ('FINCTRL-' + Date.now()),
        kind: document.getElementById('finCtrlKind')?.value || 'Custo Fixo',
        desc: document.getElementById('finCtrlDesc')?.value?.trim() || '',
        category: document.getElementById('finCtrlCategory')?.value?.trim() || '',
        recipient: document.getElementById('finCtrlRecipient')?.value?.trim() || '',
        amount: Number(document.getElementById('finCtrlAmount')?.value || 0),
        refDate: document.getElementById('finCtrlRefDate')?.value || gmTodayIso(),
        alertDays: Number(document.getElementById('finCtrlAlertDays')?.value || 3),
        status: document.getElementById('finCtrlStatus')?.value || 'Pendente',
        notifyPhone: document.getElementById('finCtrlNotifyPhone')?.value?.trim() || '',
        recurringMonthly: Boolean(document.getElementById('finCtrlRecurringMonthly')?.checked),
        notes: document.getElementById('finCtrlNotes')?.value?.trim() || ''
      };

      const existingIdx = items.findIndex(i => String(i.id) === String(editId));
      if (existingIdx >= 0) {
        items[existingIdx] = payload;
      } else {
        items.unshift(payload);
      }

      gmWriteJson(GM_FIN_KEYS.control, items);
      gmCloseOverlay('financeControlModalOverlay');
      renderAllFinanceModule();
      checkFinanceDueNotifications();
      if (typeof showToast === 'function') showToast('Item de controle salvo com alerta de vencimento!');
    });
  }

  // Submit: Fornecedor
  const formSup = document.getElementById('formFinanceSupplier');
  if (formSup) {
    formSup.addEventListener('submit', e => {
      e.preventDefault();
      const suppliers = gmReadJson(GM_FIN_KEYS.suppliers);
      const editId = document.getElementById('finSupEditId')?.value || '';
      const payload = {
        id: editId || ('SUP-' + Date.now()),
        name: document.getElementById('finSupName')?.value?.trim() || '',
        category: document.getElementById('finSupCategory')?.value?.trim() || '',
        contact: document.getElementById('finSupContact')?.value?.trim() || '',
        paymentKey: document.getElementById('finSupPaymentKey')?.value?.trim() || '',
        leadTime: document.getElementById('finSupLeadTime')?.value?.trim() || '',
        notes: document.getElementById('finSupNotes')?.value?.trim() || ''
      };

      const idx = suppliers.findIndex(s => String(s.id) === String(editId));
      if (idx >= 0) suppliers[idx] = payload;
      else suppliers.unshift(payload);

      gmWriteJson(GM_FIN_KEYS.suppliers, suppliers);
      gmCloseOverlay('financeSupplierModalOverlay');
      renderAllFinanceModule();
      if (typeof showToast === 'function') showToast('Fornecedor salvo!');
    });
  }

  // Submit: Custo por Item e Fornecedor
  const formCost = document.getElementById('formFinanceItemCost');
  if (formCost) {
    formCost.addEventListener('submit', e => {
      e.preventDefault();
      const costs = gmReadJson(GM_FIN_KEYS.itemCosts);
      const editId = document.getElementById('finItemCostEditId')?.value || '';
      const payload = {
        id: editId || ('COST-' + Date.now()),
        productId: document.getElementById('finItemCostProductSelect')?.value || '',
        name: document.getElementById('finItemCostName')?.value?.trim() || '',
        supplier: document.getElementById('finItemCostSupplier')?.value || '',
        unit: document.getElementById('finItemCostUnit')?.value?.trim() || 'unid.',
        qty: Number(document.getElementById('finItemCostQty')?.value || 1),
        unitCost: Number(document.getElementById('finItemCostValue')?.value || 0),
        date: document.getElementById('finItemCostDate')?.value || gmTodayIso(),
        notes: document.getElementById('finItemCostNotes')?.value?.trim() || ''
      };

      const idx = costs.findIndex(c => String(c.id) === String(editId));
      if (idx >= 0) costs[idx] = payload;
      else costs.unshift(payload);

      gmWriteJson(GM_FIN_KEYS.itemCosts, costs);
      gmCloseOverlay('financeItemCostModalOverlay');
      renderAllFinanceModule();
      if (typeof showToast === 'function') showToast('Custo por item registrado!');
    });
  }

  // Se selecionar um produto do estoque no modal de custo por item, já preenche o nome automaticamente se estiver vazio
  const prodSel = document.getElementById('finItemCostProductSelect');
  if (prodSel) {
    prodSel.addEventListener('change', () => {
      const nameInput = document.getElementById('finItemCostName');
      const selectedText = prodSel.options[prodSel.selectedIndex]?.text || '';
      if (prodSel.value && nameInput && !nameInput.value.trim()) {
        nameInput.value = selectedText;
      }
    });
  }

  renderAllFinanceModule();
  checkFinanceDueNotifications();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initFinanceModuleBindings);
} else {
  initFinanceModuleBindings();
}
function renderDashboard() {
  const list = Array.isArray(sales) ? sales : [];
  const money = (v) =>
    typeof fmtBRL === 'function'
      ? fmtBRL(v)
      : `R$ ${Number(v || 0).toFixed(2).replace('.', ',')}`;

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  let totalRevenue = 0;
  let totalQty = 0;
  let presencialOrders = 0;
  let presencialRevenue = 0;
  let onlineOrders = 0;
  let onlineRevenue = 0;
  let pendingShipments = 0;

  list.forEach((s) => {
    const val = Number(s?.total || 0);
    totalRevenue += val;

    const itemsCount = Array.isArray(s?.rawItems) && s.rawItems.length > 0
      ? s.rawItems.reduce((acc, it) => acc + Number(it?.qty || 1), 0)
      : 1;
    totalQty += itemsCount;

    const channelStr = `${s?.type || ''} ${s?.seller || ''} ${s?.observation || ''}`.toLowerCase();
    const isOnline = channelStr.includes('nuvem') || channelStr.includes('online');

    if (isOnline) {
      onlineOrders += 1;
      onlineRevenue += val;
    } else {
      presencialOrders += 1;
      presencialRevenue += val;
    }

    const statusStr = `${s?.orderStatus || ''} ${s?.status || ''}`.toLowerCase();
    if (statusStr.includes('separa') || statusStr.includes('pendente') || statusStr.includes('envio')) {
      pendingShipments += 1;
    }
  });

  const ticketMedio = list.length > 0 ? totalRevenue / list.length : 0;

  setText('dashReceita', money(totalRevenue));
  setText('dashTotalQty', totalQty);
  setText('dashTicketMedio', money(ticketMedio));
  setText('dashPendingShipments', pendingShipments);
  setText('dashPresencialCount', `${presencialOrders} pedido(s) · ${money(presencialRevenue)}`);
  setText('dashOnlineCount', `${onlineOrders} pedido(s) · ${money(onlineRevenue)}`);

  // Alertas de Recompra: clientes com mais de 1 pedido ou decants/frascos
  const clientList = Array.isArray(clients) ? clients : [];
  const recompraCount = clientList.filter((c) => {
    const orders = typeof getClientSalesHistory === 'function' ? getClientSalesHistory(c) : [];
    return orders.length > 1;
  }).length;
  setText('dashRecompraCount', `${recompraCount} cliente(s)`);

  // Tabela Últimos Pedidos (#dashTableSales)
  const tbody = document.getElementById('dashTableSales');
  if (!tbody) return;

  const recentSales = list.slice(0, 10);
  if (recentSales.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-muted); padding:1rem;">Nenhum pedido encontrado.</td></tr>`;
    return;
  }

  tbody.innerHTML = recentSales
    .map((s) => {
      const dataStr = s?.date || s?.isoDate || '—';
      const pedidoStr = s?.externalId || s?.id || '—';
      const canalStr = s?.type || s?.seller || '—';
      const itensStr = s?.items || '—';
      const entregaStr = s?.shippingMethod || s?.orderStatus || '—';
      const statusStr = s?.status || s?.orderStatus || '—';
      const pagtoStr = `${s?.payment || '—'} (${money(s?.total || 0)})`;

      return `
        <tr>
          <td>${dataStr}</td>
          <td><strong>${pedidoStr}</strong></td>
          <td>${canalStr}</td>
          <td style="max-width:260px;"><small>${itensStr}</small></td>
          <td>${entregaStr}</td>
          <td>${statusStr}</td>
          <td><strong>${pagtoStr}</strong></td>
        </tr>
      `;
    })
    .join('');
}

(function bindDashboardRender() {
  if (window.__gmDashBound) return;
  window.__gmDashBound = true;

  const tryRenderDash = () => {
    if (document.getElementById('dashTableSales') || document.getElementById('dashReceita')) {
      renderDashboard();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', tryRenderDash);
  } else {
    tryRenderDash();
  }

  document.addEventListener('click', (event) => {
    const navTrigger = event.target.closest('[data-section="dashboard"], [href="#dashboard"], .nav-item, button, a');
    if (!navTrigger) return;
    const label = (navTrigger.textContent || '').toLowerCase();
    if (label.includes('dashboard') || navTrigger.id?.toLowerCase().includes('dash')) {
      setTimeout(tryRenderDash, 50);
    }
  });
})();
function updateFinanceOverviewCards() {
  const salesList = Array.isArray(sales) ? sales : [];
  const entries =
    typeof gmReadJson === 'function' && typeof GM_FIN_KEYS !== 'undefined'
      ? gmReadJson(GM_FIN_KEYS.entries) || []
      : [];

  const money = (v) => {
    if (typeof gmFormatCurrency === 'function') return gmFormatCurrency(v);
    if (typeof fmtBRL === 'function') return fmtBRL(v);
    return `R$ ${Number(v || 0).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const receitaVendas = salesList.reduce((acc, s) => acc + Number(s?.total || 0), 0);
  const receitaLancamentos = entries
    .filter((e) => e?.type === 'Receita')
    .reduce((acc, e) => acc + Number(e?.amount || 0), 0);

  const receitaBruta = receitaVendas > 0 ? receitaVendas : receitaLancamentos;

  const custoItensVendas = salesList.reduce((acc, s) => {
    if (!Array.isArray(s?.rawItems)) return acc;
    return (
      acc +
      s.rawItems.reduce((sum, it) => {
        const qty = Number(it?.qty || 1);
        const cost = Number(it?.cost || it?.unitCost || 0);
        return sum + qty * cost;
      }, 0)
    );
  }, 0);

  // Mantém estimativa de 45% sobre a receita bruta quando não há custo unitário nos itens/estoque
  const cmvEstimado = custoItensVendas > 0 ? custoItensVendas : receitaBruta * 0.45;

  const despesasLancamentos = entries
    .filter((e) => e?.type === 'Despesa')
    .reduce((acc, e) => acc + Number(e?.amount || 0), 0);

  const lucroLiquido = receitaBruta - cmvEstimado - despesasLancamentos;

  const setMetric = (ids, val) => {
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = val;
        return;
      }
    }
  };

  setMetric(['finMetricGross', 'finMetricReceita'], money(receitaBruta));
  setMetric(['finMetricCmv'], money(cmvEstimado));
  setMetric(['finMetricExpenses', 'finMetricDespesas'], money(despesasLancamentos));
  setMetric(['finMetricNetProfit', 'finMetricNetProf', 'finMetricLucro'], money(lucroLiquido));
}

window.updateFinanceOverviewCards = updateFinanceOverviewCards;

(function ensureFinanceOverviewLoop() {
  if (window.__gmFinLoopStarted) return;
  window.__gmFinLoopStarted = true;

  if (typeof renderAllFinanceModule === 'function' && !renderAllFinanceModule.__gmWrapped) {
    const orig = renderAllFinanceModule;
    window.renderAllFinanceModule = function (...args) {
      const res = orig.apply(this, args);
      updateFinanceOverviewCards();
      return res;
    };
    window.renderAllFinanceModule.__gmWrapped = true;
  }

  setInterval(() => {
    const grossEl = document.getElementById('finMetricGross');
    if (grossEl && grossEl.offsetParent !== null) {
      updateFinanceOverviewCards();
    }
  }, 1500);
})();
function updateFinanceOverviewCards() {
  const salesList = Array.isArray(sales) ? sales : [];
  const entries =
    typeof gmReadJson === 'function' && typeof GM_FIN_KEYS !== 'undefined'
      ? gmReadJson(GM_FIN_KEYS.entries) || []
      : [];

  const money = (v) => {
    if (typeof gmFormatCurrency === 'function') return gmFormatCurrency(v);
    if (typeof fmtBRL === 'function') return fmtBRL(v);
    return `R$ ${Number(v || 0).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const receitaVendas = salesList.reduce((acc, s) => acc + Number(s?.total || 0), 0);
  const receitaLancamentos = entries
    .filter((e) => e?.type === 'Receita')
    .reduce((acc, e) => acc + Number(e?.amount || 0), 0);

  const receitaBruta = receitaVendas > 0 ? receitaVendas : receitaLancamentos;

  const custoItensVendas = salesList.reduce((acc, s) => {
    if (!Array.isArray(s?.rawItems)) return acc;
    return (
      acc +
      s.rawItems.reduce((sum, it) => {
        const qty = Number(it?.qty || 1);
        const cost = Number(it?.cost || it?.unitCost || 0);
        return sum + qty * cost;
      }, 0)
    );
  }, 0);

  const cmvEstimado = custoItensVendas > 0 ? custoItensVendas : receitaBruta * 0.45;

  const despesasLancamentos = entries
    .filter((e) => e?.type === 'Despesa')
    .reduce((acc, e) => acc + Number(e?.amount || 0), 0);

  const lucroLiquido = receitaBruta - cmvEstimado - despesasLancamentos;

  const setMetric = (ids, val) => {
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = val;
        return;
      }
    }
  };

  setMetric(['finMetricGross', 'finMetricReceita'], money(receitaBruta));
  setMetric(['finMetricCmv'], money(cmvEstimado));
  setMetric(['finMetricExpenses', 'finMetricDespesas'], money(despesasLancamentos));
  setMetric(['finMetricNetProfit', 'finMetricNetProf', 'finMetricLucro'], money(lucroLiquido));
}

window.updateFinanceOverviewCards = updateFinanceOverviewCards;

(function startFinanceOverviewAutoSync() {
  if (window.__gmFinAutoSync) return;
  window.__gmFinAutoSync = true;

  if (typeof renderAllFinanceModule === 'function' && !renderAllFinanceModule.__gmWrapped) {
    const orig = renderAllFinanceModule;
    window.renderAllFinanceModule = function (...args) {
      const res = orig.apply(this, args);
      updateFinanceOverviewCards();
      return res;
    };
    window.renderAllFinanceModule.__gmWrapped = true;
  }

  setInterval(() => {
    const grossEl = document.getElementById('finMetricGross');
    if (grossEl && grossEl.offsetParent !== null) {
      updateFinanceOverviewCards();
    }
  }, 1500);
})();


(function gmFinanceCommissionsAndFeesSplitUpgrade() {
  if (window.__gmFinCommissionsUpgradeLoaded) return;
  window.__gmFinCommissionsUpgradeLoaded = true;

  const STORAGE_KEY = 'gm_finance_commissions_v1';
  const editingSellerRows = new Set();
  const editingPaymentRows = new Set();
  const editingSiteRows = new Set();

  const defaultConfig = {
    period: { startDate: '', endDate: '' },
    cardFees: {
      pix: 0,
      debito: 1.49,
      credito: 3.49,
      parcelado: 5.99,
      padrao: 2.99,
      customMethods: {},
      hiddenMethods: [],
    },
    siteFees: [
      {
        id: 'site-nuvemshop',
        name: 'Nuvemshop',
        percent: 2.99,
        fixedFee: 0,
      },
    ],
    sellers: [
      {
        id: 'default-seller',
        name: 'Vendedor Padrão',
        basePerSale: 10,
        goalQty: 20,
        bonusPerSale: 12,
        mode: 'above',
      },
    ],
    hiddenSellers: ['nuvemshop'],
  };

  function loadFinUpgradeConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(defaultConfig));
      const parsed = JSON.parse(raw);
      return {
        period: {
          startDate: parsed?.period?.startDate || '',
          endDate: parsed?.period?.endDate || '',
        },
        cardFees: {
          ...defaultConfig.cardFees,
          ...(parsed.cardFees || {}),
          customMethods: {
            ...(defaultConfig.cardFees.customMethods || {}),
            ...((parsed.cardFees && parsed.cardFees.customMethods) || {}),
          },
          hiddenMethods: Array.isArray(parsed?.cardFees?.hiddenMethods)
            ? parsed.cardFees.hiddenMethods
            : [],
        },
        siteFees:
          Array.isArray(parsed.siteFees) && parsed.siteFees.length
            ? parsed.siteFees
            : JSON.parse(JSON.stringify(defaultConfig.siteFees)),
        sellers:
          Array.isArray(parsed.sellers) && parsed.sellers.length
            ? parsed.sellers
            : JSON.parse(JSON.stringify(defaultConfig.sellers)),
        hiddenSellers: Array.isArray(parsed.hiddenSellers)
          ? parsed.hiddenSellers
          : JSON.parse(JSON.stringify(defaultConfig.hiddenSellers)),
      };
    } catch (_) {
      return JSON.parse(JSON.stringify(defaultConfig));
    }
  }

  function saveFinUpgradeConfig(cfg) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch (_) {}
  }

  function formatMoneyBR(val) {
    if (typeof gmFormatCurrency === 'function') return gmFormatCurrency(val);
    if (typeof fmtBRL === 'function') return fmtBRL(val);
    return `R$ ${Number(val || 0).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  function parseSaleDate(sale) {
    if (sale?.isoDate) {
      const d = new Date(sale.isoDate);
      if (!isNaN(d.getTime())) return d;
    }
    if (sale?.date) {
      const str = String(sale.date).trim();
      const brMatch = str.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/);
      if (brMatch) {
        const [, dd, mm, yyyy, hh = '00', min = '00'] = brMatch;
        const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd), Number(hh), Number(min));
        if (!isNaN(d.getTime())) return d;
      }
      const d = new Date(str);
      if (!isNaN(d.getTime())) return d;
    }
    return null;
  }

  function isWithinPeriod(dateObj, periodCfg) {
    const startStr = periodCfg?.startDate || '';
    const endStr = periodCfg?.endDate || '';
    if (!startStr && !endStr) return true;
    if (!dateObj) return false;

    if (startStr) {
      const [y, m, d] = startStr.split('-').map(Number);
      const s = new Date(y, m - 1, d, 0, 0, 0, 0);
      if (dateObj < s) return false;
    }
    if (endStr) {
      const [y, m, d] = endStr.split('-').map(Number);
      const e = new Date(y, m - 1, d, 23, 59, 59, 999);
      if (dateObj > e) return false;
    }
    return true;
  }

  function getFilteredSales(cfg) {
    const list = Array.isArray(sales) ? sales : [];
    return list.filter((s) => isWithinPeriod(parseSaleDate(s), cfg.period));
  }

  function getFilteredEntries(cfg) {
    const list =
      typeof gmReadJson === 'function' && typeof GM_FIN_KEYS !== 'undefined'
        ? gmReadJson(GM_FIN_KEYS.entries) || []
        : [];
    return list.filter((e) => {
      const dt = e?.date || e?.isoDate || e?.dueDate;
      if (!dt && !cfg.period?.startDate && !cfg.period?.endDate) return true;
      const parsed = parseSaleDate({ date: dt, isoDate: e?.isoDate });
      return isWithinPeriod(parsed, cfg.period);
    });
  }

  function classifyStandardPaymentKey(rawMethod) {
    const m = String(rawMethod || '').trim().toLowerCase();
    if (!m) return null;
    if (m === 'pix' || m.includes('pix')) return 'pix';
    if (m.includes('déb') || m.includes('deb')) return 'debito';
    if (m.includes('parc') || /\b\d+x\b/.test(m)) return 'parcelado';
    if (m.includes('créd') || m.includes('cred') || m === 'cartão' || m === 'cartao') return 'credito';
    return null;
  }

  function isMethodHidden(methodName, cardFees) {
    const hidden = Array.isArray(cardFees?.hiddenMethods) ? cardFees.hiddenMethods : [];
    return hidden.some((h) => String(h).trim().toLowerCase() === String(methodName || '').trim().toLowerCase());
  }

  function syncDetectedPaymentMethods(cfg, allSalesList) {
    const customMethods = cfg.cardFees.customMethods || {};
    const defaultRate = Number(cfg.cardFees.padrao || 0);
    let changed = false;

    for (const s of allSalesList || []) {
      const label = String(s?.payment || s?.paymentMethod || '').trim();
      if (!label) continue;
      if (isMethodHidden(label, cfg.cardFees)) continue;
      if (classifyStandardPaymentKey(label)) continue;
      if (!(label in customMethods)) {
        customMethods[label] = defaultRate;
        changed = true;
      }
    }

    if (changed) {
      cfg.cardFees.customMethods = customMethods;
      saveFinUpgradeConfig(cfg);
    }
    return customMethods;
  }

  function getCardFeeRate(sale, cardFees) {
    const rawPay = String(sale?.payment || sale?.paymentMethod || '').trim();
    const customMethods = cardFees?.customMethods || {};

    if (rawPay && rawPay in customMethods) {
      return Number(customMethods[rawPay] || 0);
    }

    const stdKey = classifyStandardPaymentKey(rawPay);
    if (stdKey) return Number(cardFees[stdKey] || 0);

    return Number(cardFees.padrao || 0);
  }

  function matchSiteFeeRule(sale, siteFees) {
    const channelText = `${sale?.type || ''} ${sale?.channel || ''} ${sale?.gateway || ''} ${sale?.payment || ''} ${sale?.seller || ''}`.toLowerCase();
    for (const rule of siteFees || []) {
      const siteName = String(rule?.name || '').trim().toLowerCase();
      if (!siteName) continue;
      if (channelText.includes(siteName) || (siteName === 'nuvemshop' && channelText.includes('online'))) {
        return rule;
      }
    }
    return null;
  }

  function isNonSellerChannel(name, hiddenSellers) {
    const norm = String(name || '').trim().toLowerCase();
    if (!norm) return true;
    if (norm === 'nuvemshop') return true;
    return (hiddenSellers || []).some((h) => String(h).trim().toLowerCase() === norm);
  }

  function computeSellerCommission(qty, rule) {
    const count = Number(qty || 0);
    const base = Number(rule.basePerSale || 0);
    const goal = Math.max(0, Number(rule.goalQty || 0));
    const bonus = Number(rule.bonusPerSale || base);
    const mode = rule.mode === 'all' ? 'all' : 'above';

    const hitGoal = goal > 0 && count >= goal;
    if (!hitGoal) {
      return {
        qty: count,
        hitGoal: false,
        amount: count * base,
        appliedRateLabel: `${formatMoneyBR(base)}/venda`,
      };
    }
    if (mode === 'all') {
      return {
        qty: count,
        hitGoal: true,
        amount: count * bonus,
        appliedRateLabel: `${formatMoneyBR(bonus)}/venda (todas)`,
      };
    }
    const belowOrAtGoal = Math.min(count, goal - 1);
    const aboveGoal = Math.max(0, count - (goal - 1));
    return {
      qty: count,
      hitGoal: true,
      amount: belowOrAtGoal * base + aboveGoal * bonus,
      appliedRateLabel: `${belowOrAtGoal}× ${formatMoneyBR(base)} + ${aboveGoal}× ${formatMoneyBR(bonus)} (acima da meta)`,
    };
  }

  function computeFinanceBreakdownReport(cfg) {
    const allSales = Array.isArray(sales) ? sales : [];
    const customMethods = syncDetectedPaymentMethods(cfg, allSales);
    const filteredSales = getFilteredSales(cfg);

    const countsBySeller = {};
    const unassignedSales = [];

    for (const s of filteredSales) {
      const sellerName = String(s?.seller || s?.vendedor || '').trim();
      if (isNonSellerChannel(sellerName, cfg.hiddenSellers)) {
        unassignedSales.push(s);
      } else {
        countsBySeller[sellerName] = (countsBySeller[sellerName] || 0) + 1;
      }
    }

    const sellerRulesMap = new Map();
    for (const rule of cfg.sellers || []) {
      if (isNonSellerChannel(rule.name, cfg.hiddenSellers)) continue;
      sellerRulesMap.set(String(rule.name || '').trim().toLowerCase(), rule);
    }

    const knownNames = new Set([
      ...Array.from(sellerRulesMap.values()).map((r) => String(r.name || '').trim()).filter(Boolean),
      ...Object.keys(countsBySeller),
    ]);

    const sellerRows = Array.from(knownNames).map((name) => {
      const existing = sellerRulesMap.get(name.toLowerCase());
      const fallbackRule = cfg.sellers?.[0] || defaultConfig.sellers[0];
      const rule = existing || {
        id: `seller-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name,
        basePerSale: fallbackRule.basePerSale,
        goalQty: fallbackRule.goalQty,
        bonusPerSale: fallbackRule.bonusPerSale,
        mode: fallbackRule.mode,
      };
      const qty = countsBySeller[name] || 0;
      const calc = computeSellerCommission(qty, rule);
      const grossSales = filteredSales
        .filter((s) => String(s?.seller || s?.vendedor || '').trim().toLowerCase() === name.toLowerCase())
        .reduce((acc, s) => acc + Number(s?.total || 0), 0);

      return {
        ...rule,
        qty,
        grossSales,
        hitGoal: calc.hitGoal,
        commissionAmount: calc.amount,
        appliedRateLabel: calc.appliedRateLabel,
      };
    });

    const totalSellerCommissions = sellerRows.reduce((acc, r) => acc + r.commissionAmount, 0);
    const unassignedGross = unassignedSales.reduce((acc, s) => acc + Number(s?.total || 0), 0);

    let grossSalesTotal = 0;
    let cardFeeDiscount = 0;
    let siteFeeDiscount = 0;
    const siteStatsMap = new Map();
    const paymentBreakdownMap = new Map();

    for (const [mName, mRate] of Object.entries(customMethods || {})) {
      if (isMethodHidden(mName, cfg.cardFees)) continue;
      paymentBreakdownMap.set(mName, {
        method: mName,
        ratePct: Number(mRate || 0),
        salesCount: 0,
        grossVolume: 0,
        feeTotal: 0,
        netVolume: 0,
      });
    }

    for (const sRule of cfg.siteFees || []) {
      siteStatsMap.set(String(sRule.id || sRule.name), {
        rule: sRule,
        salesCount: 0,
        grossVolume: 0,
        feeTotal: 0,
      });
    }

    for (const s of filteredSales) {
      const gross = Number(s?.total || 0);
      grossSalesTotal += gross;

      const rawPay = String(s?.payment || s?.paymentMethod || 'Não informado').trim() || 'Não informado';
      const payLabel = isMethodHidden(rawPay, cfg.cardFees) ? 'Outras formas' : rawPay;
      const cardPct = getCardFeeRate(s, cfg.cardFees);
      const cFee = gross * (cardPct / 100);
      cardFeeDiscount += cFee;

      const payStat = paymentBreakdownMap.get(payLabel) || {
        method: payLabel,
        ratePct: cardPct,
        salesCount: 0,
        grossVolume: 0,
        feeTotal: 0,
        netVolume: 0,
      };
      payStat.ratePct = cardPct;
      payStat.salesCount += 1;
      payStat.grossVolume += gross;
      payStat.feeTotal += cFee;
      payStat.netVolume += gross - cFee;
      paymentBreakdownMap.set(payLabel, payStat);

      const matchedSite = matchSiteFeeRule(s, cfg.siteFees);
      if (matchedSite) {
        const pct = Number(matchedSite.percent || 0);
        const fixed = Number(matchedSite.fixedFee || 0);
        const sFee = gross > 0 ? gross * (pct / 100) + fixed : 0;
        siteFeeDiscount += sFee;

        const key = String(matchedSite.id || matchedSite.name);
        const currentStat = siteStatsMap.get(key) || {
          rule: matchedSite,
          salesCount: 0,
          grossVolume: 0,
          feeTotal: 0,
        };
        currentStat.salesCount += 1;
        currentStat.grossVolume += gross;
        currentStat.feeTotal += sFee;
        siteStatsMap.set(key, currentStat);
      }
    }

    const totalFeesDiscount = cardFeeDiscount + siteFeeDiscount;
    const netStoreTotal = grossSalesTotal - totalFeesDiscount;

    return {
      filteredSalesCount: filteredSales.length,
      sellerRows,
      totalSellerCommissions,
      unassignedCount: unassignedSales.length,
      unassignedGross,
      grossSalesTotal,
      cardFeeDiscount,
      siteFeeDiscount,
      totalFeesDiscount,
      netStoreTotal,
      siteStats: Array.from(siteStatsMap.values()),
      customMethods,
      paymentBreakdown: Array.from(paymentBreakdownMap.values()),
    };
  }

  function applyExactDates(startDate, endDate) {
    const current = loadFinUpgradeConfig();
    current.period = { startDate: startDate || '', endDate: endDate || '' };
    saveFinUpgradeConfig(current);

    const startInp = document.getElementById('gmFinStartDate');
    const endInp = document.getElementById('gmFinEndDate');
    if (startInp) startInp.value = current.period.startDate;
    if (endInp) endInp.value = current.period.endDate;

    if (typeof window.updateFinanceOverviewCards === 'function') {
      window.updateFinanceOverviewCards();
    }
    renderSplitFinanceSubtabsUI();
  }

  function ensurePeriodFilterInOverview() {
    const grossEl = document.getElementById('finMetricGross');
    if (!grossEl) return;
    const overviewContainer =
      grossEl.closest('[id*="Overview" i], [id*="overview" i]') ||
      grossEl.parentElement?.parentElement?.parentElement;
    if (!overviewContainer) return;

    const cfg = loadFinUpgradeConfig();
    let bar = document.getElementById('gmFinPeriodFilterBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'gmFinPeriodFilterBar';
      bar.style.cssText =
        'display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin:0 0 14px 0;padding:10px 14px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);';

      bar.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;">
          <strong style="font-size:0.85rem;">Período:</strong>
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.82rem;">
            <span>De:</span>
            <input type="date" id="gmFinStartDate" style="padding:6px 9px;border-radius:8px;background:#161922;color:#fff;border:1px solid rgba(255,255,255,0.18);" />
          </label>
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:0.82rem;">
            <span>Até:</span>
            <input type="date" id="gmFinEndDate" style="padding:6px 9px;border-radius:8px;background:#161922;color:#fff;border:1px solid rgba(255,255,255,0.18);" />
          </label>
          <button type="button" id="gmFinClearFilterBtn" style="padding:6px 11px;border-radius:8px;border:1px solid rgba(239,68,68,0.4);background:rgba(239,68,68,0.16);color:#fca5a5;font-size:0.8rem;font-weight:600;cursor:pointer;">
            Limpar Filtro
          </button>
        </div>
        <span id="gmFinPeriodSummaryBadge" style="font-size:0.8rem;opacity:0.8;"></span>
      `;

      overviewContainer.prepend(bar);
    } else if (!document.getElementById('gmFinClearFilterBtn')) {
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.id = 'gmFinClearFilterBtn';
      clearBtn.textContent = 'Limpar Filtro';
      clearBtn.style.cssText =
        'padding:6px 11px;border-radius:8px;border:1px solid rgba(239,68,68,0.4);background:rgba(239,68,68,0.16);color:#fca5a5;font-size:0.8rem;font-weight:600;cursor:pointer;';
      const dateGroup = bar.firstElementChild || bar;
      dateGroup.appendChild(clearBtn);
    }

    const startInp = document.getElementById('gmFinStartDate');
    const endInp = document.getElementById('gmFinEndDate');
    const clearBtn = document.getElementById('gmFinClearFilterBtn');

    if (startInp && !startInp.__gmBound) {
      startInp.__gmBound = true;
      startInp.value = cfg.period.startDate || '';
      startInp.addEventListener('change', () => applyExactDates(startInp.value, endInp?.value || ''));
    }
    if (endInp && !endInp.__gmBound) {
      endInp.__gmBound = true;
      endInp.value = cfg.period.endDate || '';
      endInp.addEventListener('change', () => applyExactDates(startInp?.value || '', endInp.value));
    }
    if (clearBtn && !clearBtn.__gmBound) {
      clearBtn.__gmBound = true;
      clearBtn.addEventListener('click', () => applyExactDates('', ''));
    }
  }

  function makeIconSvg(type) {
    if (type === 'commission') {
      return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;margin-right:6px;"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>';
    }
    return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;margin-right:6px;"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06-.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
  }

  function applySidebarSelectionNow(activeTab) {
    const labels = ['Visão Geral & Extrato', 'Controle', 'Comissões', 'Taxas'];
    const candidates = Array.from(
      document.querySelectorAll(
        'aside a, aside button, aside li, nav a, nav button, nav li, [class*="sidebar" i] a, [class*="sidebar" i] button, [class*="sidebar" i] li, [id*="sidebar" i] a, [id*="sidebar" i] button, [id*="sidebar" i] li, a, button, li'
      )
    );

    for (const el of candidates) {
      const txt = (el.textContent || '').trim();
      if (!labels.includes(txt)) continue;

      const wrapper = el.closest('li, .nav-item, .menu-item, [class*="item" i]') || el;
      const isTarget =
        (activeTab === 'commissions' && txt === 'Comissões') ||
        (activeTab === 'fees' && txt === 'Taxas') ||
        (activeTab === 'overview' && txt === 'Visão Geral & Extrato') ||
        (activeTab === 'control' && txt === 'Controle');

      if (activeTab === 'commissions' || activeTab === 'fees') {
        for (const node of [el, wrapper]) {
          node.classList.remove('active', 'is-active', 'selected', 'current', 'open');
          node.removeAttribute('aria-current');
          node.style.setProperty('background', 'transparent', 'important');
          node.style.setProperty('background-color', 'transparent', 'important');
          node.style.setProperty('border-color', 'transparent', 'important');
          if (!isTarget) {
            node.style.removeProperty('color');
            node.style.removeProperty('font-weight');
          }
        }
        if (isTarget) {
          el.classList.add('active');
          el.setAttribute('aria-current', 'page');
          el.style.setProperty('background', 'rgba(245, 158, 11, 0.18)', 'important');
          el.style.setProperty('color', '#fbbf24', 'important');
          el.style.setProperty('font-weight', '600', 'important');
          el.style.setProperty('border-radius', '8px', 'important');
        }
      } else if (txt === 'Comissões' || txt === 'Taxas') {
        for (const node of [el, wrapper]) {
          node.classList.remove('active', 'is-active', 'selected', 'current');
          node.removeAttribute('aria-current');
          node.style.removeProperty('background');
          node.style.removeProperty('background-color');
          node.style.removeProperty('color');
          node.style.removeProperty('font-weight');
        }
      }
    }
  }

  function updateSidebarHighlight(activeTab) {
    applySidebarSelectionNow(activeTab);
    setTimeout(() => applySidebarSelectionNow(activeTab), 80);
    setTimeout(() => applySidebarSelectionNow(activeTab), 250);
  }

  function ensureSplitFinanceSubtabs() {
    const overviewPart = document.getElementById('gmFinanceOverviewPart');
    const controlPart = document.getElementById('gmFinanceControlSubtab');
    const hostParent = overviewPart?.parentElement || controlPart?.parentElement;
    if (!hostParent) return;

    document.getElementById('gmFinanceCommissionsSubtab')?.remove();
    document.getElementById('gmBtnFinanceCommissionsSubtab')?.remove();

    if (!document.getElementById('gmFinanceOnlyCommissionsSubtab')) {
      const commPanel = document.createElement('div');
      commPanel.id = 'gmFinanceOnlyCommissionsSubtab';
      commPanel.style.display = 'none';
      commPanel.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <div>
            <h3 style="margin:0;font-size:1.05rem;">Comissões por Meta & Vendedor</h3>
            <small style="opacity:0.75;">Clique em Editar para alterar metas ou valores; Nuvemshop entra como venda sem vendedor.</small>
          </div>
          <button type="button" id="gmBtnAddSellerRule" style="padding:8px 14px;border-radius:8px;border:none;background:#f59e0b;color:#111;font-weight:600;cursor:pointer;">
            + Adicionar Vendedor
          </button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-bottom:18px;">
          <div style="padding:14px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:0.78rem;opacity:0.75;">Total Comissões (Vendedores)</div>
            <div id="gmCommTotalValue" style="font-size:1.25rem;font-weight:700;margin-top:4px;">R$ 0,00</div>
          </div>
          <div style="padding:14px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:0.78rem;opacity:0.75;">Vendas Sem Vendedor (Separado)</div>
            <div id="gmUnassignedSalesSummary" style="font-size:1.1rem;font-weight:700;margin-top:4px;">0 venda(s) • R$ 0,00</div>
          </div>
        </div>

        <div style="overflow-x:auto;border-radius:10px;border:1px solid rgba(255,255,255,0.08);">
          <table style="width:100%;border-collapse:collapse;font-size:0.85rem;">
            <thead>
              <tr style="background:rgba(255,255,255,0.04);text-align:left;">
                <th style="padding:10px;">Vendedor</th>
                <th style="padding:10px;">Vendas</th>
                <th style="padding:10px;">R$ / Venda</th>
                <th style="padding:10px;">Meta</th>
                <th style="padding:10px;">R$ Pós-Meta</th>
                <th style="padding:10px;">Regra da Meta</th>
                <th style="padding:10px;">Comissão</th>
                <th style="padding:10px;">Ações</th>
              </tr>
            </thead>
            <tbody id="gmCommissionsTableBody"></tbody>
          </table>
        </div>
      `;
      hostParent.appendChild(commPanel);

      document.getElementById('gmBtnAddSellerRule')?.addEventListener('click', () => {
        const name = prompt('Nome do vendedor:');
        if (!name || !name.trim()) return;
        const cfg = loadFinUpgradeConfig();
        cfg.hiddenSellers = (cfg.hiddenSellers || []).filter(
          (h) => String(h).trim().toLowerCase() !== name.trim().toLowerCase()
        );
        cfg.sellers.push({
          id: `seller-${Date.now()}`,
          name: name.trim(),
          basePerSale: 10,
          goalQty: 20,
          bonusPerSale: 12,
          mode: 'above',
        });
        saveFinUpgradeConfig(cfg);
        renderSplitFinanceSubtabsUI();
      });
    }

    if (!document.getElementById('gmFinanceOnlyFeesSubtab')) {
      const feesPanel = document.createElement('div');
      feesPanel.id = 'gmFinanceOnlyFeesSubtab';
      feesPanel.style.display = 'none';
      feesPanel.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <div>
            <h3 style="margin:0;font-size:1.05rem;">Taxas da Maquininha, Formas de Pagamento & Sites</h3>
            <small style="opacity:0.75;">Valores bloqueados até clicar em Editar; adicione ou remova formas de pagamento e sites.</small>
          </div>
          <button type="button" id="gmBtnAddSiteFeeRule" style="padding:8px 14px;border-radius:8px;border:none;background:#3b82f6;color:#fff;font-weight:600;cursor:pointer;">
            + Adicionar Site / Gateway
          </button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:18px;">
          <div style="padding:14px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:0.78rem;opacity:0.75;">Desconto Pagamentos / Máquina</div>
            <div id="gmCardFeeDiscountTotal" style="font-size:1.2rem;font-weight:700;margin-top:4px;">R$ 0,00</div>
          </div>
          <div style="padding:14px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:0.78rem;opacity:0.75;">Desconto Sites / Gateways</div>
            <div id="gmSiteFeeDiscountTotal" style="font-size:1.2rem;font-weight:700;margin-top:4px;">R$ 0,00</div>
          </div>
          <div style="padding:14px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:0.78rem;opacity:0.75;">Total de Taxas Descontadas</div>
            <div id="gmAllFeesDiscountTotal" style="font-size:1.2rem;font-weight:700;margin-top:4px;">R$ 0,00</div>
          </div>
          <div style="padding:14px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:0.78rem;opacity:0.75;">Líquido Final da Loja (pós-taxas)</div>
            <div id="gmStoreNetAfterFees" style="font-size:1.2rem;font-weight:700;margin-top:4px;">R$ 0,00</div>
          </div>
        </div>

        <div style="padding:14px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);margin-bottom:18px;">
          <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <div style="font-weight:600;">Formas de Pagamento Detectadas nas Vendas (inclui novas automaticamente)</div>
            <button type="button" id="gmBtnAddPaymentMethod" style="padding:6px 12px;border-radius:8px;border:none;background:#10b981;color:#0b1115;font-weight:600;cursor:pointer;">
              + Nova Forma de Pagamento
            </button>
          </div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.85rem;">
              <thead>
                <tr style="background:rgba(255,255,255,0.04);text-align:left;">
                  <th style="padding:9px;">Forma de Pagamento</th>
                  <th style="padding:9px;">Vendas</th>
                  <th style="padding:9px;">Bruto</th>
                  <th style="padding:9px;">Taxa (%)</th>
                  <th style="padding:9px;">Desconto</th>
                  <th style="padding:9px;">Líquido</th>
                  <th style="padding:9px;">Ações</th>
                </tr>
              </thead>
              <tbody id="gmPaymentMethodsTableBody"></tbody>
            </table>
          </div>
        </div>

        <div style="padding:14px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);">
          <div style="font-weight:600;margin-bottom:10px;">Sites & Gateways de Pagamento (ex.: Nuvemshop, Mercado Pago)</div>
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.85rem;">
              <thead>
                <tr style="background:rgba(255,255,255,0.04);text-align:left;">
                  <th style="padding:9px;">Site / Gateway</th>
                  <th style="padding:9px;">Taxa (%)</th>
                  <th style="padding:9px;">Tarifa Fixa (R$)</th>
                  <th style="padding:9px;">Pedidos</th>
                  <th style="padding:9px;">Taxa Cobrada</th>
                  <th style="padding:9px;">Ações</th>
                </tr>
              </thead>
              <tbody id="gmSiteFeesTableBody"></tbody>
            </table>
          </div>
        </div>
      `;
      hostParent.appendChild(feesPanel);

      document.getElementById('gmBtnAddPaymentMethod')?.addEventListener('click', () => {
        const name = prompt('Nome da nova forma de pagamento (ex.: Link de Pagamento, Vale, Stone):');
        if (!name || !name.trim()) return;
        const cleanName = name.trim();
        const rateRaw = prompt('Taxa percentual (%) dessa forma de pagamento:', '2.99');
        const rateNum = Number(String(rateRaw || '0').replace(',', '.')) || 0;
        const cfg = loadFinUpgradeConfig();
        cfg.cardFees.hiddenMethods = (cfg.cardFees.hiddenMethods || []).filter(
          (h) => String(h).trim().toLowerCase() !== cleanName.toLowerCase()
        );
        cfg.cardFees.customMethods = cfg.cardFees.customMethods || {};
        cfg.cardFees.customMethods[cleanName] = rateNum;
        saveFinUpgradeConfig(cfg);
        renderSplitFinanceSubtabsUI();
      });

      document.getElementById('gmBtnAddSiteFeeRule')?.addEventListener('click', () => {
        const name = prompt('Nome do site ou gateway (ex.: Nuvemshop, Mercado Pago, Appmax):');
        if (!name || !name.trim()) return;
        const pctRaw = prompt('Taxa percentual (%) cobrada por esse site:', '2.99');
        const fixedRaw = prompt('Tarifa fixa por venda em R$ (0 se não houver):', '0');
        const cfg = loadFinUpgradeConfig();
        cfg.siteFees.push({
          id: `site-${Date.now()}`,
          name: name.trim(),
          percent: Number(String(pctRaw || '0').replace(',', '.')) || 0,
          fixedFee: Number(String(fixedRaw || '0').replace(',', '.')) || 0,
        });
        saveFinUpgradeConfig(cfg);
        renderSplitFinanceSubtabsUI();
      });
    }

    const overviewBtn = Array.from(document.querySelectorAll('button, a')).find(
      (el) => el.textContent && el.textContent.trim() === 'Visão Geral & Extrato'
    );
    if (overviewBtn && overviewBtn.parentElement) {
      if (!document.getElementById('gmBtnFinanceCommissionsTab')) {
        const commBtn = overviewBtn.cloneNode(true);
        commBtn.id = 'gmBtnFinanceCommissionsTab';
        commBtn.innerHTML = `${makeIconSvg('commission')}<span>Comissões</span>`;
        commBtn.style.display = 'inline-flex';
        commBtn.style.alignItems = 'center';
        commBtn.removeAttribute('onclick');
        commBtn.addEventListener('click', (e) => {
          e.preventDefault();
          openCommissionsSubtab();
        });
        overviewBtn.parentElement.appendChild(commBtn);
      }

      if (!document.getElementById('gmBtnFinanceFeesTab')) {
        const feesBtn = overviewBtn.cloneNode(true);
        feesBtn.id = 'gmBtnFinanceFeesTab';
        feesBtn.innerHTML = `${makeIconSvg('fee')}<span>Taxas</span>`;
        feesBtn.style.display = 'inline-flex';
        feesBtn.style.alignItems = 'center';
        feesBtn.removeAttribute('onclick');
        feesBtn.addEventListener('click', (e) => {
          e.preventDefault();
          openFeesSubtab();
        });
        overviewBtn.parentElement.appendChild(feesBtn);
      }
    }
  }

  function hideCustomFinanceSubtabs() {
    const c = document.getElementById('gmFinanceOnlyCommissionsSubtab');
    const f = document.getElementById('gmFinanceOnlyFeesSubtab');
    if (c) c.style.display = 'none';
    if (f) f.style.display = 'none';
    updateSidebarHighlight('overview');
  }

  function openCommissionsSubtab() {
    ensureSplitFinanceSubtabs();
    const overviewPart = document.getElementById('gmFinanceOverviewPart');
    const controlPart = document.getElementById('gmFinanceControlSubtab');
    const commPart = document.getElementById('gmFinanceOnlyCommissionsSubtab');
    const feesPart = document.getElementById('gmFinanceOnlyFeesSubtab');

    if (overviewPart) {
      overviewPart.classList.remove('active-part');
      overviewPart.style.display = 'none';
    }
    if (controlPart) {
      controlPart.classList.remove('active-part');
      controlPart.style.display = 'none';
    }
    if (feesPart) feesPart.style.display = 'none';
    if (commPart) commPart.style.display = 'block';

    updateSidebarHighlight('commissions');
    renderSplitFinanceSubtabsUI();
  }

  function openFeesSubtab() {
    ensureSplitFinanceSubtabs();
    const overviewPart = document.getElementById('gmFinanceOverviewPart');
    const controlPart = document.getElementById('gmFinanceControlSubtab');
    const commPart = document.getElementById('gmFinanceOnlyCommissionsSubtab');
    const feesPart = document.getElementById('gmFinanceOnlyFeesSubtab');

    if (overviewPart) {
      overviewPart.classList.remove('active-part');
      overviewPart.style.display = 'none';
    }
    if (controlPart) {
      controlPart.classList.remove('active-part');
      controlPart.style.display = 'none';
    }
    if (commPart) commPart.style.display = 'none';
    if (feesPart) feesPart.style.display = 'block';

    updateSidebarHighlight('fees');
    renderSplitFinanceSubtabsUI();
  }

  function renderSplitFinanceSubtabsUI() {
    ensureSplitFinanceSubtabs();
    const cfg = loadFinUpgradeConfig();
    const report = computeFinanceBreakdownReport(cfg);

    const setEl = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setEl(
      'gmFinPeriodSummaryBadge',
      `${report.filteredSalesCount} venda(s) no período selecionado`
    );

    setEl('gmCommTotalValue', formatMoneyBR(report.totalSellerCommissions));
    setEl(
      'gmUnassignedSalesSummary',
      `${report.unassignedCount} venda(s) • ${formatMoneyBR(report.unassignedGross)}`
    );

    const commBody = document.getElementById('gmCommissionsTableBody');
    if (commBody) {
      commBody.innerHTML = report.sellerRows
        .map((row, idx) => {
          const isEditing = editingSellerRows.has(idx);
          const disAttr = isEditing ? '' : 'disabled';
          const opStyle = isEditing ? 'opacity:1;' : 'opacity:0.75;';
          return `
            <tr style="border-top:1px solid rgba(255,255,255,0.06);">
              <td style="padding:9px;"><strong>${row.name}</strong><br><small style="opacity:0.7;">${row.appliedRateLabel}</small></td>
              <td style="padding:9px;">${row.qty}</td>
              <td style="padding:9px;">
                <input type="number" step="0.01" ${disAttr} data-idx="${idx}" data-field="basePerSale" value="${row.basePerSale}" style="width:78px;padding:5px;border-radius:6px;background:#161922;color:#fff;border:1px solid rgba(255,255,255,0.16);${opStyle}" />
              </td>
              <td style="padding:9px;">
                <input type="number" step="1" ${disAttr} data-idx="${idx}" data-field="goalQty" value="${row.goalQty}" style="width:66px;padding:5px;border-radius:6px;background:#161922;color:#fff;border:1px solid rgba(255,255,255,0.16);${opStyle}" />
              </td>
              <td style="padding:9px;">
                <input type="number" step="0.01" ${disAttr} data-idx="${idx}" data-field="bonusPerSale" value="${row.bonusPerSale}" style="width:78px;padding:5px;border-radius:6px;background:#161922;color:#fff;border:1px solid rgba(255,255,255,0.16);${opStyle}" />
              </td>
              <td style="padding:9px;">
                <select ${disAttr} data-idx="${idx}" data-field="mode" style="padding:5px 7px;border-radius:6px;background:#161922;color:#fff;border:1px solid rgba(255,255,255,0.16);${opStyle}">
                  <option value="above" ${row.mode === 'above' ? 'selected' : ''}>Apenas acima da meta</option>
                  <option value="all" ${row.mode === 'all' ? 'selected' : ''}>Todas as vendas</option>
                </select>
              </td>
              <td style="padding:9px;"><strong>${formatMoneyBR(row.commissionAmount)}</strong></td>
              <td style="padding:9px;display:flex;gap:6px;">
                <button type="button" data-toggle-seller="${idx}" style="padding:5px 10px;border-radius:6px;border:none;background:${isEditing ? '#10b981' : '#3b82f6'};color:${isEditing ? '#0b1115' : '#fff'};font-weight:600;cursor:pointer;">
                  ${isEditing ? 'Salvar' : 'Editar'}
                </button>
                <button type="button" data-rm-seller="${idx}" style="padding:5px 8px;border-radius:6px;border:none;background:rgba(239,68,68,0.2);color:#fca5a5;cursor:pointer;">Remover</button>
              </td>
            </tr>
          `;
        })
        .join('');

      commBody.querySelectorAll('button[data-toggle-seller]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.toggleSeller);
          if (!editingSellerRows.has(idx)) {
            editingSellerRows.add(idx);
            renderSplitFinanceSubtabsUI();
            return;
          }
          const currentCfg = loadFinUpgradeConfig();
          const rowData = report.sellerRows[idx];
          const inputs = commBody.querySelectorAll(`[data-idx="${idx}"]`);
          const target = currentCfg.sellers.find(
            (s) => String(s.name || '').trim().toLowerCase() === String(rowData.name || '').trim().toLowerCase()
          ) || {
            id: `seller-${idx}-${Date.now()}`,
            name: rowData.name,
            basePerSale: 10,
            goalQty: 20,
            bonusPerSale: 12,
            mode: 'above',
          };
          inputs.forEach((inp) => {
            const field = inp.dataset.field;
            if (field === 'mode') target.mode = inp.value;
            else target[field] = Number(String(inp.value || '0').replace(',', '.')) || 0;
          });
          if (!currentCfg.sellers.some((s) => s === target)) {
            currentCfg.sellers.push(target);
          }
          saveFinUpgradeConfig(currentCfg);
          editingSellerRows.delete(idx);
          renderSplitFinanceSubtabsUI();
        });
      });

      commBody.querySelectorAll('button[data-rm-seller]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.rmSeller);
          const rowData = report.sellerRows[idx];
          if (!rowData) return;
          const currentCfg = loadFinUpgradeConfig();
          const targetNorm = String(rowData.name || '').trim().toLowerCase();
          currentCfg.sellers = (currentCfg.sellers || []).filter(
            (s) => String(s.name || '').trim().toLowerCase() !== targetNorm
          );
          currentCfg.hiddenSellers = Array.from(
            new Set([...(currentCfg.hiddenSellers || []), targetNorm])
          );
          editingSellerRows.delete(idx);
          saveFinUpgradeConfig(currentCfg);
          renderSplitFinanceSubtabsUI();
        });
      });
    }

    setEl('gmCardFeeDiscountTotal', formatMoneyBR(report.cardFeeDiscount));
    setEl('gmSiteFeeDiscountTotal', formatMoneyBR(report.siteFeeDiscount));
    setEl('gmAllFeesDiscountTotal', formatMoneyBR(report.totalFeesDiscount));
    setEl('gmStoreNetAfterFees', formatMoneyBR(report.netStoreTotal));

    const payBody = document.getElementById('gmPaymentMethodsTableBody');
    if (payBody) {
      payBody.innerHTML = report.paymentBreakdown
        .map((pm, pIdx) => {
          const isEditing = editingPaymentRows.has(pIdx);
          const disAttr = isEditing ? '' : 'disabled';
          const opStyle = isEditing ? 'opacity:1;' : 'opacity:0.75;';
          return `
            <tr style="border-top:1px solid rgba(255,255,255,0.06);">
              <td style="padding:8px;"><strong>${pm.method}</strong></td>
              <td style="padding:8px;">${pm.salesCount}</td>
              <td style="padding:8px;">${formatMoneyBR(pm.grossVolume)}</td>
              <td style="padding:8px;">
                <input type="number" step="0.01" ${disAttr} data-pay-idx="${pIdx}" value="${pm.ratePct}" style="width:78px;padding:5px;border-radius:6px;background:#161922;color:#fff;border:1px solid rgba(255,255,255,0.16);${opStyle}" />
              </td>
              <td style="padding:8px;">${formatMoneyBR(pm.feeTotal)}</td>
              <td style="padding:8px;"><strong>${formatMoneyBR(pm.netVolume)}</strong></td>
              <td style="padding:8px;display:flex;gap:6px;">
                <button type="button" data-toggle-pay="${pIdx}" style="padding:5px 10px;border-radius:6px;border:none;background:${isEditing ? '#10b981' : '#3b82f6'};color:${isEditing ? '#0b1115' : '#fff'};font-weight:600;cursor:pointer;">
                  ${isEditing ? 'Salvar' : 'Editar'}
                </button>
                <button type="button" data-del-pay="${pIdx}" style="padding:5px 8px;border-radius:6px;border:none;background:rgba(239,68,68,0.2);color:#fca5a5;cursor:pointer;">Excluir</button>
              </td>
            </tr>
          `;
        })
        .join('');

      payBody.querySelectorAll('button[data-toggle-pay]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pIdx = Number(btn.dataset.togglePay);
          if (!editingPaymentRows.has(pIdx)) {
            editingPaymentRows.add(pIdx);
            renderSplitFinanceSubtabsUI();
            return;
          }
          const pm = report.paymentBreakdown[pIdx];
          const inp = payBody.querySelector(`input[data-pay-idx="${pIdx}"]`);
          if (!pm || !inp) return;
          const rateNum = Number(String(inp.value || '0').replace(',', '.')) || 0;
          const currentCfg = loadFinUpgradeConfig();
          const stdKey = classifyStandardPaymentKey(pm.method);
          if (stdKey) {
            currentCfg.cardFees[stdKey] = rateNum;
          } else {
            currentCfg.cardFees.customMethods = currentCfg.cardFees.customMethods || {};
            currentCfg.cardFees.customMethods[pm.method] = rateNum;
          }
          saveFinUpgradeConfig(currentCfg);
          editingPaymentRows.delete(pIdx);
          renderSplitFinanceSubtabsUI();
        });
      });

      payBody.querySelectorAll('button[data-del-pay]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pIdx = Number(btn.dataset.delPay);
          const pm = report.paymentBreakdown[pIdx];
          if (!pm) return;
          const currentCfg = loadFinUpgradeConfig();
          if (currentCfg.cardFees.customMethods && pm.method in currentCfg.cardFees.customMethods) {
            delete currentCfg.cardFees.customMethods[pm.method];
          }
          currentCfg.cardFees.hiddenMethods = Array.from(
            new Set([...(currentCfg.cardFees.hiddenMethods || []), pm.method])
          );
          editingPaymentRows.delete(pIdx);
          saveFinUpgradeConfig(currentCfg);
          renderSplitFinanceSubtabsUI();
        });
      });
    }

    const sitesBody = document.getElementById('gmSiteFeesTableBody');
    if (sitesBody) {
      sitesBody.innerHTML = report.siteStats
        .map((st, sIdx) => {
          const isEditing = editingSiteRows.has(sIdx);
          const disAttr = isEditing ? '' : 'disabled';
          const opStyle = isEditing ? 'opacity:1;' : 'opacity:0.75;';
          return `
            <tr style="border-top:1px solid rgba(255,255,255,0.06);">
              <td style="padding:8px;">
                <input type="text" ${disAttr} data-site-idx="${sIdx}" data-site-field="name" value="${st.rule.name}" style="width:140px;padding:5px;border-radius:6px;background:#161922;color:#fff;border:1px solid rgba(255,255,255,0.16);${opStyle}" />
              </td>
              <td style="padding:8px;">
                <input type="number" step="0.01" ${disAttr} data-site-idx="${sIdx}" data-site-field="percent" value="${st.rule.percent}" style="width:76px;padding:5px;border-radius:6px;background:#161922;color:#fff;border:1px solid rgba(255,255,255,0.16);${opStyle}" />
              </td>
              <td style="padding:8px;">
                <input type="number" step="0.01" ${disAttr} data-site-idx="${sIdx}" data-site-field="fixedFee" value="${st.rule.fixedFee || 0}" style="width:76px;padding:5px;border-radius:6px;background:#161922;color:#fff;border:1px solid rgba(255,255,255,0.16);${opStyle}" />
              </td>
              <td style="padding:8px;">${st.salesCount}</td>
              <td style="padding:8px;"><strong>${formatMoneyBR(st.feeTotal)}</strong></td>
              <td style="padding:8px;display:flex;gap:6px;">
                <button type="button" data-toggle-site="${sIdx}" style="padding:5px 10px;border-radius:6px;border:none;background:${isEditing ? '#10b981' : '#3b82f6'};color:${isEditing ? '#0b1115' : '#fff'};font-weight:600;cursor:pointer;">
                  ${isEditing ? 'Salvar' : 'Editar'}
                </button>
                <button type="button" data-del-site="${sIdx}" style="padding:5px 8px;border-radius:6px;border:none;background:rgba(239,68,68,0.2);color:#fca5a5;cursor:pointer;">Excluir</button>
              </td>
            </tr>
          `;
        })
        .join('');

      sitesBody.querySelectorAll('button[data-toggle-site]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sIdx = Number(btn.dataset.toggleSite);
          if (!editingSiteRows.has(sIdx)) {
            editingSiteRows.add(sIdx);
            renderSplitFinanceSubtabsUI();
            return;
          }
          const currentCfg = loadFinUpgradeConfig();
          const inputs = sitesBody.querySelectorAll(`[data-site-idx="${sIdx}"]`);
          const target = currentCfg.siteFees[sIdx] || { id: `site-${sIdx}`, name: '', percent: 0, fixedFee: 0 };
          inputs.forEach((inp) => {
            const f = inp.dataset.siteField;
            if (f === 'name') target.name = inp.value.trim();
            else target[f] = Number(String(inp.value || '0').replace(',', '.')) || 0;
          });
          currentCfg.siteFees[sIdx] = target;
          saveFinUpgradeConfig(currentCfg);
          editingSiteRows.delete(sIdx);
          renderSplitFinanceSubtabsUI();
        });
      });

      sitesBody.querySelectorAll('button[data-del-site]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sIdx = Number(btn.dataset.delSite);
          const currentCfg = loadFinUpgradeConfig();
          currentCfg.siteFees.splice(sIdx, 1);
          editingSiteRows.delete(sIdx);
          saveFinUpgradeConfig(currentCfg);
          renderSplitFinanceSubtabsUI();
        });
      });
    }
  }

  if (typeof applyFinanceSubtab === 'function' && !applyFinanceSubtab.__gmCommWrapped) {
    const origApply = applyFinanceSubtab;
    window.applyFinanceSubtab = function (finSubtab) {
      hideCustomFinanceSubtabs();
      return origApply.apply(this, arguments);
    };
    window.applyFinanceSubtab.__gmCommWrapped = true;
  }

  if (typeof window.updateFinanceOverviewCards === 'function' && !window.updateFinanceOverviewCards.__gmPeriodWrapped) {
    window.updateFinanceOverviewCards = function () {
      ensurePeriodFilterInOverview();
      ensureSplitFinanceSubtabs();
      const cfg = loadFinUpgradeConfig();
      const filteredSales = getFilteredSales(cfg);
      const filteredEntries = getFilteredEntries(cfg);

      const receitaVendas = filteredSales.reduce((acc, s) => acc + Number(s?.total || 0), 0);
      const receitaLancamentos = filteredEntries
        .filter((e) => e?.type === 'Receita')
        .reduce((acc, e) => acc + Number(e?.amount || 0), 0);
      const receitaBruta = receitaVendas > 0 ? receitaVendas : receitaLancamentos;

      const custoItensVendas = filteredSales.reduce((acc, s) => {
        if (!Array.isArray(s?.rawItems)) return acc;
        return (
          acc +
          s.rawItems.reduce((sum, it) => {
            const qty = Number(it?.qty || 1);
            const cost = Number(it?.cost || it?.unitCost || 0);
            return sum + qty * cost;
          }, 0)
        );
      }, 0);

      const cmvEstimado = custoItensVendas > 0 ? custoItensVendas : receitaBruta * 0.45;
      const despesasLancamentos = filteredEntries
        .filter((e) => e?.type === 'Despesa')
        .reduce((acc, e) => acc + Number(e?.amount || 0), 0);
      const lucroLiquido = receitaBruta - cmvEstimado - despesasLancamentos;

      const setText = (ids, val) => {
        for (const id of ids) {
          const el = document.getElementById(id);
          if (el) {
            el.textContent = val;
            return;
          }
        }
      };

      setText(['finMetricGross', 'finMetricReceita'], formatMoneyBR(receitaBruta));
      setText(['finMetricCmv'], formatMoneyBR(cmvEstimado));
      setText(['finMetricExpenses', 'finMetricDespesas'], formatMoneyBR(despesasLancamentos));
      setText(['finMetricNetProfit', 'finMetricNetProf', 'finMetricLucro'], formatMoneyBR(lucroLiquido));

      renderSplitFinanceSubtabsUI();
    };
    window.updateFinanceOverviewCards.__gmPeriodWrapped = true;
  }

  window.openFinanceCommissionsSubtab = openCommissionsSubtab;
  window.openFinanceFeesSubtab = openFeesSubtab;
})();
(function gmMrEssenceStockAndImporterUpgrade() {
  if (window.__gmMrEssenceStockUpgradeLoaded) return;
  window.__gmMrEssenceStockUpgradeLoaded = true;

  const DECANTS_STORAGE_KEY = 'gm_mr_essence_stock_v1';
  const SEALED_STORAGE_KEY = 'gm_mr_essence_sealed_stock_v1';
  const editingDecantIds = new Set();
  const editingSealedIds = new Set();
  let activeStockSubtab = 'all'; // 'all' | 'decants' | 'sealed'
  let openActionMenuKey = null;

  const initialMrEssenceStock = [
    { id: 'decant-01', fragrance: '1 Million', supplier: 'Mr. Essence', batch: 'MR-01', qty2ml: 109, cost2ml: 2.1, qty5ml: 76, cost5ml: 5.25 },
    { id: 'decant-02', fragrance: '1 Million Lucky', supplier: 'Mr. Essence', batch: 'MR-02', qty2ml: 1, cost2ml: 3.8, qty5ml: 36, cost5ml: 9.5 },
    { id: 'decant-03', fragrance: '212 Men', supplier: 'Mr. Essence', batch: 'MR-03', qty2ml: 63, cost2ml: 3.8, qty5ml: 99, cost5ml: 9.5 },
    { id: 'decant-04', fragrance: '212 Sexy Men', supplier: 'Mr. Essence', batch: 'MR-04', qty2ml: 0, cost2ml: 4.93, qty5ml: 5, cost5ml: 12.33 },
    { id: 'decant-05', fragrance: '212 VIP Black', supplier: 'Mr. Essence', batch: 'MR-05', qty2ml: 22, cost2ml: 3.12, qty5ml: 53, cost5ml: 7.8 },
    { id: 'decant-06', fragrance: '212 VIP Rose', supplier: 'Mr. Essence', batch: 'MR-06', qty2ml: 16, cost2ml: 6.31, qty5ml: 0, cost5ml: 15.78 },
    { id: 'decant-07', fragrance: 'Allure Homme Sport', supplier: 'Mr. Essence', batch: 'MR-07', qty2ml: 7, cost2ml: 3.8, qty5ml: 15, cost5ml: 9.5 },
    { id: 'decant-08', fragrance: 'Animale', supplier: 'Mr. Essence', batch: 'MR-08', qty2ml: 0, cost2ml: 3.36, qty5ml: 1, cost5ml: 8.39 },
    { id: 'decant-09', fragrance: 'Armani Code Feminino', supplier: 'Mr. Essence', batch: 'MR-09', qty2ml: 15, cost2ml: 6.88, qty5ml: 16, cost5ml: 17.19 },
    { id: 'decant-10', fragrance: 'Azzaro Wanted', supplier: 'Mr. Essence', batch: 'MR-10', qty2ml: 0, cost2ml: 3.12, qty5ml: 2, cost5ml: 7.8 },
    { id: 'decant-11', fragrance: 'Black XS Feminino', supplier: 'Mr. Essence', batch: 'MR-11', qty2ml: 34, cost2ml: 4.65, qty5ml: 35, cost5ml: 11.63 },
    { id: 'decant-12', fragrance: 'Bleu de Chanel', supplier: 'Mr. Essence', batch: 'MR-12', qty2ml: 0, cost2ml: 3.8, qty5ml: 0, cost5ml: 9.5 },
    { id: 'decant-13', fragrance: 'CH', supplier: 'Mr. Essence', batch: 'MR-13', qty2ml: 22, cost2ml: 7.2, qty5ml: 13, cost5ml: 18 },
    { id: 'decant-14', fragrance: 'CH MEN', supplier: 'Mr. Essence', batch: 'MR-14', qty2ml: 2, cost2ml: 7.2, qty5ml: 1, cost5ml: 18 },
    { id: 'decant-15', fragrance: 'Chanel Chance Fraiche', supplier: 'Mr. Essence', batch: 'MR-15', qty2ml: 43, cost2ml: 3.8, qty5ml: 0, cost5ml: 9.5 },
    { id: 'decant-16', fragrance: 'Chanel Chance Tendre', supplier: 'Mr. Essence', batch: 'MR-16', qty2ml: 17, cost2ml: 3.8, qty5ml: 4, cost5ml: 9.5 },
    { id: 'decant-17', fragrance: 'Chanel N5', supplier: 'Mr. Essence', batch: 'MR-17', qty2ml: 1, cost2ml: 11.14, qty5ml: 0, cost5ml: 27.84 },
    { id: 'decant-18', fragrance: 'Chloe', supplier: 'Mr. Essence', batch: 'MR-18', qty2ml: 27, cost2ml: 4.93, qty5ml: 12, cost5ml: 12.33 },
    { id: 'decant-19', fragrance: 'CK Eternity EDP Feminino', supplier: 'Mr. Essence', batch: 'MR-19', qty2ml: 24, cost2ml: 3.8, qty5ml: 8, cost5ml: 9.5 },
    { id: 'decant-20', fragrance: 'CK Eternity EDT', supplier: 'Mr. Essence', batch: 'MR-20', qty2ml: 90, cost2ml: 3.8, qty5ml: 75, cost5ml: 9.5 },
    { id: 'decant-21', fragrance: 'Dolce & Gabbana The One', supplier: 'Mr. Essence', batch: 'MR-21', qty2ml: 0, cost2ml: 3.8, qty5ml: 3, cost5ml: 9.5 },
    { id: 'decant-22', fragrance: 'Dolce Gabbana Light Blue feminino', supplier: 'Mr. Essence', batch: 'MR-22', qty2ml: 0, cost2ml: 3.8, qty5ml: 8, cost5ml: 9.5 },
    { id: 'decant-23', fragrance: 'Ferrari Black', supplier: 'Mr. Essence', batch: 'MR-23', qty2ml: 5, cost2ml: 3.26, qty5ml: 0, cost5ml: 8.16 },
    { id: 'decant-24', fragrance: 'Hugo Boss Dark Blue', supplier: 'Mr. Essence', batch: 'MR-24', qty2ml: 0, cost2ml: 4.93, qty5ml: 5, cost5ml: 12.33 },
    { id: 'decant-25', fragrance: 'Hugo Boss Man', supplier: 'Mr. Essence', batch: 'MR-25', qty2ml: 36, cost2ml: 3.32, qty5ml: 34, cost5ml: 8.29 },
    { id: 'decant-26', fragrance: 'Invictus', supplier: 'Mr. Essence', batch: 'MR-26', qty2ml: 145, cost2ml: 3.18, qty5ml: 213, cost5ml: 7.94 },
    { id: 'decant-27', fragrance: 'Le male Jean Paul', supplier: 'Mr. Essence', batch: 'MR-27', qty2ml: 126, cost2ml: 3.12, qty5ml: 75, cost5ml: 7.8 },
    { id: 'decant-28', fragrance: 'L’Interdit', supplier: 'Mr. Essence', batch: 'MR-28', qty2ml: 0, cost2ml: 7.2, qty5ml: 1, cost5ml: 18 },
    { id: 'decant-29', fragrance: 'Lacoste L12.12 Blanc', supplier: 'Mr. Essence', batch: 'MR-29', qty2ml: 64, cost2ml: 2.87, qty5ml: 55, cost5ml: 7.18 },
    { id: 'decant-30', fragrance: 'Lacoste Original', supplier: 'Mr. Essence', batch: 'MR-30', qty2ml: 1, cost2ml: 7.2, qty5ml: 0, cost5ml: 18 },
    { id: 'decant-31', fragrance: 'Miss Dior Cherie EDP', supplier: 'Mr. Essence', batch: 'MR-31', qty2ml: 68, cost2ml: 5.69, qty5ml: 6, cost5ml: 14.22 },
    { id: 'decant-32', fragrance: 'Miss Dior Cherie Edit', supplier: 'Mr. Essence', batch: 'MR-32', qty2ml: 23, cost2ml: 4.93, qty5ml: 6, cost5ml: 12.33 },
    { id: 'decant-33', fragrance: 'Montblanc Emblem', supplier: 'Mr. Essence', batch: 'MR-33', qty2ml: 0, cost2ml: 3.8, qty5ml: 79, cost5ml: 9.5 },
    { id: 'decant-34', fragrance: 'Montblanc Legend', supplier: 'Mr. Essence', batch: 'MR-34', qty2ml: 51, cost2ml: 5.84, qty5ml: 59, cost5ml: 14.6 },
    { id: 'decant-35', fragrance: 'Montblanc Legend Spirit', supplier: 'Mr. Essence', batch: 'MR-35', qty2ml: 0, cost2ml: 4.93, qty5ml: 2, cost5ml: 12.33 },
    { id: 'decant-36', fragrance: 'My Way', supplier: 'Mr. Essence', batch: 'MR-36', qty2ml: 0, cost2ml: 4.18, qty5ml: 1, cost5ml: 10.44 },
    { id: 'decant-37', fragrance: 'Olympea', supplier: 'Mr. Essence', batch: 'MR-37', qty2ml: 86, cost2ml: 5.26, qty5ml: 0, cost5ml: 13.14 },
    { id: 'decant-38', fragrance: 'Polo Black', supplier: 'Mr. Essence', batch: 'MR-38', qty2ml: 35, cost2ml: 2.67, qty5ml: 22, cost5ml: 6.67 },
    { id: 'decant-39', fragrance: 'Polo Blue', supplier: 'Mr. Essence', batch: 'MR-39', qty2ml: 14, cost2ml: 4.93, qty5ml: 2, cost5ml: 12.33 },
    { id: 'decant-40', fragrance: 'Prada Candy EDP', supplier: 'Mr. Essence', batch: 'MR-40', qty2ml: 43, cost2ml: 5.26, qty5ml: 57, cost5ml: 13.14 },
    { id: 'decant-41', fragrance: 'Ralphs Club', supplier: 'Mr. Essence', batch: 'MR-41', qty2ml: 45, cost2ml: 4.48, qty5ml: 19, cost5ml: 11.2 },
    { id: 'decant-42', fragrance: 'Versace Dylan Blue', supplier: 'Mr. Essence', batch: 'MR-42', qty2ml: 27, cost2ml: 3.8, qty5ml: 16, cost5ml: 9.5 },
    { id: 'decant-43', fragrance: 'Rouge Royal', supplier: 'Mr. Essence', batch: 'MR-43', qty2ml: 0, cost2ml: 3.8, qty5ml: 3, cost5ml: 9.5 },
    { id: 'decant-44', fragrance: 'Si', supplier: 'Mr. Essence', batch: 'MR-44', qty2ml: 0, cost2ml: 7.2, qty5ml: 4, cost5ml: 18 },
    { id: 'decant-45', fragrance: 'Silver Scent', supplier: 'Mr. Essence', batch: 'MR-45', qty2ml: 0, cost2ml: 6, qty5ml: 14, cost5ml: 15 },
  ];

  function enrichDecantRows(rows) {
    return (rows || []).map((r, i) => {
      const q2 = Number(r.qty2ml || 0);
      const c2 = Number(r.cost2ml || 0);
      const q5 = Number(r.qty5ml || 0);
      const c5 = Number(r.cost5ml || 0);
      const total2ml = Number((q2 * c2).toFixed(2));
      const total5ml = Number((q5 * c5).toFixed(2));
      const totalValue = Number((total2ml + total5ml).toFixed(2));
      return {
        id: r.id || `decant-${String(i + 1).padStart(2, '0')}`,
        fragrance: String(r.fragrance || r.name || '').trim(),
        supplier: String(r.supplier || r.fornecedor || 'Mr. Essence').trim(),
        batch: String(r.batch || r.lote || `MR-${String(i + 1).padStart(2, '0')}`).trim(),
        qty2ml: q2,
        cost2ml: c2,
        qty5ml: q5,
        cost5ml: c5,
        total2ml,
        total5ml,
        totalValue,
        totalQty: q2 + q5,
      };
    });
  }

  function enrichSealedRows(rows) {
    return (rows || []).map((r, i) => {
      const q2 = Number(r.qty2ml || 0);
      const c2 = Number(r.cost2ml || 0);
      const q5 = Number(r.qty5ml || 0);
      const c5 = Number(r.cost5ml || 0);
      const total2ml = Number((q2 * c2).toFixed(2));
      const total5ml = Number((q5 * c5).toFixed(2));
      const totalValue = Number((total2ml + total5ml).toFixed(2));
      return {
        id: r.id || `sealed-${String(i + 1).padStart(2, '0')}`,
        fragrance: String(r.fragrance || r.name || '').trim(),
        supplier: String(r.supplier || r.fornecedor || 'Mr. Essence').trim(),
        batch: String(r.batch || r.lote || `LAC-${String(i + 1).padStart(2, '0')}`).trim(),
        qty2ml: q2,
        cost2ml: c2,
        qty5ml: q5,
        cost5ml: c5,
        total2ml,
        total5ml,
        totalValue,
        totalQty: q2 + q5,
      };
    });
  }

  function loadDecantsList() {
    try {
      const raw = localStorage.getItem(DECANTS_STORAGE_KEY);
      if (!raw) {
        const seeded = enrichDecantRows(initialMrEssenceStock);
        localStorage.setItem(DECANTS_STORAGE_KEY, JSON.stringify(seeded));
        return seeded;
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return enrichDecantRows(parsed);
      return enrichDecantRows(initialMrEssenceStock);
    } catch (_) {
      return enrichDecantRows(initialMrEssenceStock);
    }
  }

  function saveDecantsList(list) {
    try {
      localStorage.setItem(DECANTS_STORAGE_KEY, JSON.stringify(enrichDecantRows(list)));
    } catch (_) {}
  }

  function loadSealedList() {
    try {
      const raw = localStorage.getItem(SEALED_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? enrichSealedRows(parsed) : [];
    } catch (_) {
      return [];
    }
  }

  function saveSealedList(list) {
    try {
      localStorage.setItem(SEALED_STORAGE_KEY, JSON.stringify(enrichSealedRows(list)));
    } catch (_) {}
  }

  function fmtBRLMoney(v) {
    if (typeof gmFormatCurrency === 'function') return gmFormatCurrency(v);
    return `R$ ${Number(v || 0).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  function isStockTabVisible() {
    const headings = Array.from(document.querySelectorAll('h1, h2, h3, div, span'));
    return headings.some((el) => {
      const txt = (el.textContent || '').trim();
      return (txt === 'Estoque & Lotes' || txt.includes('Estoque & Lotes')) && el.offsetParent !== null;
    });
  }

  function syncTopStockSummaryCards(decants, sealed) {
    const decantUnits = decants.reduce((acc, d) => acc + d.totalQty, 0);
    const sealedUnits = sealed.reduce((acc, s) => acc + s.totalQty, 0);
    const totalUnitsAll = decantUnits + sealedUnits;

    const lowDecants = decants.filter((d) => d.totalQty <= 2).length;
    const lowSealed = sealed.filter((s) => s.totalQty <= 2).length;
    const totalLowStock = lowDecants + lowSealed;

    const cards = Array.from(document.querySelectorAll('div'));
    for (const card of cards) {
      if (card.offsetParent === null) continue;
      const text = (card.textContent || '').replace(/\s+/g, ' ').trim();
      if (text.startsWith('Unidades Totais') && text.length < 40) {
        const numEl = Array.from(card.querySelectorAll('*')).find(
          (el) => el.children.length === 0 && /^\d[\d.]*$/.test((el.textContent || '').trim())
        );
        if (numEl) numEl.textContent = String(totalUnitsAll);
      }
      if (text.startsWith('Estoque Baixo (≤2)') && text.length < 45) {
        const numEl = Array.from(card.querySelectorAll('*')).find(
          (el) => el.children.length === 0 && /^\d[\d.]*$/.test((el.textContent || '').trim())
        );
        if (numEl) numEl.textContent = String(totalLowStock);
      }
    }
  }

  function parseRowsFromSheetMatrix(matrix) {
    if (!Array.isArray(matrix) || !matrix.length) return [];
    const headerIdx = matrix.findIndex(
      (row) =>
        Array.isArray(row) &&
        row.some((cell) => {
          const c = String(cell || '').trim().toLowerCase();
          return c === 'fragrância' || c === 'fragrancia';
        })
    );
    const dataRows = headerIdx >= 0 ? matrix.slice(headerIdx + 1) : matrix;
    const parsed = [];

    for (const row of dataRows) {
      if (!Array.isArray(row)) continue;
      const frag = String(row[0] || '').trim();
      if (!frag || frag.toLowerCase().startsWith('subtotal') || frag.toLowerCase().startsWith('proporção')) {
        continue;
      }
      const toNum = (val) => {
        if (val === null || val === undefined || val === '') return 0;
        const n = Number(String(val).replace(/\./g, '').replace(',', '.'));
        return isNaN(n) ? Number(String(val).replace(',', '.')) || 0 : n;
      };
      parsed.push({
        fragrance: frag,
        supplier: 'Mr. Essence',
        qty2ml: Math.round(toNum(row[1])),
        cost2ml: toNum(row[2]),
        qty5ml: Math.round(toNum(row[3])),
        cost5ml: toNum(row[4]),
      });
    }
    return enrichDecantRows(parsed);
  }

  function handleImportedFile(file) {
    if (!file) return;
    const lower = file.name.toLowerCase();
    const targetIsSealed = activeStockSubtab === 'sealed';

    const applyParsed = (items, sourceLabel) => {
      if (!items.length) {
        alert('Nenhuma fragrância válida encontrada na planilha.');
        return;
      }
      if (targetIsSealed) {
        saveSealedList(enrichSealedRows(items));
      } else {
        saveDecantsList(enrichDecantRows(items));
      }
      renderMrEssenceStockView();
      alert(`${items.length} fragrâncias importadas em ${targetIsSealed ? 'Lacrado' : 'Decants'} (${sourceLabel})!`);
    };

    if (window.XLSX && (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv'))) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const data = new Uint8Array(evt.target.result);
        const wb = window.XLSX.read(data, { type: 'array' });
        const sheetName = wb.SheetNames.includes('Estoque') ? 'Estoque' : wb.SheetNames[0];
        const matrix = window.XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1 });
        applyParsed(parseRowsFromSheetMatrix(matrix), `aba "${sheetName}"`);
      };
      reader.readAsArrayBuffer(file);
      return;
    }

    if (lower.endsWith('.csv')) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const lines = String(evt.target.result || '')
          .split(/\r?\n/)
          .map((l) => l.split(/[;,]/));
        applyParsed(parseRowsFromSheetMatrix(lines), 'CSV');
      };
      reader.readAsText(file, 'utf-8');
      return;
    }

    alert('Para ler arquivos .xlsx direto no navegador, garanta a biblioteca XLSX carregada ou salve em .csv.');
  }

  function findStockHostContainer() {
    if (!isStockTabVisible()) return null;

    const candidates = Array.from(
      document.querySelectorAll('[id*="stock" i], [id*="estoque" i], [data-section*="estoque" i], [data-tab*="estoque" i]')
    ).filter((el) => el.offsetParent !== null);

    for (const el of candidates) {
      if (el.tagName === 'DIV' || el.tagName === 'SECTION') return el;
    }

    const headerMatch = Array.from(document.querySelectorAll('h1, h2, h3, div')).find(
      (el) => el.offsetParent !== null && (el.textContent || '').trim() === 'Estoque & Lotes'
    );
    if (headerMatch) {
      const parentSec = headerMatch.closest('section, main, [class*="content" i], [class*="panel" i], [class*="view" i]');
      if (parentSec && parentSec.offsetParent !== null) return parentSec;
    }
    return null;
  }

  function buildActionDropdownHtml(menuKey, isEditing) {
    const isOpen = openActionMenuKey === menuKey;
    return `
      <div style="position:relative;display:inline-block;">
        <button type="button" data-action-trigger="${menuKey}" style="display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border-radius:8px;background:#1a1e29;color:#f3f4f6;border:1px solid rgba(255,255,255,0.16);font-size:0.8rem;font-weight:600;cursor:pointer;">
          <span>Ações</span>
          <span style="opacity:0.8;">▾</span>
        </button>
        ${
          isOpen
            ? `
          <div data-action-menu="${menuKey}" style="position:fixed;z-index:9999;min-width:175px;padding:6px;border-radius:10px;background:#141821;border:1px solid rgba(255,255,255,0.14);box-shadow:0 12px 28px rgba(0,0,0,0.55);display:flex;flex-direction:column;gap:2px;">
            <button type="button" data-menu-cmd="edit" data-menu-key="${menuKey}" style="display:flex;align-items:center;gap:8px;width:100%;padding:8px 10px;border:none;border-radius:7px;background:transparent;color:#93c5fd;font-size:0.82rem;font-weight:500;text-align:left;cursor:pointer;">
              <span>✏️</span><span>${isEditing ? 'Salvar Alterações' : 'Editar'}</span>
            </button>
            <button type="button" data-menu-cmd="view" data-menu-key="${menuKey}" style="display:flex;align-items:center;gap:8px;width:100%;padding:8px 10px;border:none;border-radius:7px;background:transparent;color:#6ee7b7;font-size:0.82rem;font-weight:500;text-align:left;cursor:pointer;">
              <span>👁️</span><span>Visualizar</span>
            </button>
            <button type="button" data-menu-cmd="adjust" data-menu-key="${menuKey}" style="display:flex;align-items:center;gap:8px;width:100%;padding:8px 10px;border:none;border-radius:7px;background:transparent;color:#fcd34d;font-size:0.82rem;font-weight:500;text-align:left;cursor:pointer;">
              <span>⚖️</span><span>Ajustar Estoque (+/-)</span>
            </button>
            <button type="button" data-menu-cmd="duplicate" data-menu-key="${menuKey}" style="display:flex;align-items:center;gap:8px;width:100%;padding:8px 10px;border:none;border-radius:7px;background:transparent;color:#e5e7eb;font-size:0.82rem;font-weight:500;text-align:left;cursor:pointer;">
              <span>📄</span><span>Duplicar</span>
            </button>
            <div style="height:1px;background:rgba(255,255,255,0.08);margin:4px 0;"></div>
            <button type="button" data-menu-cmd="delete" data-menu-key="${menuKey}" style="display:flex;align-items:center;gap:8px;width:100%;padding:8px 10px;border:none;border-radius:7px;background:transparent;color:#f87171;font-size:0.82rem;font-weight:600;text-align:left;cursor:pointer;">
              <span>🗑️</span><span>Apagar</span>
            </button>
          </div>
        `
            : ''
        }
      </div>
    `;
  }

  function renderFullParityTableHtml({ kind, items, editingSet, subtotalValue }) {
    const prefix = kind === 'sealed' ? 's' : 'd';
    const rowAttr = kind === 'sealed' ? 'data-sealed-row' : 'data-decant-row';
    const titleLabel = kind === 'sealed' ? 'Lacrado' : 'Decants';

    return `
      <div style="margin-bottom:18px;">
        <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <div style="font-weight:600;">${titleLabel} — Subtotal: ${fmtBRLMoney(subtotalValue)}</div>
        </div>
        <div style="overflow-x:auto;border-radius:10px;border:1px solid rgba(255,255,255,0.08);">
          <table style="width:100%;border-collapse:collapse;font-size:0.84rem;">
            <thead>
              <tr style="background:rgba(255,255,255,0.04);text-align:left;">
                <th style="padding:10px;">Fragrância</th>
                <th style="padding:10px;">Fornecedor</th>
                <th style="padding:10px;">Lote</th>
                <th style="padding:10px;">Qtd. 2 ml</th>
                <th style="padding:10px;">Custo 2 ml</th>
                <th style="padding:10px;">Qtd. 5 ml</th>
                <th style="padding:10px;">Custo 5 ml</th>
                <th style="padding:10px;">Total 2 ml</th>
                <th style="padding:10px;">Total 5 ml</th>
                <th style="padding:10px;">Total Conhecido</th>
                <th style="padding:10px;">Ações</th>
              </tr>
            </thead>
            <tbody>
              ${
                items.length
                  ? items
                      .map((it) => {
                        const isEd = editingSet.has(it.id);
                        const dis = isEd ? '' : 'disabled';
                        const op = isEd ? 'opacity:1;' : 'opacity:0.78;';
                        const inpStyle = `padding:5px 7px;border-radius:6px;background:#161922;color:#fff;border:1px solid rgba(255,255,255,0.16);${op}`;
                        const menuKey = `${kind}:${it.id}`;
                        return `
                  <tr ${rowAttr}="${it.id}" style="border-top:1px solid rgba(255,255,255,0.06);">
                    <td style="padding:8px;">
                      <input type="text" ${dis} data-${prefix}-field="fragrance" value="${it.fragrance}" style="width:165px;${inpStyle}" />
                    </td>
                    <td style="padding:8px;">
                      <input type="text" ${dis} data-${prefix}-field="supplier" value="${it.supplier}" style="width:115px;${inpStyle}" />
                    </td>
                    <td style="padding:8px;">
                      <input type="text" ${dis} data-${prefix}-field="batch" value="${it.batch}" style="width:74px;${inpStyle}" />
                    </td>
                    <td style="padding:8px;">
                      <input type="number" step="1" ${dis} data-${prefix}-field="qty2ml" value="${it.qty2ml}" style="width:66px;${inpStyle}" />
                    </td>
                    <td style="padding:8px;">
                      <input type="number" step="0.01" ${dis} data-${prefix}-field="cost2ml" value="${it.cost2ml}" style="width:74px;${inpStyle}" />
                    </td>
                    <td style="padding:8px;">
                      <input type="number" step="1" ${dis} data-${prefix}-field="qty5ml" value="${it.qty5ml}" style="width:66px;${inpStyle}" />
                    </td>
                    <td style="padding:8px;">
                      <input type="number" step="0.01" ${dis} data-${prefix}-field="cost5ml" value="${it.cost5ml}" style="width:74px;${inpStyle}" />
                    </td>
                    <td style="padding:8px;">${fmtBRLMoney(it.total2ml)}</td>
                    <td style="padding:8px;">${fmtBRLMoney(it.total5ml)}</td>
                    <td style="padding:8px;"><strong>${fmtBRLMoney(it.totalValue)}</strong></td>
                    <td style="padding:8px;">${buildActionDropdownHtml(menuKey, isEd)}</td>
                  </tr>
                `;
                      })
                      .join('')
                  : `<tr><td colspan="11" style="padding:14px;text-align:center;opacity:0.7;">Nenhum item em ${titleLabel} ainda. Use "+ Novo Item" ou "Importar Planilha (.xlsx / .csv)".</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderMrEssenceStockView() {
    const existingPanel = document.getElementById('gmMrEssenceStockPanel');
    const host = findStockHostContainer();
    if (!host) {
      if (existingPanel) existingPanel.style.display = 'none';
      return;
    }

    const decants = loadDecantsList();
    const sealed = loadSealedList();
    syncTopStockSummaryCards(decants, sealed);

    const total2mlQty = decants.reduce((acc, i) => acc + i.qty2ml, 0) + sealed.reduce((acc, i) => acc + i.qty2ml, 0);
    const total5mlQty = decants.reduce((acc, i) => acc + i.qty5ml, 0) + sealed.reduce((acc, i) => acc + i.qty5ml, 0);
    const decantsKnownValue = decants.reduce((acc, i) => acc + i.totalValue, 0);
    const sealedKnownValue = sealed.reduce((acc, s) => acc + s.totalValue, 0);

    const decantUnits = decants.reduce((acc, i) => acc + i.totalQty, 0);
    const sealedUnits = sealed.reduce((acc, s) => acc + s.totalQty, 0);
    const allUnitsCount = decantUnits + sealedUnits;
    const allKnownValue = Number((decantsKnownValue + sealedKnownValue).toFixed(2));

    let panel = existingPanel;
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'gmMrEssenceStockPanel';
      panel.style.cssText = 'margin-top:16px;';
      host.appendChild(panel);
    } else if (panel.parentElement !== host) {
      host.appendChild(panel);
    }
    panel.style.display = 'block';

    const tabBtnStyle = (isActive) =>
      `padding:7px 14px;border-radius:8px;border:1px solid ${
        isActive ? 'rgba(245,158,11,0.5)' : 'rgba(255,255,255,0.12)'
      };background:${isActive ? 'rgba(245,158,11,0.18)' : 'rgba(255,255,255,0.04)'};color:${
        isActive ? '#fbbf24' : '#e5e7eb'
      };font-weight:600;font-size:0.82rem;cursor:pointer;`;

    const tablesHtml =
      activeStockSubtab === 'all'
        ? renderFullParityTableHtml({
            kind: 'decant',
            items: decants,
            editingSet: editingDecantIds,
            subtotalValue: decantsKnownValue,
          }) +
          renderFullParityTableHtml({
            kind: 'sealed',
            items: sealed,
            editingSet: editingSealedIds,
            subtotalValue: sealedKnownValue,
          })
        : activeStockSubtab === 'decants'
        ? renderFullParityTableHtml({
            kind: 'decant',
            items: decants,
            editingSet: editingDecantIds,
            subtotalValue: decantsKnownValue,
          })
        : renderFullParityTableHtml({
            kind: 'sealed',
            items: sealed,
            editingSet: editingSealedIds,
            subtotalValue: sealedKnownValue,
          });

    panel.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <div>
          <h3 style="margin:0;font-size:1.05rem;">MR. ESSENCE | Estoque Geral, Decants & Lacrados</h3>
          <small style="opacity:0.75;">${decants.length} item(ns) em Decants • ${sealed.length} item(ns) em Lacrado • Use Ações ▾ em cada linha para editar todos os campos.</small>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
          <input type="file" id="gmStockImportInput" accept=".xlsx,.xls,.csv" style="display:none;" />
          <button type="button" id="gmBtnImportStockFile" style="padding:8px 14px;border-radius:8px;border:none;background:#10b981;color:#0b1115;font-weight:600;cursor:pointer;">
            Importar Planilha (.xlsx / .csv)
          </button>
          <button type="button" id="gmBtnAddStockEntry" style="padding:8px 14px;border-radius:8px;border:none;background:#3b82f6;color:#fff;font-weight:600;cursor:pointer;">
            + Novo Item (${activeStockSubtab === 'sealed' ? 'Lacrado' : 'Decants'})
          </button>
          <button type="button" id="gmBtnResetMrEssenceStock" style="padding:8px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.05);color:#fff;font-size:0.82rem;cursor:pointer;">
            Restaurar Decants Base
          </button>
        </div>
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
        <button type="button" data-stock-subtab="all" style="${tabBtnStyle(activeStockSubtab === 'all')}">
          Total Geral (${allUnitsCount} un.)
        </button>
        <button type="button" data-stock-subtab="decants" style="${tabBtnStyle(activeStockSubtab === 'decants')}">
          Decants (${decantUnits} un.)
        </button>
        <button type="button" data-stock-subtab="sealed" style="${tabBtnStyle(activeStockSubtab === 'sealed')}">
          Lacrado (${sealedUnits} un.)
        </button>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin-bottom:16px;">
        <div style="padding:12px 14px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);">
          <div style="font-size:0.78rem;opacity:0.75;">Total Geral de Unidades</div>
          <div style="font-size:1.2rem;font-weight:700;margin-top:4px;">${allUnitsCount}</div>
        </div>
        <div style="padding:12px 14px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);">
          <div style="font-size:0.78rem;opacity:0.75;">Decants (2 ml / 5 ml)</div>
          <div style="font-size:1.2rem;font-weight:700;margin-top:4px;">${total2mlQty} / ${total5mlQty}</div>
        </div>
        <div style="padding:12px 14px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);">
          <div style="font-size:0.78rem;opacity:0.75;">Lacrado (Unidades)</div>
          <div style="font-size:1.2rem;font-weight:700;margin-top:4px;">${sealedUnits}</div>
        </div>
        <div style="padding:12px 14px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);">
          <div style="font-size:0.78rem;opacity:0.75;">Subtotal Conhecido Geral</div>
          <div style="font-size:1.2rem;font-weight:700;margin-top:4px;">${fmtBRLMoney(allKnownValue)}</div>
        </div>
      </div>

      ${tablesHtml}
    `;

    panel.querySelectorAll('button[data-stock-subtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeStockSubtab = btn.dataset.stockSubtab || 'all';
        openActionMenuKey = null;
        renderMrEssenceStockView();
      });
    });

    const fileInp = document.getElementById('gmStockImportInput');
    const importBtn = document.getElementById('gmBtnImportStockFile');
    const addItemBtn = document.getElementById('gmBtnAddStockEntry');
    const resetBtn = document.getElementById('gmBtnResetMrEssenceStock');

    if (importBtn && fileInp) {
      importBtn.onclick = () => fileInp.click();
      fileInp.onchange = (e) => {
        const f = e.target.files && e.target.files[0];
        if (f) handleImportedFile(f);
        e.target.value = '';
      };
    }

    if (addItemBtn) {
      addItemBtn.onclick = () => {
        const isSealed = activeStockSubtab === 'sealed';
        const label = isSealed ? 'Lacrado' : 'Decants';
        const name = prompt(`Nome da fragrância/produto (${label}):`);
        if (!name || !name.trim()) return;
        const supplier = (prompt('Fornecedor:', 'Mr. Essence') || 'Mr. Essence').trim();
        const newId = `${isSealed ? 'sealed' : 'decant'}-${Date.now()}`;
        const newItem = {
          id: newId,
          fragrance: name.trim(),
          supplier,
          batch: `${isSealed ? 'LAC' : 'MR'}-${Date.now().toString().slice(-3)}`,
          qty2ml: 0,
          cost2ml: 0,
          qty5ml: 0,
          cost5ml: 0,
        };
        if (isSealed) {
          const list = loadSealedList();
          list.unshift(newItem);
          saveSealedList(list);
          editingSealedIds.add(newId);
        } else {
          const list = loadDecantsList();
          list.unshift(newItem);
          saveDecantsList(list);
          editingDecantIds.add(newId);
        }
        openActionMenuKey = null;
        renderMrEssenceStockView();
      };
    }

    if (resetBtn) {
      resetBtn.onclick = () => {
        const seeded = enrichDecantRows(initialMrEssenceStock);
        saveDecantsList(seeded);
        editingDecantIds.clear();
        openActionMenuKey = null;
        renderMrEssenceStockView();
      };
    }

    panel.querySelectorAll('button[data-action-trigger]').forEach((trig) => {
      trig.addEventListener('click', (e) => {
        e.stopPropagation();
        const key = trig.dataset.actionTrigger;
        openActionMenuKey = openActionMenuKey === key ? null : key;
        renderMrEssenceStockView();
        if (openActionMenuKey === key) {
          const menuEl = panel.querySelector(`[data-action-menu="${key}"]`);
          const rect = trig.getBoundingClientRect();
          if (menuEl) {
            const top = Math.min(window.innerHeight - 230, rect.bottom + 6);
            const left = Math.max(12, rect.right - 175);
            menuEl.style.top = `${Math.max(12, top)}px`;
            menuEl.style.left = `${left}px`;
          }
        }
      });
    });

    panel.querySelectorAll('button[data-menu-cmd]').forEach((cmdBtn) => {
      cmdBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cmd = cmdBtn.dataset.menuCmd;
        const key = cmdBtn.dataset.menuKey || '';
        const [kind, id] = key.split(':');
        const isSealed = kind === 'sealed';
        const list = isSealed ? loadSealedList() : loadDecantsList();
        const editingSet = isSealed ? editingSealedIds : editingDecantIds;
        const saveFn = isSealed ? saveSealedList : saveDecantsList;
        const rowSelector = isSealed ? `tr[data-sealed-row="${id}"]` : `tr[data-decant-row="${id}"]`;
        const fieldAttr = isSealed ? 'data-s-field' : 'data-d-field';

        openActionMenuKey = null;

        if (cmd === 'edit') {
          if (!editingSet.has(id)) {
            editingSet.add(id);
            renderMrEssenceStockView();
            return;
          }
          const rowEl = panel.querySelector(rowSelector);
          const target = list.find((item) => item.id === id);
          if (rowEl && target) {
            rowEl.querySelectorAll(`[${fieldAttr}]`).forEach((inp) => {
              const f = inp.getAttribute(fieldAttr);
              if (f === 'fragrance' || f === 'supplier' || f === 'batch') {
                target[f] = inp.value.trim();
              } else {
                target[f] = Number(String(inp.value || '0').replace(',', '.')) || 0;
              }
            });
            saveFn(list);
          }
          editingSet.delete(id);
          renderMrEssenceStockView();
          return;
        }

        const item = list.find((x) => x.id === id);
        if (!item) return;

        if (cmd === 'view') {
          alert(
            [
              `Fragrância: ${item.fragrance}`,
              `Fornecedor: ${item.supplier}`,
              `Lote: ${item.batch}`,
              `2 ml: ${item.qty2ml} un. × ${fmtBRLMoney(item.cost2ml)} = ${fmtBRLMoney(item.total2ml)}`,
              `5 ml: ${item.qty5ml} un. × ${fmtBRLMoney(item.cost5ml)} = ${fmtBRLMoney(item.total5ml)}`,
              `Total Conhecido: ${fmtBRLMoney(item.totalValue)}`,
            ].join('\n')
          );
          return;
        }

        if (cmd === 'adjust') {
          const delta2Raw = prompt(`Ajustar Qtd. 2 ml para "${item.fragrance}" (ex.: +5 ou -2):`, '0');
          if (delta2Raw !== null) {
            item.qty2ml = Math.max(0, item.qty2ml + (Number(String(delta2Raw).replace(',', '.')) || 0));
          }
          const delta5Raw = prompt(`Ajustar Qtd. 5 ml para "${item.fragrance}" (ex.: +5 ou -2):`, '0');
          if (delta5Raw !== null) {
            item.qty5ml = Math.max(0, item.qty5ml + (Number(String(delta5Raw).replace(',', '.')) || 0));
          }
          saveFn(list);
          renderMrEssenceStockView();
          return;
        }

        if (cmd === 'duplicate') {
          const copyId = `${isSealed ? 'sealed' : 'decant'}-${Date.now()}`;
          list.unshift({
            ...item,
            id: copyId,
            batch: `${item.batch}-COPIA`,
          });
          saveFn(list);
          editingSet.add(copyId);
          renderMrEssenceStockView();
          return;
        }

        if (cmd === 'delete') {
          const next = list.filter((x) => x.id !== id);
          saveFn(next);
          editingSet.delete(id);
          renderMrEssenceStockView();
        }
      });
    });
  }

  document.addEventListener(
    'click',
    (e) => {
      const clickedEl = e.target.closest('a, button, li');
      const elId = ((clickedEl && clickedEl.id) || '').toLowerCase();
      const label = ((clickedEl && clickedEl.textContent) || '').toLowerCase();

      if (
        elId.includes('pdv') ||
        label.includes('nova venda') ||
        label.includes('venda express') ||
        label.includes('pdv') ||
        e.target.closest('[role="dialog"], .modal, [id*="modal" i], [id*="venda" i], [id*="pdv" i]')
      ) {
        openActionMenuKey = null;
        return;
      }

      if (!e.target.closest('[data-action-trigger]') && !e.target.closest('[data-action-menu]')) {
        if (openActionMenuKey !== null) {
          openActionMenuKey = null;
          if (isStockTabVisible()) {
            renderMrEssenceStockView();
          }
        }
      }

      if (!clickedEl) return;
      if (label.includes('estoque')) {
        setTimeout(renderMrEssenceStockView, 120);
        setTimeout(renderMrEssenceStockView, 400);
      }
    },
    false
  );

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(renderMrEssenceStockView, 250));
  } else {
    setTimeout(renderMrEssenceStockView, 250);
  }

  window.renderMrEssenceStockView = renderMrEssenceStockView;
})();
(function gmPdvFullController() {
  if (window.__gmPdvFullControllerBound) return;
  window.__gmPdvFullControllerBound = true;

  window.__gmPdvCart = [];

  function parseNumberInput(val) {
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    const raw = String(val ?? '')
      .replace(/R\$\s*/gi, '')
      .trim();
    if (!raw) return 0;
    // Se tiver vírgula e ponto, remove pontos de milhar e troca vírgula por ponto
    if (raw.includes(',') && raw.includes('.')) {
      const n = parseFloat(raw.replace(/\./g, '').replace(',', '.'));
      return Number.isFinite(n) ? n : 0;
    }
    // Se tiver apenas vírgula, troca vírgula por ponto
    if (raw.includes(',')) {
      const n = parseFloat(raw.replace(',', '.'));
      return Number.isFinite(n) ? n : 0;
    }
    // Caso contrário (ex.: input type="number" com ponto decimal como 159.9 ou 79.9)
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : 0;
  }

  function formatBrl(num) {
    return Number(num || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
  }

  function normalizeText(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function getAvailableProducts() {
    if (Array.isArray(window.products) && window.products.length) return window.products;
    try {
      if (typeof products !== 'undefined' && Array.isArray(products)) return products;
    } catch (_) {}
    return [];
  }

  function getAvailableClients() {
    if (Array.isArray(window.clients) && window.clients.length) return window.clients;
    try {
      if (typeof clients !== 'undefined' && Array.isArray(clients)) return clients;
    } catch (_) {}
    return [];
  }

  function getSalesArray() {
    if (Array.isArray(window.sales)) return window.sales;
    try {
      if (typeof sales !== 'undefined' && Array.isArray(sales)) return sales;
    } catch (_) {}
    return null;
  }

  function renderPdvCartAndTotal() {
    const tbody = document.getElementById('modalCartTable');
    const genDiscInput = document.getElementById('modalGeneralDiscount');
    const payValueInput = document.getElementById('modalPayValue');

    const generalDiscount = Math.max(0, parseNumberInput(genDiscInput?.value));
    const grossTotal = window.__gmPdvCart.reduce((acc, item) => acc + item.total, 0);
    const finalTotal = Math.max(0, grossTotal - generalDiscount);

    if (payValueInput) {
      payValueInput.value = formatBrl(finalTotal);
    }

    if (!tbody) return;

    if (!window.__gmPdvCart.length) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;opacity:0.7;padding:12px;">Carrinho vazio</td></tr>';
      return;
    }

    tbody.innerHTML = window.__gmPdvCart
      .map(
        (item, idx) => `
        <tr>
          <td>${item.name}</td>
          <td>${item.qty}</td>
          <td>${formatBrl(item.unitPrice)}</td>
          <td style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span>${formatBrl(item.total)}</span>
            <button type="button" data-gm-remove-cart-idx="${idx}" title="Remover" style="background:transparent;border:none;color:#f87171;cursor:pointer;font-weight:bold;font-size:15px;">&times;</button>
          </td>
        </tr>`
      )
      .join('');
  }

  window.renderModalCart = renderPdvCartAndTotal;

  function ensureClientSearchUi() {
    const selectEl = document.getElementById('modalClientSelect');
    if (!selectEl) return null;

    let wrapper = document.getElementById('gmClientSearchWrapper');
    if (!wrapper) {
      wrapper = document.createElement('div');
      wrapper.id = 'gmClientSearchWrapper';
      wrapper.style.position = 'relative';
      wrapper.style.marginBottom = '6px';

      const input = document.createElement('input');
      input.type = 'text';
      input.id = 'gmModalClientSearch';
      input.placeholder = 'Buscar cliente pelo nome...';
      input.autocomplete = 'off';
      input.style.width = '100%';

      const list = document.createElement('ul');
      list.id = 'gmModalClientResults';
      list.style.cssText = [
        'display:none',
        'position:absolute',
        'left:0',
        'right:0',
        'top:100%',
        'z-index:100000',
        'max-height:200px',
        'overflow-y:auto',
        'margin:2px 0 0 0',
        'padding:0',
        'list-style:none',
        'background:#141923',
        'border:1px solid #30363d',
        'border-radius:8px',
        'box-shadow:0 12px 28px rgba(0,0,0,0.75)'
      ].join(';');

      wrapper.appendChild(input);
      wrapper.appendChild(list);
      selectEl.parentNode.insertBefore(wrapper, selectEl);
    }

    return {
      selectEl,
      input: document.getElementById('gmModalClientSearch'),
      list: document.getElementById('gmModalClientResults')
    };
  }

  function populateClientSelect() {
    const selectEl = document.getElementById('modalClientSelect');
    if (!selectEl) return;
    const list = getAvailableClients();
    if (!list.length) return;

    const currentVal = selectEl.value;
    const optionsHtml = ['<option value="">Selecione um cliente...</option>'].concat(
      list.map((c) => {
        const id = c.id ?? c.cod ?? c.code ?? c.name ?? '';
        const name = c.name || c.nome || c.client || String(id);
        return `<option value="${String(id).replace(/"/g, '&quot;')}">${name}</option>`;
      })
    );
    selectEl.innerHTML = optionsHtml.join('');
    if (currentVal) selectEl.value = currentVal;
  }

  function renderClientResults(queryText) {
    const ui = ensureClientSearchUi();
    if (!ui || !ui.input || !ui.list || !ui.selectEl) return;

    const q = normalizeText(queryText ?? ui.input.value);
    const items = getAvailableClients();

    const mapped = items.map((c) => {
      const id = String(c.id ?? c.cod ?? c.code ?? c.name ?? c.nome ?? '');
      const name = String(c.name || c.nome || c.client || id);
      const phone = String(c.phone || c.telefone || c.whatsapp || '');
      return { id, name, phone };
    });

    const filtered = !q
      ? mapped.slice(0, 25)
      : mapped.filter((item) => normalizeText(`${item.name} ${item.phone} ${item.id}`).includes(q)).slice(0, 25);

    if (!filtered.length) {
      ui.list.innerHTML = '<li style="padding:8px 10px;opacity:0.75;">Nenhum cliente encontrado</li>';
      ui.list.style.setProperty('display', 'block', 'important');
      return;
    }

    ui.list.innerHTML = filtered
      .map((item) => {
        const extra = item.phone ? ` <span style="opacity:0.7;font-size:12px;">(${item.phone})</span>` : '';
        return `<li data-id="${item.id.replace(/"/g, '&quot;')}" data-name="${item.name.replace(/"/g, '&quot;')}" style="padding:8px 10px;cursor:pointer;">${item.name}${extra}</li>`;
      })
      .join('');

    ui.list.style.setProperty('display', 'block', 'important');

    ui.list.querySelectorAll('li[data-id]').forEach((li) => {
      li.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        const chosenId = li.getAttribute('data-id') || '';
        const chosenName = li.getAttribute('data-name') || '';

        ui.input.value = chosenName;
        if (!Array.from(ui.selectEl.options).some((o) => String(o.value) === chosenId)) {
          const opt = document.createElement('option');
          opt.value = chosenId;
          opt.textContent = chosenName;
          ui.selectEl.appendChild(opt);
        }
        ui.selectEl.value = chosenId;
        ui.selectEl.dispatchEvent(new Event('change', { bubbles: true }));
        ui.list.style.setProperty('display', 'none', 'important');
      });
    });
  }

  function renderProductSearchResults(queryText) {
    const searchInput = document.getElementById('modalProductSearch');
    const resultsList = document.getElementById('modalProductResults');
    const prodSel = document.getElementById('modalProductSelect');
    const priceInput = document.getElementById('modalProductDisplayPrice');

    if (!searchInput || !resultsList) return;

    const q = normalizeText(queryText ?? searchInput.value);
    const items = getAvailableProducts();
    const filtered = !q
      ? items.slice(0, 25)
      : items
          .filter((p) => {
            const hay = normalizeText(`${p.id || ''} ${p.cod || ''} ${p.name || ''} ${p.nome || ''} ${p.category || ''}`);
            return hay.includes(q);
          })
          .slice(0, 25);

    if (!filtered.length) {
      resultsList.innerHTML = '<li style="padding:8px 10px;opacity:0.75;">Nenhuma fragrância encontrada</li>';
      resultsList.style.setProperty('display', 'block', 'important');
      return;
    }

    resultsList.innerHTML = filtered
      .map((p) => {
        const id = p.id ?? p.cod ?? '';
        const name = p.name || p.nome || String(id);
        const price = parseNumberInput(p.price ?? p.preco ?? 0);
        return `<li data-id="${String(id).replace(/"/g, '&quot;')}" data-price="${price}" style="padding:8px 10px;cursor:pointer;">${name} — ${formatBrl(price)}</li>`;
      })
      .join('');

    resultsList.style.setProperty('display', 'block', 'important');

    resultsList.querySelectorAll('li[data-id]').forEach((li) => {
      li.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        const selectedId = li.getAttribute('data-id') || '';
        const selectedPrice = parseNumberInput(li.getAttribute('data-price') || '0');
        const cleanLabel = li.textContent.split(' — R$')[0].trim();

        searchInput.value = cleanLabel;
        if (prodSel) {
          if (!Array.from(prodSel.options).some((o) => String(o.value) === selectedId)) {
            const opt = document.createElement('option');
            opt.value = selectedId;
            opt.textContent = cleanLabel;
            opt.setAttribute('data-price', String(selectedPrice));
            prodSel.appendChild(opt);
          }
          prodSel.value = selectedId;
          prodSel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (priceInput) {
          priceInput.value = String(selectedPrice);
        }
        resultsList.style.setProperty('display', 'none', 'important');
      });
    });
  }

  function handleAddModalProduct() {
    const searchInput = document.getElementById('modalProductSearch');
    const prodSel = document.getElementById('modalProductSelect');
    const priceInput = document.getElementById('modalProductDisplayPrice');
    const qtyInput = document.getElementById('modalProductQty');
    const discountInput = document.getElementById('modalProductDiscount');
    const resultsList = document.getElementById('modalProductResults');

    const selectedId = String(prodSel?.value || '').trim();
    const typedName = String(searchInput?.value || '').trim();
    const allProds = getAvailableProducts();

    let prod = allProds.find((p) => String(p.id ?? p.cod ?? '') === selectedId);
    if (!prod && typedName) {
      const lower = typedName.toLowerCase();
      prod =
        allProds.find((p) => String(p.name || p.nome || '').toLowerCase() === lower) ||
        allProds.find((p) => String(p.name || p.nome || '').toLowerCase().includes(lower));
    }

    const itemName = prod ? (prod.name || prod.nome || typedName) : typedName;
    if (!itemName) {
      if (typeof window.showToast === 'function') window.showToast('Selecione ou digite uma fragrância.');
      return;
    }

    const qty = Math.max(1, parseInt(qtyInput?.value || '1', 10) || 1);
    const rawInputPrice = String(priceInput?.value ?? '').trim();
    const unitPrice = rawInputPrice !== ''
      ? parseNumberInput(rawInputPrice)
      : (prod ? parseNumberInput(prod.price ?? prod.preco) : 0);
    const itemDiscount = Math.max(0, parseNumberInput(discountInput?.value));
    const subtotal = Math.max(0, unitPrice * qty - itemDiscount);

    window.__gmPdvCart.push({
      prodId: prod ? (prod.id ?? prod.cod ?? '') : '',
      name: itemName,
      qty,
      unitPrice,
      discount: itemDiscount,
      total: subtotal
    });

    if (Array.isArray(window.modalCart)) {
      window.modalCart = [...window.__gmPdvCart];
    }

    renderPdvCartAndTotal();

    if (searchInput) searchInput.value = '';
    if (prodSel) prodSel.value = '';
    if (priceInput) priceInput.value = '';
    if (qtyInput) qtyInput.value = '1';
    if (discountInput) discountInput.value = '0';
    if (resultsList) resultsList.style.setProperty('display', 'none', 'important');
  }

  function closePdvModalDirect() {
    const overlay = document.getElementById('pdvModalOverlay');
    if (!overlay) return;
    overlay.classList.remove('active');
    overlay.style.setProperty('display', 'none', 'important');
    overlay.style.opacity = '';
    overlay.style.visibility = '';
    overlay.style.zIndex = '';
  }

  function openPdvModalDirect() {
    const overlay = document.getElementById('pdvModalOverlay');
    if (!overlay) return;

    window.__gmPdvCart = [];
    if (Array.isArray(window.modalCart)) window.modalCart = [];

    populateClientSelect();
    const clientUi = ensureClientSearchUi();
    if (clientUi && clientUi.input) clientUi.input.value = '';

    const sellerInput = document.getElementById('modalSellerSelect');
    if (sellerInput && !sellerInput.value) {
      sellerInput.value = 'BRUNO';
    }

    const genDisc = document.getElementById('modalGeneralDiscount');
    if (genDisc) genDisc.value = '0';

    const shipMethod = document.getElementById('modalShippingMethod');
    if (shipMethod) shipMethod.value = 'Retirada na Loja';

    const channelSelect = document.getElementById('modalContactChannel');
    if (channelSelect) channelSelect.value = 'Loja';

    const obs = document.getElementById('modalOrderObservation');
    if (obs) obs.value = '';

    const saleDate = document.getElementById('modalSaleDate');
    if (saleDate) {
      if (typeof window.getNowBrDateTime === 'function') {
        try { saleDate.value = window.getNowBrDateTime(); } catch (_) {}
      }
      if (!saleDate.value) {
        saleDate.value = new Date().toLocaleString('pt-BR');
      }
    }

    const searchInput = document.getElementById('modalProductSearch');
    if (searchInput) searchInput.value = '';

    const prodSel = document.getElementById('modalProductSelect');
    if (prodSel) prodSel.value = '';

    const priceInput = document.getElementById('modalProductDisplayPrice');
    if (priceInput) priceInput.value = '';

    const qtyInput = document.getElementById('modalProductQty');
    if (qtyInput) qtyInput.value = '1';

    const discountInput = document.getElementById('modalProductDiscount');
    if (discountInput) discountInput.value = '0';

    const resultsList = document.getElementById('modalProductResults');
    if (resultsList) resultsList.style.setProperty('display', 'none', 'important');

    renderPdvCartAndTotal();

    overlay.classList.add('active');
    overlay.style.setProperty('display', 'flex', 'important');
    overlay.style.setProperty('opacity', '1', 'important');
    overlay.style.setProperty('visibility', 'visible', 'important');
    overlay.style.setProperty('z-index', '99999', 'important');
  }

  function handleConfirmPdvSale() {
    if (!window.__gmPdvCart.length) {
      if (typeof window.showToast === 'function') {
        window.showToast('Adicione ao menos um item ao carrinho antes de finalizar.');
      } else {
        alert('Adicione ao menos um item ao carrinho antes de finalizar.');
      }
      return;
    }

    const clientSelect = document.getElementById('modalClientSelect');
    const clientSearchInput = document.getElementById('gmModalClientSearch');
    const sellerInput = document.getElementById('modalSellerSelect');
    const payMethodSelect = document.getElementById('modalPayMethod');
    const genDiscInput = document.getElementById('modalGeneralDiscount');
    const shippingMethodSelect = document.getElementById('modalShippingMethod');
    const channelSelect = document.getElementById('modalContactChannel');
    const obsInput = document.getElementById('modalOrderObservation');
    const saleDateInput = document.getElementById('modalSaleDate');

    const selectedClientVal = String(clientSelect?.value || '').trim();
    const typedClientName = String(clientSearchInput?.value || '').trim();
    const allClients = getAvailableClients();
    const matchedClient = allClients.find(
      (c) =>
        String(c.id ?? c.cod ?? c.code ?? '') === selectedClientVal ||
        normalizeText(c.name || c.nome || '') === normalizeText(typedClientName)
    );

    const clientName =
      matchedClient?.name ||
      matchedClient?.nome ||
      typedClientName ||
      clientSelect?.selectedOptions?.[0]?.textContent?.trim() ||
      'Consumidor Final';

    const generalDiscount = Math.max(0, parseNumberInput(genDiscInput?.value));
    const grossTotal = window.__gmPdvCart.reduce((acc, item) => acc + item.total, 0);
    const finalTotal = Math.max(0, grossTotal - generalDiscount);
    const shippingMethod = shippingMethodSelect?.value || 'Retirada na Loja';
    const channel = channelSelect?.value || 'Loja';
    const isStorePickup = shippingMethod === 'Retirada na Loja';

    const salesList = getSalesArray();
    const nextNumber = salesList ? 9054500 + salesList.length + 1 : Date.now();

    const newSale = {
      id: String(nextNumber),
      client: clientName,
      clientId: matchedClient?.id ?? matchedClient?.cod ?? selectedClientVal ?? '',
      seller: (sellerInput?.value || 'BRUNO').trim(),
      date: (saleDateInput?.value || new Date().toLocaleString('pt-BR')).trim(),
      isoDate: new Date().toISOString().split('T')[0],
      type: 'Venda PDV',
      shippingMethod,
      shippingNotes: `Canal: ${channel}`,
      channel,
      observation: (obsInput?.value || '').trim(),
      orderStatus: isStorePickup ? 'Entregue' : 'Em Separação',
      payment: payMethodSelect?.value || 'Pix',
      discount: generalDiscount,
      items: window.__gmPdvCart.map((i) => ({ ...i })),
      itemsSummary: window.__gmPdvCart.map((i) => `${i.name} (${i.qty}x)`).join(', '),
      total: finalTotal,
      status: 'Concluída'
    };

    if (salesList) {
      salesList.unshift(newSale);
    }

    // Baixa estoque se existir lista de produtos
    const allProds = getAvailableProducts();
    if (allProds.length) {
      window.__gmPdvCart.forEach((cartItem) => {
        const prod = allProds.find(
          (p) =>
            (cartItem.prodId && String(p.id ?? p.cod ?? '') === String(cartItem.prodId)) ||
            normalizeText(p.name || p.nome || '') === normalizeText(cartItem.name)
        );
        if (prod && typeof prod.qty === 'number') {
          prod.qty = Math.max(0, prod.qty - cartItem.qty);
          if (typeof window.pushStockToNuvemshop === 'function') {
            try { window.pushStockToNuvemshop(prod); } catch (_) {}
          }
        }
      });
    }

    // Dispara persistência/renderização se funções do sistema existirem
    if (typeof window.saveData === 'function') {
      try { window.saveData(); } catch (_) {}
    } else if (typeof window.persistAll === 'function') {
      try { window.persistAll(); } catch (_) {}
    }

    if (typeof window.renderAll === 'function') {
      try { window.renderAll(); } catch (_) {}
    }

    window.__gmPdvCart = [];
    if (Array.isArray(window.modalCart)) window.modalCart = [];
    renderPdvCartAndTotal();
    closePdvModalDirect();

    if (typeof window.showToast === 'function') {
      window.showToast(`Venda #${newSale.id} finalizada com sucesso!`);
    } else {
      alert(`Venda #${newSale.id} finalizada com sucesso!`);
    }
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest('#btnOpenPdvModal')) {
      e.preventDefault();
      openPdvModalDirect();
      return;
    }

    if (e.target.closest('#btnClosePdvModal, #btnModalCancelSale')) {
      e.preventDefault();
      closePdvModalDirect();
      return;
    }

    if (e.target.closest('#btnAddModalProduct')) {
      e.preventDefault();
      handleAddModalProduct();
      return;
    }

    if (e.target.closest('#btnModalConfirmSale')) {
      e.preventDefault();
      handleConfirmPdvSale();
      return;
    }

    const removeBtn = e.target.closest('[data-gm-remove-cart-idx]');
    if (removeBtn) {
      e.preventDefault();
      const idx = parseInt(removeBtn.getAttribute('data-gm-remove-cart-idx'), 10);
      if (!Number.isNaN(idx)) {
        window.__gmPdvCart.splice(idx, 1);
        if (Array.isArray(window.modalCart)) window.modalCart = [...window.__gmPdvCart];
        renderPdvCartAndTotal();
      }
      return;
    }

    const prodResults = document.getElementById('modalProductResults');
    if (prodResults && !e.target.closest('#modalProductSearch') && !e.target.closest('#modalProductResults')) {
      prodResults.style.setProperty('display', 'none', 'important');
    }

    const clientResults = document.getElementById('gmModalClientResults');
    if (clientResults && !e.target.closest('#gmModalClientSearch') && !e.target.closest('#gmModalClientResults')) {
      clientResults.style.setProperty('display', 'none', 'important');
    }
  });

  document.addEventListener('input', (e) => {
    if (!e.target) return;
    if (e.target.id === 'modalProductSearch') renderProductSearchResults(e.target.value);
    if (e.target.id === 'gmModalClientSearch') renderClientResults(e.target.value);
    if (e.target.id === 'modalGeneralDiscount') renderPdvCartAndTotal();
  });

  document.addEventListener('focusin', (e) => {
    if (!e.target) return;
    if (e.target.id === 'modalProductSearch') renderProductSearchResults(e.target.value);
    if (e.target.id === 'gmModalClientSearch') renderClientResults(e.target.value);
    if (e.target.id === 'modalClientSelect') populateClientSelect();
  });
})();

(function gmEnsureSaveClientModal() {
  if (window.__gmEnsureSaveClientModalBound) return;
  window.__gmEnsureSaveClientModalBound = true;

  function getClientsArray() {
    if (Array.isArray(window.clients)) return window.clients;
    try {
      if (typeof clients !== 'undefined' && Array.isArray(clients)) return clients;
    } catch (_) {}
    return null;
  }

  function findClientModalOverlay() {
    return (
      document.getElementById('clientModalOverlay') ||
      Array.from(document.querySelectorAll('.modal-overlay')).find((el) =>
        /Cadastrar Cliente/i.test(el.textContent || '')
      ) ||
      null
    );
  }

  function findSaveClientButton(overlay) {
    if (!overlay) return null;
    return (
      overlay.querySelector('#btnSaveClient, #btnConfirmClient, button[type="submit"]') ||
      Array.from(overlay.querySelectorAll('button')).find((btn) =>
        /Salvar Cliente/i.test(btn.textContent || '')
      ) ||
      null
    );
  }

  function findCancelClientButton(overlay) {
    if (!overlay) return null;
    return (
      overlay.querySelector('#btnCloseClientModal, #btnCancelClient, .btn-close-modal') ||
      Array.from(overlay.querySelectorAll('button')).find((btn) =>
        /Cancelar|×/i.test((btn.textContent || '').trim())
      ) ||
      null
    );
  }

  function closeClientModal(overlay) {
    if (!overlay) return;
    overlay.classList.remove('active');
    overlay.style.setProperty('display', 'none', 'important');
    overlay.style.opacity = '';
    overlay.style.visibility = '';
    overlay.style.zIndex = '';
  }

  function readFieldByLabelOrPlaceholder(overlay, patterns) {
    const inputs = Array.from(overlay.querySelectorAll('input, select, textarea'));
    for (const el of inputs) {
      const idAndName = `${el.id || ''} ${el.name || ''} ${el.placeholder || ''} ${el.getAttribute('aria-label') || ''}`;
      const labelEl = el.id ? overlay.querySelector(`label[for="${el.id}"]`) : null;
      const parentText = el.closest('.form-group')?.querySelector('label')?.textContent || '';
      const combined = `${idAndName} ${labelEl?.textContent || ''} ${parentText}`;
      if (patterns.some((rx) => rx.test(combined))) {
        return String(el.value ?? '').trim();
      }
    }
    return '';
  }

  function handleSaveClient(overlay) {
    if (!overlay) return;

    const name = readFieldByLabelOrPlaceholder(overlay, [/nome completo/i, /\bnome\b/i, /client.*name/i]);
    if (!name) {
      if (typeof window.showToast === 'function') {
        window.showToast('Informe o Nome Completo do cliente.');
      } else {
        alert('Informe o Nome Completo do cliente.');
      }
      return;
    }

    const phone = readFieldByLabelOrPlaceholder(overlay, [/whatsapp/i, /telefone/i, /celular/i, /phone/i]);
    const cpf = readFieldByLabelOrPlaceholder(overlay, [/cpf/i, /cnpj/i, /documento/i]);
    const birthDate = readFieldByLabelOrPlaceholder(overlay, [/nascimento/i, /birth/i]);
    const category = readFieldByLabelOrPlaceholder(overlay, [/categoria/i, /category/i]) || 'Cliente Final';
    const cep = readFieldByLabelOrPlaceholder(overlay, [/\bcep\b/i]);
    const street = readFieldByLabelOrPlaceholder(overlay, [/rua/i, /logradouro/i, /street/i]);
    const number = readFieldByLabelOrPlaceholder(overlay, [/número/i, /numero/i, /\bnº\b/i]);
    const complement = readFieldByLabelOrPlaceholder(overlay, [/complemento/i]);
    const neighborhood = readFieldByLabelOrPlaceholder(overlay, [/bairro/i]);
    const city = readFieldByLabelOrPlaceholder(overlay, [/cidade/i, /city/i]);
    const state = readFieldByLabelOrPlaceholder(overlay, [/\buf\b/i, /estado/i]);
    const notes = readFieldByLabelOrPlaceholder(overlay, [/preferências/i, /preferencias/i, /observaç/i, /observac/i, /notes/i]);

    const clientsList = getClientsArray();
    const newId = String(Date.now());

    const newClient = {
      id: newId,
      cod: newId,
      name,
      nome: name,
      phone,
      telefone: phone,
      whatsapp: phone,
      cpf,
      birthDate,
      category,
      cep,
      street,
      number,
      complement,
      neighborhood,
      city,
      state,
      notes,
      createdAt: new Date().toISOString()
    };

    if (clientsList) {
      clientsList.unshift(newClient);
    }

    if (typeof window.saveData === 'function') {
      try { window.saveData(); } catch (_) {}
    } else if (typeof window.persistAll === 'function') {
      try { window.persistAll(); } catch (_) {}
    }

    if (typeof window.renderClients === 'function') {
      try { window.renderClients(); } catch (_) {}
    } else if (typeof window.renderAll === 'function') {
      try { window.renderAll(); } catch (_) {}
    }

    // Sincroniza com o <select> de cliente do PDV se existir
    const pdvClientSel = document.getElementById('modalClientSelect');
    if (pdvClientSel) {
      const opt = document.createElement('option');
      opt.value = newId;
      opt.textContent = name;
      pdvClientSel.appendChild(opt);
      pdvClientSel.value = newId;
      pdvClientSel.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // Limpa inputs do modal de cliente e fecha
    overlay.querySelectorAll('input, textarea').forEach((el) => {
      if (el.type !== 'hidden' && !el.readOnly) el.value = '';
    });
    closeClientModal(overlay);

    if (typeof window.showToast === 'function') {
      window.showToast(`Cliente "${name}" salvo com sucesso!`);
    } else {
      alert(`Cliente "${name}" salvo com sucesso!`);
    }
  }

  document.addEventListener('click', (e) => {
    const overlay = findClientModalOverlay();
    if (!overlay) return;

    const saveBtn = findSaveClientButton(overlay);
    if (saveBtn && e.target.closest('button') === saveBtn) {
      e.preventDefault();
      handleSaveClient(overlay);
      return;
    }

    const cancelBtn = findCancelClientButton(overlay);
    if (cancelBtn && e.target.closest('button') === cancelBtn) {
      e.preventDefault();
      closeClientModal(overlay);
    }
  });

  document.addEventListener('submit', (e) => {
    const overlay = findClientModalOverlay();
    if (overlay && overlay.contains(e.target)) {
      e.preventDefault();
      handleSaveClient(overlay);
    }
  });
})();
const sealedUnits = sealed.reduce((acc, i) => acc + Number(i.totalQty || i.qty || i.quantity || 0), 0);

  return `
    <div class="mr-essence-stock-summary">
      <div class="stock-card">
        <span>Decants</span>
        <strong>${decants.length} itens (${decantUnits} un.)</strong>
      </div>
      <div class="stock-card">
        <span>Frascos Lacrados</span>
        <strong>${sealed.length} itens (${sealedUnits} un.)</strong>
      </div>
    </div>
  `;
}

// ============================================================================
// 1. SELETOR DE TEMA (ESCURO x CLARO) COM PERSISTÊNCIA EM LOCALSTORAGE
// ============================================================================
(function initThemeToggleUpgrade() {
  const STORAGE_KEY = 'gm_theme_mode';
  const body = document.body;

  function applyTheme(mode) {
    const isLight = mode === 'light';
    body.classList.toggle('gm-theme-light', isLight);
    body.classList.toggle('gm-theme-dark', !isLight);
    body.setAttribute('data-theme', isLight ? 'light' : 'dark');
    try {
      localStorage.setItem(STORAGE_KEY, isLight ? 'light' : 'dark');
    } catch (_) {}

    const btn = document.getElementById('gmThemeToggleBtn');
    if (btn) {
      btn.setAttribute('aria-pressed', String(isLight));
      btn.setAttribute('title', isLight ? 'Mudar para Tema Escuro' : 'Mudar para Tema Claro');
      btn.innerHTML = isLight
        ? '<span aria-hidden="true">🌙</span><span>Escuro</span>'
        : '<span aria-hidden="true">☀️</span><span>Claro</span>';
    }
  }

  function injectThemeStyles() {
    if (document.getElementById('gmUpgradeStyles')) return;
    const style = document.createElement('style');
    style.id = 'gmUpgradeStyles';
    style.textContent = `
      .gm-theme-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        width: 44px;
        height: 44px;
        border-radius: 999px;
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: rgba(30, 41, 59, 0.9);
        color: #f8fafc;
        cursor: pointer;
        font-size: 13px;
        font-weight: 600;
        transition: transform 0.15s ease, background-color 0.2s ease, border-color 0.2s ease;
      }
      .gm-theme-btn.is-pill {
        width: auto;
        padding: 0 14px;
        height: 38px;
      }
      .gm-theme-btn:hover {
        transform: translateY(-1px);
      }

      /* Tema Claro aplicado apenas quando ativado */
      body.gm-theme-light {
        background-color: #f4f6f9 !important;
        color: #0f172a !important;
      }
      body.gm-theme-light .sidebar,
      body.gm-theme-light aside,
      body.gm-theme-light .card,
      body.gm-theme-light .panel,
      body.gm-theme-light .modal-content,
      body.gm-theme-light table {
        background-color: #ffffff !important;
        color: #0f172a !important;
        border-color: #e2e8f0 !important;
      }
      body.gm-theme-light .gm-theme-btn {
        background: #ffffff;
        color: #0f172a;
        border-color: #cbd5e1;
      }

      /* Badge de Venda Não Finalizada */
      .gm-badge-unfinalized {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 3px 8px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 700;
        background: rgba(245, 158, 11, 0.16);
        color: #d97706;
        border: 1px solid rgba(245, 158, 11, 0.4);
        white-space: nowrap;
      }

      /* Modal / Drawer de Filtros Multicritério */
      #gmSalesFilterModal {
        position: fixed;
        inset: 0;
        z-index: 9999;
        display: none;
        align-items: center;
        justify-content: flex-end;
        background: rgba(15, 23, 42, 0.55);
      }
      #gmSalesFilterModal.open {
        display: flex;
      }
      #gmSalesFilterDrawer {
        width: min(460px, 100vw);
        height: 100%;
        overflow-y: auto;
        padding: 20px;
        background: #111827;
        color: #f9fafb;
        box-shadow: -10px 0 30px rgba(0, 0, 0, 0.35);
      }
      body.gm-theme-light #gmSalesFilterDrawer {
        background: #ffffff;
        color: #0f172a;
      }
      .gm-filter-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
        margin-top: 14px;
      }
      .gm-filter-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .gm-filter-field.full {
        grid-column: 1 / -1;
      }
      .gm-filter-field label {
        font-size: 12px;
        font-weight: 600;
        opacity: 0.85;
      }
      .gm-filter-field input,
      .gm-filter-field select {
        padding: 8px 10px;
        border-radius: 8px;
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: transparent;
        color: inherit;
        font-size: 13px;
      }
      .gm-filter-actions {
        display: flex;
        gap: 10px;
        margin-top: 18px;
        position: sticky;
        bottom: 0;
        padding-top: 12px;
        background: inherit;
      }
      .gm-filter-actions button {
        flex: 1;
        padding: 10px 12px;
        border-radius: 8px;
        font-weight: 700;
        cursor: pointer;
        border: 1px solid transparent;
      }
      .gm-btn-apply {
        background: #2563eb;
        color: #ffffff;
      }
      .gm-btn-clear {
        background: transparent;
        border-color: rgba(148, 163, 184, 0.4) !important;
        color: inherit;
      }
    `;
    document.head.appendChild(style);
  }

  function mountThemeButton() {
    if (document.getElementById('gmThemeToggleBtn')) return;
    const btn = document.createElement('button');
    btn.id = 'gmThemeToggleBtn';
    btn.type = 'button';
    btn.className = 'gm-theme-btn';
    btn.addEventListener('click', () => {
      const next = body.classList.contains('gm-theme-light') ? 'dark' : 'light';
      applyTheme(next);
    });

    const sidebar =
      document.querySelector('.sidebar') ||
      document.querySelector('aside') ||
      document.querySelector('[class*="sidebar"]');

    if (sidebar) {
      btn.classList.add('is-pill');
      sidebar.appendChild(btn);
    } else {
      btn.style.position = 'fixed';
      btn.style.bottom = '18px';
      btn.style.left = '18px';
      btn.style.zIndex = '9990';
      document.body.appendChild(btn);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    injectThemeStyles();
    mountThemeButton();
    let saved = 'dark';
    try {
      saved = localStorage.getItem(STORAGE_KEY) || 'dark';
    } catch (_) {}
    applyTheme(saved);
  });
})();

// ============================================================================
// 2 & 3. HISTÓRICO DE VENDAS: FILTRO MULTICRITÉRIO, NÃO FINALIZADAS E 12/12/2026
// ============================================================================
(function initSalesHistoryUpgrades() {
  const DEFAULT_FILTERS = {
    vendedor: '',
    dataInicio: '',
    dataFim: '',
    cliente: '',
    tipoVenda: '',
    imei: '',
    serialNumber: '',
    valorMin: '',
    valorMax: '',
    produto: '',
    canalVenda: '',
    status: '',
    login: ''
  };

  window.gmSalesFilterState = { ...DEFAULT_FILTERS };

  function isSaleFinalized(sale) {
    if (!sale || typeof sale !== 'object') return false;
    const status = String(sale.status || sale.situacao || sale.paymentStatus || '').toLowerCase();
    if (sale.finalizada === false || sale.isFinalized === false) return false;
    if (
      status.includes('nao finaliz') ||
      status.includes('não finaliz') ||
      status.includes('pendente') ||
      status.includes('recusad') ||
      status.includes('cancelad') ||
      status.includes('rascunho') ||
      status.includes('aberto')
    ) {
      return false;
    }
    return true;
  }

  window.gmIsSaleFinalized = isSaleFinalized;

  window.gmComputeEffectiveSalesTotal = function (salesList) {
    if (!Array.isArray(salesList)) return 0;
    return salesList.reduce((sum, sale) => {
      if (!isSaleFinalized(sale)) return sum;
      const val = Number(sale.total ?? sale.valorTotal ?? sale.valor ?? sale.amount ?? 0);
      return sum + (Number.isFinite(val) ? val : 0);
    }, 0);
  };

  function getActiveFilterCount(filters = window.gmSalesFilterState) {
    return Object.values(filters).filter((v) => String(v ?? '').trim() !== '').length;
  }

  function parseSaleDateMs(sale) {
    const raw = sale?.dataVenda || sale?.data || sale?.createdAt || sale?.date || sale?.criadoEm || '';
    if (!raw) return null;
    if (typeof raw === 'number') return raw;
    // Suporta formato dd/mm/yyyy ou yyyy-mm-dd ou ISO
    const brMatch = String(raw).match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (brMatch) {
      const [, dd, mm, yyyy] = brMatch;
      return new Date(Number(yyyy), Number(mm) - 1, Number(dd)).getTime();
    }
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? null : parsed;
  }

  function dateInputToStartMs(yyyyMmDd) {
    if (!yyyyMmDd) return null;
    const [y, m, d] = yyyyMmDd.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
  }

  function dateInputToEndMs(yyyyMmDd) {
    if (!yyyyMmDd) return null;
    const [y, m, d] = yyyyMmDd.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
  }

  window.gmFilterSales = function (salesList, filters = window.gmSalesFilterState) {
    if (!Array.isArray(salesList)) return [];
    const f = filters || DEFAULT_FILTERS;

    const startMs = dateInputToStartMs(f.dataInicio);
    const endMs = dateInputToEndMs(f.dataFim);
    const minVal = f.valorMin !== '' ? Number(f.valorMin) : null;
    const maxVal = f.valorMax !== '' ? Number(f.valorMax) : null;

    return salesList.filter((sale) => {
      if (!sale) return false;

      if (f.vendedor) {
        const v = String(sale.vendedor || sale.seller || sale.usuario || '').toLowerCase();
        if (!v.includes(f.vendedor.toLowerCase())) return false;
      }

      if (startMs !== null || endMs !== null) {
        const saleMs = parseSaleDateMs(sale);
        if (saleMs === null) return false;
        if (startMs !== null && saleMs < startMs) return false;
        if (endMs !== null && saleMs > endMs) return false;
      }

      if (f.cliente) {
        const c = String(sale.cliente || sale.client || sale.customerName || '').toLowerCase();
        if (!c.includes(f.cliente.toLowerCase())) return false;
      }

      if (f.tipoVenda) {
        const t = String(sale.tipoVenda || sale.saleType || sale.tipo || '').toLowerCase();
        if (!t.includes(f.tipoVenda.toLowerCase())) return false;
      }

      if (f.imei) {
        const blob = JSON.stringify(sale).toLowerCase();
        if (!blob.includes(f.imei.trim().toLowerCase())) return false;
      }

      if (f.serialNumber) {
        const sn = String(sale.serialNumber || sale.serial || sale.numeroSerie || '').toLowerCase();
        if (!sn.includes(f.serialNumber.trim().toLowerCase())) return false;
      }

      const val = Number(sale.total ?? sale.valorTotal ?? sale.valor ?? sale.amount ?? 0);
      if (minVal !== null && Number.isFinite(minVal) && val < minVal) return false;
      if (maxVal !== null && Number.isFinite(maxVal) && val > maxVal) return false;

      if (f.produto) {
        const prod = String(sale.produto || sale.aparelho || sale.modelo || sale.item || '').toLowerCase();
        const itemsBlob = JSON.stringify(sale.itens || sale.items || '').toLowerCase();
        if (!prod.includes(f.produto.toLowerCase()) && !itemsBlob.includes(f.produto.toLowerCase())) {
          return false;
        }
      }

      if (f.canalVenda) {
        const canal = String(sale.canalVenda || sale.canal || sale.channel || '').toLowerCase();
        if (!canal.includes(f.canalVenda.toLowerCase())) return false;
      }

      if (f.status) {
        if (f.status === 'nao_finalizada' && isSaleFinalized(sale)) return false;
        if (f.status === 'finalizada' && !isSaleFinalized(sale)) return false;
        if (!['nao_finalizada', 'finalizada'].includes(f.status)) {
          const st = String(sale.status || sale.situacao || '').toLowerCase();
          if (!st.includes(f.status.toLowerCase())) return false;
        }
      }

      if (f.login) {
        const lg = String(sale.login || sale.userLogin || sale.operador || '').toLowerCase();
        if (!lg.includes(f.login.toLowerCase())) return false;
      }

      return true;
    });
  };

  window.gmRenderUnfinalizedBadge = function (sale) {
    if (isSaleFinalized(sale)) return '';
    return `<span class="gm-badge-unfinalized" title="Venda não finalizada — fora do faturamento efetivado">⚠ Não finalizada</span>`;
  };

  // Diagnóstico rápido no console para investigar venda do dia 12/12/2026
  window.gmInspectSale12122026 = function (salesList) {
    const list = Array.isArray(salesList) ? salesList : (window.vendas || window.sales || []);
    const matches = list.filter((s) => {
      const ms = parseSaleDateMs(s);
      if (!ms) return false;
      const d = new Date(ms);
      return d.getFullYear() === 2026 && d.getMonth() === 11 && d.getDate() === 12;
    });
    console.group('[GM Diagnóstico] Vendas em 12/12/2026');
    console.log('Total encontrado no array atual:', matches.length);
    console.table(
      matches.map((m) => ({
        id: m.id || m.codigo || '-',
        dataRaw: m.dataVenda || m.data || m.createdAt || '-',
        status: m.status || m.paymentStatus || '-',
        finalizada: isSaleFinalized(m),
        valor: m.total ?? m.valorTotal ?? m.valor ?? 0
      }))
    );
    console.groupEnd();
    return matches;
  };

  function buildFilterModal() {
    if (document.getElementById('gmSalesFilterModal')) return;
    const modal = document.createElement('div');
    modal.id = 'gmSalesFilterModal';
    modal.innerHTML = `
      <div id="gmSalesFilterDrawer" role="dialog" aria-modal="true" aria-label="Filtros de Vendas">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <h3 style="margin:0;font-size:18px;">Filtros de Vendas</h3>
          <button type="button" id="gmCloseFilterModal" style="background:none;border:none;color:inherit;font-size:20px;cursor:pointer;">✕</button>
        </div>
        <div class="gm-filter-grid">
          <div class="gm-filter-field">
            <label for="fVendedor">Vendedor</label>
            <input id="fVendedor" type="text" placeholder="Nome do vendedor" />
          </div>
          <div class="gm-filter-field">
            <label for="fLogin">Login / Operador</label>
            <input id="fLogin" type="text" placeholder="Usuário ou e-mail" />
          </div>
          <div class="gm-filter-field">
            <label for="fDataInicio">Data venda</label>
            <input id="fDataInicio" type="date" />
          </div>
          <div class="gm-filter-field">
            <label for="fDataFim">Até</label>
            <input id="fDataFim" type="date" />
          </div>
          <div class="gm-filter-field">
            <label for="fCliente">Cliente</label>
            <input id="fCliente" type="text" placeholder="Nome ou CPF/telefone" />
          </div>
          <div class="gm-filter-field">
            <label for="fTipoVenda">Tipo de venda</label>
            <input id="fTipoVenda" type="text" placeholder="Ex.: Varejo, Troca, Atacado" />
          </div>
          <div class="gm-filter-field">
            <label for="fImei">IMEI</label>
            <input id="fImei" type="text" placeholder="IMEI do aparelho" />
          </div>
          <div class="gm-filter-field">
            <label for="fSerialNumber">Serial Number</label>
            <input id="fSerialNumber" type="text" placeholder="Número de série" />
          </div>
          <div class="gm-filter-field">
            <label for="fValorMin">Faixa de Valor (Mín. R$)</label>
            <input id="fValorMin" type="number" step="0.01" placeholder="0,00" />
          </div>
          <div class="gm-filter-field">
            <label for="fValorMax">Faixa de Valor (Máx. R$)</label>
            <input id="fValorMax" type="number" step="0.01" placeholder="99999,00" />
          </div>
          <div class="gm-filter-field">
            <label for="fProduto">Aparelho / Produto</label>
            <input id="fProduto" type="text" placeholder="Ex.: iPhone 15, AirPods" />
          </div>
          <div class="gm-filter-field">
            <label for="fCanalVenda">Canal de Venda</label>
            <input id="fCanalVenda" type="text" placeholder="Ex.: Loja Física, WhatsApp, Instagram" />
          </div>
          <div class="gm-filter-field full">
            <label for="fStatus">Status</label>
            <select id="fStatus">
              <option value="">Todos</option>
              <option value="finalizada">Finalizada</option>
              <option value="nao_finalizada">Não finalizada</option>
              <option value="pendente">Pendente</option>
              <option value="recusado">Recusado</option>
              <option value="cancelado">Cancelado</option>
            </select>
          </div>
        </div>
        <div class="gm-filter-actions">
          <button type="button" class="gm-btn-clear" id="gmClearFiltersBtn">Limpar filtros</button>
          <button type="button" class="gm-btn-apply" id="gmApplyFiltersBtn">Atualizar</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('open');
    });
    document.getElementById('gmCloseFilterModal').addEventListener('click', () => {
      modal.classList.remove('open');
    });

    document.getElementById('gmClearFiltersBtn').addEventListener('click', () => {
      window.gmSalesFilterState = { ...DEFAULT_FILTERS };
      Object.keys(DEFAULT_FILTERS).forEach((key) => {
        const elId = 'f' + key.charAt(0).toUpperCase() + key.slice(1);
        const input = document.getElementById(elId);
        if (input) input.value = '';
      });
      updateFilterCounterBadge();
      if (typeof window.renderSalesHistory === 'function') window.renderSalesHistory();
      if (typeof window.renderVendas === 'function') window.renderVendas();
      document.dispatchEvent(new CustomEvent('gm:sales-filters-changed', { detail: window.gmSalesFilterState }));
    });

    document.getElementById('gmApplyFiltersBtn').addEventListener('click', () => {
      window.gmSalesFilterState = {
        vendedor: document.getElementById('fVendedor').value.trim(),
        dataInicio: document.getElementById('fDataInicio').value,
        dataFim: document.getElementById('fDataFim').value,
        cliente: document.getElementById('fCliente').value.trim(),
        tipoVenda: document.getElementById('fTipoVenda').value.trim(),
        imei: document.getElementById('fImei').value.trim(),
        serialNumber: document.getElementById('fSerialNumber').value.trim(),
        valorMin: document.getElementById('fValorMin').value,
        valorMax: document.getElementById('fValorMax').value,
        produto: document.getElementById('fProduto').value.trim(),
        canalVenda: document.getElementById('fCanalVenda').value.trim(),
        status: document.getElementById('fStatus').value,
        login: document.getElementById('fLogin').value.trim()
      };
      updateFilterCounterBadge();
      modal.classList.remove('open');
      if (typeof window.renderSalesHistory === 'function') window.renderSalesHistory();
      if (typeof window.renderVendas === 'function') window.renderVendas();
      document.dispatchEvent(new CustomEvent('gm:sales-filters-changed', { detail: window.gmSalesFilterState }));
    });
  }

  function updateFilterCounterBadge() {
    const count = getActiveFilterCount();
    const badge = document.getElementById('gmFilterActiveCount');
    if (badge) {
      badge.textContent = String(count);
      badge.style.display = count > 0 ? 'inline-flex' : 'none';
    }
  }

  window.gmOpenSalesFilters = function () {
    buildFilterModal();
    document.getElementById('gmSalesFilterModal').classList.add('open');
  };

  document.addEventListener('DOMContentLoaded', () => {
    buildFilterModal();
    updateFilterCounterBadge();
  });
})();

// ============================================================================
// LIGAÇÃO AUTOMÁTICA DO BOTÃO "FILTROS" + TABELA DE VENDAS
// ============================================================================
(function wireSalesFilterButtonAndTable() {
  function mountFilterButton() {
    if (document.getElementById('gmOpenFiltersBtn')) return;

    const btn = document.createElement('button');
    btn.id = 'gmOpenFiltersBtn';
    btn.type = 'button';
    btn.className = 'gm-open-filters-btn';
    btn.innerHTML = `
      <span>Filtros</span>
      <span id="gmFilterActiveCount" class="gm-filter-count" style="display:none;">0</span>
    `;
    btn.addEventListener('click', () => {
      if (typeof window.gmOpenSalesFilters === 'function') {
        window.gmOpenSalesFilters();
      }
    });

    const host =
      document.querySelector('#salesFiltersBar, .sales-filters-bar, [data-sales-filters], .vendas-filtros') ||
      document.querySelector('h1, h2, h3');

    if (host && host.parentElement) {
      host.parentElement.insertBefore(btn, host.nextSibling);
    } else {
      document.body.prepend(btn);
    }
  }

  function injectFilterButtonStyles() {
    if (document.getElementById('gmFilterBtnStyles')) return;
    const style = document.createElement('style');
    style.id = 'gmFilterBtnStyles';
    style.textContent = `
      .gm-open-filters-btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 8px 14px;
        border-radius: 8px;
        border: 1px solid rgba(148, 163, 184, 0.4);
        background: #2563eb;
        color: #ffffff;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        margin: 8px 0;
      }
      .gm-filter-count {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 20px;
        height: 20px;
        padding: 0 6px;
        border-radius: 999px;
        background: #f59e0b;
        color: #111827;
        font-size: 11px;
        font-weight: 800;
      }
    `;
    document.head.appendChild(style);
  }

  // Envolve funções conhecidas de renderização de vendas caso existam
  ['renderVendas', 'renderSalesHistory', 'renderSalesTable'].forEach((fnName) => {
    const orig = window[fnName];
    if (typeof orig === 'function' && !orig.__gmWrappedWithFilter) {
      const wrapped = function (...args) {
        if (Array.isArray(args[0]) && typeof window.gmFilterSales === 'function') {
          args[0] = window.gmFilterSales(args[0], window.gmSalesFilterState);
        }
        return orig.apply(this, args);
      };
      wrapped.__gmWrappedWithFilter = true;
      window[fnName] = wrapped;
    }
  });

  document.addEventListener('DOMContentLoaded', () => {
    injectFilterButtonStyles();
    mountFilterButton();
  });
})();
