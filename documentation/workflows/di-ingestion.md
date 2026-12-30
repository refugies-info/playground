# Workflow d'ingestion DI

## Vue d'ensemble

Le workflow d'ingestion DI (`diIngestionWorkflow`) importe les fiches de l'API Data Inclusion (DI), évalue leur conformité via un agent Letta, et génère les métadonnées associées. Il s'exécute en cron 6 fois par nuit (0h-5h heure de Paris en été, 23h-4h en hiver), avec un maximum de 10 records par exécution (`MAX_EDITORIAL_BACKLOG`).

## Architecture fan-out

Depuis RI-1119, chaque record est traité par son **propre workflow indépendant**, spawné en parallèle :

```
diIngestionWorkflow (cron)
  ├── [1] ingestStructuresStep     → Importe di_structures
  ├── [2] ingestServicesStep       → Importe di_services
  ├── [3] processRecordsStep       → Crée ingestion_records (si nouvelles données)
  └── [4] fanOutDiRecordsStep      → Claim atomique + spawn N × diSingleRecordWorkflow
                                          │
                                          ├── diSingleAuditStep    → Rapport audit Letta (compliance)
                                          └── diSingleMetadataStep → Rapport metadata Letta
```

## Fichiers clés

| Fichier | Rôle |
|---|---|
| `pipelines/ingestion/di-ingestion.ts` | Orchestrateur principal |
| `pipelines/ingestion/di-single-record.ts` | Workflow enfant (1 record = 1 workflow) |
| `steps/ingestion/di-single-record-steps.ts` | Steps : audit, metadata, claim, fan-out |
| `steps/ingestion/ingest-di.ts` | Import DI → Supabase |
| `steps/ingestion/audit-di-step.ts` | Fallback séquentiel (force-arbitration) |

## Logique de compliance

Un record est `compliant` ssi :
- `letta_report.status === "complete"` (l'agent a répondu correctement)
- `metadata.compliant === true` (l'agent juge le contenu conforme)
- `metadata.duplicate === false` (pas un doublon)

La valeur `compliance_status` est stockée sur `ingestion_records` (pas sur `workflows`).

## Versioning DI : source active vs dernière source disponible

Le workflow distingue deux notions pour les fiches issues de Data Inclusion :

| Colonne | Signification |
|---|---|
| `workflows.ingestion_record_id` | **Source active / acceptée** utilisée par la fiche et par l'UI courante. |
| `workflows.latest_ingestion_record_id` | **Dernière source DI disponible** pour ce même service DI stable. |

Cette séparation évite qu'une fiche éditorialisée change automatiquement de source lorsqu'une nouvelle version DI arrive. La fiche continue d'utiliser sa source active, tandis que la dernière version disponible reste visible comme mise à jour en attente.

### Règle métier

Quand un nouvel `ingestion_record` DI est créé :

1. **Première version DI**
   - `ingestion_record_id = latest_ingestion_record_id = nouvelle version`
   - un nouveau workflow est créé.

2. **Nouvelle version DI, sans travail éditorial**
   - la fiche n'a ni contenu ni métadonnées modifiés, n'est ni publiée ni archivée, n'est ouverte par personne et n'a pas de réécriture IA en cours ou à valider (un `editorial_record` vide, créé par un changement d'état, ne compte pas) ; elle suit automatiquement la dernière source et hérite du dernier arbitrage connu.
   - `ingestion_record_id = latest_ingestion_record_id = nouvelle version`.

3. **Nouvelle version DI, avec travail éditorial**
   - la fiche a déjà une base éditoriale ; la nouvelle source n'est pas acceptée automatiquement.
   - `ingestion_record_id` reste inchangé.
   - `latest_ingestion_record_id` pointe vers la nouvelle version.

`workflows_enriched` expose les champs utiles à l'affichage des versions :

| Champ de vue | Exemple | Rôle |
|---|---:|---|
| `active_ingestion_version` | `1` | Version active / acceptée. |
| `latest_ingestion_version` | `4` | Dernière version disponible. |
| `has_pending_ingestion_update` | `true` | Indique qu'une version plus récente existe. |
| `source_migrated_at` | `2026-11-01T…` | Date du passage à la source active (ex. DI → RCO, même `origin_id`) ; `null` si la fiche n'a jamais changé de source. Affichée « Migré le … » dans la colonne Source (Importer et Fiches) ; le passage est aussi tracé dans le journal d'activités (`source_migration`, posé par trigger quand la version active change de source). |

Toutes les données principales de `workflows_enriched` (`ingestion_markdown`, `ingestion_metadata`, `compliance_status`, `ingestion_report_id`, dates de session, nombre de mots) restent basées sur la **source active** (`workflows.ingestion_record_id`). `latest_ingestion_record_id` sert uniquement à détecter et afficher une version plus récente tant qu'elle n'est pas acceptée.

### Audit des versions en attente

Une version en attente peut être auditée même si elle n'est pas encore la source active du workflow. Si elle est conforme, ses métadonnées sont générées comme pour une version active. Les rapports sont liés à l'`ingestion_record` concerné via `ingestion_report_id` et `metadata_report_id`, ce qui permet de garder les rapports d'une version en attente séparés de ceux de la source active.

### Métadonnées par version d'ingestion

Pour les contenus DI, la source cible des métadonnées générées par l'ingestion est `ingestion_records.metadata_report_id`. Chaque version d'ingestion porte ainsi son propre rapport metadata, qu'elle soit active ou en attente.

`editorial_records.metadata_report_id` reste un lien historique / éditorial. Il peut servir à préserver les métadonnées déjà associées à une fiche éditorialisée, mais il ne doit pas être utilisé comme source principale pour déterminer les métadonnées d'une version DI. La lecture de la fiche privilégie les métadonnées éditoriales lorsqu'elles existent, puis retombe sur le rapport metadata de la source active.

## Retry

Chaque step de la paire `diSingleAuditStep` / `diSingleMetadataStep` a :
- `maxRetries = 3`
- Backoff exponentiel sur les erreurs Letta API
- `FatalError` sur les erreurs d'authentification (401/403) → pas de retry
- `RetryableError` avec `retryAfter: "1m"` sur le rate limiting (429)

## Variables d'environnement

| Variable | Description | Défaut |
|---|---|---|
| `MAX_EDITORIAL_BACKLOG` | Nombre max de records claimés par exécution du cron | `10` |
| `PLAYGROUND_AGENT_ID` | Agent Letta pour l'audit compliance | — |
| `METADATA_AGENT_ID` | Agent Letta pour les métadonnées | fallback sur `PLAYGROUND_AGENT_ID` |

## Rate cap par exécution

Chaque exécution du cron claime au maximum `MAX_EDITORIAL_BACKLOG` records candidats (`compliance_status IS NULL`), indépendamment du nombre de records déjà traités en attente côté édito.

## Claim atomique

Le step `claimDiAuditTargetsStep` utilise le RPC Supabase `claim_di_audit_targets` qui pose un `FOR UPDATE SKIP LOCKED` pour éviter les doublons en cas de runs concurrents. Le RPC reclaim aussi les records "zombies" (stuck en `pending` depuis plus de 10 minutes).

## Lancer en local

- `pnpm di:ingest [--type services|structures] [--limit N]` : ingère les structures/services DI (`scripts/ingest-di.ts`, `DI_API_KEY` dans le `.env` racine).
- `pnpm tsx scripts/create-di-ingestion-records.ts [runId]` : crée les `ingestion_records` (`origin = 'DI'`) d'un run, le dernier par défaut.
- `pnpm di:cron` : appelle `/api/cron/di-ingestion` sur le serveur local (port 3001, `CRON_SECRET`).
