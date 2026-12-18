import { useState } from 'react';
import {
  Paper, Group, Button, Stack, Alert, Loader, Text,
  NumberInput, Card, SimpleGrid, SegmentedControl, Table, Box, Grid, Tooltip,
} from '@mantine/core';
import { useApiQuery } from '../../hooks/useApiQuery';
import { JsonViewer } from '../../components/JsonViewer';
import { DevInfo } from '../../components/DevInfo';
import { Breadcrumb } from '../../components/Breadcrumb';
import { DateInputBR } from '../../components/DateInputBR';
import { TabelaPadrao } from '../../components/TabelaPadrao';
import { ALINHAR } from '../../components/tabelaAlinhamento';
import { formatarData } from '../../utils/formatters';
import { formatarNumeroBR, formatarPctBR, CartaoNumero, Secao } from '../../utils/relatorios';
import { iconeAlerta } from '../../utils/alertas';

type Resposta = {
  tipo_relatorio: 'mes_ano' | 'intervalo_datas';
  data_inicio: string;
  data_fim: string;
  ano: number | null;
  mes: number | null;

  atendimentos_agendados: number;
  media_agendados_por_dia: number;
  atendimentos_realizados: number;
  media_realizados_por_dia: number;
  faltas_desmarcacoes: number;
  media_faltas_desmarcacoes_por_dia: number;
  sem_frequencia: number;
  inconsistentes: number;

  faltas_justificadas: number;
  media_faltas_justificadas_por_dia: number;
  faltas_nao_justificadas: number;
  media_faltas_nao_justificadas_por_dia: number;
  total_desmarcacoes: number;
  media_desmarcacoes_por_dia: number;

  acolhimentos_agendados: number;
  media_acolhimentos_agendados_por_dia: number;
  acolhimentos_realizados: number;
  media_acolhimentos_realizados_por_dia: number;

  pacientes_agendados: number;
  pacientes_atendidos: number;
  media_atendimentos_por_paciente: number;

  pacientes_alta: number;
  pacientes_cancelados: number;
  pacientes_fila_espera: number;
  pacientes_outro_local: number;

  sexo_feminino: number;
  pct_sexo_feminino: number;
  sexo_masculino: number;
  pct_sexo_masculino: number;

  faixa_infantil: number;
  pct_faixa_infantil: number;
  faixa_adolescente: number;
  pct_faixa_adolescente: number;
  faixa_adulto: number;
  pct_faixa_adulto: number;
  faixa_idoso: number;
  pct_faixa_idoso: number;

  psicologos_atenderam: number;
  estagiarios_atenderam: number;
  docentes_atenderam: number;
  supervisores_atuaram: number;

  dias_uteis_usado: number;

  por_supervisor: SupervisorStats[];
};

type SupervisorStats = {
  supervisor_id: number;
  supervisor_nome: string;
  supervisor_funcao: string | null;
  pacientes_atendidos: number;
  pct_sexo_feminino: number | null;
  pct_sexo_masculino: number | null;
  pct_faixa_infantil: number | null;
  pct_faixa_adolescente: number | null;
  pct_faixa_adulto: number | null;
  pct_faixa_idoso: number | null;
  acolhimentos_agendados: number;
  acolhimentos_realizados: number;
  pct_efetividade_acolhimentos: number | null;
  pct_acolhidos: number | null;
};

// ---------- Formatação ----------

/**
 * Formata número no padrão brasileiro:
 *   42        → "42"
 *   65.3      → "65,3"
 *   1234.56   → "1.234,56"
 *   null/undef→ "0"
 */

// ---------- Componentes auxiliares ----------

// ---------- Componentes auxiliares do V2 ----------

function CartaoComMedia({
  rotulo,
  valor,
  media,
  cor = 'cenps.8',
}: {
  rotulo: string;
  valor: number;
  media: number | null | undefined;
  cor?: string;
}) {
  return (
    <Card withBorder>
      <SimpleGrid cols={2} spacing="xs">
        <Box>
          <Text size="xs" c="dimmed" tt="uppercase" fw={600} lh={1.15}>
            {rotulo}
          </Text>
          <Text size="xl" fw={700} c={cor} mt={4}>
            {formatarNumeroBR(valor)}
          </Text>
        </Box>
        <Box>
          <Text size="xs" c="dimmed" tt="uppercase" fw={600} lh={1.15}>
            Média/dia
          </Text>
          <Text size="xl" fw={700} c="dimmed" mt={4}>
            {media != null ? formatarNumeroBR(media) : '—'}
          </Text>
        </Box>
      </SimpleGrid>
    </Card>
  );
}

function CartaoSemFreqInconsist({
  semFrequencia,
  inconsistentes,
}: {
  semFrequencia: number;
  inconsistentes: number;
}) {
  return (
    <Card withBorder>
      <SimpleGrid cols={2} spacing="xs">
        <Box>
          <Text size="xs" c="dimmed" tt="uppercase" fw={600} lh={1.15}>
            Sem Freq.
          </Text>
          <Text size="xl" fw={700} c="yellow.8" mt={4}>
            {formatarNumeroBR(semFrequencia)}
          </Text>
        </Box>
        <Box>
          <Text size="xs" c="dimmed" tt="uppercase" fw={600} lh={1.15}>
            Inconsistentes
          </Text>
          <Text size="xl" fw={700} c="red.8" mt={4}>
            {formatarNumeroBR(inconsistentes)}
          </Text>
        </Box>
      </SimpleGrid>
    </Card>
  );
}

// ---------- Tela principal ----------

export function RelatorioEstatisticasMensais() {
  const [modo, setModo] = useState<'mes_ano' | 'intervalo_datas'>('mes_ano');

  // Modo: mês/ano
  const hoje = new Date();
  const [ano, setAno] = useState<number | ''>(hoje.getFullYear());
  const [mes, setMes] = useState<number | ''>(hoje.getMonth() + 1);

  // Modo: intervalo
  const [dataInicio, setDataInicio] = useState<string>('');
  const [dataFim, setDataFim] = useState<string>('');

  // Comum
  const [diasUteis, setDiasUteis] = useState<number | ''>('');

  // Só dispara após clicar em Consultar
  const [consulta, setConsulta] = useState<Record<string, unknown> | null>(null);
  const [mostrarMais, setMostrarMais] = useState(false);

  const { dados, carregando, erro, refetch } = useApiQuery<Resposta>(
    consulta ? '/relatorio/estatisticas-mensais' : null,
    consulta ?? undefined
  );

  function buscar() {
    const p: Record<string, unknown> = {};
    if (modo === 'mes_ano') {
      if (ano !== '') p.ano = ano;
      if (mes !== '') p.mes = mes;
    } else {
      if (dataInicio) p.data_inicio = dataInicio;
      if (dataFim) p.data_fim = dataFim;
    }
    if (diasUteis !== '') p.dias_uteis = diasUteis;
    setConsulta(p);
    refetch();
  }

  function limpar() {
    setConsulta(null);
    setDiasUteis('');
  }

  // Linhas consolidadas para a tabela (cópia para planilha)
  const linhasTabela: Array<{ grupo: string; metrica: string; valor: number | string }> =
    dados
      ? [
          // Cabeçalho informativo
          { grupo: 'Período', metrica: 'Data inicial', valor: formatarData(dados.data_inicio) },
          { grupo: 'Período', metrica: 'Data final', valor: formatarData(dados.data_fim) },
          { grupo: 'Período', metrica: 'Dias úteis', valor: dados.dias_uteis_usado },

          // 1. Atendimentos (v2 — partição)
          { grupo: 'Atendimentos', metrica: 'Atendimentos Agendados', valor: dados.atendimentos_agendados },
          { grupo: 'Atendimentos', metrica: 'Média agendados/dia', valor: dados.media_agendados_por_dia },
          { grupo: 'Atendimentos', metrica: 'Atendimentos Realizados', valor: dados.atendimentos_realizados },
          { grupo: 'Atendimentos', metrica: 'Média realizados/dia', valor: dados.media_realizados_por_dia },
          { grupo: 'Atendimentos', metrica: 'Faltas e Desmarcações', valor: dados.faltas_desmarcacoes },
          { grupo: 'Atendimentos', metrica: 'Média faltas-desmarc./dia', valor: dados.media_faltas_desmarcacoes_por_dia },
          { grupo: 'Atendimentos', metrica: 'Sem Frequência', valor: dados.sem_frequencia },
          { grupo: 'Atendimentos', metrica: 'Inconsistentes', valor: dados.inconsistentes },

          // 2. Faltas e Desmarcações
          { grupo: 'Faltas e Desmarcações', metrica: 'Faltas justificadas', valor: dados.faltas_justificadas },
          { grupo: 'Faltas e Desmarcações', metrica: 'Média faltas justif./dia', valor: dados.media_faltas_justificadas_por_dia },
          { grupo: 'Faltas e Desmarcações', metrica: 'Faltas não justificadas', valor: dados.faltas_nao_justificadas },
          { grupo: 'Faltas e Desmarcações', metrica: 'Média faltas não justif./dia', valor: dados.media_faltas_nao_justificadas_por_dia },
          { grupo: 'Faltas e Desmarcações', metrica: 'Desmarcações', valor: dados.total_desmarcacoes },
          { grupo: 'Faltas e Desmarcações', metrica: 'Média desmarcações/dia', valor: dados.media_desmarcacoes_por_dia },

          // 3. Acolhimentos
          { grupo: 'Acolhimentos', metrica: 'Agendados', valor: dados.acolhimentos_agendados },
          { grupo: 'Acolhimentos', metrica: 'Média agendados/dia', valor: dados.media_acolhimentos_agendados_por_dia },
          { grupo: 'Acolhimentos', metrica: 'Realizados', valor: dados.acolhimentos_realizados },
          { grupo: 'Acolhimentos', metrica: 'Média realizados/dia', valor: dados.media_acolhimentos_realizados_por_dia },

          // 4. Pacientes
          { grupo: 'Pacientes', metrica: 'Agendados', valor: dados.pacientes_agendados },
          { grupo: 'Pacientes', metrica: 'Atendidos no período', valor: dados.pacientes_atendidos },
          { grupo: 'Pacientes', metrica: 'Média atendimentos/paciente', valor: dados.media_atendimentos_por_paciente },

          // 5. Situação dos Pacientes
          { grupo: 'Situação dos Pacientes', metrica: 'Alta', valor: dados.pacientes_alta },
          { grupo: 'Situação dos Pacientes', metrica: 'Cancelados', valor: dados.pacientes_cancelados },
          { grupo: 'Situação dos Pacientes', metrica: 'Encam. Fila Espera', valor: dados.pacientes_fila_espera },
          { grupo: 'Situação dos Pacientes', metrica: 'Encam. Outro Local', valor: dados.pacientes_outro_local },

          // 6. Sexo
          { grupo: 'Sexo', metrica: 'Feminino', valor: dados.sexo_feminino },
          { grupo: 'Sexo', metrica: 'Feminino (%)', valor: dados.pct_sexo_feminino },
          { grupo: 'Sexo', metrica: 'Masculino', valor: dados.sexo_masculino },
          { grupo: 'Sexo', metrica: 'Masculino (%)', valor: dados.pct_sexo_masculino },

          // 7. Faixa Etária
          { grupo: 'Faixa Etária', metrica: 'Infantil', valor: dados.faixa_infantil },
          { grupo: 'Faixa Etária', metrica: 'Infantil (%)', valor: dados.pct_faixa_infantil },
          { grupo: 'Faixa Etária', metrica: 'Adolescente', valor: dados.faixa_adolescente },
          { grupo: 'Faixa Etária', metrica: 'Adolescente (%)', valor: dados.pct_faixa_adolescente },
          { grupo: 'Faixa Etária', metrica: 'Adulto', valor: dados.faixa_adulto },
          { grupo: 'Faixa Etária', metrica: 'Adulto (%)', valor: dados.pct_faixa_adulto },
          { grupo: 'Faixa Etária', metrica: 'Idoso', valor: dados.faixa_idoso },
          { grupo: 'Faixa Etária', metrica: 'Idoso (%)', valor: dados.pct_faixa_idoso },

          // 8. Profissionais
          { grupo: 'Profissionais', metrica: 'Psicólogos atenderam', valor: dados.psicologos_atenderam },
          { grupo: 'Profissionais', metrica: 'Estagiários atenderam', valor: dados.estagiarios_atenderam },
          { grupo: 'Profissionais', metrica: 'Docentes atenderam', valor: dados.docentes_atenderam },
          { grupo: 'Profissionais', metrica: 'Supervisores atuaram', valor: dados.supervisores_atuaram },
        ]
      : [];

  return (
    <Stack gap="md">
      {dados ? (
        <Breadcrumb
          items={[
            { label: 'Estatísticas Mensais', onClick: limpar },
            {
              label: (() => {
                const d1 = new Date(`${dados.data_inicio}T00:00:00`);
                const d2 = new Date(`${dados.data_fim}T00:00:00`);
                const diasCorridos = Math.round((d2.getTime() - d1.getTime()) / 86400000) + 1;
                const meses = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho',
                               'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
                const mesTexto = (dados.tipo_relatorio === 'mes_ano' && dados.mes && dados.ano)
                  ? ` - ${meses[dados.mes - 1]} de ${dados.ano}`
                  : '';
                return (
                  <>
                    {`${formatarData(dados.data_inicio)} a ${formatarData(dados.data_fim)} ` +
                      `(${diasCorridos} dias corridos - ${dados.dias_uteis_usado} dias úteis`}
                    <Tooltip label='Se o campo "Dias úteis" não for preenchido, todos os dias de segunda à sexta-feira serão considerados úteis!' withArrow withinPortal>
                      <span style={{ cursor: 'help' }}>*</span>
                    </Tooltip>
                    {`${mesTexto})`}
                  </>
                );
              })(),
            },
          ]}
        />
      ) : (
        <Breadcrumb items={[{ label: 'Estatísticas Mensais' }]} />
      )}
      <Grid gap="md">
        <Grid.Col span={{ base: 12, md: 6 }}>
          <Paper withBorder p="md" h="100%">
            <form onSubmit={(e) => { e.preventDefault(); buscar(); }}>
              <Stack gap="sm">
                <SegmentedControl
                  value={modo}
                  onChange={(v) => setModo(v as 'mes_ano' | 'intervalo_datas')}
                  data={[
                    { label: 'Ano / Mês', value: 'mes_ano' },
                    { label: 'Intervalo de datas', value: 'intervalo_datas' },
                  ]}
                />

                {modo === 'mes_ano' ? (
                  <Stack gap="sm">
                    <Group align="flex-end">
                      <NumberInput
                        label="Ano"
                        value={ano}
                        onChange={(v) => setAno(typeof v === 'number' ? v : '')}
                        min={2000}
                        max={2100}
                        w={130}
                      />
                      <NumberInput
                        label="Mês"
                        value={mes}
                        onChange={(v) => setMes(typeof v === 'number' ? v : '')}
                        min={1}
                        max={12}
                        w={100}
                      />
                      <NumberInput
                        label={
                          <Group gap={4} wrap="nowrap" component="span">
                            <span>Dias úteis (opcional)</span>
                            <Tooltip label='Se o campo "Dias úteis" não for preenchido, todos os dias de segunda à sexta-feira serão considerados úteis!' withArrow withinPortal>
                              <Text span c="cenps.8" fw={900} size="lg" style={{ cursor: 'help', lineHeight: 1 }}>*</Text>
                            </Tooltip>
                          </Group>
                        }
                        placeholder="Automático"
                        value={diasUteis}
                        onChange={(v) => setDiasUteis(typeof v === 'number' ? v : '')}
                        min={1}
                        max={31}
                        w={180}
                      />
                      <Button type="submit" loading={carregando}>Consultar</Button>
                      <Button type="button" variant="default" onClick={limpar}>Limpar</Button>
                    </Group>
                  </Stack>
                ) : (
                  <Stack gap="sm">
                    <Group align="flex-end">
                      <DateInputBR
                        label="Data inicial"
                        value={dataInicio}
                        onChange={setDataInicio}
                        w={170}
                      />
                      <DateInputBR
                        label="Data final"
                        value={dataFim}
                        onChange={setDataFim}
                        w={170}
                      />
                      <NumberInput
                        label={
                          <Group gap={4} wrap="nowrap" component="span">
                            <span>Dias úteis (opcional)</span>
                            <Tooltip label='Se o campo "Dias úteis" não for preenchido, todos os dias de segunda à sexta-feira serão considerados úteis!' withArrow withinPortal>
                              <Text span c="cenps.8" fw={900} size="lg" style={{ cursor: 'help', lineHeight: 1 }}>*</Text>
                            </Tooltip>
                          </Group>
                        }
                        placeholder="Automático"
                        value={diasUteis}
                        onChange={(v) => setDiasUteis(typeof v === 'number' ? v : '')}
                        min={1}
                        max={366}
                        w={180}
                      />
                      <Button type="submit" loading={carregando}>Consultar</Button>
                      <Button type="button" variant="default" onClick={limpar}>Limpar</Button>
                    </Group>
                  </Stack>
                )}
              </Stack>
            </form>
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <Alert
            color="yellow"
            variant="outline"
            icon={<span style={{ fontSize: 20 }}>{iconeAlerta('yellow')}</span>}
            h="100%"
            styles={{
              message: { color: 'black' },
              body: { color: 'black' },
            }}
          >
            <Stack gap={6}>
              <Text size="sm" c="black" fw={600}>
                Atenção — abrangência dos dados
              </Text>
              <Text size="sm" c="black">
                Nesta tela, todas as informações são baseadas nos dados que se encontram na
                <strong> agenda do sistema</strong>. Ou seja, não consideram atendimentos
                realizados fora do espaço físico do CENPS, como os realizados em modalidade
                online, Acompanhamento Terapêutico (AT) e outros sem registro na agenda.
              </Text>
              <Text
                size="sm"
                c="cenps.8"
                fw={600}
                onClick={() => setMostrarMais((v) => !v)}
                style={{ cursor: 'pointer', userSelect: 'none' }}
              >
                {mostrarMais ? 'Ver menos ▲' : 'Ver mais ▼'}
              </Text>
              {mostrarMais && (
                <>
                  <Text size="sm" c="black">
                    A mesma regra se aplica aos acolhimentos e sessões iniciais: apenas os que
                    tiveram o primeiro atendimento no espaço físico do CENPS e registrado na
                    agenda do sistema estão contemplados aqui.
                  </Text>
                  <Text size="sm" c="black">
                    A tela <strong>Primeiros Atendimentos</strong> é a única que traz os dados que
                    o sistema possui sobre a entrada de pacientes por outras vias, que não
                    o acolhimento presencial.
                  </Text>
                </>
              )}
            </Stack>
          </Alert>
        </Grid.Col>
      </Grid>

      {erro && <Alert icon={<span style={{ fontSize: 20 }}>{iconeAlerta('red')}</span>} color="red" title="Erro na chamada">{erro}</Alert>}

      {carregando && (
        <Group><Loader size="sm" /><Text size="sm">Processando estatísticas…</Text></Group>
      )}

      {!consulta && !carregando && (
        <Paper withBorder p="xl">
          <Text c="dimmed" ta="center">
            Escolha o período e clique em <strong>Consultar</strong>.
          </Text>
          <Text c="dimmed" ta="center" size="xs" mt="xs">
            O relatório é pesado e só é gerado sob demanda.
          </Text>
        </Paper>
      )}

      {dados && !carregando && (
        <>
          {/* ---- 1. Atendimentos (v2 — partição) ---- */}
          <Secao titulo="Atendimentos">
            <SimpleGrid cols={{ base: 2, sm: 4 }}>
              <CartaoComMedia
                rotulo="Atendimentos Agend."
                valor={dados.atendimentos_agendados}
                media={dados.media_agendados_por_dia}
              />
              <CartaoComMedia
                rotulo="Atendimentos Realiz."
                valor={dados.atendimentos_realizados}
                media={dados.media_realizados_por_dia}
                cor="green.8"
              />
              <CartaoComMedia
                rotulo="Faltas e Desmarc."
                valor={dados.faltas_desmarcacoes}
                media={dados.media_faltas_desmarcacoes_por_dia}
                cor="orange.8"
              />
              <CartaoSemFreqInconsist
                semFrequencia={dados.sem_frequencia}
                inconsistentes={dados.inconsistentes}
              />
            </SimpleGrid>

            <Paper withBorder p="sm" mt="sm" bg="gray.0">
              <Text size="xs" fw={700} tt="uppercase" c="cenps.8" mb={6}>
                Como ler os números deste bloco
              </Text>
              <Stack gap={4}>
                <Text size="xs"><Text span fw={600}>Atendimentos Agendados</Text> — todas as sessões marcadas no período, mesmo as que não aconteceram.</Text>
                <Text size="xs"><Text span fw={600}>Atendimentos Realizados</Text> — sessões em que pelo menos um paciente e um responsável compareceram, sem inconsistências detectadas.</Text>
                <Text size="xs"><Text span fw={600}>Faltas e Desmarcações</Text> — sessões classificadas como falta (justificada, não justificada ou grupo) ou desmarcação.</Text>
                <Text size="xs"><Text span fw={600}>Sem Freq. / Inconsistentes</Text> — sessões que ainda não tiveram frequência processada (Sem Freq.) e sessões com dados contraditórios (Inconsistentes).</Text>
                <Text size="xs"><Text span fw={600}>Média/dia</Text> — quanto aconteceu, em média, em cada dia útil do período.</Text>
                <Text size="xs" mt={6}>
                  <Text span fw={600}>Importante:</Text> a soma das quatro categorias (Realizados + Faltas/Desmarc. + Sem Freq. + Inconsistentes) é igual ao total de Agendados. Sem sobreposição.
                </Text>
              </Stack>
            </Paper>
          </Secao>

          {/* ---- 2. Faltas e Desmarcações ---- */}
          <Secao titulo="Faltas e Desmarcações">
            <SimpleGrid cols={{ base: 2, sm: 3, md: 6 }}>
              <CartaoNumero
                rotulo="Faltas justif."
                valor={dados.faltas_justificadas}
                cor="orange.8"
              />
              <CartaoNumero
                rotulo="Média/dia"
                valor={dados.media_faltas_justificadas_por_dia}
                cor="dimmed"
              />
              <CartaoNumero
                rotulo="Faltas não justif."
                valor={dados.faltas_nao_justificadas}
                cor="red.8"
              />
              <CartaoNumero
                rotulo="Média/dia"
                valor={dados.media_faltas_nao_justificadas_por_dia}
                cor="dimmed"
              />
              <CartaoNumero
                rotulo="Desmarcações"
                valor={dados.total_desmarcacoes}
                cor="yellow.8"
              />
              <CartaoNumero
                rotulo="Média/dia"
                valor={dados.media_desmarcacoes_por_dia}
                cor="dimmed"
              />
            </SimpleGrid>

            <Paper withBorder p="sm" mt="sm" bg="gray.0">
              <Text size="xs" fw={700} tt="uppercase" c="cenps.8" mb={6}>
                Como ler os números deste bloco
              </Text>
              <Stack gap={4}>
                <Text size="xs">
                  <Text span fw={600}>Faltas e Desmarcações</Text>
                  {' — contam pessoas, não sessões. Um atendimento em grupo com 5 pacientes pode gerar até 5 faltas.'}
                </Text>
                <Text size="xs">
                  <Text span fw={600}>Bloco "Atendimentos"</Text>
                  {' — conta sessões (1 agendamento = 1).'}
                </Text>
                <Text size="xs">
                  {'Por isso, a soma de Faltas + Desmarcações '}
                  <Text span fw={600}>não bate</Text>
                  {' com "Atendimentos Não Realizados". São unidades diferentes.'}
                </Text>
              </Stack>
            </Paper>
          </Secao>

          {/* ---- 3. Acolhimentos ---- */}
          <Secao titulo="Acolhimentos (Primeiros Atendimentos)">
            <SimpleGrid cols={{ base: 2, sm: 4 }}>
              <CartaoNumero
                rotulo="Agendados"
                valor={dados.acolhimentos_agendados}
              />
              <CartaoNumero
                rotulo="Média/dia"
                valor={dados.media_acolhimentos_agendados_por_dia}
                cor="dimmed"
              />
              <CartaoNumero
                rotulo="Realizados"
                valor={dados.acolhimentos_realizados}
                cor="green.8"
              />
              <CartaoNumero
                rotulo="Média/dia"
                valor={dados.media_acolhimentos_realizados_por_dia}
                cor="dimmed"
              />
            </SimpleGrid>

            <Paper withBorder p="sm" mt="sm" bg="gray.0">
              <Text size="xs" fw={700} tt="uppercase" c="cenps.8" mb={6}>
                Como ler os números deste bloco
              </Text>
              <Stack gap={4}>
                <Text size="xs"><Text span fw={600}>Agendados</Text> — pessoas marcadas para o primeiro contato com o serviço.</Text>
                <Text size="xs"><Text span fw={600}>Realizados</Text> — pessoas que compareceram ao acolhimento e se tornaram pacientes.</Text>
                <Text size="xs"><Text span fw={600}>Média/dia</Text> — quantos acolhimentos, em média, em cada dia útil do período.</Text>
              </Stack>
            </Paper>
          </Secao>

          {/* ---- 4. Pacientes ---- */}
          <Secao titulo="Pacientes">
            <SimpleGrid cols={{ base: 2, sm: 3 }}>
              <CartaoNumero
                rotulo="Agendados"
                valor={dados.pacientes_agendados}
              />
              <CartaoNumero
                rotulo="Atendidos no mês"
                valor={dados.pacientes_atendidos}
                cor="green.8"
              />
              <CartaoNumero
                rotulo="Média atend./paciente"
                valor={dados.media_atendimentos_por_paciente}
                cor="cenps.8"
              />
            </SimpleGrid>

            <Paper withBorder p="sm" mt="sm" bg="gray.0">
              <Text size="xs" fw={700} tt="uppercase" c="cenps.8" mb={6}>
                Como ler os números deste bloco
              </Text>
              <Stack gap={4}>
                <Text size="xs"><Text span fw={600}>Agendados</Text> — pacientes diferentes com pelo menos uma sessão marcada no período, mesmo que não tenham vindo.</Text>
                <Text size="xs"><Text span fw={600}>Atendidos no mês</Text> — pacientes diferentes que vieram pelo menos uma vez.</Text>
                <Text size="xs"><Text span fw={600}>Média atend./paciente</Text> — quantas sessões, em média, cada paciente atendido teve.</Text>
              </Stack>
            </Paper>
          </Secao>

          {/* ---- 5. Situação dos Pacientes ---- */}
          <Secao titulo="Situação dos Pacientes (no período)">
            <SimpleGrid cols={{ base: 2, sm: 4 }}>
              <CartaoNumero
                rotulo="Alta"
                valor={dados.pacientes_alta}
                cor="green.8"
              />
              <CartaoNumero
                rotulo="Cancelados"
                valor={dados.pacientes_cancelados}
                cor="red.8"
              />
              <CartaoNumero
                rotulo="Encam. Fila Espera"
                valor={dados.pacientes_fila_espera}
                cor="yellow.8"
              />
              <CartaoNumero
                rotulo="Encam. Outro Local"
                valor={dados.pacientes_outro_local}
                cor="grape.8"
              />
            </SimpleGrid>

            <Paper withBorder p="sm" mt="sm" bg="gray.0">
              <Text size="xs" fw={700} tt="uppercase" c="cenps.8" mb={6}>
                Como ler os números deste bloco
              </Text>
              <Stack gap={4}>
                <Text size="xs">Aqui aparece a <Text span fw={600}>situação atual</Text> de cada paciente — não a do período. O filtro serve para mostrar quem teve alguma sessão dentro do período; a situação exibida é a de hoje.</Text>
              </Stack>
            </Paper>
          </Secao>

          {/* ---- 6. Sexo ---- */}
          <Secao titulo="Distribuição por Sexo">
            <SimpleGrid cols={{ base: 2, sm: 2 }}>
              <CartaoNumero
                rotulo="Feminino"
                valor={dados.sexo_feminino}
                sufixo={`(${formatarNumeroBR(dados.pct_sexo_feminino)}%)`}
                cor="pink.8"
              />
              <CartaoNumero
                rotulo="Masculino"
                valor={dados.sexo_masculino}
                sufixo={`(${formatarNumeroBR(dados.pct_sexo_masculino)}%)`}
                cor="blue.8"
              />
            </SimpleGrid>

            <Paper withBorder p="sm" mt="sm" bg="gray.0">
              <Text size="xs" fw={700} tt="uppercase" c="cenps.8" mb={6}>
                Como ler os números deste bloco
              </Text>
              <Stack gap={4}>
                <Text size="xs">Percentuais sobre os <Text span fw={600}>pacientes atendidos no período</Text>. Cada paciente conta uma vez só, mesmo tendo vindo várias sessões.</Text>
              </Stack>
            </Paper>
          </Secao>

          {/* ---- 7. Faixa Etária ---- */}
          <Secao titulo="Distribuição por Faixa Etária">
            <SimpleGrid cols={{ base: 2, sm: 4 }}>
              <CartaoNumero
                rotulo="Infantil"
                valor={dados.faixa_infantil}
                sufixo={`(${formatarNumeroBR(dados.pct_faixa_infantil)}%)`}
              />
              <CartaoNumero
                rotulo="Adolescente"
                valor={dados.faixa_adolescente}
                sufixo={`(${formatarNumeroBR(dados.pct_faixa_adolescente)}%)`}
              />
              <CartaoNumero
                rotulo="Adulto"
                valor={dados.faixa_adulto}
                sufixo={`(${formatarNumeroBR(dados.pct_faixa_adulto)}%)`}
              />
              <CartaoNumero
                rotulo="Idoso"
                valor={dados.faixa_idoso}
                sufixo={`(${formatarNumeroBR(dados.pct_faixa_idoso)}%)`}
              />
            </SimpleGrid>

            <Paper withBorder p="sm" mt="sm" bg="gray.0">
              <Text size="xs" fw={700} tt="uppercase" c="cenps.8" mb={6}>
                Como ler os números deste bloco
              </Text>
              <Stack gap={4}>
                <Text size="xs"><Text span fw={600}>Infantil:</Text> até 11 anos · <Text span fw={600}>Adolescente:</Text> 12 a 17 · <Text span fw={600}>Adulto:</Text> 18 a 59 · <Text span fw={600}>Idoso:</Text> 60 ou mais.</Text>
                <Text size="xs">A idade é a do <Text span fw={600}>último dia do período</Text>, para que o mesmo paciente não apareça em duas faixas.</Text>
              </Stack>
            </Paper>
          </Secao>

          {/* ---- 8. Profissionais ---- */}
          <Secao titulo="Profissionais que Atuaram">
            <SimpleGrid cols={{ base: 2, sm: 4 }}>
              <CartaoNumero
                rotulo="Psicólogos"
                valor={dados.psicologos_atenderam}
              />
              <CartaoNumero
                rotulo="Estagiários"
                valor={dados.estagiarios_atenderam}
              />
              <CartaoNumero
                rotulo="Docentes"
                valor={dados.docentes_atenderam}
              />
              <CartaoNumero
                rotulo="Supervisores"
                valor={dados.supervisores_atuaram}
              />
            </SimpleGrid>

            <Paper withBorder p="sm" mt="sm" bg="gray.0">
              <Text size="xs" fw={700} tt="uppercase" c="cenps.8" mb={6}>
                Como ler os números deste bloco
              </Text>
              <Stack gap={4}>
                <Text size="xs"><Text span fw={600}>Docentes, Psicólogos e Estagiários</Text> — profissionais que realizaram pelo menos um atendimento com frequência registrada no período.</Text>
                <Text size="xs"><Text span fw={600}>Supervisores</Text> — qualquer supervisor relacionado a atendimentos que foram realizados no período.</Text>
              </Stack>
            </Paper>
          </Secao>

          {/* ---- 9. Por Supervisor ---- */}
          <Secao titulo="Números por Supervisor(a)">
            {!dados.por_supervisor || dados.por_supervisor.length === 0 ? (
              <Text c="dimmed" ta="center">Nenhum supervisor atuou no período.</Text>
            ) : (
              <Paper style={{ overflowX: 'auto' }} p={0}>
                <Table
                  className="tabela-padrao"
                  striped
                  highlightOnHover
                  withTableBorder
                  withColumnBorders
                  fz="sm"
                >
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th miw={180} rowSpan={2} style={{ verticalAlign: 'bottom' }}>Supervisor(a)</Table.Th>
                      <Table.Th miw={130} rowSpan={2} style={{ verticalAlign: 'bottom' }}>Função</Table.Th>
                      <Table.Th w={110} ta="center" rowSpan={2} style={{ verticalAlign: 'bottom' }}>Pac. Atendidos</Table.Th>
                      <Table.Th colSpan={2} ta="center">Sexo</Table.Th>
                      <Table.Th colSpan={4} ta="center">Faixa Etária</Table.Th>
                      <Table.Th colSpan={4} ta="center">Acolhimentos</Table.Th>
                    </Table.Tr>
                    <Table.Tr>
                      <Table.Th w={80} ta="center">% Fem</Table.Th>
                      <Table.Th w={80} ta="center">% Masc</Table.Th>
                      <Table.Th w={80} ta="center">% Infantil</Table.Th>
                      <Table.Th w={90} ta="center">% Adolesc.</Table.Th>
                      <Table.Th w={80} ta="center">% Adulto</Table.Th>
                      <Table.Th w={80} ta="center">% Idoso</Table.Th>
                      <Table.Th w={110} ta="center">Acolh. Agend.</Table.Th>
                      <Table.Th w={110} ta="center">Acolh. Realiz.</Table.Th>
                      <Table.Th w={110} ta="center">Efetividade</Table.Th>
                      <Table.Th w={110} ta="center">% Acolhidos</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {dados.por_supervisor.map((s) => (
                      <Table.Tr key={s.supervisor_id}>
                        <Table.Td>{s.supervisor_nome}</Table.Td>
                        <Table.Td>{s.supervisor_funcao ?? '—'}</Table.Td>
                        <Table.Td ta="center">{formatarNumeroBR(s.pacientes_atendidos)}</Table.Td>
                        <Table.Td ta="center">{formatarPctBR(s.pct_sexo_feminino)}</Table.Td>
                        <Table.Td ta="center">{formatarPctBR(s.pct_sexo_masculino)}</Table.Td>
                        <Table.Td ta="center">{formatarPctBR(s.pct_faixa_infantil)}</Table.Td>
                        <Table.Td ta="center">{formatarPctBR(s.pct_faixa_adolescente)}</Table.Td>
                        <Table.Td ta="center">{formatarPctBR(s.pct_faixa_adulto)}</Table.Td>
                        <Table.Td ta="center">{formatarPctBR(s.pct_faixa_idoso)}</Table.Td>
                        <Table.Td ta="center">{formatarNumeroBR(s.acolhimentos_agendados)}</Table.Td>
                        <Table.Td ta="center">{formatarNumeroBR(s.acolhimentos_realizados)}</Table.Td>
                        <Table.Td ta="center">{formatarPctBR(s.pct_efetividade_acolhimentos)}</Table.Td>
                        <Table.Td ta="center">{formatarPctBR(s.pct_acolhidos)}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Paper>
            )}

            <Paper withBorder p="sm" mt="sm" bg="gray.0">
              <Text size="xs" fw={700} tt="uppercase" c="cenps.8" mb={6}>
                Como ler os números desta tabela
              </Text>
              <Stack gap={4}>
                <Text size="xs">
                  <Text span fw={600}>Pac. Atendidos</Text>
                  {' — pacientes distintos com pelo menos um comparecimento sob esse supervisor no período (o mesmo paciente conta 1 vez).'}
                </Text>
                <Text size="xs">
                  <Text span fw={600}>Sexo e Faixa Etária</Text>
                  {' — percentuais calculados sobre os Pacientes Atendidos acima (base = pacientes distintos).'}
                </Text>
                <Text size="xs">
                  <Text span fw={600}>Acolh. Agend.</Text>
                  {' — primeiros atendimentos agendados para esse supervisor no período, independentemente do resultado.'}
                </Text>
                <Text size="xs">
                  <Text span fw={600}>Acolh. Realiz.</Text>
                  {' — primeiros atendimentos em que o paciente compareceu e criou-se prontuário em seu nome.'}
                </Text>
                <Text size="xs">
                  <Text span fw={600}>Efetividade</Text>
                  {' — Acolhimentos Realizados ÷ Acolhimentos Agendados × 100. Mostra a conversão dos acolhimentos agendados em acolhimentos realizados.'}
                </Text>
                <Text size="xs">
                  <Text span fw={600}>% Acolhidos</Text>
                  {' — Acolhimentos Realizados ÷ Pacientes Atendidos × 100. Mostra quantos dos pacientes atendidos pelo supervisor entraram no serviço via acolhimento neste período.'}
                </Text>
              </Stack>
            </Paper>
          </Secao>

          {/* ---- Tabela consolidada para cópia em planilha ---- */}
          <Paper p="sm">
            <Group mb="sm">
              <Text fw={700} size="sm" tt="uppercase" c="cenps.8">
                Tabela Consolidada
              </Text>
            </Group>
            <TabelaPadrao
              records={linhasTabela}
              columns={[
                {
                  accessor: 'grupo',
                  title: 'Grupo',
                  width: '20%',
                  ...ALINHAR.texto,
                  render: (l) => l.grupo,
                },
                {
                  accessor: 'metrica',
                  title: 'Métrica',
                  width: '60%',
                  ...ALINHAR.texto,
                  render: (l) => l.metrica,
                },
                {
                  accessor: 'valor',
                  title: 'Valor',
                  width: '20%',
                  textAlign: 'right',
                  render: (l) => <Text size="sm">{formatarNumeroBR(l.valor)}</Text>,
                },
              ]}
              noRecordsText="Sem dados no período."
              minHeight={80}
            />
          </Paper>

          <DevInfo endpoints={['/relatorio/estatisticas-mensais']}>
            <JsonViewer dados={dados} titulo="JSON bruto da resposta" alturaMaxima={400} />
          </DevInfo>
        </>
      )}
    </Stack>
  );
}
