# Fin – Assistente Financeiro (React + Vite + PWA)

Chat financeiro mensal: receitas, gastos fixos recorrentes, variáveis por subcaixinha (crédito/débito/outros),
cartão de crédito por pessoa, reserva de emergência e metas com prazo. Os dados ficam no `localStorage` do navegador.

## Rodar localmente
```bash
npm install
npm run dev        # http://localhost:5173
```

## Build de produção
```bash
npm run build      # gera a pasta dist/
npm run preview    # testa o build (o service worker só registra em produção)
```

## Deploy (qualquer hospedagem estática com HTTPS)
- **Vercel**: importe o repositório. Framework: Vite. Build `npm run build`, saída `dist`.
- **Netlify**: importe o repositório (o `netlify.toml` já configura build e saída `dist`).
- **GitHub Pages / outro**: publique o conteúdo de `dist/`. O `base: './'` do Vite permite subpasta.

> PWA exige HTTPS (as hospedagens acima já entregam). Em `localhost` também funciona.

## Instalar no celular
- **Android (Chrome)**: abra o site, toque em **Instalar app** (botão que aparece no canto) ou menu ⋮ → *Instalar app*.
- **iPhone (Safari)**: Compartilhar → **Adicionar à Tela de Início**.

## Estrutura
```
index.html              entrada (meta tags PWA, manifest, ícones)
public/manifest.json    manifesto PWA
public/sw.js            service worker (offline: rede primeiro, cache como reserva)
public/icons/           ícones 192/512, maskable, apple-touch, favicon
src/main.jsx            monta o React e registra o service worker
src/App.jsx             componente raiz + botão "Instalar app"
src/markup.html         estrutura HTML do app
src/app.js              lógica (parser do chat, cálculos, painel, gráficos com Chart.js)
src/styles.css          estilos (tema claro/escuro)
```

## Notas
- Para forçar atualização do cache offline após mudanças, altere `VERSION` em `public/sw.js`.
- Os dados são por navegador e por endereço (domínio). Use **Backup** no app para exportar/importar o JSON.
