# TMS — le fichier à mettre dans VS Code (version 2.1.14)

> **Un seul fichier suffit : `tms-single.py`.**
> Il contient l'API, la base SQLite, tout l'écran (HTML/CSS/JS) et les photos.
> Aucune installation : ni `pip`, ni `npm`, ni compilation.

---

## 1. Le fichier à télécharger

| Fichier | À quoi il sert | Lien |
|---|---|---|
| **`tms-single.py`** | ⭐ **c'est LE fichier à mettre dans VS Code** (≈ 465 Ko) | https://drive.google.com/file/d/1Ysq8xSkgRubSgUL0yngaRcZgC5i6tcKb/view |
| `tms-app.zip` | uniquement si tu veux modifier le code source (frontend / backend séparés) | https://drive.google.com/file/d/1Fh0qFkgNuRcrGi_2BWHzEHaCQIRbuZ-F/view |

Téléchargement direct du fichier unique :
`https://drive.google.com/uc?id=1Ysq8xSkgRubSgUL0yngaRcZgC5i6tcKb&export=download`

---

## 2. Où le mettre sur le PC (Windows)

1. Crée un dossier **hors de Google Drive / OneDrive** (sinon la base `.db` peut se verrouiller) :
   `D:\TMS`
2. Mets-y le fichier téléchargé et **renomme-le si besoin en `tms-single.py`** (l'extension doit être `.py`).
3. Dans **VS Code** : `Fichier → Ouvrir le dossier…` → choisis `D:\TMS`.
4. Le fichier apparaît à gauche ; clique dessus pour l'ouvrir.

> La base est créée automatiquement à côté du script : `D:\TMS\tms.db`
> (elle garde tes données d'une fois sur l'autre).

---

## 3. Lancer l'application

Dans VS Code : `Terminal → Nouveau terminal` (Ctrl + ù), puis :

```bat
python tms-single.py
```

Si Windows ne connaît pas `python`, essaie :

```bat
py tms-single.py
```

Le terminal affiche :

```
  TMS - application démarrée
  Adresse : http://127.0.0.1:8000/
  Base    : D:\TMS\tms.db
  Compte  : youssef@atlas.ma / atlas2026
```

Le navigateur s'ouvre tout seul sur <http://127.0.0.1:8000>.
Comptes de démonstration :

| Email | Mot de passe | Rôle |
|---|---|---|
| `youssef@atlas.ma` | `atlas2026` | administrateur |
| `test@tms.ma` | `1234` | utilisateur |
| `admin@tms.ma` | `tms2026` | administrateur |

Pour arrêter : `Ctrl + C` dans le terminal.

---

## 4. Options utiles

```bat
python tms-single.py --port 9000                  :: autre port (si 8000 est pris)
python tms-single.py --no-browser                 :: ne pas ouvrir le navigateur
python tms-single.py --db "D:\TMS\donnees.db"     :: choisir un autre fichier de base
python tms-single.py --host 0.0.0.0               :: accessible depuis les autres PC du réseau
python tms-single.py --no-auth                    :: démo sans page de connexion
```

Depuis un autre PC du réseau : `http://<ip-du-pc>:8000`.

---

## 5. Ce qu'il y a dedans (rappel)

- **Tableau de bord**, **Planning**, **Commandes**, **Chauffeurs**, **Flotte**, **Itinéraire** (129 villes, autoroute/nationale, péage), **Maintenance** (kilométrage, carburant, pièces + **coûts**), **Alertes** (grands chiffres + anneaux), **Facturation**, **Rapports**, **Paramètres**.
- Tout est **hors ligne** : les graphiques sont en SVG, aucune librairie à télécharger.

---

## 6. Si tu veux modifier le code

Prends **`tms-app.zip`**, dézippe-le dans `D:\TMS`, puis :

- le code source est dans `frontend/` et `backend/` ;
- après une modification, **reconstruis le fichier unique** :

```bat
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python scripts\build_single.py
```

→ il régénère `tms-single.py` (c'est la seule « compilation » nécessaire).
Documentation complète : `DOC-MODIFICATIONS.md`.
