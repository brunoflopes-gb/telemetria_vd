/**
 * Telemetria VD - Mockup Interativo teste (SPA Master-Detail)
 * Runtime: V8
 */

const CACHE_TTL_SECONDS = 300; // 5 minutos no modo mockup

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Telemetria VD | Data Quality')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Retorna os dados da Página Inicial (Visão Geral)
 * @param {boolean} forceRefresh - Se true, ignora o cache
 */
function getDashboardOverview(forceRefresh) {
  const cache = CacheService.getScriptCache();
  const cacheKey = 'TELEMETRIA_VD_OVERVIEW_MOCK_V1';

  if (!forceRefresh) {
    const cached = cache.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  }

  // Pequena pausa para demonstrar o Skeleton Screen no frontend
  Utilities.sleep(450);

  const payload = {
    ultimaColeta: '07/12/2026 12:38',
    modoMock: true,
    tabelas: [
      {
        id: 'tb_vd_revendedor_gb_unificado',
        camada: 'sensitive-trusted.revendedor',
        nome: 'tb_vd_revendedor_gb_unificado',
        descricao: 'Base unificada de revendedores BOT e EUD por ciclo',
        ultimaAtualizacao: 'Hoje, 08:14',
        slaStatus: 'OK',
        duplicidades: 0,
        volumetriaAtual: '64.839.513',
        variacaoD1: '+0,42%',
        variacaoStatus: 'OK',
        completude: '99,94%',
        completudeStatus: 'OK',
        regrasTotal: 6,
        regrasComAlerta: 2,
        statusGeral: 'ALERTA'
      },
      {
        id: 'tb_indicadores_loja_vd_franquias',
        camada: 'refined-zone.franqueado',
        nome: 'tb_indicadores_loja_vd_franquias',
        descricao: 'Indicadores consolidados de Loja e VD por franquia/CP',
        ultimaAtualizacao: 'Hoje, 07:48',
        slaStatus: 'OK',
        duplicidades: 142,
        volumetriaAtual: '117.333.189',
        variacaoD1: '-14,8%',
        variacaoStatus: 'CRITICO',
        completude: '98,10%',
        completudeStatus: 'ALERTA',
        regrasTotal: 4,
        regrasComAlerta: 2,
        statusGeral: 'CRITICO'
      },
      {
        id: 'tb_cupom_vd',
        camada: 'sensitive-trusted.sellout',
        nome: 'tb_cupom_vd',
        descricao: 'Cupons e itens de venda direta válidos (Gera BOT / VD+)',
        ultimaAtualizacao: 'Hoje, 07:12',
        slaStatus: 'OK',
        duplicidades: 0,
        volumetriaAtual: '47.600.375',
        variacaoD1: '+1,85%',
        variacaoStatus: 'OK',
        completude: '100,00%',
        completudeStatus: 'OK',
        regrasTotal: 4,
        regrasComAlerta: 0,
        statusGeral: 'OK'
      },
      {
        id: 'tb_gi_vd_base',
        camada: 'refined-zone.franqueado',
        nome: 'tb_gi_vd_base',
        descricao: 'Base gerencial de ativas e base ativa VD',
        ultimaAtualizacao: '05/12/2026 10:38',
        slaStatus: 'CRITICO',
        duplicidades: 0,
        volumetriaAtual: '64.838.560',
        variacaoD1: '0,00%',
        variacaoStatus: 'ALERTA',
        completude: '99,99%',
        completudeStatus: 'OK',
        regrasTotal: 3,
        regrasComAlerta: 1,
        statusGeral: 'CRITICO'
      }
    ]
  };

  cache.put(cacheKey, JSON.stringify(payload), CACHE_TTL_SECONDS);
  return payload;
}

/**
 * Retorna o raio-X específico de uma tabela (Tela 2 - Drill-down)
 * @param {string} tableId
 */
function getTableDetails(tableId) {
  Utilities.sleep(350);

  const mockDatabase = {
    'tb_vd_revendedor_gb_unificado': {
      id: 'tb_vd_revendedor_gb_unificado',
      camada: 'sensitive-trusted.revendedor',
      nome: 'tb_vd_revendedor_gb_unificado',
      ultimaAtualizacao: '07/12/2026 08:14:22',
      statusGeral: 'ALERTA',
      resumoExecutivo: 'Carga dos últimos 4 ciclos concluída dentro do SLA e sem duplicidades na chave (ciclo + cpf). Atenção para 2 alertas de regra de negócio: divergência residual na soma por marcas e presença de valor sentinela 999999.',
      metricaGraficoTitulo: 'Revendedoras Ativas VD (Últimos 15 dias)',
      metricaGraficoUnidade: 'mil',
      thresholdMinimo: 27000,
      datas15d: ['23/11','24/11','25/11','26/11','27/11','28/11','29/11','30/11','01/12','02/12','03/12','04/12','05/12','06/12','07/12'],
      serie15d: [27420, 27510, 27590, 27630, 27680, 27710, 27490, 27760, 27810, 27845, 27870, 27895, 27915, 27930, 27952],
      regrasEspecificas: [
        {
          categoria: 'Unicidade',
          regra: 'Chave Primária (cod_ciclo_gb + cpf_pessoa)',
          valorAtual: '0 duplicados',
          valorEsperado: '0',
          status: 'OK',
          diagnostico: 'Nenhum fan-out detectado nos joins de segmentação, bloqueio ou tombamento.'
        },
        {
          categoria: 'Integridade',
          regra: 'Origem de Cadastro = "ERRO"',
          valorAtual: '0 registros',
          valorEsperado: '0',
          status: 'OK',
          diagnostico: 'Todos os CPFs possuem vínculo válido em BOT ou EUD.'
        },
        {
          categoria: 'Regra de Negócio',
          regra: 'Sentinela 999999 em cod_ciclo_inicio_gb',
          valorAtual: '38 registros',
          valorEsperado: '0',
          status: 'ALERTA',
          diagnostico: 'CPFs sem ciclo de início em BOT e EUD receberam fallback 999999 na tmp_base_inicial.'
        },
        {
          categoria: 'Financeiro',
          regra: 'Reconciliação PVR (GB vs. Soma das 6 Marcas)',
          valorAtual: 'Dif. R$ 1.420,50',
          valorEsperado: 'R$ 0,00',
          status: 'ALERTA',
          diagnostico: 'Possível nova cod_un_negocio não mapeada no UNION ALL da tmp_vendas_marca_bot_eud.'
        },
        {
          categoria: 'Tombamento VDF',
          regra: 'Ciclos >= 202513 com flg_tombamento_vdf = 1',
          valorAtual: '100% conforme',
          valorEsperado: '100%',
          status: 'OK',
          diagnostico: 'Regra de tombamento geral aplicada corretamente.'
        },
        {
          categoria: 'Coerência',
          regra: 'Ativas (flg_ativas_gb = 1) com qt_pedidos_gb > 0',
          valorAtual: '100% conforme',
          valorEsperado: '100%',
          status: 'OK',
          diagnostico: 'Join com tmp_vendas_bot_eud_qtd_pedidos íntegro.'
        }
      ],
      comparativoCrossTable: [
        { tabela: 'tb_vd_revendedor_gb_unificado (Atual)', ativasVd: 27952158, baseAtivaVd: 64839513, gmvVd: 0, divergencia: false },
        { tabela: 'tb_gi_vd_base', ativasVd: 27892003, baseAtivaVd: 64838560, gmvVd: 0, divergencia: true },
        { tabela: 'tb_ciclo_vd_franquias', ativasVd: 27891972, baseAtivaVd: 64838462, gmvVd: 47598130560, divergencia: true }
      ]
    },

    'tb_indicadores_loja_vd_franquias': {
      id: 'tb_indicadores_loja_vd_franquias',
      camada: 'refined-zone.franqueado',
      nome: 'tb_indicadores_loja_vd_franquias',
      ultimaAtualizacao: '07/12/2026 07:48:11',
      statusGeral: 'CRITICO',
      resumoExecutivo: 'Detectadas 142 chaves duplicadas no dia de hoje e queda abrupta na quantidade de CPs com receita VD nos últimos 2 dias.',
      metricaGraficoTitulo: 'Qtd. de CPs com Receita VD (Últimos 15 dias)',
      metricaGraficoUnidade: 'CPs',
      thresholdMinimo: 300,
      datas15d: ['23/11','24/11','25/11','26/11','27/11','28/11','29/11','30/11','01/12','02/12','03/12','04/12','05/12','06/12','07/12'],
      serie15d: [373, 374, 374, 374, 373, 369, 340, 373, 374, 374, 373, 372, 364, 16, 162],
      regrasEspecificas: [
        {
          categoria: 'Unicidade',
          regra: 'Chave (dt_venda + cod_franquia + canal)',
          valorAtual: '142 duplicados',
          valorEsperado: '0',
          status: 'CRITICO',
          diagnostico: 'Duplicidade concentrada em 12 franquias migradas na última janela.'
        },
        {
          categoria: 'Volumetria',
          regra: 'CPs com Receita VD acima do piso mínimo',
          valorAtual: '162 CPs',
          valorEsperado: '>= 300 CPs',
          status: 'CRITICO',
          diagnostico: 'Queda de 55% em relação à média móvel de 15 dias.'
        },
        {
          categoria: 'Frescor',
          regra: 'Carga diária até 08:00',
          valorAtual: '07:48',
          valorEsperado: '<= 08:00',
          status: 'OK',
          diagnostico: 'Processamento concluído dentro da janela de SLA.'
        },
        {
          categoria: 'Financeiro',
          regra: 'GMV VD negativo ou nulo',
          valorAtual: '0 registros',
          valorEsperado: '0',
          status: 'OK',
          diagnostico: 'Sem anomalias de sinal nos valores financeiros.'
        }
      ],
      comparativoCrossTable: [
        { tabela: 'tb_indicadores_loja_vd_franquias (Atual)', ativasVd: 0, baseAtivaVd: 0, gmvVd: 47600373955, divergencia: false },
        { tabela: 'tb_franqueado_vendas_dia', ativasVd: 0, baseAtivaVd: 0, gmvVd: 47600374344, divergencia: false },
        { tabela: 'tb_cupom_vd', ativasVd: 0, baseAtivaVd: 0, gmvVd: 47600375550, divergencia: false }
      ]
    }
  };

  // Fallback genérico para as demais tabelas do mockup
  if (!mockDatabase[tableId]) {
    return {
      id: tableId,
      camada: 'trusted/refined',
      nome: tableId,
      ultimaAtualizacao: '07/12/2026 07:12:00',
      statusGeral: tableId === 'tb_gi_vd_base' ? 'CRITICO' : 'OK',
      resumoExecutivo: tableId === 'tb_gi_vd_base'
        ? 'Tabela sem atualização há 2 dias. Último processamento registrado em 05/12/2026.'
        : 'Todos os testes de integridade, frescor e volumetria aprovados sem ressalvas.',
      metricaGraficoTitulo: 'Volume de Registros Processados (Últimos 15 dias)',
      metricaGraficoUnidade: 'M',
      thresholdMinimo: 45,
      datas15d: ['23/11','24/11','25/11','26/11','27/11','28/11','29/11','30/11','01/12','02/12','03/12','04/12','05/12','06/12','07/12'],
      serie15d: [46.1, 46.2, 46.3, 46.5, 46.6, 46.7, 46.8, 46.9, 47.0, 47.1, 47.2, 47.3, 47.4, 47.5, 47.6],
      regrasEspecificas: [
        {
          categoria: 'Frescor',
          regra: 'Atualização D-0 concluída',
          valorAtual: tableId === 'tb_gi_vd_base' ? '05/12/2026' : 'Hoje, 07:12',
          valorEsperado: '07/12/2026',
          status: tableId === 'tb_gi_vd_base' ? 'CRITICO' : 'OK',
          diagnostico: tableId === 'tb_gi_vd_base' ? 'Job agendado não gravou partição de hoje.' : 'Carga executada normalmente.'
        },
        {
          categoria: 'Unicidade',
          regra: 'Ausência de duplicidades na chave',
          valorAtual: '0 duplicados',
          valorEsperado: '0',
          status: 'OK',
          diagnostico: 'Chave primária íntegra.'
        }
      ],
      comparativoCrossTable: []
    };
  }

  return mockDatabase[tableId];
}
