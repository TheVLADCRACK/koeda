# Simulateur de pertes

Formules dans `apps/site/lib/simulator.ts` (testées dans `simulator.test.ts`). Toutes les hypothèses sont affichées et modifiables par le visiteur ; le résultat est présenté comme une estimation, jamais comme une promesse.

| Donnée | Formule |
|---|---|
| Argent encaissé par mois | livraisons par jour × montant moyen × jours travaillés |
| Écarts de caisse | encaissé × part des écarts (%) |
| Temps sur les comptes | minutes par soir × jours travaillés ÷ 60 (heures) |
| Coût du temps | heures × valeur d'une heure |
| Coût estimé | écarts + coût du temps |
| Part explicable | écarts × part que le suivi permet d'expliquer (%) (affichée comme hypothèse, non incluse dans le total) |

Valeurs par défaut (à ajuster dans `DEFAULT_INPUT` et `DEFAULT_ASSUMPTIONS`) : 50 livraisons/jour, 12 000 F de montant moyen, 4 livreurs, 60 min par soir, 1 % d'écarts, 26 jours travaillés, 1 500 F de l'heure, 50 % explicables.
Bornes de sécurité : livraisons ≤ 5 000/jour, montant ≤ 1 000 000 F, écarts ≤ 20 %, aucune valeur négative ni NaN.

Événement statistique `simulation` : une fois par visite, 2 s après la dernière modification d'une valeur.
