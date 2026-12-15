/**
 * Envia um alerta formatado para o Webhook do Slack configurado
 * em Configurações do Projeto > Propriedades do script (SLACK_WEBHOOK_URL).
 */
function enviarAlertaSlackManual(alerta) {
  const webhookUrl = PropertiesService.getScriptProperties().getProperty('SLACK_WEBHOOK_URL');
  if (!webhookUrl) {
    throw new Error('Configure SLACK_WEBHOOK_URL em Configurações do Projeto > Propriedades do script.');
  }

  const emoji = alerta.status === 'CRITICO' ? '🔴' : '🟡';
  const mencao = '<@U021VMF7C30>';

  const textoFormatado =
    emoji + ' *[' + alerta.status + ' | ' + alerta.origemBloco + '] ' + alerta.tabela + '*\n' +
    '*Responsável:* ' + mencao + '\n' +
    '*Regra:* ' + alerta.titulo + '\n' +
    '*Diagnóstico:* ' + alerta.diag + '\n' +
    '*Encontrado:* `' + alerta.encontrado + '` | *Esperado:* `' + alerta.esperado + '`\n' +
    '*Query de Investigação:*\n```' + alerta.sql + '```';

  const isWorkflow = webhookUrl.indexOf('/triggers/') !== -1;
  const payload = isWorkflow ? { texto: textoFormatado } : { text: textoFormatado };

  const res = UrlFetchApp.fetch(webhookUrl, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  if (res.getResponseCode() !== 200) {
    throw new Error('Erro Slack (' + res.getResponseCode() + '): ' + res.getContentText());
  }

  Logger.log('Alerta enviado com sucesso para o Slack!');
  return 'Alerta enviado com sucesso para o Slack!';
}

/**
 * Função de teste: dispara 1 mensagem de alerta para o seu Slack.
 */
function testarUmEnvioSlack() {
  enviarAlertaSlackManual({
    tabela: 'tb_pedido_gb',
    status: 'ALERTA',
    origemBloco: 'Fluxo GCP',
    titulo: 'Match Rate: Join com tb_faixa_fidelidade_calculada',
    diag: '2,15% dos pedidos do ciclo atual ficaram com segmentacao_calculada NULL.',
    encontrado: '97,85% match',
    esperado: '>= 99,00%',
    sql: "SELECT sistema_do_pedido, COUNT(DISTINCT cod_pedido) AS qtd FROM `ssdx-vd-inteligencia-canal.selfservice_vd.tb_pedido_gb` WHERE flg_ciclo_em_andamento = 'S' AND segmentacao_calculada IS NULL GROUP BY 1;"
  });
}
