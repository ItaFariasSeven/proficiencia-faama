from django.db import models
from django.contrib.auth.hashers import make_password, check_password

def normalizar_ra(ra):
    if not ra:
        return ""
    numeros = "".join(c for c in str(ra) if c.isdigit())
    return numeros.lstrip("0") or "0"

# Create your models here.
class Aluno(models.Model):
    ra = models.CharField(max_length=20, unique=True, null=True, blank=True, db_index=True)
    ra_numerico = models.CharField(max_length=20, null=True, blank=True, db_index=True, help_text="RA sem zeros a esquerda, usado para a busca")
    nome = models.CharField(max_length=200)
    email = models.EmailField(unique=True, db_index=True, blank=True)

    data_nascimento = models.DateField(null=True, blank=True)
    senha_hash = models.CharField(max_length=128, null=True, blank=True)

    aprovado_geral = models.BooleanField(default=False)
    data_aprovacao_geral = models.CharField(max_length=10, null=True, blank=True, help_text="Ex: 2026.1")

    nota_matematica = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    nota_portugues = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)

    criado_em = models.DateTimeField(auto_now_add=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["nome"]

    def save(self, *args, **kwargs):
        self.ra_numerico = normalizar_ra(self.ra)
        super().save(*args, **kwargs)

    def definir_senha(self, senha):
        self.senha_hash = make_password(senha)
        self.save(update_fields=["senha_hash", "atualizado_em"])

    def verificar_senha(self, senha):
        if not self.senha_hash:
            return False
        return check_password(senha, self.senha_hash)

    def primeiro_acesso(self):
        return not self.senha_hash

    def __str__(self):
        return f"{self.nome} ({self.email})"