# 🏗️ DIAGRAMMES ARCHITECTURAUX

## 📊 **ARCHITECTURE GLOBALE DU SYSTÈME**

```mermaid
graph TB
    subgraph "📱 Couche Présentation"
        A1[React Native App]
        A2[Interface Web]
        A3[Tablettes Magasin]
    end

    subgraph "🧠 Couche Métier"
        B1[Auth Service]
        B2[Inventory Service]
        B3[Analytics Service]
        B4[Alert Service]
        B5[Sync Service]
    end

    subgraph "🗄️ Couche Données"
        C1[Supabase PostgreSQL]
        C2[Real-time Subscriptions]
        C3[Edge Functions]
        C4[Storage]
    end

    subgraph "☁️ Infrastructure"
        D1[CDN]
        D2[Load Balancer]
        D3[Monitoring]
        D4[Backup]
    end

    A1 --> B1
    A1 --> B2
    A1 --> B3
    A1 --> B4
    A1 --> B5
    
    A2 --> B1
    A2 --> B2
    A2 --> B3
    
    A3 --> B2
    A3 --> B4
    A3 --> B5

    B1 --> C1
    B2 --> C1
    B2 --> C2
    B3 --> C1
    B4 --> C1
    B4 --> C3
    B5 --> C1
    B5 --> C2

    C1 --> D1
    C3 --> D2
    D3 --> D4
```

## 👥 **SYSTÈME DE RÔLES ET PERMISSIONS**

```mermaid
graph TD
    subgraph "👤 Utilisateurs"
        U1[Admin Système]
        U2[Acheteur Stratégique]
        U3[Magasinier]
        U4[Vendeur Premium]
    end

    subgraph "🔐 Authentification"
        Auth1[MFA/TOTP]
        Auth2[Session Management]
        Auth3[RBAC]
    end

    subgraph "📋 Permissions Granulaires"
        P1[Gestion Produits]
        P2[Gestion Stock]
        P3[Analyses]
        P4[Commandes]
        P5[Utilisateurs]
    end

    subgraph "🏢 Multi-Boutiques"
        S1[Boutique A]
        S2[Boutique B]
        S3[Boutique C]
    end

    U1 --> Auth1
    U2 --> Auth1
    U3 --> Auth1
    U4 --> Auth1

    Auth1 --> Auth2
    Auth2 --> Auth3
    Auth3 --> P1
    Auth3 --> P2
    Auth3 --> P3
    Auth3 --> P4
    Auth3 --> P5

    U1 --> S1
    U1 --> S2
    U1 --> S3
    U2 --> S1
    U2 --> S2
    U3 --> S1
    U4 --> S1
```

## 📊 **MODÈLE DE DONNÉES ÉTENDU**

```mermaid
erDiagram
    USERS ||--o{ USER_PROFILES : has
    USER_PROFILES ||--o{ USER_ROLES : assigns
    ROLES ||--o{ ROLE_PERMISSIONS : defines
    STORES ||--o{ USER_PROFILES : employs
    STORES ||--o{ PRODUCTS : contains
    STORES ||--o{ STOCK_LEVELS : tracks
    STORES ||--o{ ALERTS : receives
    
    PRODUCTS ||--o{ VARIANTS : has
    PRODUCTS ||--o{ PRODUCT_CATEGORIES : belongs
    PRODUCTS ||--o{ SUPPLIERS : sourced_from
    
    VARIANTS ||--o{ STOCK_LEVELS : measured_at
    VARIANTS ||--o{ STOCK_MOVEMENTS : moved
    VARIANTS ||--o{ ALERTS : triggers
    
    SUPPLIERS ||--o{ PURCHASE_ORDERS : receives
    PURCHASE_ORDERS ||--o{ PURCHASE_ORDER_ITEMS : contains
    PURCHASE_ORDER_ITEMS ||--o{ VARIANTS : orders
    
    STOCK_MOVEMENTS ||--o{ AUDIT_LOG : recorded_in
    
    ALERT_RULES ||--o{ ALERTS : generates
    
    USERS {
        uuid id PK
        string email UK
        string password_hash
        timestamp created_at
        timestamp updated_at
        boolean is_active
    }
    
    USER_PROFILES {
        uuid id PK
        uuid user_id FK
        uuid store_id FK
        jsonb permissions
        jsonb preferences
        string employee_id
        boolean is_active
    }
    
    STORES {
        uuid id PK
        string name
        text address
        string city
        string country
        jsonb settings
        boolean is_active
    }
    
    PRODUCTS {
        uuid id PK
        uuid category_id FK
        uuid store_id FK
        uuid supplier_id FK
        string name
        string reference
        text description
        string unit_type
        integer min_stock
        integer max_stock
        decimal unit_cost
        decimal target_margin
        jsonb attributes
        boolean active
    }
    
    VARIANTS {
        uuid id PK
        uuid product_id FK
        uuid store_id FK
        string name
        string ean_code
        string qr_code
        integer stock_quantity
        integer reserved_quantity
        decimal unit_price
        decimal cost_price
        string location
        string batch_number
        date expiry_date
        jsonb attributes
    }
    
    SUPPLIERS {
        uuid id PK
        string name
        string contact_person
        string email
        string phone
        text address
        string payment_terms
        integer delivery_time_days
        decimal rating
        boolean is_active
    }
    
    ALERT_RULES {
        uuid id PK
        string name
        string type
        jsonb conditions
        jsonb actions
        uuid created_by FK
        boolean is_active
    }
    
    ALERTS {
        uuid id PK
        uuid rule_id FK
        uuid variant_id FK
        uuid store_id FK
        string severity
        text message
        boolean is_acknowledged
        uuid acknowledged_by FK
        timestamp acknowledged_at
        timestamp resolved_at
    }
```

## 🔄 **FLUX DE SYNCHRONISATION HORS-LIGNE**

```mermaid
sequenceDiagram
    participant App as App Mobile
    participant Cache as Cache Local
    participant Sync as Sync Manager
    participant API as API Server
    participant DB as Base de Données

    Note over App,DB: Scénario: Mouvement de stock hors-ligne
    
    App->>Cache: Enregistrer mouvement
    Cache->>Cache: Sauvegarder localement
    Cache-->>App: Confirmation
    
    Note over App,DB: Quand connexion rétablie
    
    Sync->>Cache: Récupérer opérations en attente
    Cache-->>Sync: Retourner queue sync
    
    Sync->>API: Envoyer opérations
    API->>DB: Valider et appliquer
    
    DB-->>API: Confirmation
    API-->>Sync: Succès
    
    Sync->>Cache: Marquer comme synchronisé
    Sync->>API: Pull changements récents
    API-->>Sync: Données mises à jour
    
    Sync->>Cache: Mettre à jour cache local
    Cache-->>App: Notifier UI mise à jour
```

## 🤖 **SYSTÈME D'ALERTES INTELLIGENT**

```mermaid
flowchart TD
    A[Détection Événement] --> B{Type d'Alerte?}
    
    B -->|Stock Faible| C[Vérifier Seuil]
    B -->|Expiration| D[Calcul Date Expiration]
    B -->|Prix| E[Détecter Changement]
    B -->|Fournisseur| F[Suivi Livraison]
    
    C --> G{Seuil Atteint?}
    D --> H{Expire Bientôt?}
    E --> I{Prix Changé?}
    F --> J{Livraison Retard?}
    
    G -->|Oui| K[Générer Alerte Stock]
    H -->|Oui| L[Générer Alerte Expiration]
    I -->|Oui| M[Générer Alerte Prix]
    J -->|Oui| N[Alerte Livraison]
    
    K --> O[Calculer Sévérité]
    L --> O
    M --> O
    N --> O
    
    O --> P[Actions Configurées]
    
    P --> Q[Envoyer Notifications]
    P --> R[Créer Tâche]
    P --> S[Réappro Auto]
    P --> T[Webhook]
    
    Q --> U[Email/SMS/Push]
    R --> V[Assignée Utilisateur]
    S --> W[Commande Créée]
    T --> X[API Externe]
    
    U --> Y[Sauvegarder Alerte]
    V --> Y
    W --> Y
    X --> Y
    
    Y --> Z[Interface Utilisateur]
```

## 📈 **ARCHITECTURE ANALYTICS & IA**

```mermaid
graph LR
    subgraph "📊 Collecte Données"
        A1[Ventes Temps Réel]
        A2[Mouvements Stock]
        A3[Comportement Utilisateur]
        A4[Données Fournisseurs]
    end

    subgraph "🧮 Traitement"
        B1[ETL Pipeline]
        B2[Nettoyage Données]
        B3[Feature Engineering]
        B4[Agregations]
    end

    subgraph "🤖 Modèles IA"
        C1[Forecast Demande]
        C2[Optimisation Stock]
        C3[Détection Anomalies]
        C4[Recommandations]
    end

    subgraph "📊 Visualisation"
        D1[Dashboard Temps Réel]
        D2[Rapports Automatiques]
        D3[Alertes Prédictives]
        D4[API Analytics]
    end

    A1 --> B1
    A2 --> B1
    A3 --> B1
    A4 --> B1

    B1 --> B2
    B2 --> B3
    B3 --> B4

    B4 --> C1
    B4 --> C2
    B4 --> C3
    B4 --> C4

    C1 --> D1
    C2 --> D2
    C3 --> D3
    C4 --> D4
```

## 🔐 **ARCHITECTURE SÉCURITÉ**

```mermaid
graph TB
    subgraph "🔐 Authentification"
        A1[Login/MFA]
        A2[Session Management]
        A3[Token Validation]
    end

    subgraph "🛡️ Autorisation"
        B1[RBAC Check]
        B2[Permission Validation]
        B3[Resource Access]
    end

    subgraph "🔒 Protection Données"
        C1[Encryption at Rest]
        C2[Encryption in Transit]
        C3[Data Masking]
    end

    subgraph "📋 Audit"
        D1[Action Logging]
        D2[Access Tracking]
        D3[Compliance Reports]
    end

    subgraph "🚨 Monitoring"
        E1[Intrusion Detection]
        E2[Anomaly Detection]
        E3[Security Alerts]
    end

    A1 --> A2
    A2 --> A3
    A3 --> B1
    B1 --> B2
    B2 --> B3

    B3 --> C1
    C1 --> C2
    C2 --> C3

    B3 --> D1
    D1 --> D2
    D2 --> D3

    D3 --> E1
    E1 --> E2
    E2 --> E3
```

## 📱 **ARCHITECTURE MOBILE**

```mermaid
graph TB
    subgraph "📱 App React Native"
        A1[Navigation Stack]
        A2[State Management]
        A3[UI Components]
        A4[Services Layer]
    end

    subgraph "💾 Stockage Local"
        B1[AsyncStorage]
        B2[SQLite]
        B3[Cache Memory]
        B4[File System]
    end

    subgraph "🌐 Connectivité"
        C1[Network Layer]
        C2[WebSocket]
        C3[Background Sync]
        C4[Offline Queue]
    end

    subgraph "📷 Périphériques"
        D1[Camera/Scanner]
        D2[Bluetooth]
        D3[Biometrics]
        D4[GPS]
    end

    A1 --> A2
    A2 --> A3
    A3 --> A4

    A4 --> B1
    A4 --> B2
    A4 --> B3
    A4 --> B4

    A4 --> C1
    C1 --> C2
    C1 --> C3
    C1 --> C4

    A3 --> D1
    A3 --> D2
    A3 --> D3
    A3 --> D4
```

## 🔄 **ARCHITECTURE API REST**

```mermaid
graph TD
    subgraph "📡 API Gateway"
        A1[Rate Limiting]
        A2[Authentication]
        A3[Load Balancing]
        A4[Request Routing]
    end

    subgraph "🛠️ Services Métier"
        B1[User Service]
        B2[Product Service]
        B3[Inventory Service]
        B4[Analytics Service]
        B5[Alert Service]
    end

    subgraph "💾 Couche Données"
        C1[PostgreSQL]
        C2[Redis Cache]
        C3[File Storage]
        C4[Search Index]
    end

    subgraph "🔌 Intégrations"
        D1[Webhook Out]
        D2[Webhook In]
        D3[External APIs]
        D4[Message Queue]
    end

    A1 --> A2
    A2 --> A3
    A3 --> A4

    A4 --> B1
    A4 --> B2
    A4 --> B3
    A4 --> B4
    A4 --> B5

    B1 --> C1
    B1 --> C2
    B2 --> C1
    B2 --> C3
    B3 --> C1
    B3 --> C2
    B4 --> C1
    B4 --> C4
    B5 --> C1
    B5 --> C2

    B1 --> D1
    B2 --> D2
    B3 --> D3
    B4 --> D4
    B5 --> D1
```

---

*Diagrammes architecturaux créés le 2025-12-22T14:50:15.665Z*  
*Visualisation complète de l'architecture système*  
*Prêt pour l'implémentation*