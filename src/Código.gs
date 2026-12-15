const BQ_CONFIG = {
  projectId: 'ssdx-vd-inteligencia-canal',
  dataset: 'selfservice_vd',
  cacheKey: 'TELEMETRIA_VD_PAYLOAD_V1',
  cacheSeconds: 300
};

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Telemetria VD • Observabilidade de Dados')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function obterDadosTelemetria(forcarAtualizacao) {
  const cache = CacheService.getScriptCache();

  if (!forcarAtualizacao) {
    const cached = cache.get(BQ_CONFIG.cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  const sqlResumo = `
    SELECT
      CAST(dt_referencia AS STRING) AS dt_referencia,
      FORMAT_TIMESTAMP('%d/%m/%Y %H:%M', ts_execucao, 'America/Sao_Paulo') AS ts_execucao_fmt,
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
    FROM \`ssdx-vd-inteligencia-canal.selfservice_vd.tb_telemetria_resumo\`
    WHERE dt_referencia >= DATE_SUB(CURRENT_DATE('America/Sao_Paulo'), INTERVAL 30 DAY)
    ORDER BY dt_referencia DESC, id_tabela ASC
  `;

  const sqlDetalhes = `
    SELECT
      CAST(dt_referencia AS STRING) AS dt_referencia,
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
    FROM \`ssdx-vd-inteligencia-canal.selfservice_vd.tb_telemetria_detalhes\`
    WHERE dt_referencia >= DATE_SUB(CURRENT_DATE('America/Sao_Paulo'), INTERVAL 30 DAY)
    QUALIFY ROW_NUMBER() OVER (PARTITION BY id_tabela, cod_regra ORDER BY dt_referencia DESC, ts_execucao DESC) = 1
    ORDER BY
      CASE status WHEN 'CRITICO' THEN 1 WHEN 'ALERTA' THEN 2 ELSE 3 END,
      categoria ASC,
      cod_regra ASC
  `;

  const linhasResumo = executarQueryBQ_(sqlResumo);
  const linhasDetalhes = executarQueryBQ_(sqlDetalhes);

  const tabelasMap = {};

  linhasResumo.forEach(function(r) {
    if (!tabelasMap[r.id_tabela]) {
      tabelasMap[r.id_tabela] = {
        id: r.id_tabela,
        nomeCompleto: r.nome_tabela_completo,
        camada: r.camada,
        atual: r,
        historico: [],
        regras: []
      };
    }
    tabelasMap[r.id_tabela].historico.push(r);
  });

  linhasDetalhes.forEach(function(d) {
    if (tabelasMap[d.id_tabela]) {
      tabelasMap[d.id_tabela].regras.push(d);
    }
  });

  const payload = {
    geradoEm: Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm:ss'),
    tabelas: Object.keys(tabelasMap).map(function(k) { return tabelasMap[k]; })
  };

  try {
    cache.put(BQ_CONFIG.cacheKey, JSON.stringify(payload), BQ_CONFIG.cacheSeconds);
  } catch (e) {
    Logger.log('Aviso cache: ' + e.message);
  }

  return payload;
}

function executarQueryBQ_(sql) {
  const request = {
    query: sql,
    useLegacySql: false,
    timeoutMs: 30000
  };

  let queryResults = BigQuery.Jobs.query(request, BQ_CONFIG.projectId);
  const jobId = queryResults.jobReference.jobId;

  let sleepMs = 500;
  while (!queryResults.jobComplete) {
    Utilities.sleep(sleepMs);
    sleepMs = Math.min(sleepMs * 2, 2000);
    queryResults = BigQuery.Jobs.getQueryResults(BQ_CONFIG.projectId, jobId);
  }

  if (!queryResults.rows || queryResults.rows.length === 0) {
    return [];
  }

  const fields = queryResults.schema.fields;
  return queryResults.rows.map(function(row) {
    const obj = {};
    row.f.forEach(function(cell, i) {
      const field = fields[i];
      let val = cell.v;
      if (val !== null && val !== undefined) {
        if (field.type === 'INTEGER' || field.type === 'INT64') {
          val = parseInt(val, 10);
        } else if (field.type === 'FLOAT' || field.type === 'FLOAT64' || field.type === 'NUMERIC') {
          val = parseFloat(val);
        }
      }
      obj[field.name] = val;
    });
    return obj;
  });
}
