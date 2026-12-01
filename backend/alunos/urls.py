from django.urls import include, path
from . import views
from rest_framework.routers import DefaultRouter
from .views import AlunoViewSet, AlunoUpdateView
from .auth_views import identificar_aluno, definir_senha, recuperar_senha

router = DefaultRouter()
router.register(r"", AlunoViewSet, basename="aluno"),

urlpatterns = [
    path('', include(router.urls)),
    path('<int:pk>/update/', AlunoUpdateView.as_view(), name='aluno-update'),
    path("auth/identificar/", identificar_aluno, name="aluno-identificar"),
    path("auth/definir-senha/", definir_senha, name="aluno-definir-senha"),
    path("auth/recuperar-senha/", recuperar_senha, name="aluno-recuperar-senha"),
]