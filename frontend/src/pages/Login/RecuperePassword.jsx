import { useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import api from "../../services/api"
import LogoFaama from "../../assets/images/logoFaama.png"

export default function RecuperePassword() {
  const navigate = useNavigate()
  const location = useLocation()

  const [ra, setRa] = useState(location.state?.ra || "")
  const [dataNascimento, setDataNascimento] = useState("")
  const [novaSenha, setNovaSenha] = useState("")
  const [confirmaSenha, setConfirmaSenha] = useState("")
  const [erro, setErro] = useState("")
  const [sucesso, setSucesso] = useState("")
  const [carregando, setCarregando] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setErro("")
    setSucesso("")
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
      const { data } = await api.post("/alunos/auth/recuperar-senha/", {
        ra,
        data_nascimento: dataNascimento,
        nova_senha: novaSenha,
        confirma_senha: confirmaSenha,
      })

      setSucesso(data.mensagem || "Senha redefinida com sucesso.")
      setTimeout(() => navigate("/login"), 2000)
    } catch (error) {
      console.error("Erro ao recuperar senha:", error.response?.data || error)

      const mensagem =
        error.response?.data?.erro ||
        "Erro ao recuperar senha. Tente novamente."

      setErro(mensagem)
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className="w-full min-h-screen bg-slate-900 flex flex-col items-center px-4 py-10">
      <img className="w-54 md:w-60" src={LogoFaama} alt="FAAMA" />

      <h1 className="text-[var(--text-light)] text-4xl md:text-5xl font-['Kavoon'] mt-8 mb-6 text-center">
        Recuperar Senha
      </h1>

      <p className="text-gray-300 text-lg mb-8 text-center max-w-2xl">
        Informe seu RA e data de nascimento para criar uma nova senha.
      </p>

      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl flex flex-col gap-5"
      >
        <div className="flex flex-col gap-1">
          <label className="text-[var(--text-light)] text-2xl font-['Gabarito']">
            RA
          </label>
          <input
            type="text"
            value={ra}
            onChange={(e) => setRa(e.target.value)}
            placeholder="Seu RA"
            className="w-full h-14 bg-rose-50 rounded-2xl px-4 text-slate-900 text-xl font-['Gabarito'] outline-none"
            required
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[var(--text-light)] text-2xl font-['Gabarito']">
            Data de nascimento
          </label>
          <input
            type="text"
            value={dataNascimento}
            onChange={(e) => setDataNascimento(e.target.value)}
            placeholder="dd/mm/aaaa"
            className="w-full h-14 bg-rose-50 rounded-2xl px-4 text-slate-900 text-xl font-['Gabarito'] outline-none"
            required
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[var(--text-light)] text-2xl font-['Gabarito']">
            Nova senha
          </label>
          <input
            type="password"
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
            placeholder="Mínimo 6 caracteres"
            className="w-full h-14 bg-rose-50 rounded-2xl px-4 text-slate-900 text-xl font-['Gabarito'] outline-none"
            required
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-[var(--text-light)] text-2xl font-['Gabarito']">
            Confirmar nova senha
          </label>
          <input
            type="password"
            value={confirmaSenha}
            onChange={(e) => setConfirmaSenha(e.target.value)}
            placeholder="Digite a senha novamente"
            className="w-full h-14 bg-rose-50 rounded-2xl px-4 text-slate-900 text-xl font-['Gabarito'] outline-none"
            required
          />
        </div>

        {erro && <p className="text-red-400 text-sm text-center">{erro}</p>}
        {sucesso && <p className="text-green-400 text-sm text-center">{sucesso}</p>}

        <button
          type="submit"
          disabled={carregando}
          className="mt-4 bg-blue-800 text-white text-xl font-['Gabarito'] rounded-xl h-12 hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50"
        >
          {carregando ? "Salvando..." : "Redefinir Senha"}
        </button>

        <button
          type="button"
          onClick={() => navigate("/login")}
          className="text-sm text-blue-300 hover:text-blue-200 underline self-center"
        >
          Voltar para o login
        </button>
      </form>
    </div>
  )
}
