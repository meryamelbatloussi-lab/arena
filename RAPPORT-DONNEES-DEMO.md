# Rapport de vérification — données de démonstration TMS

Base : `/home/user/arena/tms.db` · généré le 2027-01-01 (UTC)

## 1. Lignes par table

| Table | Lignes | dont démo |
|---|---:|---:|
| `trucks` | 8 | 8 |
| `drivers` | 8 | 8 |
| `orders` | 2459 | 2459 |
| `trips` | 2456 | 2456 |
| `invoices` | 2020 | 2020 |
| `incidents` | 22 | 22 |
| `fuel` | 393 | 393 |
| `parts` | 74 | 74 |
| `positions` | 2 | 2 |
| `users` | 1 | - |
| `settings` | 2 | - |

## 2. Chiffre d'affaires par mois (factures HT)

| Mois | Factures | CA HT | CA TTC |
|---|---:|---:|---:|
| 2026-01 | 170 | 458,440 | 550,129 |
| 2026-02 | 124 | 303,225 | 363,870 |
| 2026-03 | 76 | 164,930 | 197,916 |
| 2026-04 | 190 | 441,195 | 529,433 |
| 2026-05 | 192 | 447,261 | 536,713 |
| 2026-06 | 184 | 447,348 | 536,818 |
| 2026-07 | 189 | 443,430 | 532,116 |
| 2026-08 | 138 | 374,922 | 449,907 |
| 2026-09 | 182 | 455,849 | 547,018 |
| 2026-10 | 190 | 473,273 | 567,927 |
| 2026-11 | 181 | 455,926 | 547,112 |
| 2026-12 | 187 | 442,464 | 530,956 |
| 2027-01 | 17 | 84,595 | 101,514 |

- **Total facturé** : 4,992,858 MAD HT (2020 factures)
- **Encaissé** : 4,637,419 MAD
- **En attente** : 352,878 MAD
- **En retard** : 2,561 MAD

## 3. Carburant et pièces par mois

| Mois | Carburant (MAD) | Litres | Pièces (MAD) | Coût total |
|---|---:|---:|---:|---:|
| 2026-01 | 138,056 | 12,852 | 7,011 | 145,067 |
| 2026-02 | 78,180 | 7,236 | 3,037 | 81,216 |
| 2026-03 | 62,790 | 5,743 | 15,040 | 77,831 |
| 2026-04 | 125,793 | 11,452 | 1,126 | 126,919 |
| 2026-05 | 139,426 | 12,614 | 22,596 | 162,022 |
| 2026-06 | 137,714 | 12,310 | 920 | 138,634 |
| 2026-07 | 136,335 | 12,065 | 38,886 | 175,221 |
| 2026-08 | 117,040 | 10,300 | 16,565 | 133,605 |
| 2026-09 | 153,697 | 13,456 | 26,819 | 180,516 |
| 2026-10 | 144,621 | 12,528 | 320 | 144,941 |
| 2026-11 | 144,480 | 12,432 | 28,237 | 172,717 |
| 2026-12 | 158,201 | 13,510 | 28,356 | 186,557 |
| 2027-01 | 4,993 | 425 | 5,566 | 10,559 |

## 4. Par camion

| Camion | Type | km parcourus | Litres | L/100 km | Carburant | Pièces | Coût | MAD/km |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 12345-A-1 | Semi 24 t | 133,387 | 43,273 | 32.4 | 487,452 | 74,762 | 562,214 | 4.21 |
| 67890-B-6 | Porteur 12 t | 38,700 | 8,757 | 22.6 | 98,573 | 7,939 | 106,512 | 2.75 |
| 24680-A-9 | Frigo 8 t | 82,951 | 25,358 | 30.6 | 285,725 | 26,534 | 312,258 | 3.76 |
| 13579-D-1 | Fourgon 3 t | 23,661 | 2,720 | 11.5 | 30,577 | 7,742 | 38,318 | 1.62 |
| 20987-C-3 | Plateau 20 t | 48,808 | 13,608 | 27.9 | 153,707 | 26,999 | 180,706 | 3.70 |
| 31245-K-7 | Citerne 30 t | 23,781 | 7,612 | 32.0 | 85,099 | 9,139 | 94,238 | 3.96 |
| 45781-H-2 | Benne 26 t | 18,277 | 6,388 | 35.0 | 72,141 | 9,912 | 82,053 | 4.49 |
| 58420-T-5 | Porte-engin 35 t | 76,115 | 29,209 | 38.4 | 328,052 | 31,454 | 359,506 | 4.72 |

## 5. Ponctualité par mois (trajets livrés)

| Mois | Livrés | En retard | Ponctualité |
|---|---:|---:|---:|
| 2026-01 | 216 | 26 | 88.0 % |
| 2026-02 | 132 | 15 | 88.6 % |
| 2026-03 | 100 | 11 | 89.0 % |
| 2026-04 | 232 | 25 | 89.2 % |
| 2026-05 | 213 | 23 | 89.2 % |
| 2026-06 | 220 | 23 | 89.5 % |
| 2026-07 | 220 | 22 | 90.0 % |
| 2026-08 | 165 | 16 | 90.3 % |
| 2026-09 | 213 | 20 | 90.6 % |
| 2026-10 | 220 | 20 | 90.9 % |
| 2026-11 | 205 | 18 | 91.2 % |
| 2026-12 | 224 | 19 | 91.5 % |
| 2027-01 | 1 | 0 | 100.0 % |

## 6. Alertes (mêmes règles que /api/alerts)

| Catégorie | Nombre |
|---|---:|
| Assurance | 1 |
| Entretien | 1 |
| Factures | 1 |
| Incidents | 2 |
| Retards | 1 |

**Total : 6 alertes — 2 critiques, 4 moyennes.**

## 7. Contrôles de cohérence

| Contrôle | Résultat | Détail |
|---|---|---|
| Aucun chevauchement de trajets | ✅ OK | 0 chevauchement(s) |
| Odomètre jamais décroissant | ✅ OK | 0 anomalie(s) |
| Aucune facture orpheline | ✅ OK | 0 orpheline(s) |
| Numéros de facture sans trou | ✅ OK | 2026: 2003, 2027: 17 |
| Litres cohérents avec les km | ✅ OK | toutes les consommations dans la fourchette du type |
| Un camion = un chauffeur | ✅ OK | 0 doublon(s) |
| Aucun trajet le jour d'une panne | ✅ OK | 0 trajet(s) |

## 8. Couverture des pages de l'application

| Page | Données affichées |
|---|---|
| Tableau de bord | 8 camions · CA et ponctualité sur 6 mois (calculés depuis la base) · 6 alertes |
| Planning | 72 trajets cette semaine · 2 en route · 1 en retard |
| Flotte | 8 véhicules · km, entretien, assurance, visite technique |
| Chauffeurs | 8 chauffeurs · rapport détaillé (trajets + historique des incidents) |
| Commandes | 3 à affecter · les 2456 autres sont planifiées |
| Factures | 2020 factures · 131 impayées, 1 en retard |
| Carburant | 393 pleins · litres, montant, odomètre |
| Maintenance | 8 véhicules · 74 pièces · échéances d'entretien |
| Incidents | 2 ouverts affichés ; les 22 de l'année sont dans la fiche chauffeur |
| Carte GPS | 2 positions (dernière position des camions en route uniquement) |
| Alertes | 6 alertes : 2 critiques + 4 moyennes |
| Rapports | 3 commandes à affecter · 72 trajets de la semaine |
| Paramètres | TVA 20 % · société « TMS » (valeurs d'origine, non modifiées) |


## 9. Volumes

- Trajets : 2456 (dont 92 à venir)
- Trajets en route aujourd'hui : 2
- Trajets en retard aujourd'hui : 1
- Commandes à affecter : 3
- Incidents ouverts : 2 / total 22