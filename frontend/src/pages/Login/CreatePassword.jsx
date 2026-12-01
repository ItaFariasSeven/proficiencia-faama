import { useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import api from "../../services/api"
import LogoFaama from "../../assets/images/logoFaama.png"

export default function CreatePassword() {
  const navigate = useNavigate()
  const location = useLocation()
  const { aluno, dataNascimento } = location.state || {}

  const [novaSenha, setNovaSenha] = useState("")
  const [confirmaSenha, setConfirmaSenha] = useState("")
  const [erro, setErro] = useState("")
  const [carregando, setCarregando] = useState(false)

  // Se acessar direto sem ter vindo do login, volta
  if (!aluno) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center px-4">
        <p className="text-white mb-4">Acesso não autorizado.</p>
        <button
          onClick={() => navigate("/login")}
          className="text-blue-300 hover:text-blue-200 underline"
        >
          Voltar para o login
        </button>
      </div>
    )
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setErro("")
    setCarregando(true)

    if (novaSenha.length < 6) {
      setErro("A senha deve ter no mínimo 6 caracteres.")
      setCarregando(false)
      return
    }

    if (novaSenha !== confirmaSenha) {
      setErro("As senhas não conferem.")
      setCarregando(false)
      return
    }

    try {
      const { data } = await api.post("/alunos/auth/definir-senha/", {
        ra: aluno.ra,
        data_nascimento: dataNascimento,
        nova_senha: novaSenha,
        confirma_senha: confirmaSenha,
      })

      localStorage.setItem("alunoLogado", JSON.stringify(data.aluno))
      navigate("/dadosaluno")
    } catch (error) {
      console.error("Erro ao criar senha:", error.response?.data || error)

      const mensagem =
        error.response?.data?.erro ||
        "Erro ao criar senha. Tente novamente."

      setErro(mensagem)
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className="w-full min-h-screen bg-slate-900 flex flex-col items-center px-4 py-10">
      <img className="w-54 md:w-60" src={LogoFaama} alt="FAAMA" />

      <h1 className="text-[var(--text-light)] text-4xl md:text-5xl font-['Kavoon'] mt-8 mb-6 text-center">
        Criar Senha
      </h1>

      <p className="text-[var(--text-light)] text-lg mb-10 text-center max-w-2xl">
        Olá, <strong>{aluno.nome}</strong>.<br />
        Crie uma senha de acesso para o portal de proficiência acadêmica.
      </p>

      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl flex flex-col gap-5"
      >
        <div className="flex flex-col gap-1">
          <label
            htmlFor="nova-senha"
            className="text-[var(--text-light)] text-2xl font-['Gabarito']"
          >
            Nova senha
          </label>
          <input
            id="nova-senha"
            type="password"
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
            placeholder="Mínimo 6 caracteres"
            className="w-full h-14 bg-rose-50 rounded-2xl px-4 text-slate-900 text-xl font-['Gabarito'] outline-none"
            required
          />
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor="confirma-senha"
            className="text-[var(--text-light)] text-2xl font-['Gabarito']"
          >
            Confirmar senha
          </label>
          <input
            id="confirma-senha"
            type="password"
            value={confirmaSenha}
            onChange={(e) => setConfirmaSenha(e.target.value)}
            placeholder="Digite a senha novamente"
            className="w-full h-14 bg-rose-50 rounded-2xl px-4 text-slate-900 text-xl font-['Gabarito'] outline-none"
            required
          />
        </div>

        {erro && <p className="text-red-400 text-sm text-center">{erro}</p>}

        <button
          type="submit"
          disabled={carregando}
          className="mt-4 bg-blue-800 text-white text-xl font-['Gabarito'] rounded-xl h-12 hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50"
        >
          {carregando ? "Salvando..." : "Criar Senha"}
        </button>
      </form>
    </div>
  )
}
