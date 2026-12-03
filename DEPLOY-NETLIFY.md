# Como publicar o site na Netlify

Guia de publicação do site da Farma & Farma Popular.
O site é 100% estático: nenhum build, nenhuma dependência.

- Repositório: https://github.com/dougllassillva27/farma_farma_popular (privado)
- Site no ar: https://farma48.com.br (custom domain na Netlify, DNS externo na Hostgator)

---

## Opção 1 - Deploy automático pelo GitHub (recomendado)

A cada `push` na branch `main`, o Netlify publica a nova versão sozinho.

1. Acesse https://app.netlify.com e entre na conta.
2. **Add new site** → **Import an existing project** → **GitHub**.
3. Autorize o acesso e selecione o repositório `farma_farma_popular`.
4. Nas configurações de build:
   - **Build command:** deixe vazio
   - **Publish directory:** `.`
   - **Branch to deploy:** `main`
5. Clique em **Deploy**. O `netlify.toml` já traz `publish = "."` e os cabeçalhos de cache e segurança.

Se o site atual foi criado por arrastar pasta (Netlify Drop), ele nasce sem vínculo com o Git. Nesse caso, crie o site novo pela importação do repositório e depois renomeie para manter o mesmo endereço, ou use a opção 2 para atualizações pontuais.

### Como atualizar depois

```bash
git add -A
git commit -m "descrição da mudança"
git push origin main
```

O deploy dispara sozinho. Leva menos de um minuto.

---

## Opção 2 - Arrastar e soltar (rápido, sem vínculo com o Git)

1. Acesse https://app.netlify.com/drop
2. Arraste a pasta `farma_site` inteira (não precisa gerar zip).
3. O Netlify lê o `netlify.toml` e publica.

Serve para testar. O site publicado assim não acompanha o repositório, então o próximo `push` não atualiza nada.

---

## O que é publicado

Tudo que está na raiz do repositório, incluindo documentação:

```
index.html                  página do site
netlify.toml                configuração do Netlify
robots.txt                  indexação + sitemap
sitemap.xml                 mapa do site
favicon.ico                 ícone 16/32/48
apple-touch-icon.png        ícone iOS 180x180
README.md                   documentação técnica
LEIA-ME.txt                 estado do projeto e pendências
DEPLOY-NETLIFY.md           este guia
src/css/style.css           estilo
src/js/script.js            ano do rodapé + fallback dos links de WhatsApp
assets/img/                 logo, og image e favicon PNG
assets/img/promos/          artes das ofertas (webp + jpeg) e a Logo.jpeg original
```

Os arquivos Markdown e o `LEIA-ME.txt` não têm valor para o visitante. Ainda assim são publicados, porque o `publish` é a raiz inteira.

---

## Antes de trocar o site atual da farmácia

- [x] Domínio definitivo apontado: `farma48.com.br` na Hostgator (A do apex para 75.2.60.5, CNAME `www` para o site da Netlify, `mail` repontado para o Titan) e os 7 pontos do site atualizados.
      Ao trocar de domínio no futuro, repetir em: `canonical`, `og:url`, `og:image`, `og:image:secure_url`, `twitter:image`, `robots.txt` e `sitemap.xml`.
- [ ] Confirmar a validade das três ofertas.
- [ ] Trocar a arte do sabonete Albany: o selo diz "sem glicerina" e o rodapé diz "com glicerina".
- [ ] Receber as artes novas em 1100x870 (proporção 1,26:1). As atuais são retrato 9:16 e o card corta cerca de 70% da imagem.
- [ ] Definir se o Google Ads entra antes ou depois da troca.

---

## Problemas comuns

**Subiu sem estilo, todo branco**

Faltou arquivo. Confirme que `src/` e `assets/` foram publicados junto do `index.html`, na mesma estrutura de pastas.

**O mapa não aparece**

O iframe é carregado direto do Google, no navegador de quem acessa. Se estiver em branco só para você, teste em aba anônima ou outro navegador.

**O favicon não atualiza**

Navegador guarda favicon com teimosia. Force o recarregamento com Ctrl+Shift+R ou abra em aba anônima.

**Quero desfazer uma atualização**

No painel do Netlify, abra **Deploys**, escolha um deploy anterior e clique em **Publish deploy**. Isso republica a versão antiga sem tocar no repositório.
