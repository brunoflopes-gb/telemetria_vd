/**
 * Opcional: se quiser dar um nome para a versão antes de rodar manualmente,
 * altere o texto abaixo. Se deixar vazio '', ele usa a data e hora automaticamente.
 */
const DESCRICAO_VERSAO = '';

/**
 * Sincroniza os arquivos com o GitHub e cria automaticamente uma nova versão (Release v1, v2, v3...)
 * sempre que houver alteração em qualquer arquivo do projeto.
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

  // Calcula o próximo número de versão (v1, v2, v3...)
  const versaoAnterior = parseInt(props.getProperty('GITHUB_VERSION_NUM') || '0', 10);
  const novaVersaoNum = versaoAnterior + 1;
  const tagVersao = 'v' + novaVersaoNum;
  const tituloVersao = DESCRICAO_VERSAO ? (tagVersao + ' - ' + DESCRICAO_VERSAO) : (tagVersao + ' - Atualização ' + dataHora);

  const ghHeaders = {
    Authorization: 'Bearer ' + token,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28'
  };

  const arquivosAlterados = [];

  files.forEach(function(file) {
    const ext = file.type === 'server_js' ? '.gs' : (file.type === 'html' ? '.html' : '.json');
    const cleanName = file.name.replace(/\.(gs|html|json)$/gi, '');
    const filePath = 'src/' + cleanName + ext;
    const contentBase64 = Utilities.base64Encode(Utilities.newBlob(file.source).getBytes());

    const ghUrl = 'https://api.github.com/repos/' + owner + '/' + repo + '/contents/' + filePath;
    const getRes = UrlFetchApp.fetch(ghUrl + '?ref=' + branch, {
      method: 'get',
      headers: ghHeaders,
      muteHttpExceptions: true
    });

    let sha = null;
    if (getRes.getResponseCode() === 200) {
      const existing = JSON.parse(getRes.getContentText());
      sha = existing.sha;
      if (existing.content.replace(/\n/g, '') === contentBase64) {
        return; // Arquivo igual ao do GitHub, não gera commit à toa
      }
    }

    const payload = {
      message: tituloVersao + ' [' + cleanName + ext + ']',
      content: contentBase64,
      branch: branch
    };
    if (sha) payload.sha = sha;

    const putRes = UrlFetchApp.fetch(ghUrl, {
      method: 'put',
      contentType: 'application/json',
      headers: ghHeaders,
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    const code = putRes.getResponseCode();
    if (code === 200 || code === 201) {
      arquivosAlterados.push(filePath);
      Logger.log('Atualizado: ' + filePath);
    } else {
      throw new Error('Erro ao enviar ' + filePath + ' (' + code + '): ' + putRes.getContentText());
    }
  });

  // Só cria uma nova Release/Versão se pelo menos 1 arquivo mudou
  if (arquivosAlterados.length > 0) {
    props.setProperty('GITHUB_VERSION_NUM', String(novaVersaoNum));

    const releaseUrl = 'https://api.github.com/repos/' + owner + '/' + repo + '/releases';
    const releaseBody = '### Alterações registradas em ' + dataHora + '\n\n' +
      '**Arquivos atualizados:**\n' +
      arquivosAlterados.map(function(f) { return '- `' + f + '`'; }).join('\n');

    const releaseRes = UrlFetchApp.fetch(releaseUrl, {
      method: 'post',
      contentType: 'application/json',
      headers: ghHeaders,
      payload: JSON.stringify({
        tag_name: tagVersao,
        target_commitish: branch,
        name: tituloVersao,
        body: releaseBody
      }),
      muteHttpExceptions: true
    });

    if (releaseRes.getResponseCode() === 201) {
      Logger.log('Nova versão criada no GitHub: ' + tituloVersao);
    } else {
      Logger.log('Arquivos salvos nos Commits. Aviso na Release: ' + releaseRes.getContentText());
    }
  } else {
    Logger.log('Nenhuma alteração detectada desde a última versão.');
  }
}
