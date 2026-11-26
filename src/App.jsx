import { useEffect, useState } from 'react'
import markup from './markup.html?raw'
import { startApp } from './app.js'

// Botão "Instalar app" (Android/Chrome/Edge). No iOS: Compartilhar → Adicionar à Tela de Início.
function InstallButton() {
  const [evt, setEvt] = useState(null)

  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); setEvt(e) }
    const onInstalled = () => setEvt(null)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (!evt) return null
  const install = async () => {
    evt.prompt()
    await evt.userChoice
    setEvt(null)
  }
  return <button className="install-btn" onClick={install}>⬇️ Instalar app</button>
}

export default function App() {
  // O markup é injetado uma vez; startApp() liga os eventos, gráficos e dados.
  useEffect(() => { startApp() }, [])
  return (
    <>
      <div id="fin-root" dangerouslySetInnerHTML={{ __html: markup }} />
      <InstallButton />
    </>
  )
}
