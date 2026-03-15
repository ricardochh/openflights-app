# ✈️ AeroBase — Explorador Global de Aviación

Aplicación web profesional para explorar la base de datos OpenFlights:
más de **14,000 aeropuertos**, **6,000 aerolíneas** y **67,000 rutas** globales.

## Stack Tecnológico

| Capa | Tecnología |
|------|-----------|
| Frontend | HTML5 + CSS3 + JavaScript Vanilla |
| Backend  | Node.js + Express |
| Base de datos | SQLite (mejor-sqlite3) |
| Datos | OpenFlights Dataset (openflights.org) |

---

## 🚀 Instalación Local (Kali Linux)

### 1. Verificar Node.js
```bash
node -v   # Necesitas v18+
npm -v
```
Si no lo tienes:
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
sudo apt-get install -y nodejs
```

### 2. Instalar dependencias
```bash
cd openflights-app
npm install
```

### 3. Descargar e importar datos
```bash
node init-db.js
```
Esto descarga los archivos .dat de OpenFlights y crea `openflights.db`

### 4. Iniciar el servidor
```bash
npm start
```
Abre: http://localhost:3000

---

## 📦 Deploy en Railway (Recomendado — Gratis)

### Paso 1 — Crear cuenta
1. Ve a https://railway.app
2. Regístrate con tu cuenta de GitHub

### Paso 2 — Subir código a GitHub
```bash
# Dentro de la carpeta openflights-app
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/openflights-app.git
git push -u origin main
```

### Paso 3 — Crear proyecto en Railway
1. En Railway, click **"New Project"**
2. Selecciona **"Deploy from GitHub repo"**
3. Conecta tu repositorio `openflights-app`
4. Railway detecta automáticamente que es Node.js

### Paso 4 — Configurar el build
Railway necesita ejecutar `init-db.js` antes de `start`.

En Railway → tu proyecto → **Settings → Deploy**:
- **Build Command:** `npm install && node init-db.js`
- **Start Command:** `npm start`

O bien agrega en `package.json`:
```json
"scripts": {
  "build": "node init-db.js",
  "start": "node server.js"
}
```

### Paso 5 — Generar dominio público
1. En Railway → tu proyecto → **Settings → Networking**
2. Click **"Generate Domain"**
3. ¡Listo! Recibes una URL como: `openflights-app.up.railway.app`

---

## 🌐 Alternativa: Deploy en Render (también gratis)

### Paso 1
1. Ve a https://render.com
2. Regístrate con GitHub

### Paso 2 — New Web Service
1. Click **"New" → "Web Service"**
2. Conecta tu repositorio de GitHub

### Paso 3 — Configurar
- **Runtime:** Node
- **Build Command:** `npm install && node init-db.js`
- **Start Command:** `node server.js`
- **Plan:** Free

### Paso 4
Click **"Create Web Service"** — en 2-3 minutos tienes tu URL pública.

---

## ⚠️ Nota importante sobre SQLite en producción

SQLite guarda el archivo `.db` en el servidor. En servicios gratuitos como
Railway y Render, el filesystem es **efímero** (se borra al redeploy).

**Solución:** El script `init-db.js` se ejecuta en cada deploy automáticamente
descargando y reconstruyendo la base de datos. Es el enfoque correcto para
datos estáticos como OpenFlights.

Si necesitas persistencia real (datos que el usuario modifica), considera:
- **Railway + PostgreSQL** (add-on incluido gratis)
- **PlanetScale** (MySQL managed gratis)
- **Supabase** (PostgreSQL + API gratis)

---

## 📡 API REST disponible

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/stats` | Estadísticas globales |
| GET | `/api/airports?q=&country=&page=&limit=` | Lista de aeropuertos |
| GET | `/api/airports/:id` | Detalle de un aeropuerto |
| GET | `/api/airports/:id/routes` | Rutas desde un aeropuerto |
| GET | `/api/airlines?q=&active=&page=` | Lista de aerolíneas |
| GET | `/api/routes?from=&to=` | Buscar rutas |
| GET | `/api/countries` | Lista de países |
