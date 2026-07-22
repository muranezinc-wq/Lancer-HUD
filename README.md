# Lancer HUD — extensão para Owlbear Rodeo

Painel lateral que mostra HP, Estrutura, Estresse e Calor de um mech, além do
nome do mech e do piloto. Os dados ficam salvos no próprio token (metadata),
então sincronizam automaticamente para todos os jogadores na mesa.

## Estrutura dos arquivos

- `manifest.json` — descreve a extensão para o Owlbear Rodeo (título, ícone,
  tamanho do painel).
- `index.html` — página do painel.
- `style.css` — tema visual (HUD holográfica ciano).
- `main.js` — lógica: lê/escreve os stats no metadata do token selecionado,
  usando o SDK do Owlbear Rodeo (importado direto via CDN, sem precisar de
  build).
- `icon.svg` — ícone que aparece na barra de ações.

Não é necessário Node.js, npm ou qualquer processo de build. São só arquivos
estáticos.

## Como testar localmente

Qualquer servidor estático funciona. Exemplo com Python (já vem instalado na
maioria dos sistemas):

```
cd lancer-hud
python3 -m http.server 5173
```

Isso deixa a extensão disponível em `http://localhost:5173`. Só que o Owlbear
Rodeo exige HTTPS para instalar extensões (exceto localhost, que é aceito
para testes). Então para uso real com seus jogadores você vai precisar
hospedar em algum lugar público.

## Como hospedar (grátis)

A forma mais simples é o **GitHub Pages**:

1. Crie um repositório novo no GitHub e suba esses arquivos (`manifest.json`,
   `index.html`, `style.css`, `main.js`, `icon.svg`) na raiz.
2. Nas configurações do repositório, vá em **Settings → Pages** e ative o
   GitHub Pages apontando para a branch `main` (pasta raiz).
3. Depois de alguns minutos, seu site estará em algo como:
   `https://SEU_USUARIO.github.io/SEU_REPOSITORIO/`
4. A URL do manifest para instalar no Owlbear será:
   `https://SEU_USUARIO.github.io/SEU_REPOSITORIO/manifest.json`

Alternativas igualmente simples: Vercel, Netlify ou Cloudflare Pages (todas
tem tier gratuito e HTTPS automático).

## Como instalar no Owlbear Rodeo

1. No Owlbear Rodeo, clique no seu perfil (canto inferior esquerdo) →
   **Add Extension**.
2. Cole a URL do `manifest.json` hospedado.
3. Ao criar ou entrar numa sala, ative a extensão "Lancer HUD" na lista de
   extensões da sala.
4. Selecione um token de mech na cena — o painel vai mostrar os campos e
   permitir editar.

## Limitações desta primeira versão

- O painel assume que você selecionou **exatamente um token** por vez. Se
  selecionar vários ou nenhum, ele mostra uma mensagem pedindo pra selecionar
  um único mech.
- Os campos de nome do mech e do piloto salvam ao sair do campo (perder o
  foco), não a cada letra digitada — isso evita que o painel "pisque"
  toda vez que alguém mais mexe na cena.
- Estrutura e Estresse funcionam clicando nos quadrados (pips), do jeito que
  o Lancer usa normalmente (raramente passam de 4).
- Não há validação de limite superior automática (ex: Calor no máximo
  não dispara nenhum efeito visual de "overheat" além da linha vermelha).

## Ideias para evoluir depois

- Indicador visual de "destruído" quando Estrutura chega a zero.
- Efeito de "overheat" quando Calor ultrapassa a linha vermelha.
- Botões de +1/-1 ao lado dos números, em vez de só o campo numérico.
- Mostrar o nome do mech direto acima do token na cena (usando um item de
  texto vinculado), não só dentro do painel.
