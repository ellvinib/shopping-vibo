# Shopping Prijsvergelijker — Design Document

**Datum:** 2026-03-14
**Status:** Goedgekeurd

## Doel

Een webapp waar gebruikers hun shopping lijstje ingeven en zien in welke Belgische supermarkt(en) dit het goedkoopst is. De app vergelijkt prijzen over 5 winkels: Colruyt, Albert Heijn, Delhaize, Aldi en Carrefour.

## Beslissingen

| Onderwerp | Beslissing |
|---|---|
| Prijsbron | Eigen database, dagelijks geüpdatet via scraping |
| Optimalisatie | Instelbaar: 1 winkel, max X winkels, of route-gebaseerd |
| Product matching | Genormaliseerd model (categorie + eigenschappen + kwaliteitsniveau) |
| Regio | Heel België |
| Doelgroep | Iedereen |
| Product toevoegen | Zoeken + autocomplete uit eigen database |
| Accounts | Optioneel (start anoniem, account voor sync) |
| Verdienmodel | Advertenties + freemium |
| Tech stack | React frontend + Node/Express API + PostgreSQL |
| Scraping | Playwright (headless Chrome), alle 5 winkels |
| Update frequentie | Dagelijks |
| Locatie/winkels | Interactieve kaart (Leaflet.js + OpenStreetMap) |
| Architectuur | Monoliet met BullMQ worker queue voor scraping |

---

## 1. Datamodel

### Kernentiteiten

```
NormalizedProduct
├── id
├── name              ("Volle melk")
├── category          ("Zuivel > Melk")
├── attributes        (volume: "1L", vetgehalte: "3.5%")
├── quality_tier      (budget | standard | premium)
└── unit_of_measure   ("L", "kg", "stuks")

StoreProduct
├── id
├── normalized_product_id  → FK naar NormalizedProduct
├── store_chain        (colruyt | ah | delhaize | aldi | carrefour)
├── store_product_name ("Everyday volle melk 1L")
├── brand              ("Everyday")
├── price              (1.09)
├── price_per_unit     (1.09/L)
├── promo_price        (nullable)
├── promo_description  (nullable)
├── image_url
├── product_url
├── in_stock           (boolean)
├── last_scraped_at
└── ean_barcode        (nullable)

Store (fysieke winkellocatie)
├── id
├── chain              (colruyt | ah | delhaize | aldi | carrefour)
├── name               ("Colruyt Leuven")
├── address
├── postcode
├── lat / lng
├── opening_hours

PriceHistory
├── store_product_id
├── price
├── recorded_at
```

### Product matching logica

Het matchen van producten over winkels verloopt in lagen:

1. **EAN barcode** — exacte match (waar beschikbaar)
2. **Categorie + attributen + volume/gewicht** — fuzzy match binnen zelfde categorie en quality_tier
3. **Manuele mapping** — voor moeilijke gevallen, admin interface

Het `quality_tier` veld is cruciaal: "Boni volle melk" (Colruyt budget) matcht met "AH Huismerk volle melk" (budget), niet met "Fairebel volle melk" (premium).

---

## 2. Scraping Architectuur

### Plugin-patroon per winkel

Elke winkelketen krijgt een eigen scraper module die dezelfde interface implementeert:

```
ScraperInterface
├── scrapeCategories()       → haalt categoriestructuur op
├── scrapeProducts(category) → haalt producten + prijzen op
└── scrapeStores()           → haalt winkellocaties op
```

### Technische aanpak

- **Playwright** als headless browser (Chrome) — werkt voor alle 5 sites inclusief Carrefour (User-Agent emulatie)
- **BullMQ** job queue op Redis — plant dagelijkse scrape jobs per winkel per categorie
- **Rate limiting** per winkel — respecteert de servers, voorkomt IP-bans
- **Retry logica** — exponential backoff bij failures
- **Proxy rotatie** — optioneel voor als IP's geblokkeerd worden (fase 2)

### Dagelijkse flow

```
Cron (02:00 's nachts)
  │
  ├─► Queue: scrape-colruyt (50+ categorie-jobs)
  ├─► Queue: scrape-ah (30+ categorie-jobs)
  ├─► Queue: scrape-delhaize (20+ categorie-jobs)
  ├─► Queue: scrape-aldi (15+ categorie-jobs)
  └─► Queue: scrape-carrefour (30+ categorie-jobs)
        │
        ▼
  Worker pikt jobs op (max 3 concurrent per winkel)
        │
        ├─► Parse HTML / JSON responses
        ├─► Upsert StoreProduct records
        ├─► Log PriceHistory bij prijswijziging
        └─► Markeer producten "out of stock" als ze verdwijnen
```

### Monitoring & resilience

- **Scrape health dashboard** — hoeveel producten per winkel opgehaald, faalpercentage
- **Alerts** als een scraper <80% van verwachte producten haalt (structuurwijziging op de site)
- **Fallback** — als scraping faalt, behoud vorige prijzen met "laatst bijgewerkt" timestamp zichtbaar voor gebruiker

Winkellocaties wijzigen zelden → **wekelijks** scrapen ipv dagelijks.

---

## 3. API & Backend

### Express API structuur

```
/api
├── /products
│   ├── GET /search?q=melk&category=zuivel    → autocomplete + zoeken
│   ├── GET /:id                               → product detail + prijzen per winkel
│   └── GET /:id/price-history                 → prijshistoriek (premium)
│
├── /shopping-list
│   ├── POST /                                 → nieuwe lijst aanmaken
│   ├── GET /:id                               → lijst ophalen
│   ├── PUT /:id/items                         → items toevoegen/verwijderen
│   └── GET /:id/optimize                      → prijsvergelijking + optimalisatie
│
├── /stores
│   ├── GET /nearby?lat=x&lng=y&radius=10km    → winkels in de buurt
│   └── GET /:id                               → winkel detail
│
├── /auth
│   ├── POST /register
│   ├── POST /login
│   └── POST /logout
│
└── /user (authenticated)
    ├── GET /lists                              → alle lijstjes van gebruiker
    ├── GET /preferences                        → winkelvoorkeuren
    └── PUT /preferences                        → voorkeuren aanpassen
```

### Optimalisatie-engine

De gebruiker kiest een modus:

**Modus 1: Eén winkel** — Bereken totaalprijs per winkel, sorteer goedkoopst eerst.

**Modus 2: Max X winkels** — Gebruiker stelt in: "max 2 winkels" of "max 3 winkels". Algoritme zoekt de combinatie van X winkels met de laagste totaalprijs. Bij 5 winkels en max 2 = 10 combinaties, zeer snel te berekenen.

**Modus 3: Route-gebaseerd** — Gebruiker geeft startlocatie. Kaart verschijnt, gebruiker selecteert welke winkels "op de route" liggen. Optimalisatie berekent de goedkoopste verdeling over die geselecteerde winkels.

### Authenticatie

- **JWT tokens** — access token (kort) + refresh token (lang)
- **Anonieme sessies** — shopping list opgeslagen met session token in localStorage, koppelbaar aan account later

---

## 4. Frontend

### Pagina's

```
/                       → Landing: zoekbalk + "Start je lijstje"
/search?q=...           → Zoekresultaten met autocomplete
/list                   → Shopping lijst beheren
/list/optimize          → Resultaat: prijsvergelijking + kaart
/stores                 → Winkelkaart (alle winkels)
/product/:id            → Product detail (prijzen per winkel, historiek)
/login                  → Inloggen / registreren
/account                → Mijn lijstjes, voorkeuren
/pricing                → Freemium plans
```

### Kernflow

1. Gebruiker landt op homepage → grote zoekbalk: "Wat staat op je lijstje?"
2. Typt "melk" → autocomplete toont genormaliseerde producten
3. Klikt op "Volle melk 1L" → toegevoegd aan lijst
4. Herhaalt voor alle producten
5. Klikt "Vergelijk prijzen" → kiest modus
6. Ziet resultaat: per winkel welke producten, welk merk/variant, subtotaal, totale besparing

### Interactieve kaart

- **Leaflet.js + OpenStreetMap** — gratis, geen API key nodig
- Icoontjes per keten (Colruyt groen, AH blauw, etc.)
- Gebruiker klikt winkels aan die "op de route" liggen
- Na optimalisatie: winkels kleuren op basis van of je er moet zijn

### UI kenmerken

- **Mobile-first** — meeste mensen maken lijstje op telefoon
- **PWA** — installeerbaar op homescreen, werkt offline voor het lijstje
- **Zoekbalk met autocomplete** — debounced, toont categorie + quality tier
- **Shopping lijst** — drag & drop ordenen, swipe to delete, hoeveelheid aanpasbaar
- **Besparingswidget** — "Je bespaart €X.XX t.o.v. alles bij [duurste winkel]"

---

## 5. Freemium & Advertenties

### Gratis tier

- Shopping lijst maken + prijsvergelijking (alle 3 de modi)
- Max 3 lijstjes bewaren (met account)
- Kaart met winkels
- Advertenties zichtbaar

### Premium (€2.99/maand of €24.99/jaar)

- Prijshistoriek (grafiek per product, trends)
- Onbeperkt lijstjes bewaren
- Slimme suggesties ("Dit product is nu in promo bij Aldi")
- Promo alerts (notificatie als product op je lijst in promo gaat)
- Geen advertenties
- Export (lijst als PDF of delen via link)

### Advertenties

- Banner ads op zoekresultaten en optimalisatiepagina (Google AdSense)
- Sponsored products — merken betalen om bovenaan zoekresultaten te staan (fase 2)
- Geen advertenties die de kernflow onderbreken

---

## 6. Error handling, testing & deployment

### Error handling

- **Scraping faalt** — behoud vorige prijzen, toon "laatst bijgewerkt X uur geleden". Alert naar admin als >24u oud.
- **Product niet gevonden bij winkel** — toon "niet beschikbaar", optimalisatie slaat winkel over voor dat product.
- **API errors** — standaard HTTP status codes, frontend toont gebruiksvriendelijke foutmeldingen.
- **Rate limiting** — max 100 requests/min per IP.

### Testing

- **Unit tests** (Jest) — optimalisatie-algoritme, product matching, prijsberekeningen
- **Integration tests** — API endpoints, database queries
- **Scraper tests** — snapshot tests met opgeslagen HTML per winkel
- **E2E tests** (Playwright) — kernflow: zoeken → lijst → optimaliseren

### Deployment

- **Docker Compose** voor lokale dev (Node app + PostgreSQL + Redis)
- **Productie**: VPS (Hetzner) of Railway/Render
  - Node app container
  - PostgreSQL (managed of self-hosted)
  - Redis voor BullMQ job queue
- **CI/CD** via GitHub Actions — lint, test, build, deploy on push to main

### Monitoring

- **Sentry** voor error tracking (frontend + backend)
- **Scraper dashboard** — custom admin pagina
- **Uptime monitoring** — health check endpoint
