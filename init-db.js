// init-db.js - Descarga e importa los datos de OpenFlights a SQLite
const Database = require('better-sqlite3');
const https = require('https');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'openflights.db');
const db = new Database(DB_PATH);

console.log('🛫 Inicializando base de datos OpenFlights...\n');

// Crear tablas
db.exec(`
  CREATE TABLE IF NOT EXISTS airports (
    id INTEGER PRIMARY KEY,
    name TEXT,
    city TEXT,
    country TEXT,
    iata TEXT,
    icao TEXT,
    latitude REAL,
    longitude REAL,
    altitude INTEGER,
    timezone REAL,
    dst TEXT,
    tz_database TEXT,
    type TEXT,
    source TEXT
  );

  CREATE TABLE IF NOT EXISTS airlines (
    id INTEGER PRIMARY KEY,
    name TEXT,
    alias TEXT,
    iata TEXT,
    icao TEXT,
    callsign TEXT,
    country TEXT,
    active TEXT
  );

  CREATE TABLE IF NOT EXISTS routes (
    airline TEXT,
    airline_id INTEGER,
    src_airport TEXT,
    src_airport_id INTEGER,
    dst_airport TEXT,
    dst_airport_id INTEGER,
    codeshare TEXT,
    stops INTEGER,
    equipment TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_airports_iata ON airports(iata);
  CREATE INDEX IF NOT EXISTS idx_airports_country ON airports(country);
  CREATE INDEX IF NOT EXISTS idx_routes_src ON routes(src_airport);
  CREATE INDEX IF NOT EXISTS idx_routes_dst ON routes(dst_airport);
`);

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (response) => {
      response.pipe(file);
      file.on('finish', () => { file.close(); resolve(); });
    }).on('error', (err) => {
      fs.unlink(dest, () => {});
      reject(err);
    });
  });
}

function parseCSVLine(line) {
  const result = [];
  let inQuote = false;
  let current = '';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuote = !inQuote;
    } else if (ch === ',' && !inQuote) {
      result.push(current === '\\N' ? null : current.trim() || null);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current === '\\N' ? null : current.trim() || null);
  return result;
}

async function importAirports() {
  const url = 'https://raw.githubusercontent.com/jpatokal/openflights/master/data/airports.dat';
  const dest = path.join(__dirname, 'airports.dat');
  console.log('📥 Descargando aeropuertos...');
  await downloadFile(url, dest);

  const data = fs.readFileSync(dest, 'utf8');
  const lines = data.split('\n').filter(l => l.trim());
  
  db.exec('DELETE FROM airports');
  const insert = db.prepare(`INSERT OR IGNORE INTO airports 
    (id, name, city, country, iata, icao, latitude, longitude, altitude, timezone, dst, tz_database, type, source)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  const insertMany = db.transaction((rows) => {
    for (const row of rows) {
      insert.run(row);
    }
  });

  const rows = lines.map(line => {
    const cols = parseCSVLine(line);
    return [
      parseInt(cols[0]) || null, cols[1], cols[2], cols[3],
      cols[4], cols[5],
      parseFloat(cols[6]) || null, parseFloat(cols[7]) || null,
      parseInt(cols[8]) || null, parseFloat(cols[9]) || null,
      cols[10], cols[11], cols[12], cols[13]
    ];
  }).filter(r => r[0]);

  insertMany(rows);
  fs.unlinkSync(dest);
  console.log(`✅ ${rows.length} aeropuertos importados`);
}

async function importAirlines() {
  const url = 'https://raw.githubusercontent.com/jpatokal/openflights/master/data/airlines.dat';
  const dest = path.join(__dirname, 'airlines.dat');
  console.log('📥 Descargando aerolíneas...');
  await downloadFile(url, dest);

  const data = fs.readFileSync(dest, 'utf8');
  const lines = data.split('\n').filter(l => l.trim());

  db.exec('DELETE FROM airlines');
  const insert = db.prepare(`INSERT OR IGNORE INTO airlines 
    (id, name, alias, iata, icao, callsign, country, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);

  const insertMany = db.transaction((rows) => {
    for (const row of rows) insert.run(row);
  });

  const rows = lines.map(line => {
    const cols = parseCSVLine(line);
    return [parseInt(cols[0]) || null, cols[1], cols[2], cols[3], cols[4], cols[5], cols[6], cols[7]];
  }).filter(r => r[0]);

  insertMany(rows);
  fs.unlinkSync(dest);
  console.log(`✅ ${rows.length} aerolíneas importadas`);
}

async function importRoutes() {
  const url = 'https://raw.githubusercontent.com/jpatokal/openflights/master/data/routes.dat';
  const dest = path.join(__dirname, 'routes.dat');
  console.log('📥 Descargando rutas...');
  await downloadFile(url, dest);

  const data = fs.readFileSync(dest, 'utf8');
  const lines = data.split('\n').filter(l => l.trim());

  db.exec('DELETE FROM routes');
  const insert = db.prepare(`INSERT INTO routes 
    (airline, airline_id, src_airport, src_airport_id, dst_airport, dst_airport_id, codeshare, stops, equipment)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);

  const insertMany = db.transaction((rows) => {
    for (const row of rows) insert.run(row);
  });

  const rows = lines.map(line => {
    const cols = parseCSVLine(line);
    return [
      cols[0], parseInt(cols[1]) || null,
      cols[2], parseInt(cols[3]) || null,
      cols[4], parseInt(cols[5]) || null,
      cols[6], parseInt(cols[7]) || 0, cols[8]
    ];
  });

  insertMany(rows);
  fs.unlinkSync(dest);
  console.log(`✅ ${rows.length} rutas importadas`);
}

async function main() {
  try {
    await importAirports();
    await importAirlines();
    await importRoutes();
    db.close();
    console.log('\n🎉 Base de datos lista: openflights.db');
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

main();
