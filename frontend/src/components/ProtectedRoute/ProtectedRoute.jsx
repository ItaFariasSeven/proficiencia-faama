import { Navigate, useLocation } from 'react-router-dom'

/**
 * Protege rotas privadas verificando se existe um usuário logado.
 * Aceita tanto o admin quanto o aluno, mas redireciona para a rota correta:
 * - admin logado tentando acessar área do aluno → /visaogeral
 * - aluno logado tentando acessar área admin → /dadosaluno
 * - sem login → /login
 */
export default function ProtectedRoute({ children, tipo }) {
  const admin = JSON.parse(localStorage.getItem("admin") || "null");
  const aluno = JSON.parse(localStorage.getItem("aluno") || "null");
  const location = useLocation();

  if (tipo === "admin" && admin) {
    return children;
  }

  if (tipo === "aluno" && aluno) {
    return children;
  }

  if (tipo === "admin" && aluno) {
    return <Navigate to="/dadosaluno" replace state={{ from: location }} />;
  }

  if (tipo === "aluno" && admin) {
    return <Navigate to="/visaogeral" replace state={{ from: location }} />;
  }

  return <Navigate to="/login" replace state={{ from: location }} />;
}
