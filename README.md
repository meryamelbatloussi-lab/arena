# TMS — Transport Management System

Application complète de gestion de flotte : **backend FastAPI + SQLite** et **frontend HTML/CSS/JS** servi par le même serveur. Pas d'étape de build : on lance uvicorn et l'application est prête.

> **Bda hna (bda b sor3a) :** `./scripts/run.sh` → men ba3d 7el <http://127.0.0.1:8000> → dkhol b `youssef@atlas.ma` / `atlas2026`. Ga3 les fichiers (backend + frontend) m9addin f had dossier wahd.

>
> **⭐ Version en UN SEUL fichier :** `python tms-single.py` → tout l'applicatif (API + base + frontend) dans un fichier, sans rien installer. Détails au §10.

---

## 1. Démarrage rapide

**Windows** : double-clic sur `run.bat`
**macOS / Linux** : `./scripts/run.sh` (ou double-clic sur `run.command`)

Les deux créent l'environnement virtuel, installent les dépendances, remplissent
la base de démonstration et ouvrent <http://127.0.0.1:8000>.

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
- **Planning hebdomadaire** : grille camions × jours (lundi → dimanche), affectation d'une commande (**camion + chauffeur + jour**) avec calcul automatique du créneau libre (6 h 30 → 22 h) et **contrôle du délai de livraison**, changement de statut (planifié / en route / retard / livré).
- **Commandes** : création avec **villes assistées (129 villes)** et **délai de livraison**, distance et durée estimées, liste des trajets de la semaine.
- **Flotte** : 4 camions, **catalogue de 8 types avec photo et tonnage**, entretien et assurance avec alerte à J-30, ajout de véhicule.
- **Chauffeurs** : fiche, permis, note, trajets et heures de la semaine, **modification**, **suppression** et **rapport détaillé** (accidents, incidents, heures) ; un camion = un chauffeur.
- **GPS temps réel** : carte Leaflet, dernière position connue, diffusion des points par WebSocket.
- **Facturation** : TVA paramétrable, numérotation `FAC-AAAA-NNN`, paiement, retards.
- **Alertes & rapports** : signalement d'incident, résolution, rapport par commande (téléchargement / impression PDF).
- **Paramètres** : nom de société, agence, TVA (enregistrés côté serveur pour l'admin).

## 3. Travailler dans VS Code

1. Dézipper le projet, puis **Fichier → Ouvrir le dossier** sur le dossier `tms-app`.
2. Ouvrir le terminal intégré (**Terminal → Nouveau terminal**, ou `Ctrl+ù` / `Ctrl+\``).
3. Taper la commande de démarrage :
   - **Windows** : `.\run.bat`
   - **macOS / Linux** : `./scripts/run.sh`
4. C'est tout : le navigateur s'ouvre sur <http://127.0.0.1:8000>. Laisser ce terminal
   ouvert (c'est le serveur) ; `Ctrl+C` pour l'arrêter.

Ensuite seulement, **F5** fonctionne (la configuration « ▶ TMS (F5) » utilise `.venv`) :
points d'arrêt dans `backend/main.py`, rechargement automatique du code.

> Éviter de travailler dans un dossier synchronisé Google Drive : l'environnement
> virtuel contient des milliers de fichiers et la synchronisation ralentit tout.
> Copier le dossier sur le Bureau ou dans `Documents`.

Ce qui est déjà configuré dans `.vscode/` :

| Élément | Rôle |
|---|---|
| `launch.json` | **F5** : serveur (uvicorn), tests API, simulateur GPS — points d'arrêt inclus |
| `tasks.json` | **Terminal → Exécuter la tâche…** : « ▶ 1 · Démarrer l'application », « 🧪 2 · Tests API », « 🌍 3 · Simulateur GPS » |
| `settings.json` | pytest activé sur `backend/tests`, `__pycache__` masqué |
| `extensions.json` | extensions recommandées |

Pour tester l'API sans quitter l'éditeur : ouvrir `tests/api.http`, cliquer sur
**Send Request** (extension REST Client) — connexion, flotte, planning, factures.

> Si `run.bat` dit que Python est introuvable : installer Python 3.10+ depuis
> <https://www.python.org/downloads/> en cochant **Add python.exe to PATH**.

## 4. Structure du projet

```
.
├── backend/
│   ├── main.py              # API FastAPI + SQLite + service du frontend
│   ├── seed_demo.py         # une semaine de données de démonstration
│   └── tests/
│       ├── test_api.py      # tests pytest de l'API (base temporaire)
│       └── test_single_file.py  # démarre tms-single.py et teste l'API + les pages
├── frontend/
│   ├── index.html           # structure + styles
│   ├── img/type-*.jpg       # 8 photos des types de flotte (embarquées dans tms-single.py)
│   └── js/
│       ├── api.js           # couche réseau : mode API ou mode démo
│       ├── app.js           # données + rendu (planning, flotte, factures…)
│       ├── ui-panel.js      # panneau latéral redimensionnable, photos véhicules
│       ├── ui-drivers-photos.js
│       ├── ui-vehicles.js   # ajout de véhicule + page itinéraire (OSRM)
│       └── ui-reports.js    # alertes et rapports
├── scripts/
│   ├── build_single.py      # fabrique tms-single.py (frontend encodé dans le fichier)
│   ├── single_template.py   # squelette du serveur mono-fichier (stdlib seulement)
│   ├── run.sh               # démarrage en une commande (macOS / Linux)
│   ├── check.sh             # tests + syntaxe JS + compilation Python
│   ├── db_tool.py           # sauvegarde / restauration / export CSV / reset
│   └── gps_sim.py           # simulateur GPS (positions + WebSocket)
├── .vscode/                 # F5, tâches, pytest, extensions recommandées
├── tests/
│   ├── ui-smoke.js          # test navigateur du frontend (jsdom)
│   └── api.http             # requêtes prêtes pour l'extension REST Client
├── tms-single.py            # ⭐ toute l'application en 1 fichier (généré, à livrer, ~384 Ko)
├── DOC-MODIFICATIONS.md     # notice des nouveautés 2.1 (chauffeurs, délais, villes, flotte)
├── run.bat                  # démarrage Windows (double-clic)
├── run.command              # démarrage macOS (double-clic)
├── requirements.txt
├── data/tms.db              # base SQLite créée au premier lancement (ignorée par git)
├── backups/                 # sauvegardes créées par db_tool.py backup (ignoré par git)
└── exports/                 # CSV créés par db_tool.py export (ignoré par git)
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

## 5. API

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

## 6. Tests

```bash
.venv/bin/python -m pytest -q                 # 2 tests : API FastAPI + fichier unique
.venv/bin/python scripts/build_single.py      # régénère tms-single.py (si le frontend a changé)
node --check frontend/js/*.js                 # syntaxe des fichiers JS
```

`pytest` lance `backend/tests/test_api.py` (API FastAPI, base temporaire) puis
`backend/tests/test_single_file.py` qui **démarre réellement `tms-single.py`** sur un
port libre et vérifie les pages, la connexion, l'affectation, la facturation,
les alertes et le GPS.

Test navigateur du frontend (optionnel, nécessite le serveur lancé) :

```bash
cd tests && npm install && node ui-smoke.js   # simule connexion, commande, affectation, facture…
```

## 7. Base de données : sauvegardes et exports

Tout ce qui se fait dans l'application (commandes, affectations, factures, camions,
incidents, positions GPS, paramètres) est écrit **immédiatement** dans un seul fichier :

```
data/tms.db          ← la base SQLite complète
```

Il n'y a pas de bouton « Enregistrer » : une sauvegarde = une copie de ce fichier.
L'outil `scripts/db_tool.py` s'en occupe (il fonctionne même serveur allumé) :

```bash
python scripts/db_tool.py stats             # combien de lignes par table
python scripts/db_tool.py backup            # copie dans backups/tms-AAAA-MM-JJ_HHMMSS.db
python scripts/db_tool.py list              # lister les sauvegardes
python scripts/db_tool.py restore tms-2026  # remettre une sauvegarde (l'état actuel est gardé)
python scripts/db_tool.py export            # toutes les tables en CSV dans exports/ (Excel)
python scripts/db_tool.py reset             # effacer et remettre la semaine de démo
```

Mêmes commandes depuis VS Code : **Terminal → Exécuter la tâche…** →
« 💾 4 · Sauvegarder la base », « 📊 5 · Exporter en Excel », « 📈 6 · Statistiques »,
« 🔄 7 · Réinitialiser les données ».

**Conseils**

- Sauvegarder avant toute manipulation risquée : `backup` (les 20 dernières sont gardées,
  les plus anciennes sont supprimées automatiquement).
- Pour lire la base visuellement : installer **DB Browser for SQLite**
  (<https://sqlitebrowser.org>), ouvrir `data/tms.db`, onglet *Parcourir les données*.
- Les CSV sont en UTF-8 + point-virgule : Excel les ouvre correctement (accents compris).
- Ne pas ouvrir le même `data/tms.db` depuis deux dossiers à la fois, et éviter de mettre
  le dossier du projet dans un espace synchronisé (Google Drive, OneDrive) : les
  sauvegardes automatiques et SQLite n'aiment pas les fichiers synchronisés pendant l'écriture.

## 8. Configuration

| Variable | Défaut | Rôle |
|---|---|---|
| `TMS_DB` | `data/tms.db` | fichier SQLite |
| `SECRET_KEY` | générée dans `.secret_key` | signature des jetons JWT |
| `ADMIN_PASSWORD` | `atlas2026` | mot de passe admin au premier démarrage |
| `CORS` | `*` | origines autorisées (séparées par des virgules) |
| `PORT` | `8000` | port utilisé par `scripts/run.sh` |

## 9. Notes et limites

- Les **photos** (chauffeurs, véhicules) restent dans le `localStorage` du navigateur : elles ne sont pas envoyées au serveur.
- Les graphiques (Chart.js), la carte (Leaflet) et les photos d'illustration viennent de CDN : sans internet, l'application fonctionne mais la carte et les graphiques sont désactivés (message affiché).
- La base SQLite suffit pour une démonstration ; pour de la production, passer à PostgreSQL et servir le frontend derrière HTTPS.
- Démonstration GPS : lancer `python scripts/gps_sim.py` dans un second terminal, puis ouvrir la page **GPS** — les camions avancent en direct.

## 10. Version en un seul fichier : `tms-single.py`

Tout l'applicatif (API, base SQLite, sécurité, HTML/CSS/JS) tient dans **un seul
fichier Python**. Aucun paquet à installer, aucun dossier à côté : Python 3.10+
suffit.

```bash
python tms-single.py                       # ouvre http://127.0.0.1:8000
python tms-single.py --port 9000 --no-browser
python tms-single.py --db "D:/mes données/tms.db"
```

| Option | Défaut | Rôle |
|---|---|---|
| `--port` | `8000` | port d'écoute (variable `PORT`) |
| `--host` | `127.0.0.1` | interface réseau (`0.0.0.0` pour le réseau local) |
| `--db` | `tms.db` à côté du fichier | base SQLite (variable `TMS_DB`) |
| `--no-browser` | ouvre le navigateur | ne pas ouvrir de navigateur |
| `--no-auth` | connexion obligatoire | **mode démo** : connexion désactivée, on entre directement (pratique pour une démo ou un aperçu en ligne) |

- Compte : `youssef@atlas.ma` / `atlas2026` (changez-le avec `ADMIN_PASSWORD`).
- Au premier lancement la base est créée et remplie avec une semaine de démonstration.
- Le secret de signature est écrit dans `.tms_secret` à côté du fichier.
- Différence avec la version complète : pas de WebSocket (`/ws/gps` → 404), le
  frontend bascule tout seul en **rafraîchissement toutes les 4 s** ; pas de page
  Swagger (`/docs`) ; pas de `db_tool.py` — pour sauvegarder, copiez simplement le
  fichier `.db`.

### Le reconstruire après une modification

Le fichier est **généré** : on modifie `backend/main.py` ou `frontend/`, puis

```bash
.venv/bin/python scripts/build_single.py        # Windows : .venv\Scripts\python scripts\build_single.py
pytest backend/tests/test_single_file.py -q     # vérifie que le fichier fonctionne
```

`build_single.py` encode le frontend **et les photos** (base64) puis les injecte dans
`scripts/single_template.py`, et écrit `tms-single.py` (≈ 384 Ko). Rien d'autre à installer.
