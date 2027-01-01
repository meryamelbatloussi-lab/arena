# TMS — Documentation des modifications (version 2.1.26)

> Ce qui a été ajouté / modifié, comment l'utiliser, et comment **reconstruire le fichier unique**.
> Le fichier à livrer reste `tms-single.py` : tout l'applicatif (API + base + interface) y est.

---

## 0. Résumé

| # | Demande | Ce qui a été fait |
|---|---|---|
| 1 | Pouvoir **supprimer un chauffeur** et **modifier ses données** ; à l'affectation d'un camion, voir **qui conduit** et son **rapport** (accidents, problèmes passés) | Boutons **✏️ Modifier** / **🗑 Supprimer** sur la fiche chauffeur ; sélecteur de **chauffeur** dans le panneau du planning + bouton **👤** qui ouvre le **rapport du chauffeur** (trajets, heures, accidents, problèmes) |
| 2 | **Tous les types de flotte**, avec **photos réelles** et **tonnage** | Page **Flotte → Types de véhicules** : 8 types avec photo et tonnage (3,5 t → 35 t) ; le type choisi alimente la fiche du véhicule |
| 3 | **Toutes les villes** de la carte dans les commandes + un **délai** par commande pour savoir quand l'affecter au planning | **129 villes** (Maroc complet + hubs étrangers) en saisie assistée (suggestions, ville libre possible) ; champ **« À livrer avant le »** sur chaque commande, contrôlé à l'affectation + alertes |
| 4 | **Ne rien changer d'autre** ; livrer la **doc** + la méthode de compilation | Aucune autre fonction modifiée ; ce document + section 6 « Comment reconstruire » |

---

## 0 bis. Version 2.1.1 — connexion fiabilisée (aucune donnée touchée)

Trois correctifs, utiles surtout quand l'application est ouverte **à travers un lien d'aperçu en ligne** (proxy) :

| Correctif | Détail |
|---|---|
| **Jeton accepté sur 4 canaux** | `Authorization: Bearer …`, `X-Tms-Token`, **cookie** `tms_token`, `?token=…`. Certains proxys d'aperçu suppriment l'en-tête `Authorization` : l'application reste connectée. |
| **Mode démo `--no-auth`** | `python tms-single.py --no-auth` → aucune page de connexion, on entre directement en administrateur (démo client, kiosque, aperçu). **Par défaut la connexion reste obligatoire.** |
| **Plus de vieux fichiers en cache** | `Cache-Control: no-store` sur les pages/scripts + `?v=2.1.1` sur les balises `<script>` : le navigateur ne peut plus rejouer un ancien `app.js`. |

Le mot de passe est comparé sans tenir compte des espaces autour, et l'écran de connexion rappelle le compte par défaut.

---

## 0 ter. Version 2.1.2 — cartes véhicules claires + modification / suppression

| Ce qui change | Détail |
|---|---|
| **Photos** | Plus de photos prises sur internet : chaque véhicule affiche la **photo studio de son type** (`img/type-*.jpg`), la même que dans « Types de véhicules ». |
| **Mêmes informations que les types** | Photo · type · **tonnage** · **volume (m³)** · description · immatriculation · kilométrage. |
| **✏️ Modifier** | Sur chaque carte (et dans le tableau) : immatriculation, type, **tonnage**, kilométrage, prochain entretien, assurance, chauffeur, **photo** (fichier ou photo studio). |
| **🗑 Supprimer** | Avec confirmation ; les trajets et incidents du camion partent avec lui, ses chauffeurs sont détachés (ils ne sont pas supprimés). |
| **Base** | Nouvelle colonne `trucks.tonnage` (migration automatique) ; `trucks.photo` déjà présente. |
| **API** | `PUT /api/trucks/{id}`, `DELETE /api/trucks/{id}` ; `POST /api/trucks` accepte `tonnage` et `photo`. |

Exemple :

```bash
curl -X PUT http://127.0.0.1:8000/api/trucks/1 -H "Content-Type: application/json" \
     -d '{"tonnage": 26, "photo": "img/type-semi.jpg"}'
curl -X DELETE http://127.0.0.1:8000/api/trucks/5
```

---

## 0 quater. Version 2.1.3 — les types de véhicules sont devenus la flotte

| Ce qui change | Détail |
|---|---|
| **Bloc « Types de véhicules » supprimé** | La galerie séparée n'existe plus : elle encombrait la page. |
| **Tous les types sont dans la flotte** | La flotte contient **8 camions, un par type** : Fourgon 3,5 t · Porteur 12 t · Semi-remorque 24 t · Frigorifique 24 t · Plateau 20 t · Citerne 30 t · Benne 26 t · Porte-engin 35 t. |
| **Toutes les informations reprises** | Sur chaque carte : **photo studio**, type, **tonnage**, **volume (m³)**, **description**, immatriculation, kilométrage — plus les boutons ✏️ Modifier / 🗑 Supprimer. |
| **Ajouter un véhicule** | `+ Nouveau véhicule` : le type se choisit dans la liste des 8 (le tonnage se remplit tout seul). |
| **Base** | Nouvelle base = 8 camions ; une base existante garde ses camions (les 4 types manquants sont ajoutés à la main ou via `+ Nouveau véhicule`). |

---

## 0 quinquies. Version 2.1.4 — page Itinéraire : carte fiable + départ depuis ma position

| Ce qui change | Détail |
|---|---|
| **Fond de carte qui répond** | OpenStreetMap renvoyait « Access blocked » (politique d'usage) : on charge d'abord **CARTO**, puis OSM en repli. La carte GPS utilise le même fond. |
| **Tracé toujours visible** | Si aucun fond de tuiles n'arrive (hors ligne, serveur bloqué), l'application dessine elle-même un **tracé simplifié** (SVG) : départ, arrivée, kilomètres, durée — plus jamais de carte vide. |
| **Tout le trajet à l'écran** | La carte se recadre automatiquement sur l'ensemble du trajet (`fitBounds`) : départ et arrivée visibles ensemble. |
| **Départ depuis ma position** | Nouveau bouton **« 📍 Partir de ma position »** : le navigateur demande la géolocalisation, le départ devient la position réelle (avec lien pour revenir à la liste des villes), puis « Trouver la route » calcule depuis ce point. |

Remarque : la géolocalisation demande une autorisation du navigateur et n'est disponible qu'en **https** ou sur `127.0.0.1` (pas sur une IP locale en http).

---

## 0 sexies. Version 2.1.5 — Itinéraire : les 129 villes, comme dans « Commandes »

| Ce qui change | Détail |
|---|---|
| **Même saisie que les commandes** | Départ et Arrivée ne sont plus des listes déroulantes : ce sont des **champs de saisie avec suggestions** (les **129 villes** de l'application), exactement comme le formulaire de commande. |
| **Tolérant à la frappe** | `agadir`, `AGADIR`, `  Agadir ` ou `Béni Mellal` / `Beni Mellal` sont reconnus (majuscules, espaces et accents ignorés). |
| **Aide sous le formulaire** | Dès que les deux villes sont reconnues : « Distance estimée : X km — trajet A → B », sinon un message invite à choisir dans la liste. |
| **Doublon corrigé** | La liste ne contient plus deux fois Beni Mellal : **129 villes** exactement, la même liste que la page Commandes. |

---

## 0 septies. Version 2.1.6 — Itinéraire : temps et kilomètres selon le type de flotte

| Ce qui change | Détail |
|---|---|
| **Nouveau champ « Type de flotte »** | Dans la page Itinéraire, on choisit le camion (les 8 types) : `Citerne · 30 t — 56 km/h`. |
| **Durée calculée pour ce camion** | La distance vient du service de routes, la **durée = distance ÷ vitesse moyenne en charge** du type choisi (et non plus la durée d'une voiture). |
| **Tableau comparatif** | Sous le résultat, les **8 types** sont listés avec tonnage, vitesse moyenne et durée estimée pour ce trajet ; le type choisi est surligné. |
| **Commande créée** | Le chargement de la commande reprend le type (`Citerne · 30 t`) et sa durée devient la durée du trajet. |

Vitesses moyennes retenues (camion chargé, routes marocaines) :

| Type | Tonnage | Vitesse moyenne |
|---|---|---|
| Fourgon | 3,5 t | 80 km/h |
| Porteur | 12 t | 70 km/h |
| Semi-remorque | 24 t | 62 km/h |
| Frigorifique | 24 t | 62 km/h |
| Plateau | 20 t | 60 km/h |
| Citerne | 30 t | 56 km/h |
| Benne | 26 t | 52 km/h |
| Porte-engin | 35 t | 48 km/h |

Ces vitesses sont dans `frontend/js/app.js` (`TYPES_FLOTTE`, champ `vit`) et se modifient en une ligne.

---

## 0 octies. Version 2.1.7 — Itinéraire : autoroute / nationale et péage

| Ce qui change | Détail |
|---|---|
| **Type de route** | Le résultat indique la nature du trajet : **autoroute** (avec sa référence, ex. `A3`) sur X km (Y %), et/ou **route nationale** sur Z km — ou « routes nationales / secondaires, pas de péage ». |
| **Péage** | Si le trajet emprunte l'autoroute : **péage estimé** en dirhams, selon la **classe du véhicule** (nombre d'essieux) et le kilomètre d'autoroute. |
| **Tableau comparatif** | Le tableau des 8 types gagne deux colonnes : **classe de péage** et **péage** pour ce trajet. |

**D'où viennent les données**

- **Type de route** : OpenStreetMap via le service de routage OSRM (chaque étape du trajet porte sa référence : `A3`, `N1`, `R301`…). Donnée réelle, actualisée par la communauté OSM.
- **Péage** : barème **ADM au kilomètre** (indicatif), appliqué aux kilomètres réellement parcourus sur autoroute.

| Classe ADM | Véhicule | MAD / km |
|---|---|---|
| 1 | voiture (2 essieux, h ≤ 2 m) | 0,50 |
| 2 | 2 essieux (fourgon, porteur) | 0,79 |
| 3 | 3 essieux | 1,06 |
| 4 | 4 essieux et + (semi, citerne, benne…) | 1,33 |
| 5 | moto | 0,28 |

> Le **prix exact** est celui affiché à la gare de péage : ADM facture par section (entrée → sortie), pas au kilomètre. L'application affiche donc « ≈ » et le rappelle sous le résultat. Les taux se modifient dans `frontend/js/ui-vehicles.js` (`PEAGE_ADM`).

Exemple vérifié avec une réponse OSRM réelle (Agadir → Casablanca, 240 km) :
`Type de route : autoroute A3 sur 150 km (63 %) · route nationale sur 90 km` — `Péage estimé : ≈ 200 MAD (classe 4, 150 km × 1,33 MAD/km)`.

---

## 0 nonies. Version 2.1.8 — recherche dans la flotte et chez les chauffeurs

| Où | Ce qui a été ajouté |
|---|---|
| **Flotte** | Un champ **« Rechercher une plaque, un type, un chauffeur… »** au-dessus des cartes : la liste se filtre pendant la frappe (cartes **et** tableau). |
| **Chauffeurs** | Un champ **« Rechercher un chauffeur, un téléphone, un camion… »** au-dessus de la liste : nom, téléphone, permis, plaque ou type du camion. |
| **Détails pratiques** | Insensible à la casse et aux accents (`benali`, `BENALI`, `Bénali`), bouton ✕ pour effacer, message « Aucun … ne correspond » quand rien ne sort, et raccourci **Ctrl + K** pour sauter dans la recherche de la page affichée. |

Rien d'autre n'a été changé : les données, le planning, les commandes et les factures sont identiques.

---

## 0 decies. Version 2.1.9 — page « Maintenance » (kilométrage, carburant, pièces)

Une **nouvelle page dédiée**, dans le menu (entre *Itinéraire* et *Facturation*) : **🛠 Maintenance**. C'est le tableau de bord du **responsable maintenance** pour les 8 camions.

| Zone | Ce qu'on y trouve |
|---|---|
| **5 indicateurs (en haut)** | **Kilométrage flotte** (total + nombre de camions) · **Carburant consommé** (litres + MAD) · **Consommation moyenne** pondérée en **L/100 km** · **Pièces de rechange** (nombre + MAD) · **Entretien à prévoir sous 30 jours**. |
| **Tableau par camion** | Une ligne par camion : **Camion** (plaque + type) · **Kilométrage** · **Carburant** (litres + nombre de pleins + dernier plein) · **Consommation** (L/100 km calculée sur les kilomètres suivis) · **Coût carburant** (+ **MAD/km**) · **Pièces** (nombre + coût + dernière pièce) · **Entretien** (`en retard` / `bientôt` selon la date du prochain entretien) · **Actions**. |
| **+ Plein** | Bouton par camion : saisie **date, litres, prix payé, kilométrage**. Le kilométrage du camion **se met à jour tout seul** si le plein est plus récent. Le formulaire propose d'emblée le compteur actuel + 600 km. |
| **+ Pièce** | Bouton par camion : **désignation** (ex. *Plaquettes de frein avant*), **quantité**, **coût**, **kilométrage**, date. |
| **Historique** | Deux listes sous le tableau : **derniers pleins** et **dernières pièces**, avec **🗑 Supprimer** sur chaque ligne (confirmation demandée). |

**Calculs affichés** (transparents) :

- **Consommation (L/100 km)** = litres des pleins ÷ kilomètres parcourus entre le premier et le dernier plein × 100.
- **MAD/km** = (coût carburant + coût des pièces) ÷ kilomètres parcourus.
- Les **pleins de démonstration** sont créés automatiquement à la première ouverture (2 pleins + une vidange par camion), pour que la page ne soit jamais vide ; ils se suppriment comme les autres.

**Rien d'autre n'a bougé** : tableau de bord, planning, commandes, itinéraire, facturation, rapports et paramètres sont identiques. La suppression d'un camion emporte désormais aussi **ses pleins et ses pièces**.

---

## 0 undecies. Version 2.1.10 — tableau de bord « Maintenance » (style cartes + graphiques)

La page **Maintenance** commence maintenant par un **vrai tableau de bord** (le même style que les tableaux de bord de gestion) : chaque information est une **carte blanche** avec un titre discret en capitales, un **grand chiffre bleu** et une précision en petit.

| Carte | Ce qu'elle affiche |
|---|---|
| **Kilométrage flotte** | total des kilomètres + nombre de camions suivis |
| **Carburant consommé** | litres achetés + montant en MAD |
| **Consommation moyenne** | **L/100 km** pondérés (litres ÷ kilomètres suivis) |
| **Pièces de rechange** | nombre de pièces + coût |
| **Coût au kilomètre** | **(carburant + pièces) ÷ km** en MAD/km |
| **Entretien à prévoir** | camions à passer sous 30 jours (+ ceux **en retard**) |
| **Entretiens à jour** | **jauge semi-circulaire** en % (camions dont le prochain entretien n'est pas dépassé) |
| **Répartition par consommation** | **barre empilée** en 3 tranches — *Économe < 30*, *Normal 30–40*, *Élevée > 40* L/100 — avec le % et le nombre de camions |
| **Carburant par semaine** | **courbe** des litres des 8 dernières semaines |
| **Coût carburant par semaine** | **aire** des MAD des 8 dernières semaines |

- Les graphiques sont dessinés **en SVG** : ils s'affichent **même sans internet** (aucune librairie à charger).
- Le tableau par camion, les formulaires **+ Plein / + Pièce** et les historiques sont **inchangés** sous le tableau de bord.
- Mise en page **4 colonnes** sur ordinateur, **2** sur tablette, **1** sur téléphone.

Rien d'autre n'a été modifié dans l'application.

---

## 0 duodecies. Version 2.1.11 — la liste « Chauffeur » d'un véhicule montre **tous** les chauffeurs

Dans **Flotte → Modifier** (et dans **+ Nouveau véhicule**), la liste déroulante **Chauffeur** n'affichait que les chauffeurs **libres** : comme tous vos chauffeurs ont déjà un camion, il ne restait que « Aucun ».

Maintenant :

| Ce qui change | Détail |
|---|---|
| **Tous les chauffeurs** | La liste contient **tous** les chauffeurs, avec en plus « Aucun » pour laisser le camion sans chauffeur. |
| **Ordre utile** | 1) le chauffeur **de ce camion** (*« Hassan Benali · ce camion »*), 2) les chauffeurs **libres**, 3) les autres, classés par nom. |
| **Camion indiqué** | Pour un chauffeur déjà pris ailleurs : *« Karim Idrissi · 12345-A-1 »* — vous savez où il est avant de le choisir. |
| **Changement de camion** | Si vous affectez un chauffeur déjà sur un autre camion, il est **transféré** sur celui-ci ; l'ancien camion passe en « Aucun » (aucun chauffeur n'est supprimé). |

Rien d'autre n'a été modifié.

---

## 0 terdecies. Version 2.1.12 — tableau de bord des **alertes** (grands chiffres + anneau + camembert)

La page **Alertes** commence maintenant par un **tableau de bord** lisible d'un coup d'œil :

| Zone | Ce qu'elle montre |
|---|---|
| **Alertes critiques** | grand chiffre **rouge** : alertes **urgentes** (entretien dépassé, assurance expirée, permis expiré, facture en retard, commande en retard, panne ou accident) |
| **Alertes moyennes** | grand chiffre **bleu** : ce qui est **à suivre** (entretien/assurance/permis qui approchent, commandes à livrer sous 1 jour, retards de livraison) |
| **Total alertes** | grand chiffre **foncé** : toutes les alertes ouvertes |
| **Top alertes** | **anneau** avec la répartition par catégorie — *Incidents · Retards · Entretien · Assurance · Permis · Factures · Commandes* — légende avec le nombre et le **%** |
| **Top camions** | **camembert** des camions qui concentrent le plus d'alertes (les alertes sans camion — factures, permis — sont regroupées dans « Sans camion ») |

- Les graphiques sont en **SVG** : rien à télécharger, ils s'affichent **même sans internet**.
- Le tableau de bord se **met à jour tout seul** dès qu'une alerte est ajoutée, marquée « Résolu », ou quand vos données changent.
- La liste détaillée des alertes et le formulaire « Signaler un problème » restent **juste en dessous**, inchangés.

Rien d'autre n'a été modifié.

---

## 0 quaterdecies. Version 2.1.13 — « Top camions » : seulement les camions

**Ce que montre « Top camions »** : chaque part du camembert est **un camion**, et sa taille = le **nombre d'alertes qui le concernent** (entretien, assurance, panne, accident, retard de livraison). La légende donne le nombre et le **%** du total. Autrement dit : *quels camions me donnent le plus de soucis en ce moment*.

**Ce qui a changé :** avant, la part grise « Sans camion » (factures impayées, permis, commandes) prenait **45 %** du camembert et écrasait les camions. Maintenant :

| Détail | Résultat |
|---|---|
| **Camembert** | uniquement les **camions** (avec leur plaque) |
| **Alertes sans camion** | regroupées dans une **petite ligne grise** sous le graphique : « + 5 alerte(s) sans camion (factures, permis, commandes) — voir « Top alertes » » |
| **Doublon évité** | ces alertes restent visibles **en détail** dans l'anneau « Top alertes » et dans la liste en dessous |

Rien d'autre n'a été modifié.

---

## 0 quindecies. Version 2.1.14 — les **coûts** dans le tableau de bord Maintenance

Le tableau de bord de la page **Maintenance** a maintenant une **ligne entière consacrée aux coûts**, juste sous les indicateurs :

| Carte | Ce qu'elle affiche |
|---|---|
| **Coût carburant** | total **MAD** payé pour les pleins (+ litres achetés) |
| **Coût pièces & entretien** | total **MAD** des pièces / réparations (+ nombre) |
| **Coût total flotte** | **carburant + pièces**, tous camions |
| **Coût au kilomètre** | tous les coûts ÷ kilomètres suivis (**MAD/km**) |

Et un **panneau « Coût par camion »** :

- une **barre par camion**, classée du plus cher au moins cher ;
- chaque barre est **empilée en deux couleurs** : **bleu = carburant**, **orange = pièces / entretien** ;
- à droite : le **coût total du camion** en MAD et son **coût au km** ;
- en sous-titre : la **moyenne par camion**.

Tous les coûts viennent des **pleins** (+ Plein) et des **pièces** (+ Pièce) que vous enregistrez : la mise à jour est immédiate. Rien d'autre n'a été modifié.

---

## 0 duodetriginta. Version 2.1.26 — Données de démonstration sur 12 mois

| # | Ce qui a été fait | Détail |
|---|---|---|
| 1 | **Générateur de données** `scripts/seed_year.py` + `scripts/seed_config.json` | 12 mois glissants (aujourd'hui − 12 mois → aujourd'hui) + **14 jours de trajets planifiés**. Tout est calculé à partir de la date d'exécution (UTC), graine fixe → jeu reproductible. |
| 2 | **Insertion en base** (pas de données codées en dur dans l'interface) | `python scripts/seed_year.py seed --reset` : une seule transaction, lots de 500 lignes, clés étrangères respectées, colonnes `is_demo = 1`. Refus si `ENV=production` (sauf `--allow-production`). |
| 3 | **Colonnes ajoutées** (migration automatique au démarrage) | `trucks.vt`, `trips.km`, `trips.late_min`, `invoices.paid_date`, `invoices.order_id`, `parts.supplier`, `parts.kind`, `*.is_demo` |
| 4 | **Nouvelle route** `GET /api/stats/monthly` | CA, nombre de factures, trajets et ponctualité des **6 derniers mois** (personnel uniquement). |
| 5 | **Tableau de bord** | Le graphique « Chiffre d'affaires / mois » et la ponctualité lisent désormais ces **vraies valeurs** (plus de séries figées). |
| 6 | **Frigo 8 t** | Catalogue des types : `8 t · 40 m³ · caisse isotherme` (au lieu de 24 t / 80 m³), cohérent avec `24680-A-9`. |
| 7 | **Rapport de vérification** | `RAPPORT-DONNEES-DEMO.md` : lignes par table, CA/mois, carburant & pièces/mois, coût/km et L/100 par camion, ponctualité/mois, alertes, contrôles de cohérence. |

```bash
# jeu de démonstration (12 mois) — base locale uniquement
python scripts/seed_year.py seed --reset
# contrôle
python scripts/seed_year.py report --report-file RAPPORT-DONNEES-DEMO.md
```

**Calibrage obtenu** : 8 camions · 8 chauffeurs · 13 clients · ≈ 2 460 trajets · ≈ 2 020 factures ·
393 pleins · 74 pièces · 22 incidents (2 ouverts) · 2 positions GPS · **6 alertes = 2 critiques + 4 moyennes**.
Ponctualité 88 → 92 %, aucune facture impayée en retard sauf une (alerte), numéros de facture sans trou,
aucun chevauchement de trajets, odomètre croissant.

---

## 0 servicies. Version 2.1.25 — Maintenance : bandeau à la couleur du menu

- Le bandeau « Maintenance & coûts » n'est plus bleu marine foncé : il reprend le **bleu du bouton
  « Maintenance » du menu** (`#007DB8`), avec un dégradé léger `#0071A6 → #007DB8 → #0B8FCB`
  et une ombre assortie.
- **Seule cette couleur a changé** : disposition, cartes, recherche, formulaires et fiches camion
  sont identiques à la 2.1.24.

---

## 0 quinvicies. Version 2.1.24 — **vos données ne sont plus jamais touchées**

Règle appliquée partout : l'application **ne crée, n'ajoute ni n'efface aucune donnée**
d'elle-même. Elle ouvre la base qu'on lui donne et c'est tout.

**Ce qui a changé**
- **Plus de camions de démonstration injectés automatiquement.** Avant, une base vide (ou un
  dossier neuf) recevait 8 camions + 16 pleins + 10 pièces « de démonstration ». C'était la cause
  d'une flotte qui passe de 6 à 8 : ce n'étaient pas vos camions, mais une base de démo.
  Désormais : base vide = application vide (0 camion), et rien d'autre.
- Les données de démonstration n'existent que si on les demande : `--demo` en ligne de commande,
  ou `run-demo.bat` (qui utilise une base **séparée** `data/tms-demo.db`).
- **Choix explicite de la base** au démarrage :
  `run.bat "C:\cheminers	ms.db"` (ou glisser le fichier sur `run.bat`) → `TMS_DB`.
  Sans argument : `tms.db` à côté, sinon `data/tms.db`, sinon nouvelle base vide.
- **Sauvegarde automatique** de la base au démarrage dans `backups/` (20 dernières conservées).
- Le nom et le chemin de la base sont **affichés** dans la fenêtre au lancement.
- L'archive `TMS-CODE` ne contient **plus aucune base** : votre `tms.db` reste le seul fichier
  de données, où qu'il soit.

**Rien d'autre n'a bougé** : même interface, mêmes écrans, même page Maintenance.

---

## 0 quatervicies. Version 2.1.23 — Maintenance **épurée** : un seul tableau de bord, sans texte

Objectif : **que des chiffres**, pas de phrases.

**Supprimé**
- le sous-titre du bandeau ;
- les petites lignes sous chaque chiffre (« carburant + pièces », « km suivis », « flotte », « compteurs cumulés ») ;
- le bloc « Définitions » (5 encadrés de texte) ;
- la ligne « 8 camion(s) · 12 042 L · 20 pièce(s) » sous la répartition ;
- la mention « max … sur le mois le plus chargé » sous la courbe ;
- le détail texte des fiches camion (pleins, prix/L, km de référence, coût carburant/pièces).

**Gardé / resserré**
- 10 cartes du tableau de bord, libellés courts : Coût total · Coût/km · Conso. · Kilométrage ·
  Camions · Carburant (anneau) · Répartition (barres) · Coût / mois (courbe) · Entretien · Pleins / pièces ;
- fiches camion **sur une seule ligne** : `plaque · type … Km · L/100 · Coût · MAD/km` + `+ Plein` / `+ Pièce`
  et une pastille ⚠ (retard) ou ⏱ (≤ 30 jours) ;
- bandeau de total : 3 chiffres seulement (km · L/100 · coût) ;
- historiques repliés : « Pleins » et « Pièces ».

---

## 0 tervicies. Version 2.1.22 — Maintenance : **vrai tableau de bord** en cartes

Le haut de la page Maintenance est maintenant une **grille de cartes** (fond blanc, bord fin,
libellé en majuscules, grand chiffre bleu + unité), comme le modèle demandé :

| Carte | Contenu |
|---|---|
| **Coût total** | carburant + pièces, en MAD |
| **Coût au km** | MAD/km, avec le nombre de km suivis |
| **Consommation** | L/100, avec litres et nombre de pleins |
| **Kilométrage** | somme des compteurs, en km |
| **Camions** | nombre de camions de la sélection |
| **Part du carburant** | **anneau (donut)** : % du coût total, montant en dessous |
| **Répartition des coûts** | **barres horizontales** carburant / pièces avec % à droite |
| **Coût par mois** | **courbe** des 6 derniers mois (aire + points + mois en abscisse) |
| **Entretien** | 3 barres : en retard / ≤ 30 jours / à jour |
| **Pleins & pièces** | nb de pleins, nb de pièces, total litres |

- Le bandeau bleu ne garde que le titre, les deux boutons de saisie et la **recherche**.
- Les **définitions** passent dans un bloc repliable « Définitions — comment lire ces chiffres ».
- Tout se **recalcule selon la recherche** (cartes, anneau, barres, courbe).
- Aucune librairie : barres, anneau et courbe sont en CSS + SVG (fonctionne hors ligne).

---

## 0 duovicies. Version 2.1.21 — bandeau **tableau de bord** + **recherche de camion** (Maintenance)

**1. Le bandeau est devenu un vrai tableau de bord** (au lieu de 3 chiffres) :

- **5 chiffres** : Coût total · Coût au km · Consommation · Kilométrage · nombre de camions ;
- **3 pastilles** : `Carburant 161 363 MAD` · `Pièces 20 900 MAD · 20` ·
  `Entretien : 2 en retard` (ou « bientôt » / « à jour ») ;
- les deux boutons de saisie restent à droite du titre.

**2. Recherche instantanée** (champ blanc en bas du bandeau) :

- filtre sur la **plaque**, le **type de camion** ou le **nom du chauffeur** (accents et majuscules ignorés) ;
- **tous les chiffres suivent la sélection** : le bandeau, la répartition carburant/pièces,
  les fiches camion et le bandeau de total (qui devient « TOTAL SÉLECTION ») ;
- message clair si rien ne correspond : « Aucun camion ne correspond à … » ;
- bouton **×** pour effacer et revenir à la flotte entière.

---

## 0 unviciesies. Version 2.1.20 — formulaire **pièce de rechange** à la même enseigne que le plein

Les deux saisies sont maintenant **deux cartes jumelles, côte à côte** :

| Formulaire | Champs | Bouton |
|---|---|---|
| **Nouveau plein** | Camion · Date · Litres · Prix total (MAD) · Kilométrage | « Enregistrer le plein » |
| **Nouvelle pièce / réparation** | Camion · Date · Désignation · Quantité · Coût total (MAD) · Kilométrage | « Enregistrer la pièce » |

- Même mise en page, même grille, même bouton principal pleine largeur : on ne peut pas les confondre.
- **Les deux formulaires peuvent rester ouverts en même temps** (avant, ouvrir l'un fermait l'autre) —
  pratique pour saisir un plein et une pièce à la suite.
- Le bouton du bandeau s'appelle désormais « **+ Pièce de rechange** ».
- Sur écran étroit (< 960 px), les deux cartes passent l'une sous l'autre.

Chaque fiche camion garde ses raccourcis « + Plein » / « + Pièce » qui ouvrent le bon formulaire
avec le camion déjà sélectionné.

---

## 0 vicies. Version 2.1.19 — nouvelle identité visuelle de la page Maintenance

La page abandonne le style « grille de cartes + tableau dense » (type Power BI) pour une fiche
d'atelier plus lisible :

1. **Bandeau dégradé bleu nuit** (haut de page) : le titre et **les 3 chiffres qui comptent**
   — coût total (MAD), coût au kilomètre (MAD/km), consommation (L/100) — plus les boutons
   « + Plein de carburant » et « + Pièce / réparation ».
2. **Répartition des coûts** : une seule barre horizontale 100 % (carburant bleu / pièces orange)
   avec les montants, les pourcentages et les litres ; sous la barre, les **5 définitions**
   (kilométrage, carburant, consommation, pièces, coût) en une phrase chacune.
3. **Une fiche par camion** (et non plus un tableau de 10 colonnes) : plaque + type + pastille
   d'entretien (à jour / bientôt / en retard), puis kilométrage, carburant (litres, nombre de pleins,
   prix moyen au litre), consommation (L/100 et km de référence), une mini-barre carburant/pièces,
   le **coût total** et le **coût au km**, enfin les boutons « + Plein » / « + Pièce ».
4. **Bandeau « TOTAL FLOTTE »** : kilométrage, litres et pleins, consommation, coût carburant,
   pièces et coût total — la synthèse en une ligne.
5. **Historiques repliables** : « Derniers pleins de carburant » (ouvert) et
   « Dernières pièces de rechange » (replié), chaque ligne supprimable.

Fini la jauge circulaire, les barres par camion de la version précédente et le tableau à rallonge :
tout est sur des fiches, avec les mêmes chiffres et les mêmes saisies.

---

## 0 undevicies. Version 2.1.18 — page **Maintenance** clarifiée (km, carburant, consommation, pièces, coût)

La page était surchargée (jauge, répartition, deux courbes hebdomadaires, chiffres sans explication).
Elle est réorganisée en 5 blocs, dans l'ordre de lecture :

**1. Six cartes de synthèse** (un seul chiffre par carte, avec son unité et sa légende)

| Carte | Contenu | Sous-titre |
|---|---|---|
| Kilométrage flotte | total des compteurs (km) | nombre de camions |
| Carburant | litres achetés | nombre de pleins + montant payé |
| Consommation moyenne | L/100 km | km réellement parcourus |
| Pièces de rechange | coût total (MAD) | nombre de pièces / réparations |
| Coût total | carburant + pièces (MAD) | détail des deux postes |
| Coût au kilomètre | MAD/km | coût total ÷ km parcourus |

**2. Encadré « Comment lire ces chiffres »** — 5 définitions en une phrase : kilométrage, carburant,
consommation (litres ÷ km × 100), pièces de rechange, coût (et coût au km).

**3. Tableau « Par camion »** — 10 colonnes explicites :
Camion · Kilométrage · Carburant (L + nb de pleins) · Consommation (L/100 + km de référence) ·
Coût carburant (MAD + prix moyen au litre) · Pièces de rechange (nb + coût) · **Coût total** ·
Coût / km · Entretien · Actions (+ Plein, + Pièce).
Une **ligne bleue « TOTAL FLOTTE »** ferme le tableau (somme de tous les camions).

**4. Coût par camion** en barres empilées (carburant bleu + pièces orange), triées du plus cher au moins cher.

**5. Derniers pleins** et **dernières pièces de rechange** — tableaux séparés, chaque ligne supprimable.

Retiré pour rester lisible : jauge « entretiens à jour », barre « répartition par consommation »,
courbe « carburant par semaine », courbe « coût carburant par semaine ». Les informations correspondantes
restent disponibles : l'entretien est dans la colonne « Entretien », la consommation dans les cartes et le tableau.
Côté API, `/api/maintenance` renvoie en plus `km_parcourus`, `price_avg` (prix moyen du litre) et `total_cost`.

---

## 0 duodevicies. Version 2.1.16 — carte **gratuite sans clé d'API** (Plan / Satellite)

Le fournisseur de tuiles CARTO demande désormais une clé d'API : la carte affichait le filigrane
« **API KEY REQUIRED** ». Le fond de carte est remplacé par des fournisseurs **libres, sans inscription** :

| Ordre | Fond « Plan » | Fond « Satellite » |
|---|---|---|
| 1 | **Esri World Street Map** (gratuit, sans clé) | **Esri World Imagery** (photo satellite) |
| 2 | OSM-France HOT | Esri World Street Map (repli) |
| 3 | OpenStreetMap | — |
| 4 | CARTO (dernier recours) | — |

- **Bascule « Plan / Satellite »** en haut à droite de la carte **Suivi GPS** (sur fond blanc, à côté du zoom).
- **Repli automatique** : si un fournisseur ne répond pas (5 tuiles en erreur), on passe au suivant —
  la carte reste utilisable ; sans aucun réseau, la page Itinéraire dessine toujours le tracé simplifié.
- La carte **Itinéraire** utilise la même liste (Esri en premier).
- Correction au passage : `map.invalidateSize()` n'est plus appelé si Leaflet n'a pas pu être chargé
  (plus d'erreur JS quand la carte est indisponible).

Crédits affichés automatiquement par Leaflet en bas de carte : © Esri, HERE, Garmin, OpenStreetMap.

---

## 0 sedecies. Version 2.1.15 — alerte sur un **camion**, sur un **chauffeur**, ou sur les **deux**

Dans **Alertes → Signaler un problème**, les deux listes proposent maintenant **« Aucun »** :

| Champ | Choix possibles |
|---|---|
| **Camion (facultatif)** | « Aucun camion » ou un camion de la flotte (plaque + type) |
| **Chauffeur (facultatif)** | « Aucun chauffeur » ou **tous** les chauffeurs (avec leur camion actuel) |

On peut donc déclarer :

- **un camion seul** (panne, pneu, document) → « Aucun chauffeur » ;
- **un chauffeur seul** (comportement, retard, permis) → « Aucun camion » ;
- **les deux** (accident, marchandise abîmée) ;
- **ni l'un ni l'autre** → refusé avec le message *« Choisissez un camion, un chauffeur, ou les deux. »*.

Détails pratiques :

- **Choisir un camion propose automatiquement son chauffeur** ; vous pouvez remettre « Aucun chauffeur ».
- Une alerte **sans camion** apparaît aussi dans le **rapport du chauffeur** (onglet Chauffeurs → 👤).
- Dans la liste et sur le tableau de bord, le texte précise qui est concerné : *« Panne : camion 24680-A-9, … »*, *« Retard : chauffeur Mohamed Amrani, … »* ou les deux.
- Les alertes liées à un chauffeur sans camion comptent dans la ligne « sans camion » du camembert **Top camions** et dans la catégorie **Incidents** de l'anneau **Top alertes**.

Côté serveur, `POST /api/incidents` accepte donc `truck_id` **ou** `driver_id` (au moins un) et renvoie le nom du chauffeur dans `GET /api/incidents`.

---

## 1. Chauffeurs : modifier, supprimer, rapport

**Où :** menu **Chauffeurs** → cliquez un chauffeur dans la liste de gauche.

- **✏️ Modifier** : ouvre le formulaire pré-rempli (nom, téléphone, permis, validité, camion). « Enregistrer les modifications » met à jour le chauffeur (et libère l'ancien camion si vous en changez).
- **🗑 Supprimer** : demande une confirmation, puis supprime le chauffeur. Ses **trajets et incidents sont conservés** (ils restent dans l'historique, sans chauffeur rattaché).
- **👤 Rapport complet** : fenêtre avec :
  - nombre de trajets et d'heures de conduite,
  - **nombre d'accidents** (en rouge si > 0) et de problèmes signalés,
  - la liste datée des incidents (type, camion, détail, résolu ou non),
  - les derniers trajets.
- La fiche affiche aussi un bloc **« Incidents & antécédents »** avec le compteur **Accidents** et **Autres problèmes**.

**À l'affectation (planning)** : chaque commande à affecter a maintenant 4 contrôles :

```
[ Camion ▾ ] [ Chauffeur ▾ ] [ 👤 ]     ← le chauffeur proposé est celui du camion choisi
[ Jour ▾ ]   [ Affecter ]
```

Le bouton **👤** ouvre le rapport du chauffeur sélectionné **avant** de valider : vous voyez tout de suite s'il a déjà eu un accident.
Le chauffeur choisi est **enregistré sur le trajet** (visible dans « Détail du trajet » et dans le rapport).

**API ajoutée :**

| Méthode | Route | Rôle |
|---|---|---|
| `PUT` | `/api/drivers/{id}` | modifier (nom, tél, permis, exp, note, camion) |
| `DELETE` | `/api/drivers/{id}` | supprimer |
| `GET` | `/api/drivers/{id}/report` | rapport (stats + incidents + trajets) |

Les incidents (`POST /api/incidents`) acceptent `driver_id` ; par défaut c'est le chauffeur du camion.

---

## 2. Types de flotte (photos + tonnage)

**Où :** menu **Flotte** → bloc **« Types de véhicules »**.

| Type | Tonnage | Volume | Usage |
|---|---|---|---|
| Fourgon | 3,5 t | 20 m³ | livraisons urbaines, colis (hayon) |
| Porteur | 12 t | 42 m³ | caisse fermée, tournées régionales |
| Semi-remorque | 24 t | 90 m³ | tautliner bâché, longue distance |
| Frigorifique | 24 t | 80 m³ | produits frais / congelés |
| Plateau | 20 t | — | engins, matériaux longs |
| Citerne | 30 t | 32 m³ | liquides et carburants |
| Benne | 26 t | 18 m³ | vrac, chantier |
| Porte-engin | 35 t | — | semi surbaissée pour engins |

- Chaque carte a une **photo** (embarquée dans le fichier unique, rien à télécharger) et son **tonnage**.
- Le bouton **« Ajouter ce type »** ouvre directement le formulaire véhicule avec le bon type.
- Les camions existants affichent leur photo et leur charge utile (ex. « Semi 24 t → 24 t »).
- Le type enregistré reprend le nom + le tonnage (`Semi-remorque 24 t`), donc les rapports restent lisibles.

---

## 3. Commandes : toutes les villes + délai de livraison

**Où :** menu **Commandes** → « Nouvelle commande ».

- **Départ / Arrivée** : champs avec **suggestions** sur **129 villes** (tout le Maroc : Agadir, Casablanca, Rabat, Fès, Marrakech, Tanger, Oujda, Dakhla… + hubs étrangers : Algésiras, Madrid, Paris, Nouakchott, Dakar, Alger, Tunis).
  - Une ville connue → **distance et durée calculées automatiquement** (la durée proposée reste modifiable).
  - Une ville **hors liste** → vous pouvez la taper librement et saisir la durée à la main (l'application reste utilisable partout dans le monde).
- **« À livrer avant le »** (délai) : obligatoire, propose par défaut **aujourd'hui + 2 jours**.
- La liste des commandes a une colonne **Délai de livraison** : `⏰ 27/12/2026 · reste 2 j`, en rouge si dépassé.

**Règle de planification :** une commande **ne peut pas être affectée à un jour postérieur à son délai**.
Si vous essayez, l'application refuse : *« Délai dépassé : livraison prévue avant le 27/12/2026. »* (le serveur applique la même règle : code 422, impossible de contourner).
Les commandes encore non affectées dont le délai est passé remontent en **alerte rouge** (tableau de bord + page Alertes) et le panneau du planning les affiche en haut (tri par urgence).

**API :**

| Champ | Où |
|---|---|
| `deadline` (`AAAA-MM-JJ`) | `POST /api/orders`, renvoyé par `GET /api/orders` |
| `driver_id` | `POST /api/orders/{id}/assign`, renvoyé par `GET /api/trips` |

---

## 4. Base de données

Trois colonnes ajoutées : `orders.deadline`, `trips.driver_id`, `incidents.driver_id`.

Deux **tables** ajoutées en 2.1.9 : `fuel` (pleins : camion, date, litres, prix, km, note) et `parts` (pièces : camion, date, désignation, quantité, coût, km, note). Elles sont créées vides si elles n'existent pas : **aucune donnée existante n'est modifiée**.

**Aucune manipulation de votre part** : au démarrage, l'application **met à jour automatiquement** une base existante (`ALTER TABLE` si la colonne manque). Vos données actuelles sont conservées.

---

## 5. Ce qui n'a pas changé

Aucune autre fonction n'a été touchée : tableau de bord, planning (créneaux 6 h 30 → 22 h), GPS, facturation / TVA, alertes, rapports PDF, paramètres, sauvegardes — fonctionnement identique.

---

## 6. Comment lancer et « compiler »

### a) Lancer le fichier unique (rien à installer)

```bat
cd D:\TMS
python tms-single.py
```
→ ouvre <http://127.0.0.1:8000> — compte **youssef@atlas.ma / atlas2026**.

Options : `--port 9000`, `--db "D:/mes données/tms.db"`, `--no-browser`.

### b) « Compiler » = reconstruire `tms-single.py`

Le fichier unique est **généré** à partir de `backend/main.py` + `frontend/` (le frontend et les photos y sont encodés en base64).
Si vous modifiez un fichier du dossier `frontend/` ou `backend/` :

```bat
.venv\Scripts\python scripts\build_single.py
```
```bash
# macOS / Linux
.venv/bin/python scripts/build_single.py
```

Résultat : `tms-single.py` (≈ 484 Ko) recréé et vérifié (il doit compiler). C'est la seule « compilation » nécessaire — pas de node, pas de webpack, pas de pip.

> Depuis VS Code : tâche **« 🧱 9 · Reconstruire le fichier unique »** (Ctrl+Shift+P → *Run Task*).

### c) Vérifier que tout fonctionne

```bat
.venv\Scripts\python -m pytest -q          :: 4 tests (API FastAPI + fichier unique)
```

---

## 7. Fichiers touchés par cette version

| Fichier | Changement |
|---|---|
| `frontend/js/app.js` | villes (129), délai, chauffeur à l'affectation, rapport chauffeur, modifier/supprimer, catalogue flotte |
| `frontend/index.html` | formulaire commande (villes + durée + délai), bloc types de flotte, fenêtre modale, styles |
| `frontend/js/api.js` | nouvelles routes (drivers PUT/DELETE/report), `deadline`, `driver_id` |
| `frontend/js/ui-reports.js` | chauffeur concerné dans un incident, alertes de délai |
| `frontend/js/ui-vehicles.js` | liste des types issue du catalogue (tonnage) |
| `frontend/js/ui-alerts-dash.js` | **(2.1.12)** tableau de bord des alertes : 3 grands chiffres, anneau « Top alertes », camembert « Top camions » |
| `frontend/js/ui-reports.js` | **(2.1.12)** chaque alerte porte sa catégorie et son camion (aucun changement d'affichage de la liste) |
| `frontend/js/ui-maintenance.js` | **(2.1.9/2.1.10)** page Maintenance : tableau de bord (cartes, jauge, barre empilée, courbes SVG), tableau par camion, formulaires plein/pièce, historiques |
| `frontend/img/type-*.jpg` | 8 photos des types de flotte (embarquées dans le fichier unique) |
| `backend/main.py` | schéma + migration, routes chauffeur, délai, incidents avec chauffeur |
| `scripts/single_template.py` | idem côté serveur mono-fichier (les images sont servies) |
| `scripts/build_single.py` | embarque aussi `frontend/img/*.jpg` et `js/ui-maintenance.js` |
| `backend/tests/*` | tests des nouveautés (chauffeur, délai, rapport, photos) |
| `backend/seed_demo.py` | commandes de démonstration avec délais |

---

## 8. Notes

- Les photos des types sont des visuels de catalogue (studio), pas les photos de vos camions : vous pouvez toujours mettre la photo réelle d'un véhicule via **Flotte → + Nouveau véhicule**.
- Les distances/durées sont **estimées** (vol d'oiseau × 1,3) ; pour un calcul routier exact, l'itinéraire de la page véhicule utilise OSRM quand internet est disponible.
- Rappel : évitez de faire tourner la base depuis un dossier synchronisé Google Drive (fichier `.db` verrouillé) — copiez le dossier en local (`D:\TMS`).
