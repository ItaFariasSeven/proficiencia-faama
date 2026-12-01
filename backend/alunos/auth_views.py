from datetime import datetime
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .models import Aluno, normalizar_ra
from .serializers import AlunoSerializer
from .services import buscar_aluno_totvs, criar_aluno_da_totvs


def parse_data_nascimento(texto):
    """
    Converte '01/01/2000' em date. Retorna None se inválido.
    """
    if not texto:
        return None
    try:
        return datetime.strptime(texto.strip(), "%d/%m/%Y").date()
    except ValueError:
        return None


def validar_senha(senha, confirmacao):
    erros = []
    if not senha:
        erros.append("A senha é obrigatória.")
    elif len(senha) < 6:
        erros.append("A senha deve ter no mínimo 6 caracteres.")
    if senha != confirmacao:
        erros.append("As senhas não conferem.")
    return erros


@api_view(["POST"])
def identificar_aluno(request):
    """
    POST /alunos/auth/identificar/
    {
      "ra": "0236684",
      "senha_ou_data": "01/01/2000"
    }
    """
    ra = request.data.get("ra", "")
    senha_ou_data = request.data.get("senha_ou_data", "")

    ra_norm = normalizar_ra(ra)

    aluno = Aluno.objects.filter(ra_numerico=ra_norm).first()

    # Se não existe localmente, tenta buscar na TOTVS e criar
    if not aluno:
        dados_totvs = buscar_aluno_totvs(ra)  # passa o RA original (com zero se digitou)
        if dados_totvs:
            aluno = criar_aluno_da_totvs(dados_totvs)
        else:
            return Response(
                {"erro": "Aluno não encontrado."},
                status=status.HTTP_400_BAD_REQUEST,
            )

    # Se existe localmente mas não tem data de nascimento, busca na TOTVS para atualizar
    if aluno and not aluno.data_nascimento:
        dados_totvs = buscar_aluno_totvs(ra)  # passa o RA original
        if dados_totvs and dados_totvs.get("data_nascimento"):
            aluno.data_nascimento = dados_totvs["data_nascimento"]
            aluno.save(update_fields=["data_nascimento", "atualizado_em"])

    data_digitada = parse_data_nascimento(senha_ou_data)

    # Primeiro acesso: só aceita data de nascimento
    if aluno.primeiro_acesso():
        if not data_digitada:
            return Response(
                {"erro": "Primeiro acesso. Informe sua data de nascimento no formato dd/mm/aaaa."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if aluno.data_nascimento != data_digitada:
            return Response(
                {"erro": "Data de nascimento incorreta."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "status": "criar_senha",
                "aluno": AlunoSerializer(aluno).data,
            }
        )

    # Já tem senha: valida a senha digitada
    if aluno.verificar_senha(senha_ou_data):
        return Response(
            {
                "status": "logado",
                "aluno": AlunoSerializer(aluno).data,
            }
        )

    # Se digitou a data de nascimento em vez da senha
    if data_digitada and aluno.data_nascimento == data_digitada:
        return Response(
            {"erro": "Você já criou uma senha. Use sua senha para entrar."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return Response(
        {"erro": "Senha incorreta."},
        status=status.HTTP_400_BAD_REQUEST,
    )


@api_view(["POST"])
def definir_senha(request):
    """
    POST /alunos/auth/definir-senha/
    {
      "ra": "0236684",
      "data_nascimento": "01/01/2000",
      "nova_senha": "123456",
      "confirma_senha": "123456"
    }
    """
    ra = request.data.get("ra", "")
    data_nascimento = parse_data_nascimento(request.data.get("data_nascimento", ""))
    nova_senha = request.data.get("nova_senha", "")
    confirma_senha = request.data.get("confirma_senha", "")

    erros = validar_senha(nova_senha, confirma_senha)
    if erros:
        return Response({"erro": " ".join(erros)}, status=status.HTTP_400_BAD_REQUEST)

    ra_norm = normalizar_ra(ra)
    aluno = Aluno.objects.filter(ra_numerico=ra_norm).first()

    if not aluno:
        return Response({"erro": "Aluno não encontrado."}, status=status.HTTP_400_BAD_REQUEST)

    if not data_nascimento or aluno.data_nascimento != data_nascimento:
        return Response(
            {"erro": "Data de nascimento incorreta."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    aluno.definir_senha(nova_senha)

    return Response(
        {
            "status": "sucesso",
            "mensagem": "Senha criada com sucesso.",
            "aluno": AlunoSerializer(aluno).data,
        }
    )


@api_view(["POST"])
def recuperar_senha(request):
    """
    POST /alunos/auth/recuperar-senha/
    {
      "ra": "0236684",
      "data_nascimento": "01/01/2000",
      "nova_senha": "123456",
      "confirma_senha": "123456"
    }
    """
    return definir_senha(request)
