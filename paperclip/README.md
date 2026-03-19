# Paperclip.ing Configuratie — Shopping-VIBO

## Wat is Paperclip.ing?
[Paperclip.ing](https://paperclip.ing/) is een open-source orchestratieplatform voor het beheren van AI-agent teams. Het biedt:

- **Organisatiestructuur**: Agents in een organogram met rollen en budgetten
- **Doel-alignment**: Hiërarchische doelen van missie tot taak
- **Kostenbeheersing**: Maandelijkse budgetten per agent met auto-pause
- **Ticketsysteem**: Communicatie en audittrails
- **Multi-company**: Meerdere projecten vanuit één installatie

## Setup

### 1. Installatie
```bash
npx paperclipai onboard --yes
```

### 2. Configuratie laden
```bash
# Company configuratie importeren
paperclip company import ./paperclip/company.yaml
```

### 3. GitHub koppeling
```bash
# GitHub integratie activeren
paperclip integrations add github \
  --repo ellvinib/shopping-vibo \
  --sync-issues \
  --sync-prs \
  --auto-tickets
```

## Structuur

```
paperclip/
├── company.yaml        # Bedrijfsconfiguratie + organogram + doelen
├── skills/
│   └── SKILLS.md       # Agent skill definities
└── README.md           # Deze file
```

## Dagelijks Gebruik

### Tickets aanmaken
Paperclip agents kunnen automatisch GitHub issues aanmaken en oppakken via de heartbeat cyclus.

### Voortgang monitoren
```bash
paperclip dashboard
# of
open http://localhost:3100
```

### Budget bewaken
```bash
paperclip budget status
```

## Meer info
- Documentatie: https://paperclip.ing/docs
- GitHub: https://github.com/paperclipai/paperclip
- Discord: Community support
