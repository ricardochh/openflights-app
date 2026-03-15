// app.js — AeroBase Frontend Logic
'use strict';

const API = '';  // mismo origen (Express sirve el frontend)

// ─── ESTADO ──────────────────────────────────────────────────────────────────
const state = {
  airports: { page: 1, total: 0 },
  airlines: { page: 1, total: 0 },
  currentPage: 'dashboard'
};

// ─── UTILIDADES ───────────────────────────────────────────────────────────────
function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function numFmt(n) {
  return Number(n).toLocaleString('es-GT');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2800);
}

async function apiFetch(url) {
  try {
    const r = await fetch(API + url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } catch (err) {
    showToast('⚠️ Error al conectar con la API');
    throw err;
  }
}

// ─── NAVEGACIÓN ───────────────────────────────────────────────────────────────
document.querySelectorAll('.nav-links a').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    const page = link.dataset.page;
    navigateTo(page);
  });
});

function navigateTo(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
  document.getElementById(`page-${page}`).classList.add('active');
  document.querySelector(`[data-page="${page}"]`).classList.add('active');
  state.currentPage = page;
  window.scrollTo(0, 0);

  if (page === 'airports' && !document.getElementById('airports-tbody').children.length) {
    loadAirports();
    loadCountriesSelect('airport-country');
  }
  if (page === 'airlines' && !document.getElementById('airlines-grid').children.length) {
    loadAirlines();
  }
}

// ─── HERO SEARCH ─────────────────────────────────────────────────────────────
document.getElementById('hero-search-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') heroSearch();
});

function heroSearch() {
  const q = document.getElementById('hero-search-input').value.trim();
  if (!q) return;
  document.getElementById('airport-search').value = q;
  navigateTo('airports');
  loadAirports();
}

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
async function loadDashboard() {
  try {
    const data = await apiFetch('/api/stats');
    document.getElementById('stat-airports').textContent  = numFmt(data.totalAirports);
    document.getElementById('stat-airlines').textContent  = numFmt(data.totalAirlines);
    document.getElementById('stat-routes').textContent    = numFmt(data.totalRoutes);
    document.getElementById('stat-countries').textContent = numFmt(data.totalCountries);

    document.querySelectorAll('.stat-card').forEach(c => c.classList.remove('loading'));

    const dot = document.querySelector('.status-dot');
    dot.classList.add('online');
    document.getElementById('db-status').textContent = 'Base de datos conectada';

    // Bar chart
    const max = data.topCountries[0]?.total || 1;
    const chart = document.getElementById('bar-chart');
    chart.innerHTML = data.topCountries.map((c, i) => `
      <div class="bar-row">
        <div class="bar-label">${c.country || '—'}</div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${(c.total/max*100).toFixed(1)}%; animation-delay:${i*0.07}s"></div>
        </div>
        <div class="bar-value">${numFmt(c.total)}</div>
      </div>
    `).join('');
  } catch (e) {
    document.getElementById('db-status').textContent = 'Sin conexión';
  }
}

// ─── AEROPUERTOS ─────────────────────────────────────────────────────────────
async function loadAirports() {
  const q       = document.getElementById('airport-search')?.value || '';
  const country = document.getElementById('airport-country')?.value || '';
  const page    = state.airports.page;

  const tbody = document.getElementById('airports-tbody');
  tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:2rem"><div class="spinner"></div></td></tr>';

  const data = await apiFetch(`/api/airports?q=${encodeURIComponent(q)}&country=${encodeURIComponent(country)}&page=${page}&limit=25`);
  state.airports.total = data.total;

  document.getElementById('airports-count').textContent = numFmt(data.total) + ' resultados';

  if (!data.data.length) {
    tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><div class="icon">🔍</div><p>No se encontraron aeropuertos</p></div></td></tr>';
    document.getElementById('airports-pagination').innerHTML = '';
    return;
  }

  tbody.innerHTML = data.data.map(a => `
    <tr>
      <td><span class="code-badge">${a.iata || '—'}</span></td>
      <td><span class="code-badge" style="opacity:0.6">${a.icao || '—'}</span></td>
      <td style="color:var(--text-1);font-weight:500">${escHtml(a.name || '—')}</td>
      <td>${escHtml(a.city || '—')}</td>
      <td>${escHtml(a.country || '—')}</td>
      <td>${typeBadge(a.type)}</td>
      <td><button class="btn-icon" onclick="openAirportModal(${a.id})">Ver →</button></td>
    </tr>
  `).join('');

  renderPagination('airports-pagination', page, Math.ceil(data.total / 25), p => {
    state.airports.page = p;
    loadAirports();
  });
}

function typeBadge(type) {
  const t = type || '';
  const label = t.replace('_airport','').replace('_',' ');
  return `<span class="type-badge type-${t}">${label || 'otro'}</span>`;
}

// ─── AEROLÍNEAS ───────────────────────────────────────────────────────────────
async function loadAirlines() {
  const q      = document.getElementById('airline-search')?.value || '';
  const active = document.getElementById('airline-active')?.value || '';
  const page   = state.airlines.page;
  const grid   = document.getElementById('airlines-grid');

  grid.innerHTML = '<div class="spinner"></div>';

  const data = await apiFetch(`/api/airlines?q=${encodeURIComponent(q)}&active=${active}&page=${page}&limit=24`);
  state.airlines.total = data.total;
  document.getElementById('airlines-count').textContent = numFmt(data.total) + ' resultados';

  if (!data.data.length) {
    grid.innerHTML = '<div class="empty-state"><div class="icon">✈️</div><p>No se encontraron aerolíneas</p></div>';
    document.getElementById('airlines-pagination').innerHTML = '';
    return;
  }

  grid.innerHTML = data.data.map(al => `
    <div class="airline-card">
      <div class="airline-card-head">
        <div class="airline-name">${escHtml(al.name || '—')}</div>
        <div class="active-dot ${al.active === 'Y' ? 'yes' : 'no'}" title="${al.active === 'Y' ? 'Activa' : 'Inactiva'}"></div>
      </div>
      <div class="airline-meta">
        ${al.iata  ? `<span class="code-badge">${al.iata}</span>` : ''}
        ${al.icao  ? `<span class="code-badge" style="opacity:0.6">${al.icao}</span>` : ''}
        ${al.callsign ? `<span class="code-badge" style="background:rgba(61,214,200,0.08);border-color:rgba(61,214,200,0.2);color:var(--teal)">${al.callsign}</span>` : ''}
      </div>
      <div class="airline-country">🌍 ${escHtml(al.country || 'País desconocido')}</div>
    </div>
  `).join('');

  renderPagination('airlines-pagination', page, Math.ceil(data.total / 24), p => {
    state.airlines.page = p;
    loadAirlines();
  });
}

// ─── RUTAS ────────────────────────────────────────────────────────────────────
async function searchRoutes() {
  const from = document.getElementById('route-from').value.trim().toUpperCase();
  const to   = document.getElementById('route-to').value.trim().toUpperCase();
  const container = document.getElementById('routes-results');

  if (!from && !to) { showToast('Ingresa al menos un código IATA'); return; }

  container.innerHTML = '<div class="spinner"></div>';

  const data = await apiFetch(`/api/routes?from=${from}&to=${to}`);

  if (!data.data.length) {
    container.innerHTML = '<div class="empty-state"><div class="icon">🗺️</div><p>No se encontraron rutas con esos parámetros</p></div>';
    return;
  }

  container.innerHTML = `
    <div style="padding:0 2rem 1rem;color:var(--text-2);font-size:0.85rem">${data.data.length} rutas encontradas</div>
    <div class="routes-results-grid">
      ${data.data.map(r => `
        <div class="route-card">
          <div class="route-segment">
            <div class="city">${escHtml(r.src_city || r.src_airport)}</div>
            <div class="country">${escHtml(r.src_country || '')}</div>
            <div style="margin-top:4px"><span class="code-badge">${r.src_airport}</span></div>
          </div>
          <div class="route-mid">
            <div class="route-airline-code">${r.airline}</div>
            <svg width="40" height="14" viewBox="0 0 40 14" fill="none">
              <line x1="0" y1="7" x2="33" y2="7" stroke="var(--gold-dim)" stroke-width="1"/>
              <path d="M33 3L39 7L33 11" stroke="var(--gold)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            ${r.stops > 0 ? `<span style="font-size:0.7rem;color:var(--text-3)">${r.stops} escala(s)</span>` : ''}
          </div>
          <div class="route-segment" style="text-align:right">
            <div class="city">${escHtml(r.dst_city || r.dst_airport)}</div>
            <div class="country">${escHtml(r.dst_country || '')}</div>
            <div style="margin-top:4px"><span class="code-badge">${r.dst_airport}</span></div>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

// ─── MODAL AEROPUERTO ─────────────────────────────────────────────────────────
async function openAirportModal(id) {
  const overlay = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  overlay.classList.add('open');
  content.innerHTML = '<div class="spinner"></div>';

  const [airport, routesData] = await Promise.all([
    apiFetch(`/api/airports/${id}`),
    apiFetch(`/api/airports/${id}/routes`)
  ]);

  content.innerHTML = `
    <div class="modal-body">
      <div class="modal-airport-header">
        <div class="modal-airport-iata">${airport.iata || airport.icao || '—'}</div>
        <div class="modal-airport-name">${escHtml(airport.name)}</div>
        <div class="modal-airport-location">📍 ${escHtml(airport.city || '')}, ${escHtml(airport.country || '')}</div>
      </div>
      <div class="info-grid">
        <div class="info-item"><label>Código ICAO</label><span class="code-badge">${airport.icao || '—'}</span></div>
        <div class="info-item"><label>Altitud</label><span>${airport.altitude != null ? numFmt(airport.altitude) + ' ft' : '—'}</span></div>
        <div class="info-item"><label>Latitud</label><span>${airport.latitude?.toFixed(4) || '—'}</span></div>
        <div class="info-item"><label>Longitud</label><span>${airport.longitude?.toFixed(4) || '—'}</span></div>
        <div class="info-item"><label>Zona horaria</label><span>${airport.tz_database || airport.timezone || '—'}</span></div>
        <div class="info-item"><label>Tipo</label><span>${typeBadge(airport.type)}</span></div>
      </div>
      ${routesData.routes?.length ? `
        <div class="routes-list">
          <h3>✈️ Destinos desde este aeropuerto (${routesData.routes.length})</h3>
          <div>
            ${routesData.routes.slice(0, 60).map(r => `
              <span class="route-chip">
                <span style="color:var(--gold)">${r.dst_airport}</span>
                ${r.dst_city ? `· ${escHtml(r.dst_city)}` : ''}
              </span>
            `).join('')}
            ${routesData.routes.length > 60 ? `<span style="color:var(--text-3);font-size:0.8rem;margin-left:0.5rem">+${routesData.routes.length - 60} más</span>` : ''}
          </div>
        </div>
      ` : '<p style="color:var(--text-3);font-size:0.85rem;margin-top:1rem">Sin rutas registradas para este aeropuerto.</p>'}
    </div>
  `;
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
});

// ─── PAÍSES (SELECT) ──────────────────────────────────────────────────────────
async function loadCountriesSelect(selectId) {
  const countries = await apiFetch('/api/countries');
  const sel = document.getElementById(selectId);
  if (!sel) return;
  countries.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c; opt.textContent = c;
    sel.appendChild(opt);
  });
}

// ─── PAGINACIÓN ───────────────────────────────────────────────────────────────
function renderPagination(containerId, current, total, onPage) {
  const el = document.getElementById(containerId);
  if (total <= 1) { el.innerHTML = ''; return; }

  const pages = [];
  const range = 2;
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || (i >= current - range && i <= current + range)) {
      pages.push(i);
    }
  }

  let html = `<button class="page-btn" ${current <= 1 ? 'disabled' : ''} onclick="(${onPage.toString()})(${current - 1})">← Anterior</button>`;

  let last = 0;
  pages.forEach(p => {
    if (last && p - last > 1) html += `<span style="color:var(--text-3);padding:0 0.25rem">…</span>`;
    html += `<button class="page-btn ${p === current ? 'active' : ''}" onclick="(${onPage.toString()})(${p})">${p}</button>`;
    last = p;
  });

  html += `<button class="page-btn" ${current >= total ? 'disabled' : ''} onclick="(${onPage.toString()})(${current + 1})">Siguiente →</button>`;
  el.innerHTML = html;
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────
function escHtml(str) {
  return String(str || '')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ─── INIT ─────────────────────────────────────────────────────────────────────
loadDashboard();
