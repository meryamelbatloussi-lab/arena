# TMS — Transport Management System

Application complète de gestion de flotte : **backend FastAPI + SQLite** et **frontend HTML/CSS/JS** servi par le même serveur. Pas d'étape de build : on lance uvicorn et l'application est prête.

> **Bda hna (bda b sor3a) :** `./scripts/run.sh` → men ba3d 7el <http://127.0.0.1:8000> → dkhol b `youssef@atlas.ma` / `atlas2026`. Ga3 les fichiers (backend + frontend) m9addin f had dossier wahd.

---

## 1. Démarrage rapide

```bash
./scripts/run.sh                # crée le venv, installe, remplit la démo, lance le serveur
```

Ou à la main :

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python -m backend.seed_demo      # (optionnel) une semaine de démo
.venv/bin/python -m uvicorn backend.main:app --reload --port 8000
```

| Quoi | Où |
|---|---|
| Application | <http://127.0.0.1:8000> |
| Documentation API (Swagger) | <http://127.0.0.1:8000/docs> |
| Compte admin par défaut | `youssef@atlas.ma` / `atlas2026` |

Le mot de passe initial se change avec `ADMIN_PASSWORD=...` **avant** le premier démarrage.

## 2. Ce que fait l'application

- **Tableau de bord** : trajets du jour, camions en route, retards, CA encaissé, alertes, graphiques.
- **Planning hebdomadaire** : grille camions × jours (lundi → dimanche), affectation d'une commande avec calcul automatique du créneau libre (6 h 30 → 22 h), changement de statut (planifié / en route / retard / livré).
- **Commandes** : création (distance et durée estimées), liste des trajets de la semaine.
- **Flotte** : 4 camions, entretien et assurance avec alerte à J-30, ajout de véhicule.
- **Chauffeurs** : fiche, permis, note, trajets et heures de la semaine, ajout de chauffeur (un camion = un chauffeur).
- **GPS temps réel** : carte Leaflet, dernière position connue, diffusion des points par WebSocket.
- **Facturation** : TVA paramétrable, numérotation `FAC-AAAA-NNN`, paiement, retards.
- **Alertes & rapports** : signalement d'incident, résolution, rapport par commande (téléchargement / impression PDF).
- **Paramètres** : nom de société, agence, TVA (enregistrés côté serveur pour l'admin).

## 3. Structure du projet

```
.
├── backend/
│   ├── main.py              # API FastAPI + SQLite + service du frontend
│   ├── seed_demo.py         # une semaine de données de démonstration
│   └── tests/test_api.py    # tests pytest de l'API (base temporaire)
├── frontend/
│   ├── index.html           # structure + styles
│   └── js/
│       ├── api.js           # couche réseau : mode API ou mode démo
│       ├── app.js           # données + rendu (planning, flotte, factures…)
│       ├── ui-panel.js      # panneau latéral redimensionnable, photos véhicules
│       ├── ui-drivers-photos.js
│       ├── ui-vehicles.js   # ajout de véhicule + page itinéraire (OSRM)
│       └── ui-reports.js    # alertes et rapports
├── scripts/
│   ├── run.sh               # démarrage en une commande
│   └── gps_sim.py           # simulateur GPS (positions + WebSocket)
├── tests/ui-smoke.js        # test navigateur du frontend (jsdom)
├── requirements.txt
└── data/tms.db              # base SQLite créée au premier lancement (ignorée par git)
```

### Comment le frontend parle au backend

`frontend/js/api.js` est chargé avant `app.js`. Au démarrage il interroge `/api/health` :

- **serveur joignable → mode `api`** : connexion réelle (JWT), chargement des camions, chauffeurs, trajets de la semaine, commandes, factures, positions et paramètres. Chaque action (créer une commande, affecter, changer un statut, facturer, encaisser, signaler un incident, ajouter un chauffeur ou un camion) est envoyée au serveur, qui reste la source de vérité.
- **fichier ouvert sans serveur → mode `demo`** : les données de démonstration embarquées restent utilisées, pour visualiser l'interface seule.

L'interface n'a pas été réécrite : `api.js` fait la traduction entre les deux modèles.

| Interface | API |
|---|---|
| `trips[].day` = 0…6 (lundi…dimanche) | `trips.day` = date ISO ; conversion sur la semaine en cours |
| `trips[].truck` / `from` / `to` | `truck_id` / `origin` / `dest` |
| `drivers[].truck` | `drivers.truck_id` |
| `invoices[].date` / `due` = décalage en jours | dates ISO |
| `settings.co` | `settings.company` |

## 4. API

Toutes les routes `/api/*` (sauf `/api/health` et `/api/auth/login`) exigent un jeton : `Authorization: Bearer <token>`.

| Méthode | Route | Rôle | Rôle requis |
|---|---|---|---|
| GET | `/api/health` | état du serveur (utilisé par le frontend) | — |
| POST | `/api/auth/login` | jeton JWT (12 h) | — |
| GET | `/api/me` | utilisateur du jeton | tous |
| GET/POST | `/api/trucks` | flotte / ajout | tous / staff |
| GET/POST | `/api/drivers` | chauffeurs / ajout | staff |
| GET/POST | `/api/orders` | commandes à affecter / création | staff |
| POST | `/api/orders/{id}/assign` | affecte un camion + un jour | staff |
| GET | `/api/trips?week_start=AAAA-MM-JJ` | planning de la semaine | tous (chauffeur : ses trajets) |
| PATCH | `/api/trips/{id}/status` | change le statut | tous (chauffeur : les siens) |
| GET/POST | `/api/invoices` | factures / création | staff |
| POST | `/api/invoices/{n}/pay` | marque payée | staff |
| GET/POST | `/api/incidents` | incidents ouverts / signalement | staff / tous |
| POST | `/api/incidents/{id}/resolve` | résout | staff |
| GET | `/api/alerts` | alertes calculées | staff |
| POST | `/api/gps` | point GPS (chauffeur : son camion) | tous |
| GET | `/api/gps/latest` | dernière position par camion | staff |
| WS | `/ws/gps?token=...` | positions en direct | staff |
| GET/PUT | `/api/settings` | TVA, société | staff / admin |

Règles métier vérifiées par le serveur : immatriculation unique, un seul chauffeur par camion, pas d'affectation dans le passé, pas de chevauchement de créneaux (créneaux de 30 min entre deux trajets, fin à 22 h max), numérotation des factures, TVA appliquée au TTC.

## 5. Tests

```bash
.venv/bin/python -m pytest -q                 # API : 1 test, ~30 vérifications
node --check frontend/js/*.js                 # syntaxe des fichiers JS
```

Test navigateur du frontend (optionnel, nécessite le serveur lancé) :

```bash
cd tests && npm install && node ui-smoke.js   # simule connexion, commande, affectation, facture…
```

## 6. Configuration

| Variable | Défaut | Rôle |
|---|---|---|
| `TMS_DB` | `data/tms.db` | fichier SQLite |
| `SECRET_KEY` | générée dans `.secret_key` | signature des jetons JWT |
| `ADMIN_PASSWORD` | `atlas2026` | mot de passe admin au premier démarrage |
| `CORS` | `*` | origines autorisées (séparées par des virgules) |
| `PORT` | `8000` | port utilisé par `scripts/run.sh` |

## 7. Notes et limites

- Les **photos** (chauffeurs, véhicules) restent dans le `localStorage` du navigateur : elles ne sont pas envoyées au serveur.
- Les graphiques (Chart.js), la carte (Leaflet) et les photos d'illustration viennent de CDN : sans internet, l'application fonctionne mais la carte et les graphiques sont désactivés (message affiché).
- La base SQLite suffit pour une démonstration ; pour de la production, passer à PostgreSQL et servir le frontend derrière HTTPS.
- Démonstration GPS : lancer `python scripts/gps_sim.py` dans un second terminal, puis ouvrir la page **GPS** — les camions avancent en direct.
