// Importar dados
import { useState } from 'react'
import api from '../../services/api'
import UploadArea from '../../components/UploadArea/UploadArea'
import ScreenConferenciaImport from '../../components/ConferenciaImport/ScreenConferenciaImport'
import planilhaModelo from '../../assets/excel/modelo_informacoes_sistema_de_nivelamento.xlsx?url';
import {ArrowBigDownDash} from 'lucide-react'

export default function ImportData() {
  const [preview, setPreview] = useState(null)
  const [resumoFinal, setResumoFinal] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')

  async function handleArquivo(file) {
    setEnviando(true)
    setErro('')
    setPreview(null)
    setResumoFinal(null)

    try {
      const formData = new FormData()
      formData.append('arquivo', file)

      const { data } = await api.post(
        '/proficiencia/upload-planilha/',
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      )

      setPreview(data)
    } catch (err) {
      setErro(err.response?.data?.detail || err.response?.data?.erro || 'Erro ao enviar o arquivo.')
    } finally {
      setEnviando(false)
    }
  }

  function handleConcluido(data) {
    setResumoFinal(data.resumo)
    setPreview(null)
  }

  return (
    
    <div>
      <div className='px-6 py-2'>
        <div >
          <a className='grid grid-cols-[30px_minmax(900px,_1fr)_100px]' href={planilhaModelo} download="modelo_informacoes_sistema_de_nivelamento.xlsx">
            <ArrowBigDownDash className="text-green-950"/>
            <p className='text-sm text-green-950 font-medium underline decoration-wavy hover:text-green-700 '>Faça Download do modelo para importação</p>
          </a>
        </div>
      </div>

      <div className="w-full p-6 space-y-6 h-dvh overflow-auto">
        {!preview && !resumoFinal && (
          <UploadArea onArquivoSelecionado={handleArquivo} />
        )}
        {enviando && <p className='text-sm text-gray-500'>Enviando...</p>}
        {erro && <p className='text-sm text-red-500'>{erro}</p>}
        {preview && (
          <ScreenConferenciaImport
            preview={preview.preview}
            arquivoName={preview.arquivo_name}
            onConcluido={handleConcluido}
          />
        )}
        {resumoFinal && (
          <div className='p-4 bg-green-50 border border-green-200 rounded-lg'>
            <p className='text-sm text-green-700 font-medium'>
              Importação concluída com sucesso!
            </p>
            <p className='text-sm text-green-600'>
              {resumoFinal.alunos_novos} novos alunos, {resumoFinal.provas_registradas} provas registradas, {resumoFinal.vinculados} vínculos.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
