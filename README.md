# Tadfuq · Real-Time Data Platform on GCP

An interactive console for an enterprise data platform on Google Cloud: batch and real-time pipelines that land operational data from Oracle, PostgreSQL, MySQL, partner APIs and SCADA into a governed BigQuery lakehouse, orchestrated by Cloud Composer and monitored end to end.

**Bilingual** (English / Arabic with full RTL) · **light and dark themes** · **guided demo** (▶ Guided demo walks through every screen and drives the interactions; arrow keys to navigate).

> **Prototype with simulated data.** It demonstrates the architecture, engineering patterns and operating model. Code samples show the production implementation.

**Live demo:** https://alharbi-ai.github.io/tadfuq

![Overview](docs/overview.png)

## Architecture

```
Sources                 Ingest              Process            BigQuery                Consume
Oracle ERP  ─┐
PostgreSQL  ─┼─▶ Datastream (CDC) ─────────────────────────▶ bronze (raw changelog)
MySQL       ─┘                                                   │ MERGE (idempotent)
REST/SOAP APIs ─▶ Cloud Functions ─▶ Cloud Storage ─▶ Dataflow ─▶ silver (clean, current) ─▶ Looker / Power BI
SCADA / PI ─────▶ Pub/Sub ─────────────────────────▶ Dataflow ─▶ gold (star schema, MVs) ──▶ Vertex AI / BQML
                 └──────────── Cloud Composer (Airflow): dependencies · retries · SLAs · alerting ────────────┘
                 └──── Governance: IAM · policy tags · row-level security · Dataplex lineage · NDMO / PDPL ───┘
```

## Modules

| View | What it demonstrates |
|---|---|
| **Overview** | Live KPIs, clickable animated architecture, pipeline runs, live events |
| **Orchestration** | Airflow DAG graph and run grid; trigger a run, or inject a failure to see retries with exponential backoff, a failed reconciliation check blocking gold, and on-call paging |
| **CDC · Datastream** | Make INSERT / UPDATE / DELETE / schema changes on an Oracle table, watch the BigQuery changelog, apply an idempotent MERGE, replay a batch to prove idempotency |
| **Streaming · Dataflow** | Event-time windows, watermark, allowed lateness, late panes and dead-letter output; Beam job graph and autoscaling |
| **BigQuery Optimizer** | Toggle column pruning, partitioning, clustering, incremental MERGE and materialized views; see bytes, slot time, runtime and cost change; the 3 h → 40 min story |
| **Quality & Lineage** | Freshness, volume, reconciliation, uniqueness, validity, referential and schema-drift checks; dead-letter reprocessing; impact analysis on lineage |
| **Security & Governance** | Same query, four roles: policy-tag masking and row access policies; IAM least privilege; NDMO / PDPL controls |
| **FinOps & DevOps** | Cost by pipeline label, slot utilization vs reservation, applied savings, CI/CD, Terraform |

![CDC](docs/cdc.png)

![BigQuery optimizer](docs/bigquery-optimizer.png)

![Dark mode](docs/dark-mode.png)

![Guided demo in Arabic](docs/guided-demo-ar.png)

## Key engineering patterns

- **Log-based CDC** with Datastream; latest change per key wins via `ROW_NUMBER()` over `source_timestamp` and `uuid`; deletes handled in `MERGE`.
- **Idempotent pipelines**: replaying a batch changes nothing; Composer tasks are safe to retry.
- **Quality gates before publish**: a failed reconciliation stops promotion to gold, so dashboards keep the last good snapshot.
- **Event-time streaming**: fixed windows, watermark trigger with late firings, allowed lateness, dead-letter tables.
- **Cost by design**: partition + `require_partition_filter`, clustering, column pruning, incremental rebuilds, materialized views, `INFORMATION_SCHEMA.JOBS` monitoring.
- **Security in the warehouse**: policy tags with masking, row access policies, service account per pipeline, CMEK, data residency in `me-central2`.
- **Everything as code**: Terraform for datasets, Datastream, policies and alerts; CI with pytest, sqlfluff, DAG import tests and `bq --dry_run`.

## Run

No build step. Open `index.html`, or `python3 -m http.server 8080`.

```
index.html   shell
style.css    design system (light/dark, RTL)
app.js       views, simulators, guided demo
i18n.js      language layer (EN ⇄ AR, RTL)
i18n-ar.js   Arabic strings
```

## Author

**Abdulaziz Al-Harbi** · Senior Data Engineer · Riyadh
[LinkedIn](https://www.linkedin.com/in/abdulaziz-al-harbi-a30207274)

## License

MIT
