// Área do Aluno — dashboard pessoal (sem login interno)
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, GraduationCap, BookOpen, Calendar, Award, Mail, Hash, Percent, LogOut } from 'lucide-react'
import api from '../../services/api'

const STATUS_STYLES = {
  Aprovado: 'bg-green-100 text-green-700',
  Reprovado: 'bg-red-50 text-rose-600',
  Pendente: 'bg-amber-50 text-amber-600',
}

function normalizar(texto) {
  return (texto || '')
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim()
}

export default function StudentPage() {
  const navigate = useNavigate()

  const [aluno, setAluno] = useState(null)
  const [provas, setProvas] = useState([])
  const [loading, setLoading] = useState(true)
  const [erro, setErro] = useState('')

  // Verifica se o aluno está logado ao montar
  useEffect(() => {
      const alunoSalvo = localStorage.getItem('alunoLogado')

      if (!alunoSalvo) {
        navigate('/login')
        return
      }

      let parsed

      try {
        parsed = JSON.parse(alunoSalvo)
      } catch (error) {
        console.error('Erro ao interpretar dados do aluno:', error)

        localStorage.removeItem('alunoLogado')
        navigate('/login')
        return
      }

      if (!parsed.id) {
        console.error('Aluno armazenado sem identificador.')

        localStorage.removeItem('alunoLogado')
        navigate('/login')
        return
      }

      setAluno(parsed)

      carregarDadosAluno(parsed.id, parsed)
      carregarHistorico(parsed.id)

    }, [navigate])

  async function carregarDadosAluno(alunoId, alunoLocal) {
  try {
    const { data } = await api.get(`/alunos/${alunoId}/`)

    setAluno(data)

    localStorage.setItem(
      'alunoLogado',
      JSON.stringify(data)
    )

  } catch (error) {
    console.error(
      'Erro ao atualizar dados do aluno:',
      error.response?.data || error
    )

    // Mantém os dados que já estavam armazenados.
    setAluno(alunoLocal)
  }
}

async function carregarHistorico(alunoId) {
  setLoading(true)
  setErro('')

  try {
    const { data } = await api.get(`/alunos/${alunoId}/historico/`)

    console.log('HISTÓRICO RECEBIDO:', data.provas)

    setProvas(data.provas || [])

  } catch (err) {
    console.error('Erro ao carregar histórico:', err.response?.data || err)

    setErro(
      err.response?.data?.detail ||
      'Erro ao carregar histórico de provas.'
    )

  } finally {
    setLoading(false)
  }
}

  function handleLogout() {
    localStorage.removeItem('alunoLogado')
    navigate('/login')
  }

  // Agrupa as provas por semestre
  const provasPorSemestre = provas.reduce((acc, prova) => {
    const semestre = prova.semestre_prova || 'Sem semestre'
    if (!acc[semestre]) acc[semestre] = []
    acc[semestre].push(prova)
    return acc
  }, {})

  const semestresOrdenados = Object.keys(provasPorSemestre).sort((a, b) => {
    if (a === 'Sem semestre') return 1
    if (b === 'Sem semestre') return -1
    return b.localeCompare(a)
  })

  if (!aluno) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--background-general)]">
        <Loader2 size={32} className="animate-spin text-indigo-600" />
      </div>
    )
  }

  const statusAluno =
      aluno.aprovado_geral === null ||
      aluno.aprovado_geral === undefined
        ? 'Pendente'
        : aluno.aprovado_geral
          ? 'Aprovado'
          : 'Reprovado'

  return (
    <div className="w-full min-h-screen bg-[var(--background-general)] p-6">
      <div className="max-w-6xl mx-auto space-y-8">

        {/* Cabeçalho */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-[var(--text-dark)]">
              Olá, {aluno.nome} !
            </h1>
            <p className="text-sm text-gray-500">
              Aqui você encontra seu histórico de provas e dados acadêmicos.
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <LogOut size={16} /> Sair
          </button>
        </div>

        {/* Dados do aluno */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <InfoCard icon={<Hash size={20} />} label="RA" value={aluno.ra || '—'} />
          <InfoCard icon={<Mail size={20} />} label="E-mail" value={aluno.email || '—'} />
          <InfoCard
            icon={<Award size={20} />}
            label="Status"
            value={
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                STATUS_STYLES[statusAluno] || 'bg-gray-100 text-gray-600'
              }`}>
                {statusAluno}
              </span>
            }
          />
          <InfoCard icon={<Calendar size={20} />} label="Ano Aprovação" value={aluno.data_aprovacao_geral || '—'} />
          <InfoCard icon={<BookOpen size={20} />} label="Curso" value={aluno.curso_nome || aluno.curso || '—'} />
          <InfoCard icon={<Percent size={20} />} label="% de Curso" value={`${aluno.percentual_curso ?? 0}%`} />
          <InfoCard icon={<BookOpen size={20} />} label="Nota Matemática" value={aluno.nota_matematica ?? '—'} />
          <InfoCard icon={<BookOpen size={20} />} label="Nota Português" value={aluno.nota_portugues ?? '—'} />
        </div>

        {/* Histórico de provas por semestre */}
        <div className="bg-white rounded-2xl shadow-[0px_4px_4px_0px_rgba(69,75,87,0.12)] p-6">
          <h2 className="text-xl font-semibold text-[var(--text-dark)] mb-4">
            Histórico de Provas
          </h2>

          {loading ? (
            <div className="flex items-center gap-2 text-sm text-gray-500 py-8">
              <Loader2 size={16} className="animate-spin" /> Carregando histórico...
            </div>
          ) : erro ? (
            <p className="text-sm text-red-500">{erro}</p>
          ) : semestresOrdenados.length === 0 ? (
            <p className="text-sm text-gray-400">Nenhuma prova encontrada no histórico.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {semestresOrdenados.map((semestre) => {
                const provasDoSemestre = provasPorSemestre[semestre]
                const localizarProva = (disciplinaAlvo) => {
                  const registros = provasDoSemestre.filter((p) =>
                    [p.disciplina, p.disciplina_display].some(
                      (disciplina) => normalizar(disciplina) === disciplinaAlvo
                    )
                  )
              
                  return (
                    registros.find(
                      (p) => p.nota !== null && p.nota !== undefined
                    ) || registros[0]
                  )
                }

                const notaMat = localizarProva('MATEMATICA')
                const notaPort = localizarProva('PORTUGUES')


                return (
                  <div
                    key={semestre}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 shadow-sm hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                        <Calendar size={14} /> Semestre {semestre}
                      </span>
                    </div>

                    <div className="space-y-3">
                      <NotaRow disciplina="Matemática" nota={notaMat?.nota} status={notaMat?.status} />
                      <NotaRow disciplina="Português" nota={notaPort?.nota} status={notaPort?.status} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function InfoCard({ icon, label, value }) {
  return (
    <div className="bg-white rounded-xl shadow-[0px_4px_4px_0px_rgba(69,75,87,0.12)] pt-4 pb-4 pl-2 pr-0 flex items-start gap-3">
      <div className="text-indigo-600 mt-0.5">{icon}</div>
      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{label}</p>
        <p className="text-sm font-medium text-[var(--text-dark)] mt-1.5 break-words">{value}</p>
      </div>
    </div>
  )
}

function NotaRow({ disciplina, nota, status }) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <p className="text-xs text-gray-500">{disciplina}</p>
        <p className="text-lg font-bold text-slate-800">
          {nota !== undefined && nota !== null ? nota : '—'}
        </p>
      </div>
      {status && (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${STATUS_STYLES[status] || 'bg-gray-100 text-gray-600'}`}>
          {status}
        </span>
      )}
    </div>
  )
}
