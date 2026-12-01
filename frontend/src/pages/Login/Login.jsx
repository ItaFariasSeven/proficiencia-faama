import { useState } from "react"
import { useNavigate } from "react-router-dom"
import api from "../../services/api"
import LogoFaama from "../../assets/images/logoFaama.png"

export default function Login() {
  const navigate = useNavigate()

  const [usuario, setUsuario] = useState("")
  const [senha, setSenha] = useState("")
  const [erro, setErro] = useState("")
  const [carregando, setCarregando] = useState(false)

  function normalizarRa(ra) {
    const numeros = (ra || "").replace(/\D/g, "")
    return numeros.replace(/^0+/, "") || "0"
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setErro("");
    setCarregando(true);

    const identificador = usuario.trim();
    const ehAluno = /^\d+$/.test(identificador.replace(/\s/g, ""))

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
      const { data } = await api.post(
        "/alunos/auth/identificar/", {ra: identificador, senha_ou_data: senha}
      );

      if (data.status === "criar_senha") {
        navigate("/criar-senha", {
          state: {
            aluno: data.aluno,
            dataNascimento: senha,
          },
        })
        return
      }

      if (data.status === "logado") {
        localStorage.setItem("alunoLogado", JSON.stringify(data.aluno))
        navigate("/dadosaluno")
        return
      }

      setErro("Resposta inesperada do servidor.")

      } catch (error) {
      console.error("Erro no login:", error.response?.data || error)

      const resposta = error.response?.data

      let mensagem = "Erro ao realizar login. Tente novamente."

      if (typeof resposta === "string") {
        mensagem = resposta
      } else if (resposta?.erro) {
        mensagem = resposta.erro
      } else if (resposta?.detail) {
        mensagem = resposta.detail
      } else if (resposta?.non_field_errors) {
        mensagem = Array.isArray(resposta.non_field_errors)
          ? resposta.non_field_errors.join(" ")
          : resposta.non_field_errors
      } else if (resposta?.username) {
        mensagem = Array.isArray(resposta.username)
          ? resposta.username.join(" ")
          : resposta.username
      } else if (resposta?.password) {
        mensagem = Array.isArray(resposta.password)
          ? resposta.password.join(" ")
          : resposta.password
      }

      console.log("Resposta de erro do login:", resposta)

      setErro(mensagem)
    } finally {
      setCarregando(false)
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
          <p className="text-gray-400 text-xs mt-1">
            Alunos: no primeiro acesso, use sua data de nascimento.
          </p>
        </div>

        {erro && <p className="text-red-400 text-sm">{erro}</p>}

        <button
          type="submit"
          disabled={carregando}
          className="mt-4 bg-blue-800 text-white text-xl font-['Gabarito'] rounded-xl h-12 hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50"
        >
          {carregando ? "Entrando..." : "Login"}
        </button>

        <button
          type="button"
          onClick={() =>
            navigate("/recuperar-senha", { state: { ra: usuario } })
          }
          className="text-sm text-blue-300 hover:text-blue-100 underline self-center"
        >
          Esqueci minha senha
        </button>
      </form>
    </div>
  )
}
