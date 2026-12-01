import re
import unicodedata
import pandas as pd
from decimal import Decimal
from django.db import IntegrityError, transaction
from difflib import SequenceMatcher

from django.db.models import Q
from alunos.models import Aluno
from cursos.models import Curso
from matricula.models import MatriculaSemestre
from .models import HistoricoProva, ImportacaoPlanilha


# ------------------------------------------------------------------
# Normalização e mapeamento de cursos
# ------------------------------------------------------------------

def normalizar_curso(nome: str) -> str:
    """
    Padroniza o nome do curso para comparação:
    maiúsculas, sem acentos, sem pontuação e sem espaços duplos.
    """
    nome = str(nome or '').strip().upper()
    nome = ''.join(
        c for c in unicodedata.normalize('NFD', nome)
        if unicodedata.category(c) != 'Mn'
    )
    nome = re.sub(r"[^\w\s]", " ", nome)
    nome = re.sub(r"\s+", " ", nome).strip()
    return nome


DURACAO_CURSOS = {
    "ANALISE E DESENVOLVIMENTO DE SISTEMAS": 4,
    "ADS": 4,
    "ENFERMAGEM": 10,
    "DIREITO": 10,
    "PSICOLOGIA": 10,
    "PEDAGOGIA": 8,
    "PEDAGOGIA-EAD": 8,
    "PED EAD": 8,
    "TEOLOGIA": 8,
}

NOME_EXIBICAO_CURSOS = {
    "ANALISE E DESENVOLVIMENTO DE SISTEMAS": "Análise e Desenvolvimento de Sistemas",
    "ADS": "Análise e Desenvolvimento de Sistemas",
    "ENFERMAGEM": "Enfermagem",
    "DIREITO": "Direito",
    "PSICOLOGIA": "Psicologia",
    "PEDAGOGIA": "Pedagogia",
    "PEDAGOGIA-EAD": "Pedagogia - EAD",
    "PED EAD": "Pedagogia - EAD",
    "TEOLOGIA": "Teologia",
}


def obter_duracao_curso(nome_curso: str) -> int | None:
    """
    Retorna a duração do curso pelo nome normalizado.
    Se não encontrar no mapeamento, tenta buscar no banco.
    """
    if not nome_curso:
        return None

    nome_norm = normalizar_curso(nome_curso)

    if nome_norm in DURACAO_CURSOS:
        return DURACAO_CURSOS[nome_norm]

    curso = Curso.objects.filter(nome__iexact=nome_curso).first()
    if curso and curso.duracao_periodos:
        return curso.duracao_periodos

    for curso in Curso.objects.exclude(duracao_periodos__isnull=True):
        if normalizar_curso(curso.nome) == nome_norm:
            return curso.duracao_periodos

    return None


def duracao_padrao_para_curso(nome_curso: str) -> int:
    """Usado ao criar um curso novo no banco."""
    return obter_duracao_curso(nome_curso) or 8


# ------------------------------------------------------------------
# Comparação e cálculo de período
# ------------------------------------------------------------------

def comparar_semestres(a: str, b: str) -> int:
    """
    Compara semestres no formato 'AAAA.N'.
    Retorna -1 (a < b), 0 (a == b) ou 1 (a > b).
    """
    def to_tuple(s):
        try:
            ano, num = str(s).split('.')
            return (int(ano), int(num))
        except (ValueError, AttributeError):
            return (0, 0)

    ta, tb = to_tuple(a), to_tuple(b)
    if ta < tb:
        return -1
    if ta > tb:
        return 1
    return 0


def calcular_periodo(aluno, semestre_referencia: str, periodo_planilha=None) -> int:
    """
    Define o período do aluno para o semestre de referência.
    Prioridade:
      1. Período informado na planilha
      2. Cálculo pelo histórico do aluno
      3. Período 1 (novo aluno)
    """
    if periodo_planilha is not None:
        return int(periodo_planilha)

    if not aluno or not aluno.pk:
        return 1

    ultima_matricula = aluno.matriculas.order_by('-semestre_referencia').first()
    if not ultima_matricula:
        return 1

    if comparar_semestres(semestre_referencia, ultima_matricula.semestre_referencia) <= 0:
        return ultima_matricula.periodo_no_semestre

    if aluno.aprovado_geral:
        novo_periodo = ultima_matricula.periodo_no_semestre + 1
        if ultima_matricula.curso and ultima_matricula.curso.duracao_periodos:
            return min(novo_periodo, ultima_matricula.curso.duracao_periodos)
        return novo_periodo

    return ultima_matricula.periodo_no_semestre


def atualizar_status_aprovacao_geral(aluno, semestre_referencia):
    """
    Atualiza aprovado_geral baseado nas notas de matemática e português
    do semestre informado. Considera nota de corte 7.0.
    """
    NOTA_CORTE = 7.0

    provas = HistoricoProva.objects.filter(aluno=aluno, semestre_prova=semestre_referencia)
    notas = {p.disciplina: float(p.nota) for p in provas if p.nota is not None}

    aprovado_mat = notas.get('MATEMATICA', 0) >= NOTA_CORTE
    aprovado_port = notas.get('PORTUGUES', 0) >= NOTA_CORTE

    aluno.aprovado_geral = aprovado_mat and aprovado_port
    if aluno.aprovado_geral:
        aluno.data_aprovacao_geral = semestre_referencia
    aluno.save(update_fields=['aprovado_geral', 'data_aprovacao_geral'])


# ------------------------------------------------------------------
# Classificação de alunos
# ------------------------------------------------------------------

def normalizar_nome(nome: str) -> str:
    """
    Padroniza o nome para comparação: maiúsculas, sem acentos,
    sem pontuação e sem espaços duplos.
    """
    nome = str(nome or '').strip().upper()
    nome = ''.join(
        c for c in unicodedata.normalize('NFD', nome)
        if unicodedata.category(c) != 'Mn'
    )
    nome = re.sub(r"[^\w\s]", " ", nome)
    nome = re.sub(r"\s+", " ", nome).strip()
    return nome


def similaridade_nomes(a: str, b: str) -> float:
    """Retorna um valor entre 0 e 1 indicando quão parecidos são os nomes."""
    return SequenceMatcher(None, normalizar_nome(a), normalizar_nome(b)).ratio()


def buscar_candidatos_por_nome(nome: str, limite=5):
    """Busca alunos cujo nome normalizado contenha as mesmas palavras-chave."""
    nome_norm = normalizar_nome(nome)
    palavras = [p for p in nome_norm.split(' ') if len(p) > 2]

    if not palavras:
        return Aluno.objects.none()

    filtro = Q()
    for palavra in palavras:
        filtro |= Q(nome__icontains=palavra)

    return Aluno.objects.filter(filtro)[:limite]


def classificar_aluno(dados_planilha):
    """
    Identifica o aluno pelo nome. Se existir, vincula.
    Se não existir, cria novo. E-mail e RA são secundários.
    """
    nome = dados_planilha['nome']

    # 1. Nome exato
    aluno = Aluno.objects.filter(nome__iexact=nome).first()
    if aluno:
        return {
            'acao': 'vincular',
            'aluno_existente': aluno,
            'candidatos': [],
            'dados_planilha': dados_planilha
        }

    # 2. Nome parecido (fuzzy)
    candidatos = []
    for cand in buscar_candidatos_por_nome(nome, limite=10):
        score = similaridade_nomes(cand.nome, nome)
        if score >= 0.90:
            candidatos.append((cand, score))

    if candidatos:
        candidatos.sort(key=lambda x: x[1], reverse=True)
        return {
            'acao': 'vincular',
            'aluno_existente': candidatos[0][0],
            'candidatos': [],
            'dados_planilha': dados_planilha
        }

    # 3. Não achou → cria novo aluno
    return {
        'acao': 'criar',
        'aluno_existente': None,
        'candidatos': [],
        'dados_planilha': dados_planilha
    }


def encontrar_curso_por_nome(nome_curso: str):
    """
    Tenta encontrar um curso conhecido pelo nome.
    Retorna uma tupla: (nome_padronizado, duracao_periodos)
    Se não encontrar com confiança suficiente, retorna (None, None).
    """
    if not nome_curso or nome_curso.lower() == "nan":
        return None, None

    nome_digitado = normalizar_curso(nome_curso)
    if not nome_digitado:
        return None, None

    # 1. Busca exata no dicionário
    if nome_digitado in DURACAO_CURSOS:
        nome_padrao = NOME_EXIBICAO_CURSOS.get(nome_digitado, nome_digitado)
        return nome_padrao, DURACAO_CURSOS[nome_digitado]

    # 2. Busca exata no banco de dados
    curso_banco = Curso.objects.filter(nome__iexact=nome_curso).first()
    if curso_banco:
        return curso_banco.nome, curso_banco.duracao_periodos

    # 3. Fuzzy matching
    candidatos = []

    for nome_padrao in DURACAO_CURSOS.keys():
        score = similaridade_nomes(nome_padrao, nome_digitado)
        if score >= 0.80:
            candidatos.append((nome_padrao, score, DURACAO_CURSOS[nome_padrao]))

    for curso in Curso.objects.exclude(duracao_periodos__isnull=True):
        score = similaridade_nomes(curso.nome, nome_digitado)
        if score >= 0.80:
            candidatos.append((curso.nome, score, curso.duracao_periodos))

    if candidatos:
        candidatos.sort(key=lambda x: x[1], reverse=True)
        nome_chave, _, duracao = candidatos[0]
        nome_padrao = NOME_EXIBICAO_CURSOS.get(nome_chave, nome_chave)
        return nome_padrao, duracao

    return None, None


# ------------------------------------------------------------------
# Helpers para e-mail único
# ------------------------------------------------------------------

def gerar_email_unico(nome: str, ra: str | None, email_original: str | None) -> str | None:
    """
    Garante um e-mail único no banco. Se o original já existe ou está vazio,
    gera um temporário baseado no nome + RA.
    """
    if email_original:
        email_original = email_original.strip().lower()
        if email_original and not Aluno.objects.filter(email=email_original).exists():
            return email_original

    # Gera um e-mail baseado no nome
    base = normalizar_nome(nome).replace(' ', '.').lower()[:30].strip('.')
    ra_limpo = str(ra or '').lstrip('0') or '0'
    tentativa = f"{base}.{ra_limpo}@temp.faama.edu.br"

    # Se por acaso ainda existir, adiciona um número
    contador = 1
    email_final = tentativa
    while Aluno.objects.filter(email=email_final).exists():
        email_final = f"{base}.{ra_limpo}.{contador}@temp.faama.edu.br"
        contador += 1

    return email_final


# ------------------------------------------------------------------
# Preview e importação
# ------------------------------------------------------------------

def parsear_planilha_preview(arquivo):
    """
    Lê o Excel e retorna um preview com a classificação de cada linha.
    Não salva nada no banco.
    """
    df = pd.read_excel(arquivo)
    df.columns = df.columns.str.strip().str.upper()

    preview = []

    for _, row in df.iterrows():
        email = str(row.get('EMAIL', '')).strip()
        if email.lower() == 'nan':
            email = ''

        nome = str(row.get('NOME', '')).strip()
        if not nome or nome.lower() == 'nan':
            continue

        ra_bruto = row.get('RA')
        if pd.isna(ra_bruto) or str(ra_bruto).strip().lower() == 'nan' or str(ra_bruto).strip() == '':
            ra = None
        else:
            ra = str(ra_bruto).replace('.0', '').strip()

        nome_curso = str(row.get('CURSO', '')).strip()
        semestre_ref = str(row.get('SEMESTRE_REFERENCIA', '')).strip()
        turno_bruto = row.get('TURNO')
        periodo = row.get('PERIODO_CURSO')

        dados_planilha = {
            'nome': nome,
            'email': email,
            'ra': ra,
            'curso': nome_curso,
            'semestre_referencia': semestre_ref,
            'turno': str(turno_bruto).strip().upper() if pd.notna(turno_bruto) else 'MANHA',
            'periodo': int(float(periodo)) if pd.notna(periodo) else None,
            'nota_matematica': str(row.get('NOTA_MATEMATICA', '')).strip().replace(',', '.'),
            'nota_portugues': str(row.get('NOTA_PORTUGUES', '')).strip().replace(',', '.'),
            'duracao_curso': None,
        }

        inconsistencias = []
        nome_curso_padrao, duracao = encontrar_curso_por_nome(nome_curso)

        if nome_curso_padrao:
            dados_planilha['curso'] = nome_curso_padrao
            dados_planilha['duracao_curso'] = duracao
        else:
            inconsistencias.append(f"Curso não reconhecido: {nome_curso}")

        periodo_informado = dados_planilha['periodo']

        if duracao and periodo_informado and periodo_informado > duracao:
            inconsistencias.append(
                f"Período {periodo_informado} é maior que a duração do curso "
                f"{nome_curso_padrao or nome_curso} ({duracao} períodos)"
            )

        # Validação de notas
        for campo, disciplina in [
            ('nota_matematica', 'Matemática'),
            ('nota_portugues', 'Português'),
        ]:
            nota_str = dados_planilha[campo]
            if nota_str and nota_str.lower() != 'nan':
                try:
                    nota = float(nota_str)
                    if nota < 0 or nota > 10:
                        inconsistencias.append(
                            f"Nota de {disciplina} ({nota}) fora do intervalo permitido (0 a 10)"
                        )
                except ValueError:
                    inconsistencias.append(f"Nota de {disciplina} inválida: {nota_str}")

        classificacao = classificar_aluno(dados_planilha)

        if inconsistencias:
            classificacao['acao'] = 'conferir'
            classificacao['motivo'] = " | ".join(inconsistencias)

        preview.append(classificacao)

    return preview


def salvar_importacao_confirmada(itens, arquivo_name):
    """
    Recebe os itens já revisados pelo frontend e salva no banco.
    Cada item tem:
      - dados_planilha
      - acao: 'criar' ou 'vincular'
      - aluno_id (apenas quando acao='vincular')
    """
    importacao = ImportacaoPlanilha.objects.create(
        origem="PADRAO",
        nome_arquivo=arquivo_name,
        semestre_referencia="MULTIPLOS"
    )

    resumo = {"alunos_novos": 0, "provas_registradas": 0, "erros": 0, "vinculados": 0}

    for item in itens:
        try:
            with transaction.atomic():
                dados = item['dados_planilha']
                acao = item['acao']

                if acao == 'vincular':
                    aluno = Aluno.objects.get(id=item['aluno_id'])
                    resumo['vinculados'] += 1
                else:
                    email_unico = gerar_email_unico(dados['nome'], dados['ra'], dados['email'])
                    aluno = Aluno.objects.create(
                        nome=dados['nome'],
                        email=email_unico,
                        ra=dados['ra']
                    )
                    resumo['alunos_novos'] += 1

                # Atualiza RA/email se a planilha tiver dados mais recentes
                if dados['ra'] and aluno.ra != dados['ra']:
                    aluno.ra = dados['ra']
                if dados['email']:
                    novo_email = gerar_email_unico(dados['nome'], dados['ra'], dados['email'])
                    if novo_email != aluno.email:
                        aluno.email = novo_email
                aluno.save()

                # Curso
                curso = None
                if dados['curso'] and dados['curso'].lower() != 'nan':
                    curso, _ = Curso.objects.get_or_create(
                        nome=dados['curso'],
                        defaults={'duracao_periodos': duracao_padrao_para_curso(dados['curso'])}
                    )
                    if not curso.duracao_periodos:
                        curso.duracao_periodos = duracao_padrao_para_curso(dados['curso'])
                        curso.save(update_fields=['duracao_periodos'])

                # Calcula o período (planilha ou histórico), respeitando a duração
                periodo = calcular_periodo(aluno, dados['semestre_referencia'], dados.get('periodo'))
                if curso and curso.duracao_periodos and periodo > curso.duracao_periodos:
                    periodo = curso.duracao_periodos

                # Calcula percentual do curso
                percentual = 0
                if curso and curso.duracao_periodos:
                    percentual = round((periodo / curso.duracao_periodos) * 100, 2)

                matricula, _ = MatriculaSemestre.objects.update_or_create(
                    aluno=aluno,
                    semestre_referencia=dados['semestre_referencia'],
                    defaults={
                        'curso': curso,
                        'turno': dados['turno'],
                        'periodo_no_semestre': periodo,
                        'percentual_curso': percentual,
                        'importacao': importacao,
                    }
                )

                # Notas
                for campo, disciplina in [
                    ('nota_matematica', 'MATEMATICA'),
                    ('nota_portugues', 'PORTUGUES')
                ]:
                    nota_str = dados[campo]
                    if nota_str and nota_str.lower() != 'nan':
                        try:
                            nota = float(nota_str)
                            # Garante que notas fora do intervalo não sejam salvas
                            if nota < 0 or nota > 10:
                                resumo['erros'] += 1
                                continue

                            HistoricoProva.objects.update_or_create(
                                aluno=aluno,
                                disciplina=disciplina,
                                semestre_prova=dados['semestre_referencia'],
                                defaults={
                                    'nota': nota,
                                    'matricula': matricula,
                                    'origem_dados': 'PLANILHA',
                                    'importacao': importacao,
                                }
                            )
                            resumo['provas_registradas'] += 1
                        except ValueError:
                            resumo['erros'] += 1

                # Atualiza status geral do aluno com base nas notas importadas
                atualizar_status_aprovacao_geral(aluno, dados['semestre_referencia'])

        except Exception as e:
            print(f"Erro ao processar item {item}: {e}")
            resumo['erros'] += 1

    return resumo