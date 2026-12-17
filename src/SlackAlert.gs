const SLACK_OWNER_PADRAO = 'U021VMF7C30';

function agendarDisparoDiario0930() {
  const nomeFuncao = 'dispararAlertasDiariosBQ';

  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (trigger.getHandlerFunction() === nomeFuncao) {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  ScriptApp.newTrigger(nomeFuncao)
    .timeBased()
    .everyDays(1)
    .atHour(9)
    .nearMinute(30)
    .inTimezone('America/Sao_Paulo')
    .create();

  Logger.log('Agendamento diário oficial ativado para ~09:30!');
}

function removerAgendamentoSlack() {
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (trigger.getHandlerFunction() === 'dispararAlertasDiariosBQ') {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  Logger.log('Agendamento do Slack removido.');
}

function dispararAlertasDiariosBQ() {
  const sqlAlertasHoje = `
    SELECT
      id_tabela,
      status,
      origem_bloco,
      titulo_regra,
      diagnostico,
      valor_encontrado,
      valor_esperado,
      query_investigacao,
      slack_owner_id
    FROM \`ssdx-vd-inteligencia-canal.selfservice_vd.tb_data_quality_detalhes\`
    WHERE dt_referencia = CURRENT_DATE('America/Sao_Paulo')
      AND status IN ('ALERTA', 'CRITICO')
    ORDER BY
      CASE status WHEN 'CRITICO' THEN 1 ELSE 2 END,
      id_tabela ASC
  `;

  const alertas = executarQueryBQ_(sqlAlertasHoje);

  if (!alertas || alertas.length === 0) {
    Logger.log('Nenhum alerta ou erro crítico hoje. Nenhuma mensagem enviada ao Slack.');
    return 'Sem alertas hoje.';
  }

  alertas.forEach(function(row) {
    enviarAlertaSlackManual({
      tabela: row.id_tabela,
      status: row.status,
      origemBloco: row.origem_bloco,
      titulo: row.titulo_regra,
      diag: row.diagnostico,
      encontrado: row.valor_encontrado,
      esperado: row.valor_esperado,
      sql: row.query_investigacao,
      ownerId: row.slack_owner_id || SLACK_OWNER_PADRAO
    });
    Utilities.sleep(800);
  });

  Logger.log('Disparo concluído! Total de alertas enviados: ' + alertas.length);
  return 'Enviados ' + alertas.length + ' alertas.';
}

function enviarAlertaSlackManual(alerta) {
  const webhookUrl = PropertiesService.getScriptProperties().getProperty('SLACK_WEBHOOK_URL');
  if (!webhookUrl) {
    throw new Error('Configure SLACK_WEBHOOK_URL em Configurações do Projeto > Propriedades do script.');
  }

  const emoji = alerta.status === 'CRITICO' ? '🔴' : '🟡';
  const cabecalho = emoji + ' [' + alerta.status + ' | ' + alerta.origemBloco + '] ' + alerta.tabela;
  const regra = String(alerta.titulo || 'Sem título');
  const diagnostico = String(alerta.diag || 'Sem diagnóstico');
  const encontrado = String(alerta.encontrado || '-');
  const esperado = String(alerta.esperado || '-');
  const sql = String(alerta.sql || 'SELECT 1;');

  const mensagemCompleta = [
    '*' + cabecalho + '*',
    '',
    '📋 *Regra:* ' + regra,
    '🔍 *Diagnóstico:* ' + diagnostico,
    '📊 *Encontrado:* ' + encontrado + '  |  🎯 *Esperado:* ' + esperado,
    '',
    '💻 *Query de Investigação (BigQuery):*',
    '```' + sql + '```'
  ].join('\n');

  const payload = {
    texto: mensagemCompleta,
    cabecalho: cabecalho,
    responsavel: alerta.ownerId || SLACK_OWNER_PADRAO,
    regra: regra,
    diagnostico: diagnostico,
    encontrado: encontrado,
    esperado: esperado,
    sql: sql
  };

  const res = UrlFetchApp.fetch(webhookUrl, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  if (res.getResponseCode() !== 200) {
    throw new Error('Erro Slack (' + res.getResponseCode() + '): ' + res.getContentText());
  }

  Logger.log('Alerta enviado com sucesso para o Slack: ' + regra);
  return 'Alerta enviado com sucesso para o Slack!';
}
