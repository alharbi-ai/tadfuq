{
// ===================== helpers =====================
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const RM = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const fmt = n => n.toLocaleString('en-US');
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const nowT = () => new Date().toTimeString().slice(0, 8);
const view = $('#view'); let cleanup = [];
const every = (ms, f) => { const id = setInterval(f, ms); cleanup.push(() => clearInterval(id)); return id; };
const later = (ms, f) => { const id = setTimeout(f, ms); cleanup.push(() => clearTimeout(id)); return id; };
const code = (title, src) => `<div class="code"><div class="codeh"><span>${title}</span><button class="cp" data-cp>Copy</button></div><pre>${esc(src)}</pre></div>`;
const bytes = b => b >= 1e12 ? (b / 1e12).toFixed(2) + ' TB' : b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : (b / 1e6).toFixed(0) + ' MB';
view.addEventListener('click', e => { const b = e.target.closest('[data-cp]'); if(!b) return; try { navigator.clipboard.writeText(b.closest('.code').querySelector('pre').textContent).catch(() => {}); } catch(x) {} b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy', 1200); });
function lineChart(svg, series, o = {}){
 const W = svg.clientWidth || 600, H = o.h || 200, p = {l: 44, r: 12, t: 12, b: 24};
 svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.style.height = H + 'px';
 const n = series[0].d.length, lo = o.min ?? 0, hi = o.max ?? 1, X = i => p.l + i * (W - p.l - p.r) / (n - 1), Y = v => H - p.b - (v - lo) / (hi - lo) * (H - p.t - p.b);
 let s = (o.ticks || [lo, (lo + hi) / 2, hi]).map(v => `<line x1="${p.l}" x2="${W - p.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${p.l - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="var(--mut)">${o.tf ? o.tf(v) : v}</text>`).join('');
 (o.refs || []).forEach(r => s += `<line x1="${p.l}" x2="${W - p.r}" y1="${Y(r.v)}" y2="${Y(r.v)}" stroke="${r.c}" stroke-dasharray="5 4"/><text x="${W - p.r}" y="${Y(r.v) - 5}" text-anchor="end" font-size="11" fill="${r.c}">${r.l}</text>`);
 (o.xl || []).forEach(([i, l]) => s += `<text x="${X(i)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--mut)">${l}</text>`);
 series.forEach(se => { if(se.area) s += `<polygon fill="${se.c}" opacity=".12" points="${X(0)},${Y(lo)} ${se.d.map((v, i) => X(i) + ',' + Y(v)).join(' ')} ${X(n - 1)},${Y(lo)}"/>`; s += `<polyline fill="none" stroke="${se.c}" stroke-width="2.2" points="${se.d.map((v, i) => X(i) + ',' + Y(v)).join(' ')}"/>`; });
 svg.innerHTML = s;
}

// ===================== state =====================
const S = {req: 0, gb: 4012, cost: 1184, runs: {}, cdcRows: null, failMode: false, role: 'eng', opt: {cols: false, part: false, clus: false, inc: false, mv: false}, dq: null, dlq: null};
const PIPES = [
 ['cdc_oracle_erp_to_bq','Datastream → MERGE','*/15 * * * *','4m 12s','ok'],
 ['billing_daily_batch','Dataflow batch','0 2 * * *','38m 50s','ok'],
 ['scada_pi_stream','Pub/Sub → Dataflow','streaming','—','ok'],
 ['api_payments_ingest','Functions → GCS → BQ','0 * * * *','2m 05s','ok'],
 ['customer_360_gold','BigQuery SQL','30 3 * * *','6m 40s','ok'],
 ['crm_postgres_cdc','Datastream → MERGE','*/15 * * * *','3m 01s','warn'],
 ['dq_reconciliation','Python + BQ','0 4 * * *','5m 22s','ok'],
 ['gov_reports_gold','BigQuery SQL','0 5 * * *','9m 10s','ok']
];

// ===================== nav =====================
const I = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const NAV = [
 ['overview','Overview',I('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),'Platform'],
 ['composer','Orchestration',I('<circle cx="5" cy="12" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="19" cy="18" r="2"/><path d="M7 12h5l5-6M12 12l5 6"/>'),'Pipelines'],
 ['cdc','CDC · Datastream',I('<ellipse cx="7" cy="6" rx="4" ry="2"/><path d="M3 6v6c0 1.1 1.8 2 4 2s4-.9 4-2V6"/><path d="M13 12h8m-3-3 3 3-3 3"/>'),'Pipelines'],
 ['stream','Streaming · Dataflow',I('<path d="M3 7c3 0 3 3 6 3s3-3 6-3 3 3 6 3"/><path d="M3 15c3 0 3 3 6 3s3-3 6-3 3 3 6 3"/>'),'Pipelines'],
 ['bq','BigQuery Optimizer',I('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M8 11h6M11 8v6"/>'),'Warehouse'],
 ['quality','Quality & Lineage',I('<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>'),'Warehouse'],
 ['security','Security & Governance',I('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>'),'Govern'],
 ['finops','FinOps & DevOps',I('<path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>'),'Govern']
];
function navHTML(){ let g = '', h = ''; NAV.forEach(([id, n, ic, grp]) => { if(grp !== g){ h += `<div class="navh">${grp.toUpperCase()}</div>`; g = grp; } h += `<a href="#${id}" data-v="${id}">${ic}<span>${n}</span></a>`; }); $('#nav').innerHTML = h; }
const V = {};

// ===================== 1 overview =====================
V.overview = () => {
 view.innerHTML = `<div class="hdr"><div><h2>Enterprise data platform · live</h2><p>Batch and real-time pipelines on Google Cloud that land operational data from Oracle, PostgreSQL, MySQL, APIs and SCADA into a governed BigQuery lakehouse, orchestrated by Cloud Composer and monitored end to end.</p></div><span class="pill"><span class="dot live"></span>&nbsp;Streaming · simulated</span></div>
 <div class="grid g6" id="kp"></div>
 <div class="card sec"><h3>Architecture <span class="note">click any component</span></h3><svg class="arch" id="arch" viewBox="0 0 1100 430" role="img" aria-label="Sources flow through Datastream, Pub/Sub and Dataflow into BigQuery bronze, silver and gold layers, consumed by BI and ML"></svg><div id="archd" class="banner ok" style="background:var(--panel2);color:var(--ink);margin-top:8px">Select a component to see what it does here.</div></div>
 <div class="grid g21 sec"><div class="card"><h3>Pipeline runs <span class="note">last runs · Cloud Composer</span></h3><div class="tw"><table><thead><tr><th>DAG</th><th>Engine</th><th>Schedule</th><th class="num">Duration</th><th>Status</th></tr></thead><tbody>${PIPES.map(p => `<tr><td class="mono">${p[0]}</td><td>${p[1]}</td><td class="mono">${p[2]}</td><td class="num">${p[3]}</td><td>${p[4] === 'ok' ? '<span class="pill ok">success</span>' : '<span class="pill warn">lag 6 min</span>'}</td></tr>`).join('')}</tbody></table></div></div>
 <div class="card"><h3>Live events</h3><div id="ev" style="display:flex;flex-direction:column;gap:6px;font-size:12.5px"></div></div></div>`;
 const kp = () => $('#kp').innerHTML = [['Pipelines', '45', '<span class="up">44 healthy · 1 lagging</span>'],['Data processed today', (S.gb / 1000).toFixed(2) + ' TB', '<span class="mut">batch + streaming</span>'],['Freshness p95', '3.2 min', '<span class="up">CDC SLA ≤ 5 min</span>'],['Daily batch', '40 min', '<span class="up">▼ from 3 h</span>'],['Pipeline SLA · 30d', '99.6%', '<span class="up">target 99.5%</span>'],['BigQuery cost today', 'SAR ' + fmt(Math.round(S.cost)), '<span class="up">▼ 62% vs Q3</span>']].map(([l, v, d]) => `<div class="card kpi"><div class="l">${l}</div><div class="v">${v}</div><div class="d">${d}</div></div>`).join('');
 const COMP = {
  ora:['Oracle ERP','Source system. Datastream reads redo logs through LogMiner, so replication adds almost no load to the database.'],
  pg:['PostgreSQL CRM','Logical replication slot + publication feed Datastream. Slot lag is monitored so WAL never fills the disk.'],
  my:['MySQL billing','Row-based binlog with GTID; Datastream picks up inserts, updates and deletes in order.'],
  api:['REST / SOAP APIs','12+ partner APIs pulled by Cloud Functions on a schedule, paginated, retried with backoff, landed raw as JSON in Cloud Storage.'],
  iot:['SCADA / PI historian','Meter and sensor events published to Pub/Sub, about 3,000 events per second at peak.'],
  ds:['Datastream','Serverless CDC. Streams changes into BigQuery raw tables with change_type and source_timestamp metadata; backfill on first run.'],
  ps:['Pub/Sub','Durable at-least-once message bus for streaming events; dead-letter topic after 5 delivery attempts.'],
  cf:['Cloud Functions','Lightweight API ingestion; secrets from Secret Manager; idempotent file names per window.'],
  gcs:['Cloud Storage','Raw landing zone (Parquet/JSON), lifecycle rules move data to Nearline after 30 days.'],
  df:['Dataflow (Apache Beam)','Batch and streaming transforms: parsing, validation, enrichment with side inputs, windowed aggregates, dead-letter output.'],
  b:['BigQuery · bronze','Raw, append-only, partitioned by ingestion date. Nothing is lost; everything can be replayed.'],
  s:['BigQuery · silver','Cleaned and deduplicated current state, built with idempotent MERGE. Partitioned and clustered.'],
  g:['BigQuery · gold','Business marts in star schema for BI: facts and conformed dimensions, materialized views for hot aggregates.'],
  bi:['Looker / Power BI','Dashboards read gold through authorized views; BI Engine caches hot queries.'],
  ml:['Vertex AI / BQML','Forecasting and anomaly models trained on gold features.'],
  cc:['Cloud Composer (Airflow)','Orchestrates all 45 pipelines: dependencies, retries, SLAs, alerting, backfills.'],
  gov:['Governance','IAM least privilege, policy tags on PII columns, row-level security, Dataplex lineage, NDMO / PDPL controls.']
 };
 const box = (k, x, y, w, h, t, s, fill) => `<g class="ln" data-k="${k}" style="cursor:pointer"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${fill || 'var(--panel2)'}" stroke="var(--line)"/><text x="${x + w / 2}" y="${y + h / 2 - (s ? 3 : -4)}" text-anchor="middle" font-size="13" font-weight="600" fill="${fill ? '#fff' : 'var(--ink)'}">${t}</text>${s ? `<text x="${x + w / 2}" y="${y + h / 2 + 14}" text-anchor="middle" font-size="11" fill="${fill ? '#bcd3f5' : 'var(--mut)'}">${s}</text>` : ''}</g>`;
 const col = (x, t) => `<text x="${x}" y="22" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--mut)" letter-spacing="1">${t}</text>`;
 const P = [['p1','M150,62 C200,62 200,110 250,110'],['p2','M150,122 C200,122 200,110 250,110'],['p3','M150,182 C200,182 200,110 250,110'],['p4','M150,242 C200,242 200,250 250,250'],['p5','M150,302 C200,302 200,190 250,190'],
  ['q1','M390,110 C440,110 440,120 490,120'],['q2','M390,190 C430,190 440,200 490,200'],['q3','M390,250 C440,250 440,140 490,140'],['q4','M630,120 C660,120 660,90 690,90'],['q5','M630,200 C660,200 660,90 690,90'],['q6','M390,110 C540,40 640,60 690,80'],
  ['r1','M830,90 C850,90 850,160 830,160'],['r2','M830,160 C850,160 850,230 830,230'],['r3','M830,230 C880,230 880,110 930,110'],['r4','M830,230 C880,230 880,210 930,210']];
 $('#arch').innerHTML = `<defs><marker id="am" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--mut)"/></marker></defs>
  ${col(85, 'SOURCES')}${col(320, 'INGEST')}${col(560, 'PROCESS')}${col(760, 'BIGQUERY')}${col(1000, 'CONSUME')}
  ${P.map(([id, d]) => `<path id="${id}" d="${d}" fill="none" stroke="var(--line)" stroke-width="2" marker-end="url(#am)"/>`).join('')}
  ${box('ora', 20, 40, 130, 44, 'Oracle ERP', 'redo logs')}${box('pg', 20, 100, 130, 44, 'PostgreSQL CRM', 'logical slots')}${box('my', 20, 160, 130, 44, 'MySQL billing', 'binlog')}${box('api', 20, 220, 130, 44, 'REST / SOAP APIs', '12+ partners')}${box('iot', 20, 280, 130, 44, 'SCADA / PI', 'sensor events')}
  ${box('ds', 250, 85, 140, 50, 'Datastream', 'CDC · serverless')}${box('ps', 250, 165, 140, 50, 'Pub/Sub', 'event bus')}${box('cf', 250, 225, 140, 50, 'Cloud Functions', 'API pulls')}
  ${box('gcs', 490, 95, 140, 50, 'Cloud Storage', 'raw landing')}${box('df', 490, 175, 140, 50, 'Dataflow', 'Apache Beam')}
  ${box('b', 690, 68, 140, 44, 'bronze', 'raw · append-only', '#3b4f6b')}${box('s', 690, 138, 140, 44, 'silver', 'clean · MERGE', '#1f4f8f')}${box('g', 690, 208, 140, 44, 'gold', 'star schema marts', '#0b2a4a')}
  ${box('bi', 930, 88, 150, 44, 'Looker / Power BI', 'BI Engine')}${box('ml', 930, 188, 150, 44, 'Vertex AI / BQML', 'forecast · anomaly')}
  <g class="ln" data-k="cc" style="cursor:pointer"><rect x="20" y="345" width="1060" height="34" rx="8" style="fill:light-dark(#e6eeff,#14213d)" stroke="var(--line)"/><text x="550" y="367" text-anchor="middle" font-size="13" font-weight="600" fill="var(--blue)">Cloud Composer (Airflow) · orchestration · retries · SLAs · alerting · backfills</text></g>
  <g class="ln" data-k="gov" style="cursor:pointer"><rect x="20" y="387" width="1060" height="34" rx="8" style="fill:light-dark(#efe9ff,#1d1840)" stroke="var(--line)"/><text x="550" y="409" text-anchor="middle" font-size="13" font-weight="600" fill="var(--violet)">Governance · IAM · policy tags · row-level security · Dataplex lineage · Cloud Monitoring · NDMO / PDPL</text></g>
  ${RM() ? '' : P.map(([id], i) => `<circle r="4.5" fill="${id[0] === 'p' ? '#8ab4ff' : id[0] === 'q' ? '#7ee2a8' : '#f2c46b'}"><animateMotion dur="${(1.8 + (i % 5) * .35).toFixed(2)}s" begin="${(i * .23).toFixed(2)}s" repeatCount="indefinite"><mpath href="#${id}"/></animateMotion></circle>`).join('')}`;
 $('#arch').addEventListener('click', e => { const g = e.target.closest('[data-k]'); if(!g) return; const c = COMP[g.dataset.k]; $('#archd').innerHTML = `<b>${c[0]}</b> — <span style="font-weight:400">${c[1]}</span>`; });
 const EV = [['ok','cdc_oracle_erp_to_bq','MERGE applied · 1,284 rows · lag 4 s'],['ok','scada_pi_stream','window 14:05 closed · 182,340 events'],['ok','api_payments_ingest','3 partners · 2,910 records · 0 rejected'],['warn','crm_postgres_cdc','replication lag 6 min > 5 min SLA · paged on-call'],['ok','dq_reconciliation','source vs target counts match · 0.00% diff'],['ok','customer_360_gold','gold.customer_360 rebuilt · 4.1 M rows'],['info','bigquery','slot usage 61% · no queueing']];
 const ev = () => { const e = pick(EV); const d = document.createElement('div'); d.className = 'q'; d.innerHTML = `<div><span class="mono">${nowT()}</span> · <b class="mono">${e[1]}</b><div class="note">${e[2]}</div></div><span class="pill ${e[0]}">${e[0] === 'ok' ? 'ok' : e[0] === 'warn' ? 'alert' : 'info'}</span>`; const box = $('#ev'); box.prepend(d); while(box.children.length > 6) box.lastChild.remove(); };
 kp(); for(let i = 0; i < 5; i++) ev();
 every(1800, () => { S.gb += rnd(1, 4); S.cost += rnd(.2, .9); kp(); ev(); });
 return ['Overview', 'Platform'];
};

// ===================== 2 composer =====================
const TASKS = [['wait_for_source_files','sensor',0,1,[]],['extract_oracle','operator',1,0,[0]],['extract_postgres','operator',1,2,[0]],['dataflow_transform','dataflow',2,1,[1,2]],['dq_checks','python',3,1,[3]],['merge_to_silver','bigquery',4,1,[4]],['build_gold_marts','bigquery',5,1,[5]],['refresh_bi','api',6,0,[6]],['notify_success','slack',6,2,[6]]];
V.composer = () => {
 if(!S.hist) S.hist = Array.from({length: 13}, (_, r) => TASKS.map((t, i) => r === 9 && i === 3 ? 'r' : r === 4 && i === 4 ? 'f' : r === 4 && i > 4 ? 'k' : 's'));
 view.innerHTML = `<div class="hdr"><div><h2>Orchestration · Cloud Composer</h2><p>Each pipeline is an Airflow DAG: explicit dependencies, idempotent tasks, retries with backoff, SLAs and alerting. Trigger a run, or inject a failure and watch the retry and alert path.</p></div>
  <div class="btns"><button class="pri" id="run">Trigger run</button><button id="fail">Inject failure</button></div></div>
 <div class="card"><h3>DAG <span class="mono">billing_daily_batch</span><span class="note">schedule 0 2 * * * · max_active_runs=1 · catchup=False</span></h3><svg class="dag" id="dag" viewBox="0 0 1000 250" style="max-height:300px" role="img" aria-label="DAG graph of the billing batch"></svg>
  <h3 style="margin-top:10px">Run history <span class="legend"><span><i style="background:var(--green)"></i>success</span><span><i style="background:var(--amber)"></i>retried</span><span><i style="background:var(--coral)"></i>failed</span><span><i style="background:var(--line)"></i>skipped</span></span></h3><div class="grid14" id="grid"></div></div>
  <div class="grid g2 sec" style="align-items:start"><div class="card"><h3>Task log <span class="mono note" id="lt">—</span></h3><div class="logs" id="log">Trigger a run to stream logs.</div><div id="alert" style="margin-top:8px"></div></div>
  ${code('dags/billing_daily_batch.py', `from airflow import DAG
from airflow.providers.google.cloud.operators.dataflow import DataflowStartFlexTemplateOperator
from airflow.providers.google.cloud.operators.bigquery import BigQueryInsertJobOperator
from airflow.providers.google.cloud.sensors.gcs import GCSObjectsWithPrefixExistenceSensor
from datetime import datetime, timedelta

default_args = {
    "retries": 2,
    "retry_delay": timedelta(minutes=5),
    "retry_exponential_backoff": True,
    "sla": timedelta(minutes=60),
    "on_failure_callback": page_oncall,
}

with DAG("billing_daily_batch", schedule="0 2 * * *",
         start_date=datetime(2026, 1, 1), catchup=False,
         max_active_runs=1, default_args=default_args) as dag:

    wait = GCSObjectsWithPrefixExistenceSensor(
        task_id="wait_for_source_files", bucket="raw-billing",
        prefix="dt={{ ds }}/", mode="reschedule", timeout=3600)

    transform = DataflowStartFlexTemplateOperator(
        task_id="dataflow_transform", location="me-central2",
        body={"launchParameter": {"jobName": "billing-{{ ds_nodash }}",
              "containerSpecGcsPath": TEMPLATE,
              "parameters": {"run_date": "{{ ds }}"}}})

    merge = BigQueryInsertJobOperator(
        task_id="merge_to_silver",
        configuration={"query": {"query": "{% include 'sql/merge_billing.sql' %}",
                                 "useLegacySql": False}})

    wait >> [extract_oracle, extract_pg] >> transform >> dq >> merge >> gold >> [bi, notify]`)}</div>`;
 const pos = i => { const t = TASKS[i]; return [20 + t[2] * 140, 20 + t[3] * 78]; };
 const st = S.cur || TASKS.map(() => 's');
 const color = {s:'var(--green)', f:'var(--coral)', r:'var(--amber)', k:'var(--line)', run:'var(--acc)', q:'var(--mut)'};
 const drawDag = s => { let h = ''; TASKS.forEach((t, i) => t[4].forEach(p => { const [x1, y1] = pos(p), [x2, y2] = pos(i); h += `<path d="M${x1 + 124},${y1 + 22} C${x1 + 140},${y1 + 22} ${x2 - 16},${y2 + 22} ${x2},${y2 + 22}" fill="none" stroke="var(--line)" stroke-width="2"/>`; }));
  TASKS.forEach((t, i) => { const [x, y] = pos(i), c = color[s[i]]; h += `<g class="tk" data-t="${i}"><rect x="${x}" y="${y}" width="124" height="44" rx="8" fill="var(--panel)" stroke="${c}" stroke-width="2"/><rect x="${x}" y="${y}" width="6" height="44" rx="3" fill="${c}"/><text x="${x + 66}" y="${y + 20}" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--ink)" font-family="JetBrains Mono,monospace">${t[0].length > 17 ? t[0].slice(0, 16) + '…' : t[0]}</text><text x="${x + 66}" y="${y + 35}" text-anchor="middle" font-size="10.5" fill="var(--mut)">${t[1]}</text></g>`; });
  $('#dag').innerHTML = h; };
 const drawGrid = () => { const H = [...S.hist, ...(S.cur ? [S.cur] : [])].slice(-14); $('#grid').innerHTML = TASKS.map((t, i) => `<span class="mono" style="font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${t[0]}</span>${Array.from({length: 14}, (_, r) => `<span class="c ${H[r] ? H[r][i] : ''}" title="${t[0]}"></span>`).join('')}`).join(''); };
 drawDag(st); drawGrid();
 const log = (s, c = '') => { const L = $('#log'); if(!L) return; L.insertAdjacentHTML('beforeend', `<div class="${c}">[${nowT()}] ${esc(s)}</div>`); L.scrollTop = L.scrollHeight; };
 const LOGS = {0:['Poking gs://raw-billing/dt=2026-12-24/ …','Found 128 objects · sensor success'],1:['Extracting ERP.BILLING_LINES since watermark 2026-12-23 02:00','Exported 18,402,113 rows → gs://staging/oracle/…'],2:['Extracting crm.accounts (incremental, updated_at)','Exported 412,880 rows'],3:['Launching Flex Template billing-20261224 in me-central2','Workers: 4 → 18 (autoscaling) · throughput 210k rows/s','Job state: JOB_STATE_DONE · 18.8 M rows written'],4:['Running 14 data quality checks on staging.billing','row_count vs source: 18,402,113 = 18,402,113 ✓','null_rate(customer_id)=0.00% ✓ · unique(line_id) ✓'],5:['MERGE silver.billing_lines USING staging … ON line_id','Rows inserted 211,004 · updated 1,902,331 · bytes processed 38.2 GB'],6:['Rebuilding gold.fact_billing partitions 2026-12-23..24','Done · 2 partitions replaced'],7:['Refreshing BI dataset (API) · 200 OK'],8:['Posted summary to #data-alerts']};
 const run = fail => {
  cleanup.forEach(f => f()); cleanup = [];
  S.cur = TASKS.map(() => 'q'); $('#log').innerHTML = ''; $('#alert').innerHTML = ''; drawDag(S.cur); drawGrid();
  $('#run').disabled = $('#fail').disabled = true;
  const order = [[0],[1,2],[3],[4],[5],[6],[7,8]]; let step = 0, retry = 0; const retried = new Set(); const g = RM() ? 50 : 650;
  const next = () => {
   if(step >= order.length){ log('DagRun billing_daily_batch: success · duration 39m 52s', 'o'); S.hist.push(S.cur); S.hist = S.hist.slice(-13); S.cur = null; drawGrid(); $('#run').disabled = $('#fail').disabled = false; return; }
   const ids = order[step]; ids.forEach(i => S.cur[i] = 'run'); drawDag(S.cur); drawGrid(); $('#lt').textContent = TASKS[ids[0]][0];
   ids.forEach(i => LOGS[i].forEach((l, k) => later(g * .3 * (k + 1), () => log(`${TASKS[i][0]}: ${l}`))));
   later(g * 1.4, () => {
    if(fail && ids.includes(3) && retry < 2){
     retry++; retried.add(3); S.cur[3] = 'r'; drawDag(S.cur); drawGrid();
     log(`dataflow_transform: ERROR Worker pool failed: ZONE_RESOURCE_POOL_EXHAUSTED (attempt ${retry}/3)`, 'e');
     log(`dataflow_transform: retrying in ${retry * 5} min (exponential backoff)…`, 'w');
     if(retry === 2){ log('Retry 2 uses fallback zone me-central2-b and reduced max_workers', 'w'); }
     later(g * 1.2, next); return;
    }
    if(fail && ids.includes(4)){
     S.cur[4] = 'f'; [5,6,7,8].forEach(i => S.cur[i] = 'k'); drawDag(S.cur); drawGrid();
     log('dq_checks: FAILED row_count source=18,402,113 target=18,349,770 (−0.28%) > 0.01% tolerance', 'e');
     log('Downstream tasks skipped · gold not touched · on_failure_callback → PagerDuty + Slack', 'e');
     $('#alert').innerHTML = '<div class="banner bad">Paged on-call: dq_checks failed on billing_daily_batch. Gold tables were not overwritten, so dashboards keep yesterday\'s correct numbers. Fix upstream, then clear the task to resume from dq_checks.</div>';
     S.hist.push(S.cur); S.hist = S.hist.slice(-13); S.cur = null; drawGrid(); $('#run').disabled = $('#fail').disabled = false; return;
    }
    ids.forEach(i => S.cur[i] = retried.has(i) ? 'r' : 's'); drawDag(S.cur); drawGrid(); step++; next();
   });
  };
  log(fail ? 'Manual trigger with fault injection: dataflow worker capacity + reconciliation mismatch' : 'Manual trigger · run_id manual__2026-12-24T' + nowT(), fail ? 'w' : '');
  next();
 };
 $('#run').addEventListener('click', () => run(false));
 $('#fail').addEventListener('click', () => run(true));
 $('#dag').addEventListener('click', e => { const g = e.target.closest('[data-t]'); if(!g) return; const i = +g.dataset.t; $('#lt').textContent = TASKS[i][0]; $('#log').innerHTML = LOGS[i].map(l => `<div>${esc(l)}</div>`).join(''); });
 return ['Orchestration', 'Pipelines'];
};

// ===================== 3 CDC =====================
V.cdc = () => {
 if(!S.cdcRows) S.cdcRows = {src: [[10421,'Al-Noor Trading','Riyadh',18400,'OPEN'],[10422,'Gulf Steel Co','Jeddah',92150,'OPEN'],[10423,'Delta Water','Dammam',7300,'PAID'],[10424,'Najd Power','Riyadh',41000,'OPEN']], raw: [], cur: null, seq: 9001, cols: ['order_id','customer','region','amount_sar','status'], lsn: 88210431};
 const C = S.cdcRows; if(!C.cur) C.cur = C.src.map(r => [...r]);
 view.innerHTML = `<div class="hdr"><div><h2>Change data capture · Datastream → BigQuery</h2><p>Every insert, update and delete in the source database is captured from the transaction log, appended to a raw changelog in BigQuery, then applied to the curated table with an idempotent MERGE. Make changes on the left and watch them replicate.</p></div></div>
 <div class="grid g4">${[['Streams','3 running','oracle-erp · pg-crm · mysql-billing'],['Replication lag p95','4 s','<span class="up">SLA ≤ 5 min</span>'],['Events today','14.2 M','I 38% · U 59% · D 3%'],['Objects replicated','212 tables','backfill complete']].map(k => `<div class="card kpi"><div class="l">${k[0]}</div><div class="v">${k[1]}</div><div class="d mut">${k[2]}</div></div>`).join('')}</div>
 <div class="grid g3 sec">
  <div class="card"><h3>Source · Oracle <span class="mono note">ERP.ORDERS</span></h3>
   <div class="btns" style="margin-bottom:8px"><button data-op="I">INSERT</button><button data-op="U">UPDATE</button><button data-op="D">DELETE</button><button data-op="S">ADD COLUMN</button></div>
   <div class="tw"><table class="tbl2"><thead><tr id="shd"></tr></thead><tbody id="src"></tbody></table></div><p class="note">Redo log SCN <span class="mono" id="lsn"></span></p></div>
  <div class="card"><h3>BigQuery raw changelog <span class="mono note">raw_erp.orders</span></h3><div class="tw" style="max-height:330px;overflow:auto"><table class="tbl2"><thead><tr><th>op</th><th>order_id</th><th>source_ts</th><th>uuid</th></tr></thead><tbody id="raw"></tbody></table></div><p class="note">Append-only · partitioned by ingestion date · keeps full history for replay and audit.</p></div>
  <div class="card"><h3>Curated · silver <span class="mono note">silver.orders</span></h3><div class="btns" style="margin-bottom:8px"><button class="pri" id="merge">Run MERGE</button><button id="replay">Replay last batch</button><label class="note"><input type="checkbox" id="auto"> auto every 5 s</label></div>
   <div class="tw"><table class="tbl2"><thead><tr id="chd"></tr></thead><tbody id="cur"></tbody></table></div><div id="mmsg" style="margin-top:8px" aria-live="polite"></div></div></div>
 <div class="grid g2 sec">${code('sql/merge_orders.sql · idempotent apply', `MERGE silver.orders T
USING (
  SELECT * EXCEPT(rn) FROM (
    SELECT *, ROW_NUMBER() OVER (
             PARTITION BY order_id
             ORDER BY datastream_metadata.source_timestamp DESC,
                      datastream_metadata.uuid DESC) AS rn
    FROM raw_erp.orders
    WHERE _PARTITIONDATE >= DATE_SUB(CURRENT_DATE(), INTERVAL 1 DAY)
      AND datastream_metadata.source_timestamp > @last_applied_ts)
  WHERE rn = 1                      -- latest change per key wins
) S
ON T.order_id = S.order_id
WHEN MATCHED AND S.change_type = 'DELETE' THEN DELETE
WHEN MATCHED AND S.source_ts > T.source_ts THEN UPDATE SET
  customer = S.customer, region = S.region,
  amount_sar = S.amount_sar, status = S.status, source_ts = S.source_ts
WHEN NOT MATCHED AND S.change_type != 'DELETE' THEN
  INSERT ROW;`)}
  <div class="card"><h3>Why this design holds up in production</h3><div class="steps">${['<b>Log-based, not query-based:</b> reads redo / WAL / binlog, so deletes are captured and the source sees no extra query load.','<b>Latest change wins:</b> ROW_NUMBER over source_timestamp + uuid orders events even when they arrive out of order.','<b>Idempotent:</b> replaying the same batch changes nothing, because older or equal timestamps never overwrite newer rows.','<b>Schema drift:</b> new source columns land in raw automatically; silver gets them through a reviewed migration, never silently.','<b>Lag alerting:</b> Cloud Monitoring on datastream freshness and pg replication-slot size, paging above 5 minutes.'].map(s => `<div class="on"><span>● ${s}</span></div>`).join('')}</div></div></div>`;
 const draw = () => {
  $('#shd').innerHTML = C.cols.map(c => `<th>${c}</th>`).join(''); $('#chd').innerHTML = C.cols.map(c => `<th>${c}</th>`).join('');
  $('#src').innerHTML = C.src.map(r => `<tr><td class="mono">${r[0]}</td>${r.slice(1).map(v => `<td>${v ?? '<span class="mut">null</span>'}</td>`).join('')}</tr>`).join('');
  $('#cur').innerHTML = C.cur.map(r => `<tr class="${r._f ? 'flash' : ''}"><td class="mono">${r[0]}</td>${r.slice(1, C.cols.length).map(v => `<td>${v ?? '<span class="mut">null</span>'}</td>`).join('')}</tr>`).join('');
  $('#raw').innerHTML = C.raw.slice().reverse().map(e => `<tr class="${e.applied ? '' : 'flash'}"><td><span class="chip ${e.op}">${e.op === 'I' ? 'INSERT' : e.op === 'U' ? 'UPDATE' : 'DELETE'}</span></td><td class="mono">${e.id}</td><td class="mono">${e.ts}</td><td class="mono mut">${e.uuid}</td></tr>`).join('') || '<tr><td colspan="4" class="note">No changes yet.</td></tr>';
  $('#lsn').textContent = fmt(C.lsn);
  C.cur.forEach(r => delete r._f);
 };
 const names = ['Riyadh Cement','Asir Logistics','Qassim Foods','Tabuk Energy','Yanbu Marine'], regions = ['Riyadh','Jeddah','Dammam','Qassim'];
 const emit = (op, row) => { C.lsn += Math.floor(rnd(40, 400)); C.raw.push({op, id: row[0], row: [...row], ts: new Date().toISOString().slice(11, 23), uuid: Math.random().toString(16).slice(2, 10), applied: false}); };
 view.querySelectorAll('[data-op]').forEach(b => b.addEventListener('click', () => {
  const op = b.dataset.op;
  if(op === 'I'){ const r = [10421 + C.src.length + (C.seq++ - 9001), pick(names), pick(regions), Math.round(rnd(2, 99)) * 500, 'OPEN']; if(C.cols.length > 5) r.push('ZATCA-' + Math.floor(rnd(1e5, 9e5))); C.src.push(r); emit('I', r); }
  if(op === 'U'){ const live = C.src; if(!live.length) return; const r = pick(live); r[4] = r[4] === 'OPEN' ? 'PAID' : 'OPEN'; r[3] = Math.round(r[3] * rnd(.9, 1.2)); emit('U', r); }
  if(op === 'D'){ if(!C.src.length) return; const i = Math.floor(Math.random() * C.src.length); const r = C.src.splice(i, 1)[0]; emit('D', r); }
  if(op === 'S'){ if(C.cols.length > 5) return; C.cols.push('einvoice_ref'); C.src.forEach(r => r.push(null)); C.cur.forEach(r => r.push(null)); b.disabled = true; $('#mmsg').innerHTML = '<div class="banner warn">Schema change detected: ERP.ORDERS added column einvoice_ref. Datastream adds it to raw automatically; silver was migrated through a reviewed ALTER TABLE before the next MERGE.</div>'; }
  draw();
 }));
 const merge = replay => {
  const batch = replay ? C.last || [] : C.raw.filter(e => !e.applied); if(!batch.length){ $('#mmsg').innerHTML = '<div class="banner ok" style="background:var(--panel2);color:var(--ink)">Nothing to apply · silver is up to date.</div>'; return; }
  const latest = {}; batch.forEach(e => latest[e.id] = e);
  let ins = 0, upd = 0, del = 0, skip = 0;
  Object.values(latest).forEach(e => { const i = C.cur.findIndex(r => r[0] === e.id);
   if(e.op === 'D'){ if(i >= 0){ C.cur.splice(i, 1); del++; } else skip++; }
   else if(i >= 0){ if(replay && C.cur[i]._ts >= e.ts){ skip++; return; } const r = [...e.row]; r._ts = e.ts; r._f = true; C.cur[i] = r; upd++; }
   else { if(replay){ skip++; return; } const r = [...e.row]; r._ts = e.ts; r._f = true; C.cur.push(r); ins++; } });
  batch.forEach(e => e.applied = true); if(!replay) C.last = batch;
  $('#mmsg').innerHTML = replay ? `<div class="banner ok">Replayed ${batch.length} events · 0 rows changed · ${skip} skipped as already applied. The MERGE is idempotent.</div>` : `<div class="banner ok">MERGE applied ${batch.length} change events → inserted ${ins} · updated ${upd} · deleted ${del} · latest change per key wins.</div>`;
  draw();
 };
 $('#merge').addEventListener('click', () => merge(false)); $('#replay').addEventListener('click', () => merge(true));
 $('#auto').addEventListener('change', e => { if(e.target.checked){ S.autoId = every(5000, () => { if($('#merge')) merge(false); }); } else clearInterval(S.autoId); });
 draw();
 return ['CDC · Datastream', 'Pipelines'];
};

// ===================== 4 streaming =====================
V.stream = () => {
 view.innerHTML = `<div class="hdr"><div><h2>Streaming · Dataflow (Apache Beam)</h2><p>SCADA meter events arrive out of order. Events are grouped by <b>event time</b> into windows; the watermark estimates when a window is complete; late events within allowed lateness update the result, later ones go to a dead-letter table instead of being silently lost.</p></div>
  <div class="btns"><button id="late">Send late event</button><button id="pause">Pause</button></div></div>
 <div class="card"><h3>Job graph <span class="mono note">scada-pi-stream · streaming engine · at-least-once from Pub/Sub, deduped by event_id</span></h3><div id="jg" style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px"></div></div>
 <div class="grid g21 sec"><div class="card"><h3>Event-time windows <span class="legend"><span><i style="background:var(--acc)"></i>on time</span><span><i style="background:var(--amber)"></i>late · accepted</span><span><i style="background:var(--coral)"></i>too late · dead-letter</span></span></h3>
  <div class="btns" style="margin-bottom:6px"><label class="note">Window <select id="ws"><option value="60">Fixed 1 min</option><option value="120">Fixed 2 min</option></select></label><label class="note">Allowed lateness <select id="al"><option value="0">0 s</option><option value="30" selected>30 s</option><option value="60">60 s</option></select></label></div>
  <svg class="wv" id="wv" viewBox="0 0 900 260" role="img" aria-label="Events placed by event time in windows with a moving watermark"></svg>
  <div class="tw" style="margin-top:8px"><table class="tbl2"><thead><tr><th>Window</th><th class="num">Events</th><th class="num">Avg kWh</th><th>Pane</th></tr></thead><tbody id="wr"></tbody></table></div></div>
 <div class="grid" style="gap:14px;align-content:start"><div class="card"><h3>Autoscaling workers</h3><svg class="chart" id="wk" role="img" aria-label="Workers and backlog over time"></svg><div class="legend"><span><i style="background:var(--acc)"></i>workers</span><span><i style="background:var(--amber)"></i>backlog (k msgs)</span></div></div>
 ${code('pipeline.py · Beam', `events = (p
  | "Read" >> beam.io.ReadFromPubSub(subscription=SUB, id_label="event_id",
                                      timestamp_attribute="event_ts")
  | "Parse" >> beam.ParDo(ParseJson()).with_outputs("dead", main="ok"))

(events.ok
  | "Enrich" >> beam.Map(add_meter_info, meters=beam.pvalue.AsDict(meter_dim))
  | "Window" >> beam.WindowInto(
        window.FixedWindows(60),
        trigger=AfterWatermark(late=AfterCount(1)),
        allowed_lateness=Duration(seconds=30),
        accumulation_mode=AccumulationMode.ACCUMULATING)
  | "Agg" >> beam.CombinePerKey(MeanCombineFn())
  | "Write" >> beam.io.WriteToBigQuery(TABLE,
        method="STORAGE_WRITE_API", triggering_frequency=5))

events.dead | "DLQ" >> beam.io.WriteToBigQuery(DLQ_TABLE)`)}</div></div>`;
 const steps = [['ReadFromPubSub','msgs/s'],['ParseJson','elem/s'],['Enrich (side input)','elem/s'],['Window 1 min','elem/s'],['Mean per meter','keys/s'],['Write BigQuery','rows/s']];
 const jg = () => { const base = rnd(2600, 3200); $('#jg').innerHTML = steps.map((s, i) => `<div class="pst" style="border-color:${i === 1 ? 'var(--line)' : 'var(--line)'}"><b class="mono" style="font-size:12px">${s[0]}</b><small>${fmt(Math.round(i < 4 ? base * (i === 1 ? .999 : 1) : i === 4 ? base / 60 * 8 : base / 60 * 8))} ${s[1]}</small>${i === 1 ? `<small style="color:var(--coral)">dead-letter: ${S.dl || 0}</small>` : ''}</div>`).join(''); };
 const W = 900, Hh = 260, L = 40, R = 20, span = 360; // seconds shown
 let t0 = 0, now = 200, evs = [], paused = false, id = 1;
 const ws = () => +$('#ws').value, al = () => +$('#al').value;
 const X = t => L + (t - t0) / span * (W - L - R);
 const wm = () => now - 15; // watermark lags 15 s
 const add = (lateBy = 0) => { const et = now - rnd(0, 12) - lateBy; const e = {id: id++, et, at: now, v: rnd(3, 9)};
  const wEnd = Math.floor(et / ws()) * ws() + ws();
  e.kind = lateBy && wm() > wEnd ? (wm() > wEnd + al() ? 'dead' : 'late') : 'ok'; if(e.kind === 'dead') S.dl = (S.dl || 0) + 1; evs.push(e); };
 for(let i = 0; i < 60; i++){ now = 100 + i * 2; add(); }
 const draw = () => {
  t0 = now - span + 40; const w = ws(); let s = '';
  for(let k = Math.floor(t0 / w) * w; k < now + 40; k += w){ const x1 = X(k), x2 = X(k + w); if(x2 < L) continue; const closed = wm() > k + w + al();
   s += `<rect x="${Math.max(L, x1)}" y="20" width="${Math.max(0, x2 - Math.max(L, x1)) - 2}" height="200" rx="6" style="fill:${closed ? 'var(--panel2)' : 'light-dark(#e6eeff,#14213d)'}" stroke="var(--line)"/>`;
   const mm = new Date(Date.UTC(2026, 11, 24, 11, 0, 0) + k * 1000).toISOString().slice(14, 19);
   if(x1 >= L) s += `<text x="${x1 + 4}" y="236" font-size="12" fill="var(--mut)" font-family="JetBrains Mono,monospace">${mm}</text>`; }
  evs.filter(e => e.et > t0).forEach(e => { const y = 30 + (e.id * 37 % 180); s += `<circle cx="${X(e.et)}" cy="${y}" r="${e.kind === 'ok' ? 3.5 : 6}" fill="${e.kind === 'ok' ? 'var(--acc)' : e.kind === 'late' ? 'var(--amber)' : 'var(--coral)'}"${e.kind !== 'ok' ? ' stroke="var(--panel)" stroke-width="2"' : ''}/>`; });
  s += `<line x1="${X(wm())}" x2="${X(wm())}" y1="14" y2="226" stroke="var(--coral)" stroke-width="2" stroke-dasharray="5 4"/><text x="${X(wm()) - 4}" y="12" text-anchor="end" font-size="11" fill="var(--coral)">watermark</text>`;
  s += `<line x1="${X(now)}" x2="${X(now)}" y1="14" y2="226" stroke="var(--mut)" stroke-width="1"/><text x="${X(now) + 4}" y="12" font-size="11" fill="var(--mut)">processing time</text>`;
  s += `<text x="${L}" y="254" font-size="11" fill="var(--mut)">event time →</text>`;
  $('#wv').innerHTML = s;
  const rows = {}; evs.filter(e => e.kind !== 'dead').forEach(e => { const k = Math.floor(e.et / w) * w; (rows[k] = rows[k] || []).push(e); });
  $('#wr').innerHTML = Object.keys(rows).map(Number).sort((a, b) => b - a).slice(0, 4).map(k => { const r = rows[k], late = r.some(e => e.kind === 'late'), closed = wm() > k + w; const lbl = new Date(Date.UTC(2026, 11, 24, 11, 0, 0) + k * 1000).toISOString().slice(14, 19);
   return `<tr><td class="mono">[${lbl}, +${w}s)</td><td class="num">${r.length * 3047}</td><td class="num">${(r.reduce((a, e) => a + e.v, 0) / r.length).toFixed(2)}</td><td>${!closed ? '<span class="pill info">open · early</span>' : late ? '<span class="pill warn">LATE pane · updated</span>' : '<span class="pill ok">ON_TIME</span>'}</td></tr>`; }).join('');
 };
 const wk = Array.from({length: 30}, (_, i) => 6 + Math.round(Math.sin(i / 4) * 2) + (i > 18 && i < 24 ? 8 : 0)), bl = wk.map((v, i) => i > 17 && i < 22 ? 14 - (i - 18) * 2 : rnd(1, 3));
 lineChart($('#wk'), [{d: wk, c: 'var(--acc)', area: true}, {d: bl, c: 'var(--amber)'}], {h: 160, min: 0, max: 20, ticks: [0, 10, 20], xl: [[0, '−30 min'], [29, 'now']]});
 every(RM() ? 2000 : 450, () => { if(paused || !$('#wv')) return; now += 2; add(); if(Math.random() < .05) add(rnd(20, 70)); evs = evs.filter(e => e.et > now - span - 60); draw(); if(Math.random() < .3) jg(); });
 $('#late').addEventListener('click', () => { add(rnd(40, 110)); draw(); jg(); });
 $('#pause').addEventListener('click', e => { paused = !paused; e.target.textContent = paused ? 'Resume' : 'Pause'; });
 $('#ws').addEventListener('change', draw); $('#al').addEventListener('change', draw);
 jg(); draw();
 return ['Streaming · Dataflow', 'Pipelines'];
};

// ===================== 5 BigQuery optimizer =====================
V.bq = () => {
 const O = S.opt;
 view.innerHTML = `<div class="hdr"><div><h2>BigQuery optimizer</h2><p>The daily billing report used to scan 2.4 TB and run for hours. Switch on each optimization and see the bytes scanned, slot time, runtime and on-demand cost change. This is how the daily batch went from 3 hours to 40 minutes.</p></div><div class="btns"><button id="all" class="pri">Apply all</button><button id="none">Reset</button></div></div>
 <div class="grid g21"><div class="card"><h3>Query <span class="mono note">gold.fact_billing · 2.4 TB · 9.1 B rows</span></h3><div class="sql" id="sql"></div>
  <div class="grid g4" style="margin-top:12px" id="mt"></div>
  <h3 style="margin-top:14px">Before vs after</h3><div id="bars"></div></div>
  <div class="grid" style="gap:14px;align-content:start"><div class="card"><h3>Optimizations</h3>
  ${[['cols','Select only needed columns','Columnar storage: BigQuery bills only the columns you read. Drop SELECT *.'],['part','Partition by bill_date + filter','PARTITION BY bill_date and require_partition_filter: read 7 daily partitions, not 2 years.'],['clus','Cluster by region, customer_id','Blocks are sorted, so filters and joins on these columns prune data inside each partition.'],['inc','Incremental MERGE, not full rebuild','Rebuild only partitions touched by yesterday\'s CDC changes.'],['mv','Materialized view for daily totals','Pre-aggregated, auto-refreshed; dashboards hit the MV and BI Engine.']].map(([k, t, s]) => `<label class="tog"><input type="checkbox" data-o="${k}" ${O[k] ? 'checked' : ''}><span><b>${t}</b><small>${s}</small></span></label>`).join('')}</div>
  ${code('ddl.sql', `CREATE TABLE gold.fact_billing
PARTITION BY bill_date
CLUSTER BY region, customer_id
OPTIONS (require_partition_filter = TRUE,
         partition_expiration_days = 2555)   -- 7 years retention
AS SELECT * FROM silver.billing_lines;

CREATE MATERIALIZED VIEW gold.mv_daily_billing
OPTIONS (enable_refresh = TRUE, refresh_interval_minutes = 30) AS
SELECT bill_date, region, SUM(amount_sar) AS total_sar, COUNT(*) AS lines
FROM gold.fact_billing GROUP BY bill_date, region;

-- find the most expensive queries of the last 7 days
SELECT user_email, query, total_bytes_billed/POW(1024,4) AS tib
FROM \`region-me-central2\`.INFORMATION_SCHEMA.JOBS
WHERE creation_time > TIMESTAMP_SUB(CURRENT_TIMESTAMP(), INTERVAL 7 DAY)
ORDER BY total_bytes_billed DESC LIMIT 20;`)}</div></div>
 <div class="card sec"><h3>The 3 h → 40 min story <span class="note">what each step contributed to the nightly batch</span></h3><div class="story">${[['3h 00m','Baseline: full rebuild, SELECT *, no partitions'],['2h 05m','Partition + require_partition_filter'],['1h 20m','Clustering on join and filter keys'],['55m','Incremental MERGE on changed partitions only'],['40m','Parallel DAG branches + materialized views']].map(s => `<div><b>${s[0]}</b>${s[1]}</div>`).join('')}</div></div>`;
 const BASE = 2.4e12, TIB = 1099511627776, SAR_TIB = 6.25 * 3.75;
 const calc = () => { let b = BASE; if(O.cols) b *= .22; if(O.part) b *= .012; if(O.clus) b *= .35; if(O.inc) b *= .6; if(O.mv) b = Math.min(b, 1.8e8); const r = b / BASE;
  return {b, slot: Math.max(.4, 9200 * Math.pow(r, .62)), dur: Math.max(.9, 1260 * Math.pow(r, .55)), cost: b / TIB * SAR_TIB}; };
 const draw = () => { const c = calc(), base = {b: BASE, dur: 1260, cost: BASE / TIB * SAR_TIB};
  const cols = O.cols ? 'bill_date, region, customer_id,\n       SUM(amount_sar) AS total_sar, COUNT(*) AS lines' : '*';
  const k = w => `<span class="k">${w}</span>`;
  let q = `${k('SELECT')} ${O.cols ? `<span class="h">${cols}</span>` : '<span class="x">*</span>'}\n${k('FROM')} ${O.mv ? '<span class="h">gold.mv_daily_billing</span>' : 'gold.fact_billing'}\n${k('WHERE')} region = 'Riyadh'\n  ${O.part ? `${k('AND')} <span class="h">bill_date BETWEEN CURRENT_DATE() - 7 AND CURRENT_DATE()</span>` : `${k('AND')} <span class="x">EXTRACT(YEAR FROM bill_ts) = 2026</span>`}${O.cols && !O.mv ? `\n${k('GROUP BY')} bill_date, region, customer_id` : ''}`;
  $('#sql').innerHTML = q;
  $('#mt').innerHTML = [['Bytes scanned', bytes(c.b)], ['Slot time', c.slot >= 60 ? (c.slot / 60).toFixed(1) + ' h' : c.slot.toFixed(1) + ' min'], ['Runtime', c.dur >= 60 ? (c.dur / 60).toFixed(1) + ' min' : c.dur.toFixed(1) + ' s'], ['On-demand cost', c.cost < .01 ? '< SAR 0.01' : 'SAR ' + (c.cost < 10 ? c.cost.toFixed(2) : fmt(Math.round(c.cost)))]].map(m => `<div class="card kpi"><div class="l">${m[0]}</div><div class="big">${m[1]}</div></div>`).join('');
  const row = (l, a, b, f) => `<div class="cmp"><span>${l}</span><div><div class="bar" style="margin-bottom:3px"><i style="width:100%;background:var(--mut)"></i></div><div class="bar"><i style="width:${Math.max(.6, b / a * 100)}%;background:var(--green)"></i></div></div><b class="num">−${Math.min(99.99, 100 - b / a * 100).toFixed(2)}%</b></div>`;
  $('#bars').innerHTML = row('Bytes', base.b, c.b) + row('Runtime', base.dur, c.dur) + row('Cost', base.cost, c.cost) + '<p class="note">Grey = baseline · green = with selected optimizations. Pricing: on-demand USD 6.25 per TiB ≈ SAR 23.4.</p>'; };
 view.querySelectorAll('[data-o]').forEach(i => i.addEventListener('change', () => { O[i.dataset.o] = i.checked; draw(); }));
 $('#all').addEventListener('click', () => { Object.keys(O).forEach(k => O[k] = true); view.querySelectorAll('[data-o]').forEach(i => i.checked = true); draw(); });
 $('#none').addEventListener('click', () => { Object.keys(O).forEach(k => O[k] = false); view.querySelectorAll('[data-o]').forEach(i => i.checked = false); draw(); });
 draw();
 return ['BigQuery Optimizer', 'Warehouse'];
};

// ===================== 6 quality & lineage =====================
V.quality = () => {
 const CH = [['Freshness','silver.orders','max(source_ts) within 15 min','ok','4 min'],['Volume','gold.fact_billing','rows within ±3σ of 28-day mean','ok','18.4 M'],['Reconciliation','silver.billing_lines','count & SUM(amount) = Oracle source','ok','0.00% diff'],['Uniqueness','silver.customers','customer_id unique','ok','0 dupes'],['Completeness','silver.orders','null_rate(customer_id) < 0.1%','ok','0.00%'],['Validity','silver.meters','kwh BETWEEN 0 AND 10,000','warn','37 out of range'],['Referential','gold.fact_billing','every customer_key in dim_customer','ok','100%'],['Schema drift','raw_erp.*','unexpected columns vs contract','ok','none']];
 if(!S.dq) S.dq = CH.map(c => c[3]);
 if(!S.dlq) S.dlq = [['dlq-88121','scada_pi_stream','JSON parse error: unexpected token at pos 41','12:41:07'],['dlq-88122','scada_pi_stream','kwh = -4.2 fails validity rule','12:42:19'],['dlq-88130','api_payments_ingest','partner B: currency "SR" not in ISO-4217','12:58:02']];
 view.innerHTML = `<div class="hdr"><div><h2>Data quality & lineage</h2><p>Every pipeline runs checks before it publishes. A failed check stops promotion to gold, records the result, and alerts the owner. Lineage shows what breaks downstream if a table is late or wrong.</p></div><div class="btns"><button class="pri" id="dqrun">Run all checks</button></div></div>
 <div class="grid g21"><div class="card"><h3>Checks <span class="note">${CH.length} rules · results stored in ops.dq_results</span></h3><div class="tw"><table><thead><tr><th>Check</th><th>Table</th><th>Rule</th><th>Result</th><th>Status</th></tr></thead><tbody id="dq"></tbody></table></div><div id="dqm" style="margin-top:8px"></div></div>
 <div class="card"><h3>Dead-letter queue <span class="pill bad" id="dln">${S.dlq.length}</span></h3><div id="dl"></div></div></div>
 <div class="card sec"><h3>Lineage <span class="note">click a node · Dataplex · red = downstream impact</span></h3><svg class="arch lin" id="lin" viewBox="0 0 980 240" role="img" aria-label="Lineage from Oracle orders to the executive dashboard"></svg><div id="lnd" class="grid g2" style="margin-top:10px"></div></div>`;
 const drawDq = () => { $('#dq').innerHTML = CH.map((c, i) => `<tr><td><b>${c[0]}</b></td><td class="mono">${c[1]}</td><td class="wrap">${c[2]}</td><td class="mono">${S.dq[i] === 'run' ? '…' : i === 2 && S.dq[i] === 'bad' ? '−0.28% rows' : c[4]}</td><td>${S.dq[i] === 'run' ? '<span class="pill info">running</span>' : S.dq[i] === 'ok' ? '<span class="pill ok">pass</span>' : S.dq[i] === 'warn' ? '<span class="pill warn">warn</span>' : '<span class="pill bad">fail · blocked</span>'}</td></tr>`).join(''); };
 const drawDl = () => { $('#dln').textContent = S.dlq.length; $('#dl').innerHTML = S.dlq.length ? S.dlq.map((d, i) => `<div class="q" style="margin-bottom:6px"><div><b class="mono">${d[0]}</b> · ${d[1]}<div class="note">${esc(d[2])} · ${d[3]}</div></div><button data-rp="${i}">Reprocess</button></div>`).join('') : '<p class="note">Empty · all records reprocessed.</p>'; };
 drawDq(); drawDl();
 $('#dl').addEventListener('click', e => { const b = e.target.closest('[data-rp]'); if(!b) return; S.dlq.splice(+b.dataset.rp, 1); drawDl(); });
 $('#dqrun').addEventListener('click', e => { e.target.disabled = true; S.dq = CH.map(() => 'run'); drawDq(); $('#dqm').innerHTML = '';
  CH.forEach((c, i) => later((RM() ? 0 : 260) * (i + 1), () => { S.dq[i] = i === 2 ? 'bad' : c[3]; drawDq(); if(i === CH.length - 1){ e.target.disabled = false; $('#dqm').innerHTML = '<div class="banner bad">Reconciliation failed on silver.billing_lines: 52,343 rows missing vs Oracle (−0.28%). Promotion to gold is blocked, the run is marked failed in Composer, and the data owner is paged. Dashboards keep the last good snapshot.</div>'; } })); });
 const N = [['src','oracle.ERP.ORDERS',20,95,'Source · Oracle','Owner: ERP team · system of record'],['raw','raw_erp.orders',210,95,'Bronze · changelog','Datastream · append-only · freshness 4 s'],['sil','silver.orders',400,95,'Silver · current state','MERGE every 15 min · 12 DQ checks · owner: data platform'],['dim','gold.dim_customer',590,30,'Gold · dimension','SCD type 2 · history of customer attributes'],['fct','gold.fact_sales_daily',590,160,'Gold · fact','Partitioned by sale_date · clustered by region'],['bi','Executive sales dashboard',790,95,'Consumer · BI','Used by finance leadership daily at 08:00']];
 const E = [['src','raw'],['raw','sil'],['sil','dim'],['sil','fct'],['dim','bi'],['fct','bi']];
 const nx = k => N.find(n => n[0] === k);
 $('#lin').innerHTML = E.map(([a, b]) => { const A = nx(a), B = nx(b); return `<path d="M${A[2] + 170},${A[3] + 25} C${A[2] + 190},${A[3] + 25} ${B[2] - 20},${B[3] + 25} ${B[2]},${B[3] + 25}" fill="none" stroke="var(--line)" stroke-width="2"/>`; }).join('') + N.map(n => `<g class="ln" data-n="${n[0]}"><rect x="${n[2]}" y="${n[3]}" width="170" height="50" rx="9" fill="var(--panel2)" stroke="var(--line)"/><text x="${n[2] + 85}" y="${n[3] + 22}" text-anchor="middle" font-size="11.5" font-weight="600" fill="var(--ink)" font-family="JetBrains Mono,monospace">${n[1]}</text><text x="${n[2] + 85}" y="${n[3] + 39}" text-anchor="middle" font-size="11" fill="var(--mut)">${n[4]}</text></g>`).join('');
 const sel = k => { const n = nx(k), down = []; const walk = x => E.filter(e => e[0] === x).forEach(e => { if(!down.includes(e[1])){ down.push(e[1]); walk(e[1]); } }); walk(k);
  view.querySelectorAll('#lin rect').forEach(r => { const g = r.parentNode.dataset.n; r.setAttribute('stroke', g === k ? 'var(--acc)' : down.includes(g) ? 'var(--coral)' : 'var(--line)'); r.setAttribute('stroke-width', g === k || down.includes(g) ? 2.5 : 1); });
  $('#lnd').innerHTML = `<div><h3 class="mono">${n[1]}</h3><p style="margin:0">${n[4]}</p><p class="note">${n[5]}</p></div><div><div class="note">Downstream impact if this is late or wrong:</div>${down.length ? down.map(d => `<div class="q" style="margin-top:6px"><span class="mono">${nx(d)[1]}</span><span class="pill bad">impacted</span></div>`).join('') : '<p class="note">None · end consumer.</p>'}</div>`; };
 $('#lin').addEventListener('click', e => { const g = e.target.closest('[data-n]'); if(g) sel(g.dataset.n); });
 sel('sil');
 return ['Quality & Lineage', 'Warehouse'];
};

// ===================== 7 security =====================
V.security = () => {
 const ROLES = {eng:['Data engineer','Fine-grained reader on all tags · all regions'], an:['Analyst','Masked PII (hash / last 4) · all regions'], fin:['Finance · Riyadh','IBAN visible · national ID masked · Riyadh rows only'], ven:['External vendor','No PII columns · Riyadh rows only · authorized view']};
 const ROWS = [['C-1001','Saad Al-Qahtani','1087654321','0551234567','SA0380000000608010167519','Riyadh',18400],['C-1002','Noura Al-Otaibi','1092233445','0569988776','SA4420000001234567891234','Jeddah',92150],['C-1003','Fahad Al-Dosari','1011122233','0543344556','SA1510000000987654321000','Dammam',7300],['C-1004','Reem Al-Harbi','1076655443','0532211009','SA7780000000112233445566','Riyadh',41000]];
 view.innerHTML = `<div class="hdr"><div><h2>Security & governance</h2><p>Access is enforced inside BigQuery, not in the BI tool: IAM least privilege, policy tags on sensitive columns with dynamic masking, and row-level security by region. Switch roles to see the same query return different data.</p></div></div>
 <div class="card"><h3><span class="mono">SELECT * FROM silver.customers</span><span class="note">same query · different role</span></h3><div class="roles" id="roles">${Object.entries(ROLES).map(([k, v]) => `<button data-r="${k}" aria-pressed="${S.role === k}">${v[0]}</button>`).join('')}</div><p class="note" id="rd" style="margin:8px 0"></p><div class="tw"><table><thead><tr id="th"></tr></thead><tbody id="tb"></tbody></table></div></div>
 <div class="grid g3 sec"><div class="card"><h3>Policy tag taxonomy <span class="mono note">pii-taxonomy</span></h3>${[['PII · High','national_id, iban','masked: hash / nullify'],['PII · Medium','phone, full_name','masked: last 4 / initials'],['Confidential','amount_sar','visible to finance + engineering'],['Public','customer_id, region','no restriction']].map(t => `<div class="q" style="margin-bottom:6px"><div><b>${t[0]}</b><div class="note mono">${t[1]}</div></div><span class="note">${t[2]}</span></div>`).join('')}</div>
 <div class="card"><h3>IAM · least privilege</h3><div class="tw"><table class="tbl2"><thead><tr><th>Principal</th><th>Role</th><th>Scope</th></tr></thead><tbody>${[['sa-composer','bigquery.jobUser + dataEditor','silver, gold'],['sa-datastream','bigquery.dataEditor','raw_erp only'],['grp-analysts','bigquery.dataViewer','gold views'],['grp-finance','fineGrainedReader','tag: PII · iban'],['vendor-x','dataViewer','authorized view only']].map(r => `<tr><td class="mono">${r[0]}</td><td class="mono">${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table></div><p class="note">Service accounts per pipeline · no user keys · VPC Service Controls perimeter around the data projects · CMEK on datasets.</p></div>
 <div class="card"><h3>NDMO / PDPL controls</h3><div class="steps">${['Data classification on every table (Dataplex aspects)','Data residency: me-central2 (Dammam) only, enforced by org policy','PII masked by default, unmasked only by tag-based grant','Audit logs (Data Access) exported to SIEM, 1-year retention','Retention: partition expiration matches record schedule','DSAR deletion: DELETE by customer_id across silver and gold, then re-run marts'].map(s => `<div class="on">● ${s}</div>`).join('')}</div></div></div>
 <div class="grid g2 sec">${code('row_access_policy.sql', `CREATE ROW ACCESS POLICY riyadh_only
ON silver.customers
GRANT TO ("group:finance-riyadh@corp.sa", "user:vendor-x@partner.sa")
FILTER USING (region = 'Riyadh');`)}${code('terraform · policy tags + masking', `resource "google_data_catalog_policy_tag" "national_id" {
  taxonomy     = google_data_catalog_taxonomy.pii.id
  display_name = "PII-High-NationalID"
}

resource "google_bigquery_datapolicy_data_policy" "mask_nid" {
  location         = "me-central2"
  data_policy_id   = "mask_national_id"
  policy_tag       = google_data_catalog_policy_tag.national_id.name
  data_policy_type = "DATA_MASKING_POLICY"
  data_masking_policy { predefined_expression = "SHA256" }
}`)}</div>`;
 const COLS = ['customer_id','full_name','national_id','phone','iban','region','amount_sar'];
 const mask = (role, ci, v) => {
  if(role === 'eng') return esc(v);
  if(role === 'ven' && [1,2,3,4].includes(ci)) return null;
  if(ci === 2) return `<span class="mask">${role === 'an' ? 'sha256:' + (Math.abs([...String(v)].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)).toString(16).slice(0, 8)) : '••••••••' + String(v).slice(-2)}</span>`;
  if(ci === 3) return `<span class="mask">•••••${String(v).slice(-4)}</span>`;
  if(ci === 1) return role === 'an' ? `<span class="mask">${String(v).split(' ').map(w => w[0] + '.').join(' ')}</span>` : esc(v);
  if(ci === 4) return role === 'fin' ? esc(v) : `<span class="mask">SA••••••••••••${String(v).slice(-4)}</span>`;
  return esc(String(ci === 6 ? fmt(v) : v));
 };
 const draw = () => { const r = S.role, cols = COLS.filter((c, i) => mask(r, i, 'x') !== null);
  view.querySelectorAll('[data-r]').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === r));
  $('#rd').textContent = ROLES[r][1];
  $('#th').innerHTML = cols.map(c => `<th class="mono">${c}</th>`).join('');
  const rows = ROWS.filter(x => r === 'fin' || r === 'ven' ? x[5] === 'Riyadh' : true);
  $('#tb').innerHTML = rows.map(x => `<tr>${x.map((v, i) => mask(r, i, v)).filter(v => v !== null).map((v, i) => `<td class="${cols[i] === 'amount_sar' ? 'num' : ''}">${v}</td>`).join('')}</tr>`).join('') + (rows.length < ROWS.length ? `<tr><td colspan="${cols.length}" class="note">${ROWS.length - rows.length} rows hidden by row access policy riyadh_only</td></tr>` : ''); };
 $('#roles').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if(b){ S.role = b.dataset.r; draw(); } });
 draw();
 return ['Security & Governance', 'Govern'];
};

// ===================== 8 finops & devops =====================
V.finops = () => {
 const TEAMS = [['billing_daily_batch',412,'Dataflow + BQ'],['scada_pi_stream',366,'Dataflow streaming'],['cdc (3 streams)',214,'Datastream'],['customer_360_gold',98,'BigQuery'],['api ingestion',41,'Functions + GCS'],['ad-hoc analyst queries',53,'BigQuery']];
 const mx = Math.max(...TEAMS.map(t => t[1]));
 view.innerHTML = `<div class="hdr"><div><h2>FinOps & DevOps</h2><p>Cost is tracked per pipeline with labels and billing export, slots are reserved where it pays off, and every change ships through Git, tests and Terraform. Nothing is clicked into production.</p></div></div>
 <div class="grid g4">${[['Platform cost · month','SAR 36.6 K','▼ 41% since Q3'],['BigQuery','SAR 14.2 K','Editions · 400-slot baseline + autoscale'],['Dataflow','SAR 15.8 K','streaming engine · FlexRS for batch'],['Storage','SAR 3.1 K','long-term pricing on 78% of bytes']].map(k => `<div class="card kpi"><div class="l">${k[0]}</div><div class="v">${k[1]}</div><div class="d mut">${k[2]}</div></div>`).join('')}</div>
 <div class="grid g2 sec"><div class="card"><h3>Cost by pipeline · today (SAR)</h3>${TEAMS.map(t => `<div class="cmp" style="grid-template-columns:170px minmax(0,1fr) 70px"><span class="mono" style="font-size:12px">${t[0]}</span><div class="bar"><i style="width:${t[1] / mx * 100}%"></i></div><b class="num">${t[1]}</b></div>`).join('')}<p class="note">From billing export to BigQuery, grouped by the <span class="mono">pipeline</span> label on every job.</p></div>
 <div class="card"><h3>Slot utilization · 24 h</h3><svg class="chart" id="sl" role="img" aria-label="Slot utilization over 24 hours"></svg><div class="legend"><span><i style="background:var(--acc)"></i>slots used</span><span><i style="background:var(--coral)"></i>baseline 400</span></div></div></div>
 <div class="grid g2 sec"><div class="card"><h3>Recommendations <span class="note">applied</span></h3>${[['Partition + cluster 14 large tables','−58% bytes scanned','done'],['FlexRS for non-urgent Dataflow batch','−33% batch compute','done'],['Lifecycle GCS raw → Nearline after 30 d','−SAR 900 / month','done'],['Kill idle Composer workers at night','−SAR 600 / month','planned']].map(r => `<div class="q" style="margin-bottom:6px"><div><b>${r[0]}</b><div class="note">${r[1]}</div></div><span class="pill ${r[2] === 'done' ? 'ok' : 'info'}">${r[2]}</span></div>`).join('')}
 <h3 style="margin-top:14px">CI/CD</h3><div class="pipe">${[['Pull request','DAG, SQL, Beam or Terraform change'],['Lint & test','pytest · sqlfluff · DAG import test'],['Dry run','bq --dry_run bytes check'],['Terraform plan','reviewed in PR'],['Deploy dev → prod','Cloud Build · approvals'],['Monitor','alerts on SLA + cost']].map((p, i) => `<div class="pst"><span class="pill ok">${i + 1}</span><b>${p[0]}</b><small>${p[1]}</small></div>`).join('')}</div></div>
 ${code('infra/main.tf', `module "datastream_oracle_erp" {
  source        = "./modules/datastream"
  stream_id     = "oracle-erp"
  location      = "me-central2"
  source_conn   = google_datastream_connection_profile.oracle_erp.id
  dest_dataset  = google_bigquery_dataset.raw_erp.id
  data_freshness = "300s"
  backfill_all  = true
}

resource "google_bigquery_dataset" "silver" {
  dataset_id = "silver"
  location   = "me-central2"
  default_encryption_configuration { kms_key_name = var.cmek_key }
  labels = { layer = "silver", owner = "data-platform" }
}

resource "google_monitoring_alert_policy" "cdc_lag" {
  display_name = "CDC lag > 5 min"
  conditions {
    display_name = "datastream freshness"
    condition_threshold {
      filter          = "metric.type=\\"datastream.googleapis.com/stream/freshness\\""
      comparison      = "COMPARISON_GT"
      threshold_value = 300
      duration        = "300s"
    }
  }
  notification_channels = [var.oncall_channel]
}`)}</div>`;
 const d = Array.from({length: 24}, (_, h) => Math.round(160 + (h >= 1 && h <= 4 ? 520 : 0) + (h >= 8 && h <= 17 ? 150 + Math.sin(h) * 40 : 0) + rnd(-20, 20)));
 const draw = () => lineChart($('#sl'), [{d, c: 'var(--acc)', area: true}], {h: 200, min: 0, max: 800, ticks: [0, 400, 800], refs: [{v: 400, c: 'var(--coral)', l: 'baseline'}], xl: [[0, '00:00'], [2, 'batch'], [12, '12:00'], [23, 'now']]});
 const ro = new ResizeObserver(draw); ro.observe($('#sl')); cleanup.push(() => ro.disconnect());
 return ['FinOps & DevOps', 'Govern'];
};

// ===================== router =====================
function route(){
 cleanup.forEach(f => { try { f(); } catch(e) {} }); cleanup = [];
 const h = (location.hash || '#overview').slice(1), fn = V[h] || V.overview;
 const [t, g] = fn(); $('#ttl').textContent = t; $('#crumb').textContent = g;
 document.querySelectorAll('#nav a').forEach(a => a.setAttribute('aria-current', a.dataset.v === (V[h] ? h : 'overview') ? 'page' : 'false'));
 $('#side').classList.remove('open'); $('#scrim').classList.remove('on');
}
navHTML();
$('#menuBtn').addEventListener('click', () => { $('#side').classList.add('open'); $('#scrim').classList.add('on'); });
$('#scrim').addEventListener('click', () => { $('#side').classList.remove('open'); $('#scrim').classList.remove('on'); });
addEventListener('hashchange', () => { route(); scrollTo(0, 0); });
setInterval(() => { $('#clock').textContent = nowT(); }, 1000);
route();

// ===================== guided demo + theme =====================
const TOUR = [
 {v:'overview', en:['One governed path for all data','Five source types land in BigQuery: Datastream for database CDC, Pub/Sub and Dataflow for sensor streams, Cloud Functions for partner APIs. Composer orchestrates every pipeline; governance spans all layers.'], ar:['مسار واحد محوكم لكل البيانات','خمسة أنواع مصادر تصل إلى BigQuery: Datastream لنسخ تغييرات قواعد البيانات، وPub/Sub مع Dataflow لبيانات الحساسات، وCloud Functions لواجهات الشركاء. Composer يجدول كل الخطوط، والحوكمة تغطي كل الطبقات.'], act:[[900, () => fire('#arch [data-k="ds"]')], [2600, () => fire('#arch [data-k="s"]')]]},
 {v:'cdc', en:['Change data capture, live','I change rows in Oracle: insert, update, delete. Datastream appends each change to a raw changelog in BigQuery. One MERGE applies them, latest change per key wins. Replaying the same batch changes nothing: the pipeline is idempotent.'], ar:['نسخ التغييرات لحظيًا','أغيّر صفوفًا في Oracle: إضافة وتعديل وحذف. Datastream يضيف كل تغيير إلى سجل خام في BigQuery. وأمر MERGE واحد يطبّقها، وآخر تغيير لكل مفتاح هو اللي يُعتمد. وإعادة تشغيل نفس الدفعة ما تغيّر شي: الخط idempotent.'], act:[[800, () => fire('[data-op="I"]')], [1600, () => fire('[data-op="U"]')], [2400, () => fire('[data-op="D"]')], [3600, () => fire('#merge')], [5600, () => fire('#replay')]]},
 {v:'bq', en:['From 3 hours to 40 minutes','The report scanned 2.4 TB. Column pruning, partitioning with a required filter, clustering, incremental MERGE and a materialized view cut bytes, runtime and cost by more than 99%.'], ar:['من 3 ساعات إلى 40 دقيقة','التقرير كان يقرأ 2.4 تيرابايت. اختيار الأعمدة، والتقسيم مع فلتر إلزامي، والتجميع، وMERGE التدريجي، وMaterialized View خفّضت البيانات المقروءة والوقت والتكلفة بأكثر من 99%.'], act:[[300, () => fire('#none')], ...['cols','part','clus','inc','mv'].map((k, i) => [1000 + i * 900, () => fire(`[data-o="${k}"]`)])]},
 {v:'composer', en:['Failure is designed for','Dataflow loses worker capacity: Airflow retries with exponential backoff and a fallback zone. Then reconciliation finds 0.28% missing rows: gold is not overwritten, dashboards keep the last good numbers, and on-call is paged.'], ar:['الفشل محسوب له','Dataflow يفقد سعة الخوادم، فيعيد Airflow المحاولة بتأخير متزايد ومنطقة بديلة. بعدها يكتشف فحص المطابقة نقص 0.28% من الصفوف، فما تُحدَّث طبقة gold، وتبقى التقارير على آخر أرقام صحيحة، ويُنبَّه المناوب.'], act:[[800, () => fire('#fail')]]},
 {v:'stream', en:['Event time, not arrival time','Sensor events arrive out of order. Windows use event time; the watermark decides when a window is complete. A late event inside allowed lateness updates the result; one beyond it goes to dead-letter, never silently lost.'], ar:['وقت الحدث وليس وقت الوصول','أحداث الحساسات توصل بغير ترتيب. النوافذ تعتمد على وقت الحدث، والـ watermark يحدد متى تكتمل النافذة. الحدث المتأخر ضمن الحد المسموح يحدّث النتيجة، واللي يتجاوزه يروح لجدول dead-letter وما يضيع.'], act:[[1200, () => fire('#late')], [3000, () => fire('#late')]]},
 {v:'quality', en:['Quality gates before publish','Eight checks run before gold is published. Reconciliation against Oracle fails, so promotion is blocked. Lineage shows exactly which tables and dashboards would be affected.'], ar:['بوابات جودة قبل النشر','ثمانية فحوص تشتغل قبل نشر طبقة gold. فحص المطابقة مع Oracle يفشل، فيتوقف النشر. والـ lineage يوضح بالضبط أي جداول وتقارير بتتأثر.'], act:[[800, () => fire('#dqrun')], [3600, () => fire('#lin [data-n="raw"]')]]},
 {v:'security', en:['Security inside the warehouse','The same SELECT returns different data per role: policy tags mask national ID, phone and IBAN; a row access policy limits finance and vendors to Riyadh. Enforced in BigQuery, not in the BI tool.'], ar:['الأمان داخل المستودع','نفس الاستعلام يرجّع بيانات مختلفة حسب الدور: Policy Tags تحجب الهوية والجوال والآيبان، وسياسة صفوف تقصر المالية والمورد على الرياض. والتطبيق داخل BigQuery نفسه، مو في أداة التقارير.'], act:[[900, () => fire('[data-r="an"]')], [2300, () => fire('[data-r="fin"]')], [3700, () => fire('[data-r="ven"]')]]},
 {v:'finops', en:['Cost and delivery as code','Cost is tracked per pipeline label; slots are reserved for the nightly peak. Every change ships through Git, tests, dry runs and Terraform. Nothing is clicked into production.'], ar:['التكلفة والتسليم ككود','التكلفة تُتابع لكل خط بعلامة pipeline، والـ slots محجوزة لذروة الليل. وكل تغيير يمر عبر Git والاختبارات والتشغيل التجريبي وTerraform. ما فيه شي يتعدّل يدويًا في الإنتاج.'], act:[]}
];
let tStep = -1, tTimers = [];
const fire = sel => { const el = document.querySelector(sel); if(!el) return; if(el.matches('input[type=checkbox]')){ el.click(); } else if(el.closest('svg')){ el.dispatchEvent(new MouseEvent('click', {bubbles: true})); } else el.click(); };
function tourUI(){
 let t = document.getElementById('tour');
 if(tStep < 0){ t && t.remove(); return; }
 if(!t){ t = document.createElement('div'); t.id = 'tour'; t.className = 'tour'; document.body.appendChild(t); }
 const ar = window.I18N && I18N.lang === 'ar', s = TOUR[tStep], c = ar ? s.ar : s.en;
 t.dir = ar ? 'rtl' : 'ltr';
 t.innerHTML = `<div class="tdots">${TOUR.map((_, i) => `<i class="${i === tStep ? 'on' : i < tStep ? 'done' : ''}"></i>`).join('')}</div><div class="tstep">${ar ? 'الخطوة' : 'Step'} ${tStep + 1} / ${TOUR.length}</div><h3>${c[0]}</h3><p>${c[1]}</p><div class="btns"><button id="tPrev" ${tStep === 0 ? 'disabled' : ''}>${ar ? 'السابق' : 'Back'}</button><button class="pri" id="tNext">${tStep === TOUR.length - 1 ? (ar ? 'إنهاء' : 'Finish') : (ar ? 'التالي' : 'Next')}</button><button id="tEnd" aria-label="${ar ? 'إغلاق' : 'Close'}">✕</button></div>`;
 t.querySelector('#tPrev').onclick = () => goStep(tStep - 1);
 t.querySelector('#tNext').onclick = () => goStep(tStep + 1 < TOUR.length ? tStep + 1 : -1);
 t.querySelector('#tEnd').onclick = () => goStep(-1);
}
function goStep(i){
 tTimers.forEach(clearTimeout); tTimers = []; tStep = i; tourUI(); if(i < 0) return;
 const s = TOUR[i];
 if(location.hash.slice(1) !== s.v) location.hash = s.v; else route();
 s.act.forEach(([ms, f]) => tTimers.push(setTimeout(f, RM() ? 100 : ms + 300)));
}
$('#tourBtn').addEventListener('click', () => goStep(tStep < 0 ? 0 : -1));
addEventListener('keydown', e => { if(tStep < 0) return; if(e.key === 'ArrowRight' || e.key === 'PageDown') goStep(Math.min(TOUR.length - 1, tStep + 1)); if(e.key === 'ArrowLeft' || e.key === 'PageUp') goStep(Math.max(0, tStep - 1)); if(e.key === 'Escape') goStep(-1); });
const setTheme = t => { if(t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; try { localStorage.setItem('tadfuq.theme', t || ''); } catch(e) {} };
try { const t = localStorage.getItem('tadfuq.theme'); if(t) setTheme(t); } catch(e) {}
$('#themeBtn').addEventListener('click', () => { const dark = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches); setTheme(dark ? 'light' : 'dark'); route(); });
window.AppRoute = () => { navHTML(); route(); tourUI(); };
}
