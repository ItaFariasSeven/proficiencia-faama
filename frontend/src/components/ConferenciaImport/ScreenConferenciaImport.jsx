import { useState } from 'react'
import api from '../../services/api'

/**
 * Recebe uma lista de itens de preview vindos do backend e permite
 * ao operador escolher vínculo, criação ou edição antes de confirmar.
 */
export default function ScreenConferenciaImport({ preview, arquivoName, onConcluido }) {
  const [itens, setItens] = useState(
    preview.map((item, idx) => ({
      ...item,
      id: idx,
      acao_escolhida: item.acao,
      aluno_escolhido: item.aluno_existente?.id || null,
    }))
  )
  const [salvando, setSalvando] = useState(false)

  function escolherAcao(itemId, acao, alunoId = null) {
    setItens((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? { ...item, acao_escolhida: acao, aluno_escolhido: alunoId }
          : item
      )
    )
  }

  function editarDadosPlanilha(itemId, campo, valor) {
    setItens((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? { ...item, dados_planilha: { ...item.dados_planilha, [campo]: valor } }
          : item
      )
    )
  }

  function parseNota(valor) {
    if (!valor || String(valor).toLowerCase() === 'nan') return null
    const numero = parseFloat(String(valor).replace(',', '.'))
    return isNaN(numero) ? null : numero
  }

  function notaInvalida(valor) {
    const nota = parseNota(valor)
    return nota === null || nota < 0 || nota > 10
  }

  function periodoInvalido(item) {
    const periodo = item.dados_planilha.periodo
    const duracao = item.dados_planilha.duracao_curso
    return periodo && duracao && Number(periodo) > Number(duracao)
  }

  async function confirmarImportacao() {
    const pendentes = itens.filter(
      (i) => i.acao_escolhida === 'conferir' && !i.aluno_escolhido
    )
    if (pendentes.length > 0) {
      alert(`Ainda existem ${pendentes.length} alunos pendentes de conferência.`)
      return
    }

    const payload = itens.map((item) => ({
      acao: item.acao_escolhida === 'conferir' ? 'vincular' : item.acao_escolhida,
      aluno_id: item.aluno_escolhido,
      dados_planilha: item.dados_planilha,
    }))

    setSalvando(true)
    try {
      const { data } = await api.post('/proficiencia/confirmar-importacao/', {
        arquivo_name: arquivoName,
        itens: payload,
      })
      onConcluido?.(data)
    } catch (err) {
      console.error(err)
      alert('Erro ao confirmar importação.')
    } finally {
      setSalvando(false)
    }
  }

  function inputClass(erro) {
    return `w-full border rounded px-2 py-1 text-sm ${
      erro ? 'border-red-500 bg-red-50 text-red-900' : 'border-gray-300'
    }`
  }

  return (
    <div className="w-full p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-medium text-zinc-800">Conferência de importação</h2>
        <button
          onClick={confirmarImportacao}
          disabled={salvando}
          className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg disabled:opacity-50"
        >
          {salvando ? 'Salvando...' : 'Confirmar importação'}
        </button>
      </div>

      {itens.map((item) => {
        const dados = item.dados_planilha
        const temInconsistencia = item.acao === 'conferir' || item.motivo

        return (
          <div
            key={item.id}
            className={`border rounded-lg p-4 ${
              item.acao_escolhida === 'criar'
                ? 'border-green-200 bg-green-50'
                : item.acao_escolhida === 'vincular'
                ? 'border-blue-200 bg-blue-50'
                : 'border-yellow-200 bg-yellow-50'
            }`}
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase">Nome</label>
                <input
                  type="text"
                  value={dados.nome}
                  onChange={(e) => editarDadosPlanilha(item.id, 'nome', e.target.value)}
                  className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase">E-mail</label>
                <input
                  type="email"
                  value={dados.email}
                  onChange={(e) => editarDadosPlanilha(item.id, 'email', e.target.value)}
                  className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase">RA</label>
                <input
                  type="text"
                  value={dados.ra || ''}
                  onChange={(e) => editarDadosPlanilha(item.id, 'ra', e.target.value)}
                  className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase">Curso</label>
                <input
                  type="text"
                  value={dados.curso}
                  disabled
                  className="w-full border border-gray-300 rounded px-2 py-1 text-sm bg-gray-100"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase">
                  Período {dados.duracao_curso ? `(máx. ${dados.duracao_curso})` : ''}
                </label>
                <input
                  type="number"
                  value={dados.periodo || ''}
                  onChange={(e) => editarDadosPlanilha(item.id, 'periodo', e.target.value)}
                  className={inputClass(periodoInvalido(item))}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase">
                  Nota Matemática (0-10)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={dados.nota_matematica}
                  onChange={(e) => editarDadosPlanilha(item.id, 'nota_matematica', e.target.value)}
                  className={inputClass(notaInvalida(dados.nota_matematica))}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase">
                  Nota Português (0-10)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={dados.nota_portugues}
                  onChange={(e) => editarDadosPlanilha(item.id, 'nota_portugues', e.target.value)}
                  className={inputClass(notaInvalida(dados.nota_portugues))}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase">Semestre</label>
                <input
                  type="text"
                  value={dados.semestre_referencia}
                  disabled
                  className="w-full border border-gray-300 rounded px-2 py-1 text-sm bg-gray-100"
                />
              </div>
            </div>

            {temInconsistencia && item.motivo && (
              <div className="mb-4 p-3 bg-red-100 border border-red-300 rounded text-sm text-red-800">
                <strong>⚠️ Inconsistências:</strong> {item.motivo}
              </div>
            )}

            {item.acao_escolhida === 'conferir' && (
              <div className="space-y-3">
                <p className="text-sm text-yellow-800 font-medium">
                  Possível aluno já existente. Escolha uma ação:
                </p>

                <div className="flex flex-wrap gap-3 mb-3">
                  <button
                    onClick={() => escolherAcao(item.id, 'criar')}
                    className={`px-3 py-1.5 text-sm rounded border ${
                      item.acao_escolhida === 'criar'
                        ? 'bg-green-600 text-white border-green-600'
                        : 'bg-white text-green-700 border-green-300 hover:bg-green-50'
                    }`}
                  >
                    Criar novo aluno
                  </button>

                  <button
                    onClick={() => escolherAcao(item.id, 'vincular', item.aluno_existente?.id)}
                    className={`px-3 py-1.5 text-sm rounded border ${
                      item.acao_escolhida === 'vincular'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-blue-700 border-blue-300 hover:bg-blue-50'
                    }`}
                  >
                    Vincular ao aluno existente
                  </button>
                </div>

                {item.candidatos?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-gray-500 uppercase">
                      Candidatos encontrados
                    </p>
                    {item.candidatos.map((candidato) => (
                      <label
                        key={candidato.id}
                        className={`flex items-center justify-between p-3 rounded border cursor-pointer ${
                          item.aluno_escolhido === candidato.id
                            ? 'border-blue-500 bg-blue-100'
                            : 'border-gray-200 bg-white'
                        }`}
                      >
                        <div className="text-sm">
                          <p className="font-medium text-zinc-800">{candidato.nome}</p>
                          <p className="text-gray-500">
                            {candidato.email} — RA: {candidato.ra || '-'}
                          </p>
                        </div>
                        <input
                          type="radio"
                          name={`candidato-${item.id}`}
                          checked={item.aluno_escolhido === candidato.id}
                          onChange={() => escolherAcao(item.id, 'vincular', candidato.id)}
                          className="size-4"
                        />
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}

            {item.acao_escolhida !== 'conferir' && (
              <div className="space-y-3">
                {item.acao_escolhida === 'vincular' && (
                  <p className="text-sm text-blue-700">
                    ✅ Vínculo automático com{' '}
                    <strong>
                      {item.candidatos?.find((c) => c.id === item.aluno_escolhido)?.nome ||
                        item.aluno_existente?.nome}
                    </strong>
                  </p>
                )}

                {item.acao_escolhida === 'criar' && (
                  <p className="text-sm text-green-700">
                    ➕ Será criado como novo aluno.
                  </p>
                )}

                <button
                  onClick={() => escolherAcao(item.id, 'conferir', null)}
                  className="px-3 py-1.5 text-sm rounded border bg-white text-blue-700 border-blue-300 hover:bg-blue-50"
                >
                  Voltar para conferência
                </button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
