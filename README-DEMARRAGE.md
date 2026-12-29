# TMS 2.1.14 — version WEB (frontend + backend)

Deux façons de faire tourner la même application :

| Version | Fichier | Quand l'utiliser |
|---|---|---|
| **WEB (ce dossier)** | `backend/` + `frontend/` + `uvicorn` | pour **développer**, modifier le code, ou faire tourner un vrai serveur (WebSocket GPS, API FastAPI, docs auto) |
| **Tout-en-un** | `tms-single.py` | pour **juste utiliser** l'application, sans rien installer (`python tms-single.py`) |

---

## 1. Démarrer la version WEB

### Windows (le plus simple)
Double-clique sur **`demarrer-windows.bat`**.
Il crée l'environnement, installe les dépendances, remplit la base de démo et démarre le serveur.

### Linux / macOS
```bash
chmod +x demarrer-linux-mac.sh
./demarrer-linux-mac.sh
```

### À la main (VS Code → Terminal)
```bat
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt          :: Windows
.venv/bin/pip install -r requirements.txt              :: Linux / macOS

.venv\Scripts\python -m backend.seed_demo              :: données de démonstration (une fois)
.venv\Scripts\python -m uvicorn backend.main:app --reload --port 8000
```

→ Application : <http://127.0.0.1:8000>
→ Documentation auto de l'API : <http://127.0.0.1:8000/docs>

**Comptes** : `youssef@atlas.ma / atlas2026` (admin) · `admin@tms.ma / tms2026` · `test@tms.ma / 1234`

---

## 2. Ce qu'il y a dedans

```
backend/
  main.py            API FastAPI + schéma SQLite + frontend statique (≈ 30 routes)
  seed_demo.py       une semaine de démonstration (trajets, commandes, factures)
  tests/             tests automatiques de l'API (pytest)
frontend/
  index.html         l'écran complet (styles inclus)
  js/api.js          couche qui parle au backend
  js/app.js          logique + données de démo
  js/ui-*.js         modules : véhicules/itinéraire, maintenance, alertes, rapports, chauffeurs
  img/               photos studio des types de véhicules
scripts/
  build_single.py    régénère tms-single.py (fichier unique)
  single_template.py le serveur du fichier unique
  check.sh           tests + syntaxe
  db_tool.py         inspection / sauvegarde de la base
  gps_sim.py         simulation de positions GPS
tests/ui-smoke.js    test d'interface complet (jsdom)
docs/DOC-MODIFICATIONS.md, docs/GUIDE-VS-CODE.md
requirements.txt
demarrer-windows.bat, demarrer-linux-mac.sh
tms-single.py        (bonus) la même app en un seul fichier
```

**Backend — les routes principales**

| Domaine | Routes |
|---|---|
| Session | `POST /api/auth/login`, `GET /api/me`, `GET /api/health` |
| Camions | `GET/POST /api/trucks`, `PUT/DELETE /api/trucks/{id}` |
| Chauffeurs | `GET/POST /api/drivers`, `PUT/DELETE /api/drivers/{id}`, `GET /api/drivers/{id}/report` |
| Commandes / planning | `/api/orders`, `/api/trips` (affectation, statut) |
| Incidents / alertes | `/api/incidents`, `PUT /api/incidents/{id}` |
| **Maintenance** | `GET/POST /api/fuel`, `DELETE /api/fuel/{id}`, `GET/POST /api/parts`, `DELETE /api/parts/{id}`, `GET /api/maintenance` |
| Facturation | `/api/invoices` (+ paiement) |
| Divers | `/api/settings`, `/api/stats`, `WS /ws/gps` |

Base SQLite : `data/tms.db` (créée automatiquement). Variables utiles : `TMS_DB`, `ADMIN_PASSWORD`, `CORS`.

---

## 3. Tests

```bat
.venv\Scripts\python -m pytest -q                      :: API (4 tests)
set BASE=http://127.0.0.1:8000 && node tests/ui-smoke.js :: interface (jsdom)
```

Sur Linux / macOS : `BASE=http://127.0.0.1:8000 node tests/ui-smoke.js`
(il faut `npm i` dans `tests/` la première fois pour jsdom).

---

## 4. Reconstruire le fichier unique

Après une modification du frontend ou du backend :

```bat
.venv\Scripts\python scripts\build_single.py
```

→ régénère `tms-single.py` (tout est réembarqué en base64). Aucune autre « compilation ».

---

## 5. Notes

- Ne mets pas le dossier dans Google Drive / OneDrive : SQLite peut se verrouiller.
- Windows : si `python` n'est pas reconnu, utilise `py`.
- Port occupé → `--port 9000` (uvicorn) ou `python tms-single.py --port 9000`.
