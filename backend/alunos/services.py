import re
from datetime import datetime

import requests
from django.conf import settings

from matricula.models import MatriculaSemestre
from .models import Aluno


URL_TOTVS = (
    "https://institutoadventista160181.rm.cloudtotvs.com.br:8051"
    "/api/framework/v1/consultaSQLServer/RealizaConsulta/FAAMA.APIVI/5/s"
)


def converter_periodo_letivo(texto):
    """
    Converte '1º Semestre de 2025' em '2025.1'.
    Se não conseguir, retorna o texto original.
    """
    if not texto:
        return texto
    match = re.search(r"(\d+)\u00ba?\s*Semestre\s+de\s+(\d{4})", texto, re.IGNORECASE)
    if match:
        semestre, ano = match.groups()
        return f"{ano}.{semestre}"
    return texto


def parse_data_nascimento_totvs(raw):
    """
    Converte '1996-03-15T00:00:00-03:00' em date.
    """
    if not raw:
        return None
    try:
        return datetime.fromisoformat(raw).date()
    except ValueError:
        return None


def _buscar_raw_totvs(ra):
    """
    Faz a requisição à TOTVS para um RA específico.
    Retorna a lista bruta da resposta ou None.
    """
    user = getattr(settings, "TOTVS_API_USER", None)
    password = getattr(settings, "TOTVS_API_PASSWORD", None)

    print(f"CREDENCIAIS LIDAS: user={user}, password={'*' * len(password) if password else None}")
    print(f"CREDENCIAIS ENVIADAS: auth={(user, password)}")

    try:
        response = requests.get(
            URL_TOTVS,
            params={"RA": ra},
            auth=(user, password) if user and password else None,
            timeout=15,
        )
        response.raise_for_status()
    except requests.RequestException as e:
        print(f"ERRO TOTVS para RA {ra}: {e}")
        return None

    try:
        dados = response.json()
    except ValueError:
        return None

    # A API pode retornar um dict ou uma lista
    if isinstance(dados, dict):
        # Se vier { "items": [...] } ou similar
        for chave in ["items", "result", "dados", "data", "registros"]:
            if chave in dados and isinstance(dados[chave], list):
                return dados[chave]
        # Se vier um único dict, transforma em lista
        return [dados]
    if isinstance(dados, list):
        return dados

    return None


def _filtrar_por_ra(lista, ra_procurado):
    """
    Filtra a lista da TOTVS pelo RA (com ou sem zero).
    """
    ra_procurado_norm = ra_procurado.lstrip("0") or "0"

    for item in lista:
        if not isinstance(item, dict):
            continue
        ra_api = str(item.get("RA", "")).strip()
        ra_api_norm = ra_api.lstrip("0") or "0"
        if ra_api_norm == ra_procurado_norm:
            return item
    return None


def buscar_aluno_totvs(ra):
    """
    Consulta a API da TOTVS pelo RA.
    Tenta primeiro com o RA original, depois com zero à esquerda.
    Retorna um dict normalizado ou None.
    """
    tentativas = []
    if ra:
        tentativas.append(ra)
    # Se tiver menos dígitos, tenta preencher com zero à esquerda (ex: 82539 -> 082539)
    if ra and ra.isdigit() and len(ra) < 8:
        tentativas.append(ra.zfill(8))

    ja_tentados = set()
    for ra_tentativa in tentativas:
        if ra_tentativa in ja_tentados:
            continue
        ja_tentados.add(ra_tentativa)

        print(f"Buscando TOTVS com RA: {ra_tentativa}")
        lista = _buscar_raw_totvs(ra_tentativa)
        print(f"Resposta TOTVS ({ra_tentativa}): {len(lista) if lista else 0} itens")

        if not lista:
            continue

        item = _filtrar_por_ra(lista, ra_tentativa)
        if item:
            print(f"Aluno encontrado na TOTVS: {item.get('NOME')}")
            break
    else:
        return None

    ra_api = str(item.get("RA", "")).strip()
    ra_norm = ra_api.lstrip("0") or "0"

    return {
        "ra": ra_norm,
        "nome": (item.get("NOME") or "").strip(),
        "email": (item.get("EMAIL") or "").strip(),
        "data_nascimento": parse_data_nascimento_totvs(item.get("DTNASCIMENTO")),
        "curso": (item.get("NOMECURSO") or "").strip(),
        "periodo": converter_periodo_letivo((item.get("PERIODO_LETIVO") or "").strip()),
        "turno": (item.get("NOMETURNO") or "").strip(),
    }


def criar_aluno_da_totvs(dados):
    """
    Cria ou atualiza Aluno + MatriculaSemestre a partir dos dados da TOTVS.
    """
    aluno, created = Aluno.objects.get_or_create(
        ra=dados["ra"],
        defaults={
            "nome": dados["nome"],
            "email": dados["email"],
            "data_nascimento": dados["data_nascimento"],
        },
    )

    # Se já existia, atualiza dados que podem ter mudado
    if not created:
        aluno.nome = dados["nome"] or aluno.nome
        aluno.email = dados["email"] or aluno.email
        if dados["data_nascimento"]:
            aluno.data_nascimento = dados["data_nascimento"]
        aluno.save()

    # Cria matrícula se tiver curso/período
    if dados["curso"] or dados["periodo"]:
        MatriculaSemestre.objects.get_or_create(
            aluno=aluno,
            semestre_referencia=dados["periodo"] or "-",
            defaults={
                "curso": dados["curso"] or "-",
                "turno": dados["turno"] or "-",
            },
        )

    return aluno
