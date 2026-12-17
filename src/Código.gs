const BQ_PROJECT_ID = 'ssdx-vd-inteligencia-canal';
const BQ_DATASET = 'selfservice_vd';
const CACHE_KEY_DQ = 'DQ_VD_DADOS_V2';
const CACHE_TTL_SEGUNDOS = 300;

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Data Quality VD • Observabilidade')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function executarQueryBQ_(sql) {
  const request = {
    query: sql,
    useLegacySql: false
  };
  let response = BigQuery.Jobs.query(request, BQ_PROJECT_ID);
  const jobId = response.jobReference.jobId;
  let sleepMs = 500;

  while (!response.jobComplete) {
    Utilities.sleep(sleepMs);
    sleepMs = Math.min(sleepMs * 2, 4000);
    response = BigQuery.Jobs.getQueryResults(BQ_PROJECT_ID, jobId);
  }

  if (!response.rows || response.rows.length === 0) return [];

  const fields = response.schema.fields.map(function(f) { return f.name; });
  return response.rows.map(function(row) {
    const obj = {};
    row.f.forEach(function(cell, i) {
      obj[fields[i]] = cell.v;
    });
    return obj;
  });
}

function obterDadosTelemetria(forcarAtualizacao) {
  const cache = CacheService.getScriptCache();
  if (!forcarAtualizacao) {
    const cached = cache.get(CACHE_KEY_DQ);
    if (cached) return JSON.parse(cached);
  }

  const sqlResumo = `
    SELECT
      CAST(dt_referencia AS STRING) AS dt_referencia,
      id_tabela,
      nome_tabela_completo,
      camada,
      cod_ciclo_monitorado,
      status_geral,
      qtd_regras_ok,
      qtd_regras_alerta,
      qtd_regras_critico,
      FORMAT_TIMESTAMP('%d/%m/%Y %H:%M', ts_ultima_atualizacao, 'America/Sao_Paulo') AS ts_ultima_atualizacao_fmt,
      horas_desde_update,
      qtd_linhas_total,
      qtd_particoes,
      gb_logico,
      gb_faturavel,
      CAST(vlr_gmv_ciclo AS FLOAT64) AS vlr_gmv_ciclo,
      qtd_pedidos_ciclo,
      qtd_cpfs_ativos_ciclo,
      qtd_skus_ciclo
    FROM \`${BQ_PROJECT_ID}.${BQ_DATASET}.tb_data_quality_resumo\`
    WHERE dt_referencia >= DATE_SUB(CURRENT_DATE('America/Sao_Paulo'), INTERVAL 15 DAY)
    ORDER BY id_tabela ASC, dt_referencia DESC
  `;

  const sqlDetalhes = `
    SELECT
      id_tabela,
      categoria,
      origem_bloco,
      cod_regra,
      titulo_regra,
      status,
      valor_encontrado,
      valor_esperado,
      diagnostico,
      query_investigacao,
      slack_owner_id
    FROM \`${BQ_PROJECT_ID}.${BQ_DATASET}.tb_data_quality_detalhes\`
    WHERE dt_referencia = (
      SELECT MAX(dt_referencia)
      FROM \`${BQ_PROJECT_ID}.${BQ_DATASET}.tb_data_quality_detalhes\`
    )
    ORDER BY
      CASE status WHEN 'CRITICO' THEN 1 WHEN 'ALERTA' THEN 2 WHEN 'INFO' THEN 3 ELSE 4 END,
      categoria ASC
  `;

  const resumos = executarQueryBQ_(sqlResumo);
  const detalhes = executarQueryBQ_(sqlDetalhes);

  const mapa = {};
  resumos.forEach(function(r) {
    const item = {
      dt_referencia: r.dt_referencia,
      cod_ciclo_monitorado: Number(r.cod_ciclo_monitorado || 0),
      status_geral: r.status_geral || 'OK',
      qtd_regras_ok: Number(r.qtd_regras_ok || 0),
      qtd_regras_alerta: Number(r.qtd_regras_alerta || 0),
      qtd_regras_critico: Number(r.qtd_regras_critico || 0),
      ts_ultima_atualizacao_fmt: r.ts_ultima_atualizacao_fmt || '-',
      horas_desde_update: Number(r.horas_desde_update || 0),
      qtd_linhas_total: Number(r.qtd_linhas_total || 0),
      qtd_particoes: Number(r.qtd_particoes || 0),
      gb_logico: Number(r.gb_logico || 0),
      gb_faturavel: Number(r.gb_faturavel || 0),
      vlr_gmv_ciclo: Number(r.vlr_gmv_ciclo || 0),
      qtd_pedidos_ciclo: Number(r.qtd_pedidos_ciclo || 0),
      qtd_cpfs_ativos_ciclo: Number(r.qtd_cpfs_ativos_ciclo || 0),
      qtd_skus_ciclo: Number(r.qtd_skus_ciclo || 0)
    };

    if (!mapa[r.id_tabela]) {
      mapa[r.id_tabela] = {
        id: r.id_tabela,
        nomeCompleto: r.nome_tabela_completo,
        camada: r.camada,
        atual: item,
        historico: [],
        regras: []
      };
    }
    mapa[r.id_tabela].historico.push(item);
  });

  detalhes.forEach(function(d) {
    if (mapa[d.id_tabela]) {
      mapa[d.id_tabela].regras.push(d);
    }
  });

  const resultado = {
    geradoEm: Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'),
    tabelas: Object.keys(mapa).map(function(k) { return mapa[k]; })
  };

  try {
    cache.put(CACHE_KEY_DQ, JSON.stringify(resultado), CACHE_TTL_SEGUNDOS);
  } catch (e) {}

  return resultado;
}
