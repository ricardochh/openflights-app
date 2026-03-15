// server.js - Backend Express con API REST para OpenFlights
const express = require('express');
const path = require('path');
const cors = require('cors');
const Database = require('better-sqlite3');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'openflights.db');

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Verificar si la DB existe
if (!fs.existsSync(DB_PATH)) {
  console.error('❌ Base de datos no encontrada. Ejecuta: node init-db.js');
  process.exit(1);
}

const db = new Database(DB_PATH, { readonly: true });

// ─── AEROPUERTOS ─────────────────────────────────────────────────────────────

// GET /api/airports?q=&country=&page=1&limit=20
app.get('/api/airports', (req, res) => {
  const { q = '', country = '', page = 1, limit = 20 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const search = `%${q}%`;

  let where = 'WHERE (name LIKE ? OR city LIKE ? OR iata LIKE ? OR icao LIKE ?)';
  let params = [search, search, search, search];

  if (country) {
    where += ' AND country = ?';
    params.push(country);
  }

  const total = db.prepare(`SELECT COUNT(*) as count FROM airports ${where}`).get(...params).count;
  const airports = db.prepare(
    `SELECT id, name, city, country, iata, icao, latitude, longitude, altitude, timezone, type
     FROM airports ${where}
     ORDER BY name ASC
     LIMIT ? OFFSET ?`
  ).all(...params, parseInt(limit), offset);

  res.json({ total, page: parseInt(page), limit: parseInt(limit), data: airports });
});

// GET /api/airports/:id
app.get('/api/airports/:id', (req, res) => {
  const airport = db.prepare('SELECT * FROM airports WHERE id = ?').get(req.params.id);
  if (!airport) return res.status(404).json({ error: 'Aeropuerto no encontrado' });
  res.json(airport);
});

// GET /api/airports/:id/routes - rutas de un aeropuerto
app.get('/api/airports/:id/routes', (req, res) => {
  const airport = db.prepare('SELECT * FROM airports WHERE id = ?').get(req.params.id);
  if (!airport) return res.status(404).json({ error: 'Aeropuerto no encontrado' });

  const routes = db.prepare(`
    SELECT r.airline, r.dst_airport,
           a.name as dst_name, a.city as dst_city, a.country as dst_country,
           a.latitude as dst_lat, a.longitude as dst_lng
    FROM routes r
    LEFT JOIN airports a ON r.dst_airport = a.iata
    WHERE r.src_airport = ?
    ORDER BY a.country, a.city
    LIMIT 100
  `).all(airport.iata || '');

  res.json({ airport, routes });
});

// ─── AEROLÍNEAS ───────────────────────────────────────────────────────────────

// GET /api/airlines?q=&country=&active=&page=1&limit=20
app.get('/api/airlines', (req, res) => {
  const { q = '', country = '', active = '', page = 1, limit = 20 } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);
  const search = `%${q}%`;

  let where = 'WHERE (name LIKE ? OR iata LIKE ? OR icao LIKE ? OR callsign LIKE ?)';
  let params = [search, search, search, search];

  if (country) { where += ' AND country = ?'; params.push(country); }
  if (active)  { where += ' AND active = ?';  params.push(active); }

  const total = db.prepare(`SELECT COUNT(*) as count FROM airlines ${where}`).get(...params).count;
  const airlines = db.prepare(
    `SELECT id, name, alias, iata, icao, callsign, country, active
     FROM airlines ${where}
     ORDER BY name ASC
     LIMIT ? OFFSET ?`
  ).all(...params, parseInt(limit), offset);

  res.json({ total, page: parseInt(page), limit: parseInt(limit), data: airlines });
});

// ─── RUTAS ────────────────────────────────────────────────────────────────────

// GET /api/routes?from=&to=
app.get('/api/routes', (req, res) => {
  const { from = '', to = '' } = req.query;
  if (!from && !to) return res.json({ data: [] });

  let where = 'WHERE 1=1';
  let params = [];
  if (from) { where += ' AND r.src_airport = ?'; params.push(from.toUpperCase()); }
  if (to)   { where += ' AND r.dst_airport = ?'; params.push(to.toUpperCase()); }

  const routes = db.prepare(`
    SELECT r.airline, r.src_airport, r.dst_airport, r.stops, r.equipment,
           s.name as src_name, s.city as src_city, s.country as src_country,
           d.name as dst_name, d.city as dst_city, d.country as dst_country
    FROM routes r
    LEFT JOIN airports s ON r.src_airport = s.iata
    LEFT JOIN airports d ON r.dst_airport = d.iata
    ${where}
    LIMIT 100
  `).all(...params);

  res.json({ data: routes });
});

// ─── ESTADÍSTICAS ─────────────────────────────────────────────────────────────

app.get('/api/stats', (req, res) => {
  const totalAirports = db.prepare('SELECT COUNT(*) as n FROM airports').get().n;
  const totalAirlines = db.prepare("SELECT COUNT(*) as n FROM airlines WHERE active = 'Y'").get().n;
  const totalRoutes   = db.prepare('SELECT COUNT(*) as n FROM routes').get().n;
  const totalCountries = db.prepare('SELECT COUNT(DISTINCT country) as n FROM airports').get().n;
  const topCountries  = db.prepare(
    'SELECT country, COUNT(*) as total FROM airports GROUP BY country ORDER BY total DESC LIMIT 10'
  ).all();

  res.json({ totalAirports, totalAirlines, totalRoutes, totalCountries, topCountries });
});

// ─── PAÍSES ───────────────────────────────────────────────────────────────────

app.get('/api/countries', (req, res) => {
  const countries = db.prepare(
    'SELECT DISTINCT country FROM airports WHERE country IS NOT NULL ORDER BY country'
  ).all().map(r => r.country);
  res.json(countries);
});

// Catch-all → index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`✈️  OpenFlights App corriendo en http://localhost:${PORT}`);
});
