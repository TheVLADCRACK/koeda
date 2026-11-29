# UML.md — Koeda (diagrammes de référence)

> Diagrammes Mermaid (rendus par GitHub et la plupart des éditeurs). Ils décrivent le comportement attendu ; en cas d'écart avec le code, le cahier des charges fait foi et le diagramme est corrigé.

## 1. Cas d'utilisation

```mermaid
flowchart LR
  P(["Propriétaire"]) --- E(["Employé"])
  L(["Livreur"])
  Pa(["Partenaire"])
  A(["Admin Koeda"])
  Af(["Affilié"])

  subgraph BO["Back-office agence"]
    UC1["Créer / coller une commande"]
    UC2["Affecter et lancer"]
    UC3["Suivre le pipeline"]
    UC4["Encaisser un versement livreur"]
    UC5["Envoyer le relevé du soir"]
    UC6["Enregistrer un reversement"]
    UC7["Gérer le stock"]
    UC8["Gérer équipe et permissions"]
    UC9["Payer l'abonnement / parrainer"]
  end
  subgraph AL["App livreur"]
    UL1["Recevoir une commande (son)"]
    UL2["Livrée / Annulée / Échec"]
    UL3["Voir mon activité et ma caisse"]
  end
  subgraph EP["Espace partenaire"]
    UP1["Envoyer une commande"]
    UP2["Suivre commandes, argent, stock"]
  end
  subgraph CA["Console admin"]
    UA1["Gérer agences et abonnements"]
    UA2["Prolonger l'essai / offrir des jours"]
    UA3["Lire journaux et erreurs"]
    UA4["Alertes, maintenance, suppression"]
  end
  subgraph SP["Site public"]
    US1["Télécharger l'app livreur"]
    US2["Espace affilié"]
  end

  E --> UC1 & UC2 & UC3 & UC4 & UC5 & UC6 & UC7
  P --> UC8 & UC9
  L --> UL1 & UL2 & UL3 & US1
  Pa --> UP1 & UP2
  A --> UA1 & UA2 & UA3 & UA4
  Af --> US2
```

## 2. Déploiement

```mermaid
flowchart TB
  subgraph Phones["Téléphones"]
    DRV["App livreur (Capacitor, APK)"]
    BRW["Navigateurs : agences, partenaires, admins"]
  end
  subgraph HST["Hostinger"]
    SITE["apps/site : site public + espace affilié"]
  end
  subgraph VPS["VPS Hostinger KVM 2 (Coolify)"]
    TR["Traefik (SSL)"]
    APP["apps/app : back-office, espace partenaire, API, Better Auth"]
    ADM["apps/admin : console"]
    RT["apps/realtime : WebSocket"]
    WK["apps/worker : pg-boss"]
    subgraph PRIV["Réseau privé"]
      DB[("PostgreSQL 17")]
    end
  end
  S3[("Neon Object Storage : fichiers, APK, mises à jour de l'app, sauvegardes")]
  FCM["Firebase Cloud Messaging"]
  KPAY["KPay"]
  MAIL["SendPulse"]

  BRW --> TR
  DRV --> TR
  SITE -->|HTTPS API| TR
  TR --> APP & ADM & RT
  APP & ADM & RT & WK --> DB
  WK --> FCM --> DRV
  WK --> MAIL
  APP <--> KPAY
  WK -->|contrôle de nuit| KPAY
  APP & WK --> S3
```

## 3. Composants (monorepo)

```mermaid
flowchart LR
  core["packages/core (règles métier pures)"]
  db["packages/db (Drizzle, SQL manuel)"]
  ct["packages/contracts (Zod, client API)"]
  ui["packages/ui (jetons, composants, logos SVG)"]
  i18n["packages/i18n (fr, en)"]

  app["apps/app"] --> core & db & ct & ui & i18n
  admin["apps/admin"] --> core & db & ui & i18n
  worker["apps/worker"] --> core & db
  rt["apps/realtime"] --> db
  driver["apps/driver"] --> core & ct & ui & i18n
  site["apps/site"] --> ct & ui & i18n
```

## 4. Modèle de domaine (classes)

```mermaid
classDiagram
  class Agency {
    +id
    +name
    +countryCode
    +currency
    +timezone
    +status
  }
  class User {
    +id
    +email
    +phone
    +whatsapp
    +locale
  }
  class Membership {
    +isOwner
    +permissionsList
  }
  class Driver {
    +id
    +name
    +phone
    +status
  }
  class AgencyPartner {
    +id
    +displayName
    +stockEnabled
    +storageFeeMonthly
  }
  class PartnerAccount {
    +id
  }
  class Order {
    +id
    +number
    +type
    +status
    +pendingStage
    +amountToCollect
    +fee
    +deliveryHour
    +place
    +customerPhone
  }
  class OrderItem {
    +label
    +quantity
    +unitPrice
  }
  class OrderEvent {
    +fromStatus
    +toStatus
    +reason
    +text
    +occurredAt
  }
  class Product {
    +name
    +variant
    +alertThreshold
  }
  class StockMovement {
    +kind
    +quantity
  }
  class LedgerEntry {
    +account
    +amount
  }
  class Payout {
    +amount
    +method
    +reference
  }
  class Subscription {
    +plan
    +status
    +trialEndsAt
    +currentPeriodEnd
  }
  class SubscriptionPayment {
    +kpayReference
    +amount
    +status
  }
  class Invoice {
    +number
    +snapshot
  }

  Agency "1" --> "*" Membership
  User "1" --> "*" Membership
  Agency "1" --> "*" Driver
  Agency "1" --> "*" AgencyPartner
  PartnerAccount "1" --> "*" AgencyPartner
  AgencyPartner "1" --> "*" Product
  AgencyPartner "1" --> "*" Order
  Driver "0..1" --> "*" Order
  Order "1" --> "*" OrderItem
  Order "1" --> "*" OrderEvent
  Product "1" --> "*" StockMovement
  Order "1" --> "*" LedgerEntry
  AgencyPartner "1" --> "*" Payout
  Agency "1" --> "1" Subscription
  Subscription "1" --> "*" SubscriptionPayment
  SubscriptionPayment "1" --> "0..1" Invoice
```

## 5. Entités-relations (cœur)

```mermaid
erDiagram
  AGENCIES ||--o{ MEMBERSHIPS : a
  AGENCIES ||--o{ DRIVERS : emploie
  AGENCIES ||--o{ AGENCY_PARTNERS : sert
  PARTNER_ACCOUNTS ||--o{ AGENCY_PARTNERS : relie
  AGENCY_PARTNERS ||--o{ PRODUCTS : possede
  AGENCY_PARTNERS ||--o{ ORDERS : envoie
  DRIVERS ||--o{ ORDERS : livre
  ORDERS ||--o{ ORDER_ITEMS : contient
  ORDERS ||--o{ ORDER_EVENTS : historise
  ORDERS ||--o{ LEDGER_ENTRIES : genere
  PRODUCTS ||--o{ STOCK_MOVEMENTS : bouge
  AGENCY_PARTNERS ||--o{ STATEMENTS : recoit
  AGENCY_PARTNERS ||--o{ PAYOUTS : recoit
  DRIVERS ||--o{ DRIVER_HANDOVERS : verse
  AGENCIES ||--|| SUBSCRIPTIONS : souscrit
  SUBSCRIPTIONS ||--o{ SUBSCRIPTION_PAYMENTS : paye
  SUBSCRIPTION_PAYMENTS ||--o| INVOICES : produit
```

## 6. États d'une commande

```mermaid
stateDiagram-v2
  [*] --> EnAttente
  state EnAttente {
    [*] --> AAffecter
    AAffecter --> PreteALancer : affecter un livreur
    PreteALancer --> AAffecter : retirer le livreur
  }
  EnAttente --> EnCours : Lancer (push au livreur)
  EnAttente --> Annulee : annuler (rien facturé)
  EnCours --> Livree : livreur ou agence (frais facturés)
  EnCours --> Echec : motif + texte obligatoire (frais facturés)
  EnCours --> Annulee : motif (rien facturé)
  EnCours --> EnCours : réaffecter
  Livree --> Archivee : 5 h locales (simple filtre)
  Echec --> Archivee : 5 h locales (simple filtre)
  Annulee --> Archivee : 5 h locales (simple filtre)
  Archivee --> Purgee : +90 jours (tout ce qui n'est ni financier ni critique est supprimé)
  Purgee --> [*]
```

Case « Reporter » sur Échec ou Annulée : simple trace (texte du client), la commande est ressaisie le jour venu (bouton Dupliquer).

## 7. États d'un abonnement

```mermaid
stateDiagram-v2
  [*] --> Essai : inscription (14 j, +7 si parrainée)
  Essai --> Essai : prolonger l'essai (console)
  Essai --> Actif : paiement confirmé par KPay
  Essai --> Grace : fin de l'essai sans paiement
  Actif --> Actif : renouvellement (jours ajoutés) / jours offerts
  Actif --> Grace : échéance dépassée
  Grace --> Actif : paiement confirmé
  Grace --> Bloque : J+7 (déduit de la date d'échéance, sans tâche)
  Bloque --> Actif : paiement confirmé
  Bloque --> SuppressionProgrammee : demande + 3 validations
  SuppressionProgrammee --> Bloque : annulée (7 j)
  SuppressionProgrammee --> [*] : exécutée
```

## 8. Séquence : collage WhatsApp → livraison → relevé

```mermaid
sequenceDiagram
  actor D as Dispatcher
  participant APP as apps/app (API)
  participant DB as PostgreSQL
  participant WK as worker
  participant FCM as FCM
  actor L as Livreur (app)
  participant RT as realtime

  D->>APP: colle le message (analyse côté navigateur, packages/core)
  D->>APP: Créer (champs validés)
  APP->>DB: INSERT order (pending/to_assign) + order_event + outbox
  D->>APP: Affecter + Lancer
  APP->>DB: UPDATE order in_progress + event + outbox (même transaction)
  WK->>DB: lit outbox
  WK->>FCM: push haute priorité (canal nouvelle_commande)
  FCM-->>L: notification sonore
  WK->>RT: NOTIFY agence
  RT-->>D: statut mis à jour
  L->>L: Livrée (SQLite local si hors ligne)
  L->>APP: action (client_action_id) dès que le réseau revient
  APP->>DB: machine à états + ledger_entries (collecté, frais)
  APP->>DB: outbox
  RT-->>D: Livrée
  D->>APP: ouvre le relevé (rappel à 20 h dans le back-office)
  APP->>DB: lit les lignes du partenaire
  APP-->>D: données du relevé
  D->>D: PDF généré dans le navigateur, partage WhatsApp, reversement saisi à la main
```

## 9. Séquence : activation d'un livreur

```mermaid
sequenceDiagram
  actor P as Agence
  participant APP as apps/app
  participant DB as PostgreSQL
  actor L as Livreur

  P->>APP: Ajouter un livreur (nom, numéro)
  APP->>DB: drivers(pending) + code haché (10 min)
  APP-->>P: code à 6 chiffres + bouton Partager l'application
  P-->>L: lien de l'APK + code (WhatsApp ou de vive voix)
  L->>APP: numéro + code
  APP->>DB: vérifie (non expiré, < 5 essais, non utilisé)
  APP->>DB: drivers(active), driver_devices(jeton FCM), session longue
  APP-->>L: connecté (reste connecté jusqu'à révocation)
```

## 10. Séquence : paiement d'abonnement KPay

```mermaid
sequenceDiagram
  actor O as Propriétaire
  participant APP as apps/app
  participant K as KPay
  participant DB as PostgreSQL
  participant WK as worker

  O->>APP: formule + durée (+ code d'affiliation)
  APP->>APP: recalcul du montant côté serveur
  APP->>DB: subscription_payments(initiated, clé d'idempotence)
  APP->>K: initiation (Mobile Money ou carte)
  K-->>O: validation sur le téléphone
  K->>APP: webhook signé
  APP->>APP: vérifie la signature
  APP->>K: relit le paiement
  APP->>DB: succeeded (une seule fois) + période prolongée + facture (instantané)
  APP->>DB: parrainage / commission si premier paiement
  WK->>K: contrôle de nuit (30 j + en attente)
  WK->>DB: écarts signalés à la console
```

## 11. Séquence : tâches de nuit (worker)

L'archivage de 5 h n'est pas une tâche : le pipeline filtre les commandes terminées avant le dernier 5 h local. L'état d'un abonnement (grâce, blocage) est déduit de sa date d'échéance.

```mermaid
sequenceDiagram
  participant WK as worker (chaque nuit)
  participant DB as PostgreSQL
  WK->>DB: agrégats stats_daily_* (idempotent)
  WK->>DB: frais de stockage à la date anniversaire
  WK->>DB: rappels d'abonnement (J-14 / J-7, J0, J+3)
  WK->>DB: purge à 90 jours après closed_at (tout sauf le financier et le critique)
  WK->>DB: suppression des erreurs > 30 j
```

## 12. Séquence : suppression définitive d'une agence

```mermaid
sequenceDiagram
  actor A as Super admin
  participant ADM as apps/admin
  participant DB as PostgreSQL
  participant WK as worker
  A->>ADM: Demande (motif, export proposé)
  ADM->>DB: agence suspendue, deletion_requests(requested)
  A->>ADM: saisit le nom exact de l'agence
  A->>ADM: code e-mail reçu
  ADM->>DB: scheduled, execute_after = +7 jours
  alt Annulation pendant 7 jours
    A->>ADM: Annuler
    ADM->>DB: cancelled, agence réactivée
  else Délai écoulé
    WK->>DB: transaction : suppression en cascade
    WK->>DB: conservés : paiements, factures, commissions, journal (identifiants)
  end
```

## 13. Activité : onboarding d'une agence

```mermaid
flowchart TD
  A["Inscription (pays → téléphone → WhatsApp)"] --> B["Code e-mail"]
  B --> C["Agence : nom, logo, ville"]
  C --> D["Questionnaire obligatoire (versionné)"]
  D --> E{"Ajouter des livreurs ?"}
  E -->|Oui| F["Livreurs + codes d'activation"]
  E -->|Plus tard| G
  F --> G{"Ajouter des partenaires ?"}
  G -->|Oui| H["Partenaires + numéro de reversement"]
  G -->|Plus tard| I
  H --> I["Première commande guidée (collage)"]
  I --> J["Activer les notifications"]
  J --> K["Tableau de bord, essai de 14 jours"]
```

## 14. Mouvements de stock

```mermaid
stateDiagram-v2
  [*] --> EnDepot : réception (bon de réception)
  EnDepot --> ChezLivreur : commande lancée
  ChezLivreur --> Livre : commande livrée
  ChezLivreur --> EnDepot : rendu après échec / annulation
  EnDepot --> Restitue : le partenaire reprend
  EnDepot --> Perdu : perte / casse
  ChezLivreur --> Perdu : non rendu, constaté
  Livre --> [*]
```
