import { useState } from "react"
import { useNavigate } from "react-router-dom"
import api from "../../services/api"
import LogoFaama from "../../assets/images/logoFaama.png"

export default function Login() {
  const [usuario, setUsuario] = useState("")
  const [senha, setSenha] = useState("")
  const [erro, setErro] = useState("")
  const [carregando, setCarregando] = useState(false)
  const navigate = useNavigate()

  async function handleSubmit(event) {
  event.preventDefault();

  setErro("");
  setCarregando(true);

  const identificador = usuario.trim();
  const raNormalizado = identificador.replace(/\D/g, "");

  // Identifica se o acesso é de um aluno ou administrador.
  const ehAluno = /^\d+$/.test(identificador);

  try {
    // ========================================
    // 1. AUTENTICAÇÃO DO ADMINISTRADOR (CADI)
    // ========================================
    if (!ehAluno) {
      const { data } = await api.post("/api/login/", {
        username: identificador,
        password: senha,
      });

      localStorage.setItem("token", data.token);

      navigate("/visaogeral");
      return;
    }

    // ========================================
    // 2. IDENTIFICAÇÃO DO ALUNO (RA)
    // ========================================
    const { data: alunos } = await api.get(
      `/alunos/?search=${encodeURIComponent(identificador)}`
    );

    const listaAlunos = Array.isArray(alunos)
      ? alunos
      : alunos.results || [];

    const alunoEncontrado = listaAlunos.find(
      (aluno) =>
        String(aluno.ra || "").replace(/\D/g, "") === raNormalizado
    );

    if (!alunoEncontrado) {
      setErro("Aluno não encontrado. Confira seu RA.");
      return;
    }

    // Verifica o formato da data de nascimento.
    const dataRegex = /^\d{2}\/\d{2}\/\d{4}$/;

    if (!dataRegex.test(senha)) {
      setErro("Informe sua data de nascimento no formato dd/mm/aaaa.");
      return;
    }

    // Salva os dados do aluno.
    localStorage.setItem(
      "alunoLogado",
      JSON.stringify(alunoEncontrado)
    );

    navigate("/dadosaluno");

  } catch (error) {
    console.error("Erro no login:", error.response?.data || error);

    setErro(
      error.response?.data?.detail ||
      "Usuário, senha ou dados inválidos."
    );

  } finally {
    setCarregando(false);
  }
}

  return (
    <div className="w-full min-h-screen bg-slate-900 flex flex-col items-center px-4 py-10">
      <img className="w-54 md:w-60" src={LogoFaama} alt="FAAMA" />

      <h1 className="text-[var(--text-light)] text-5xl md:text-7xl font-['Kavoon'] mt-8 mb-10">
        Proficiência
      </h1>

      <form onSubmit={handleSubmit} className="w-full max-w-2xl flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <label htmlFor="usuario" className="text-[var(--text-light)] text-2xl md:text-3xl font-['Gabarito']">
            Usuário
          </label>
          <input
            id="usuario"
            type="text"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            placeholder="Usuário do CADI ou RA de Aluno"
            className="w-full h-14 bg-rose-50 rounded-2xl px-4 text-slate-900 text-xl font-['Gabarito'] outline-none"
            required
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="senha" className="text-[var(--text-light)] text-2xl md:text-3xl font-['Gabarito']">
            Senha
          </label>
          <input
            id="senha"
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder="Senha ou data de nascimento (dd/mm/aaaa)"
            className="w-full h-14 bg-rose-50 rounded-2xl px-4 text-slate-900 text-xl font-['Gabarito'] outline-none"
            required
          />
        </div>

        {erro && <p className="text-red-400 text-sm">{erro}</p>}

        <button
          type="submit"
          disabled={carregando}
          className="mt-4 bg-blue-800 text-white text-xl font-['Gabarito'] rounded-xl h-12 hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50"
        >
          {carregando ? "Entrando..." : "Login"}
        </button>
      </form>
    </div>
  )
}
