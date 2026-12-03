# Farma & Farma Popular

Site institucional de página única para a farmácia Farma & Farma Popular, unidade Serraria, São José - SC.

## Descrição curta

Página estática, sem build e sem framework, que apresenta a farmácia, lista três ofertas em destaque e encaminha todo pedido para o WhatsApp da loja. Publicada na Netlify. O site está no domínio definitivo e em construção no conteúdo: falta a revisão das ofertas com o dono.

- Site: https://farma48.com.br (DNS na Hostgator, hospedagem na Netlify)
- Repositório: https://github.com/farmaFarmaPopular/farma_farma_popular (público)
- Dados legais no rodapé: CNPJ 04.801.546/0001-00 e farmacêutico responsável Márcio Cesar Santiago, CRF 6595

## Visão geral técnica

Aplicação de uma página única em HTML, CSS e JavaScript puros. Não existe etapa de build, bundler, gerenciador de pacotes, backend ou banco de dados. O Netlify publica o conteúdo da raiz do repositório exatamente como está (`publish = "."` no `netlify.toml`).

O comportamento dinâmico se resume a três coisas: preencher o ano no rodapé, montar a mensagem de WhatsApp por produto em links que ainda não têm `href` pronto e abrir o `wa.me` em nova aba. Todos os botões do HTML já apontam direto para `https://wa.me/554884558413` com a mensagem codificada, então o script só age como rede de segurança.

## Highlights técnicos

- Zero dependências de runtime: nenhum CDN de framework, nenhuma fonte externa.
- Imagens em `<picture>` com WebP primário e JPEG de fallback.
- Metadados completos de compartilhamento: Open Graph, Twitter Card, canonical e imagem 1200x630.
- Cabeçalhos de cache e segurança definidos no `netlify.toml` (HTML sempre revalidado, CSS/JS/assets com 1 hora, `nosniff`, `X-Frame-Options`, `Referrer-Policy`).
- Layout responsivo por CSS Grid, com pontos de quebra em 900px e 700px.
- Duas vias de contato no cabeçalho: `tel:` para o telefone fixo, que abre o discador do celular, e `wa.me` para o WhatsApp.
- Peso do primeiro carregamento medido: 459 KB, já com as três artes de oferta.

## Arquitetura

```text
navegador
   |
   |  GET /  (index.html)
   |  GET /src/css/style.css
   |  GET /src/js/script.js
   |  GET /assets/img/...  (webp com fallback jpeg)
   v
Netlify Edge (estático, sem funções)
   |
   +--> iframe do Google Maps (hero, carregado direto do Google)
   +--> https://wa.me/554884558413 (aberto em nova aba quando o visitante clica)
```

Não existe servidor próprio: não há função serverless, API, formulário com POST nem processamento no back-end.

## Estrutura do projeto

```text
farma_site/
├── index.html                  página única, com todas as seções
├── netlify.toml                publish, cache e cabeçalhos de segurança
├── README.md                   este arquivo
├── LEIA-ME.txt                 resumo operacional e pendências do cliente
├── DEPLOY-NETLIFY.md           passo a passo de publicação e atualização
├── .env.example                modelo das variáveis usadas pelos testes
├── robots.txt                  indexação liberada e caminho do sitemap
├── sitemap.xml                 uma única URL
├── favicon.ico                 ícone 16/32/48 para navegador
├── apple-touch-icon.png        ícone 180x180 para iOS
├── .gitignore                  lixo de sistema operacional e editor
├── admin/                      painel de edição das ofertas (noindex)
│   ├── index.html              login, lista e diálogo de edição
│   ├── admin.css               visual do painel
│   ├── admin.js                login, upload, canvas, gravação e prévia
│   └── vendor/supabase.js      supabase-js vendorizado (sem CDN)
├── supabase/
│   └── schema.sql              tabelas, RLS, bucket e conteúdo inicial
├── scripts/
│   └── testar-rls.mjs          prova que anon não escreve e admin escreve
├── docs/
│   └── PR.md                   design, log de decisões e plano
├── src/
│   ├── css/style.css           todo o estilo, minificado
│   └── js/
│       ├── config.js           URL e chave publicável do Supabase
│       ├── ofertas.js          busca as ofertas e substitui o que mudou
│       └── script.js           ano do rodapé e fallback dos links de WhatsApp
└── assets/
    └── img/
        ├── logo.webp           logo do cabeçalho e do rodapé (800x247)
        ├── logo-social-share.jpg  imagem de compartilhamento (1200x630)
        ├── favicon-32.png      versão PNG do favicon
        └── promos/
            ├── Logo.jpeg       arte quadrada original (fonte de og e ícones)
            ├── promo1.webp / promo1.jpeg   Melatonina Fini 60un
            ├── promo2.webp / promo2.jpeg   Sabonete Albany Antibac 85g
            └── promo3.webp / promo3.jpeg   Apevitin BC Xarope 240ml
```

## Responsabilidades por arquivo

| Arquivo | Responsabilidade |
|---|---|
| `index.html` | Conteúdo, metadados de SEO e compartilhamento, iframe do mapa, cards de oferta e contato, links `wa.me` |
| `src/css/style.css` | Todo o visual: paleta, grid, cards, estado de hover, media queries |
| `src/js/script.js` | Preenche `#year` e trata cliques em `.js-whatsapp` sem `href` pronto |
| `netlify.toml` | Define `publish = "."` e os cabeçalhos de cache e segurança |
| `robots.txt` / `sitemap.xml` | Indexação e mapa do site apontando para o domínio atual |
| `assets/img/promos/` | Artes das ofertas em WebP (principal) e JPEG (fallback) |

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Marcação | HTML5 |
| Estilo | CSS3 puro, CSS Grid, custom properties, media queries |
| Comportamento | JavaScript ES2017 sem módulos e sem dependências |
| Imagens | WebP com fallback JPEG, `loading="lazy"` e `decoding="async"` |
| Mapa | iframe do Google Maps |
| Pedido | deep link `wa.me` (WhatsApp) |
| Hospedagem | Netlify (Drop ou Git), sem etapa de build |
| Versionamento | Git, repositório privado no GitHub |

## Como rodar localmente

Não há instalação. O site roda abrindo o arquivo, sem servidor.

```bash
git clone https://github.com/dougllassillva27/farma_farma_popular.git
cd farma_farma_popular
xdg-open index.html   # Linux
# start index.html    # Windows
```

Para conferir exatamente o que o Netlify serve, com caminhos absolutos e cabeçalhos, suba um servidor estático na raiz:

```bash
python3 -m http.server 8080
# abra http://localhost:8080
```

## Build e deploy

Não existe build. O `netlify.toml` aponta `publish = "."`, ou seja, o Netlify publica a raiz do repositório.

Fluxo recomendado, com deploy automático a cada `push`:

1. No painel do Netlify, `Add new site`, `Import an existing project`, escolher GitHub e o repositório `farma_farma_popular`.
2. Build command vazio, publish directory `.`.
3. Cada `push` na branch `main` publica uma nova versão.

Fluxo manual, arrastando a pasta em `https://app.netlify.com/drop`, funciona, mas mantém o site fora do controle do repositório. O passo a passo completo dos dois caminhos está em `DEPLOY-NETLIFY.md`.

## Painel de ofertas (/admin)

Três pessoas editam os cards de oferta por uma interface web: título, preço, descrição, foto e visibilidade. O conteúdo vive no Supabase; o site lê em runtime e mantém os cards do HTML como fallback.

| Peça | Arquivo | Papel |
|---|---|---|
| Painel | `admin/index.html`, `admin/admin.js` | login, edição, corte e compressão da foto no navegador, prévia com o CSS real do site |
| Configuração | `src/js/config.js` | URL e chave publicável do Supabase. Vazio desliga tudo e ativa o modo demonstração |
| Leitura pública | `src/js/ofertas.js` | busca as ofertas e substitui apenas o que mudou no HTML |
| Banco | `supabase/schema.sql` | tabelas, RLS, trigger de autoria, bucket e seed |
| Prova de acesso | `scripts/testar-rls.mjs` | anon não escreve, anon não lê oculto, admin grava |

O painel não é protegido por URL escondida: qualquer arquivo publicado é baixável. A proteção é o Supabase Auth mais RLS, e a política de escrita exige que o usuário exista em `public.admins`, não apenas que esteja autenticado. O cadastro público fica desligado no Auth.

Configuração, em ordem, depois de criar o projeto:

1. Rodar `supabase/schema.sql` no SQL Editor do projeto.
2. Authentication, criar os usuários (sem convite por e-mail) e inserir o UUID de cada um em `public.admins`.
3. Preencher `src/js/config.js` com a URL e a chave publicável.
4. Rodar `node scripts/testar-rls.mjs` com as variáveis do `.env.example`.
5. Abrir `/admin`, entrar e trocar uma oferta de teste.

A prévia do card usa Shadow DOM com o próprio `style.css` do site, e não iframe. O CSP do painel bloqueia o selo que a Netlify injeta no HUD, então é normal ver um erro de CSP no console do `/admin`; não libere `unsafe-inline` por causa disso.

Enquanto `config.js` estiver vazio, o painel abre em modo demonstração (grava no `localStorage`) e o site usa os cards do HTML.

## Pesos e limites de imagem

Os cards de oferta têm caixa fixa de 364x290 pixels no desktop (três colunas dentro de 1132px) e 350x230 no mobile, com `object-fit: cover`. Arte em retrato 9:16 perde 55% da altura nessa caixa, porque a imagem é escalada até preencher a largura e sobra muito acima e abaixo. O tamanho recomendado para novas artes é 1100x870 pixels (proporção 1,26:1), que encaixa quase exato, em WebP e JPEG.

| Slot | Exibição | Arquivo recomendado |
|---|---|---|
| Card de oferta | 364x290 (desktop), altura 230 (mobile) | 1100x870 |
| Logo do cabeçalho e rodapé | altura 46px no desktop, 34/38 no mobile | 800x247 (atual) |
| Compartilhamento (og/twitter) | 1200x630 | 1200x630 |
| Favicon | 32x32 | `favicon.ico` e `favicon-32.png` |
| Ícone iOS | 180x180 | `apple-touch-icon.png` |

## Versionamento

- Branch principal: `main`.
- Repositório privado: `dougllassillva27/farma_farma_popular`.
- Nada é gerado por build, então nada precisa ser ignorado além de lixo de sistema operacional e editor (ver `.gitignore`).
- Os arquivos publicados são os mesmos arquivos versionados. Não existe pasta `dist`.

## Segurança

Site sem formulário, sem cookie e sem dado de usuário. As proteções existentes são apenas de cabeçalho, no `netlify.toml`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN` e `Referrer-Policy: strict-origin-when-cross-origin`. Não há CSP declarada.

## Pendências conhecidas

| Pendência | Depende de |
|---|---|
| Usuário de acesso ao painel | Douglas e Sandro. Criado em Authentication e autorizado em `public.admins` |
| Domínio definitivo | Cliente. Ao trocar, atualizar 7 pontos: `canonical`, `og:url`, `og:image`, `og:image:secure_url`, `twitter:image`, `robots.txt` e `sitemap.xml` |
| Validade das ofertas | Cliente. As artes atuais não trazem data de validade |
| Arte do sabonete Albany | Cliente. O selo da arte diz "fórmula sem glicerina" e o rodapé da arte diz "com glicerina" |
| Revisão das artes no novo formato | Cliente. As três artes atuais são retrato 9:16 e perdem enquadramento no card |

## Licença

Projeto privado, desenvolvido sob demanda para a Farma & Farma Popular. Sem licença de uso aberto. Todos os direitos reservados.
