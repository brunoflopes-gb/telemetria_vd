/**
 * Sincroniza todos os arquivos deste projeto Apps Script
 * para o repositório configurado nas Propriedades do Script.
 */
function sincronizarComGitHub() {
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty('GITHUB_TOKEN');
  const owner = props.getProperty('GITHUB_OWNER');
  const repo = props.getProperty('GITHUB_REPO');
  const branch = props.getProperty('GITHUB_BRANCH') || 'main';

  if (!token || !owner || !repo) {
    throw new Error('Configure GITHUB_TOKEN, GITHUB_OWNER e GITHUB_REPO em Configurações do Projeto > Propriedades do script.');
  }

  const scriptId = ScriptApp.getScriptId();
  const exportUrl = 'https://script.google.com/feeds/download/export?id=' + scriptId + '&format=json';

  const driveResponse = UrlFetchApp.fetch(exportUrl, {
    method: 'get',
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true
  });

  if (driveResponse.getResponseCode() !== 200) {
    throw new Error('Erro ao exportar arquivos (' + driveResponse.getResponseCode() + '): ' + driveResponse.getContentText());
  }

  const files = JSON.parse(driveResponse.getContentText()).files || [];
  const dataHora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  let atualizados = 0;

  files.forEach(function(file) {
    const ext = file.type === 'server_js' ? '.gs' : (file.type === 'html' ? '.html' : '.json');
    const cleanName = file.name.replace(/\.(gs|html|json)$/gi, '');
    const filePath = 'src/' + cleanName + ext;
    const contentBase64 = Utilities.base64Encode(Utilities.newBlob(file.source).getBytes());

    const ghUrl = 'https://api.github.com/repos/' + owner + '/' + repo + '/contents/' + filePath;
    const headers = {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };

    const getRes = UrlFetchApp.fetch(ghUrl + '?ref=' + branch, {
      method: 'get',
      headers: headers,
      muteHttpExceptions: true
    });

    let sha = null;
    if (getRes.getResponseCode() === 200) {
      const existing = JSON.parse(getRes.getContentText());
      sha = existing.sha;
      const existingContent = existing.content.replace(/\n/g, '');
      if (existingContent === contentBase64) {
        Logger.log('Sem alterações: ' + filePath);
        return;
      }
    }

    const payload = {
      message: 'chore: sync ' + cleanName + ext + ' (' + dataHora + ')',
      content: contentBase64,
      branch: branch
    };
    if (sha) payload.sha = sha;

    const putRes = UrlFetchApp.fetch(ghUrl, {
      method: 'put',
      contentType: 'application/json',
      headers: headers,
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    const code = putRes.getResponseCode();
    if (code === 200 || code === 201) {
      atualizados++;
      Logger.log('Sincronizado com sucesso: ' + filePath);
    } else {
      throw new Error('Erro ao enviar ' + filePath + ' (' + code + '): ' + putRes.getContentText());
    }
  });

  Logger.log('Sincronização finalizada! Arquivos atualizados: ' + atualizados);
}
