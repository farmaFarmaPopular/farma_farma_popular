# PR: painel de ofertas e leitura de conteúdo pelo Supabase

Documento de design do painel `/admin` do site Farma & Farma Popular.
Escrito em 02/12/2026, antes da implementação, para que a próxima sessão não reabra
decisões já tomadas.

---

## 1. Problema

Hoje os três cards de "Ofertas e novidades" estão escritos à mão dentro do
`index.html`: título, preço, descrição, caminho da imagem e `alt`. Trocar uma
oferta exige editar HTML, commitar e publicar. O dono da farmácia não faz isso.

O pedido original era "uma página admin escondida com usuário e senha". Uma página
escondida em site estático não protege nada: o HTML é baixável por qualquer um e
senha em JavaScript é decorativa. O que protege é autorização decidida fora do
navegador.

## 2. Objetivo

Permitir que três pessoas (Douglas, Sandro e alguém da loja) editem os três cards
de oferta por uma interface web, com upload de foto, pré-visualização do card e
publicação sem passar por deploy.

## 3. Não-objetivos desta versão

- Criar ou remover posições de oferta. São três slots fixos.
- Editar o resto da página (hero, serviços, contato, rodapé).
- Permissões diferentes por pessoa. Quem entra é admin.
- Reposicionamento arrastável da foto dentro do card.
- Histórico de versões do conteúdo.

## 4. Premissas

- O projeto Supabase é do Douglas, não do cliente.
- Os três slots são fixos (1, 2, 3) e correspondem à ordem visual dos cards.
- O site continua sem build e sem framework.
- Plano Supabase Free: 2 projetos ativos, sem transformação de imagem, sem backup
  automático, pausa após 7 dias de inatividade.

## 5. Arquitetura

```
Visitante                              Admin
index.html (cards como semente)        /admin/ (login Supabase Auth)
+ src/js/ofertas.js                    edita, corta e comprime foto no canvas
   busca JSON e substitui o que mudou   sobe para o Storage
        |                               grava a linha (PATCH condicional)
        v                                       v
        +-------- Supabase (RLS decide) --------+
        tabela public.ofertas  +  bucket ofertas
```

O `index.html` continua com os cards escritos. O script busca as ofertas e
substitui apenas o que mudou. Consequências aceitas: primeiro desenho sem esperar
rede, indexação do Google com conteúdo real, e site inteiro se o Supabase falhar.
Em troca, por alguns segundos (ou com JS bloqueado) o card pode mostrar o conteúdo
do último deploy.

## 6. Modelo de dados

Tabela `public.ofertas`, uma linha por slot, e `public.admins` com quem pode
escrever. Preço em centavos (inteiro) para não gravar "R$ 49,90" como texto.
Trigger preenche `atualizado_em` e `atualizado_por` com `auth.uid()`.

Bucket `ofertas` público para leitura, escrita só para quem está em `admins`,
`image/webp` e `image/jpeg`, limite de 2 MB. Nome do arquivo com timestamp para
não herdar cache de CDN.

SQL completo em `supabase/schema.sql`.

## 7. Segurança

| Decisão | Motivo |
|---|---|
| Autorização por pertencimento à tabela `admins`, não por "está autenticado" | Se o cadastro público for reaberto por acidente, `authenticated` vira qualquer pessoa da internet |
| Cadastro público desligado no Auth | Segunda tranca na mesma porta, de propósito |
| Chave publicável no navegador, `service_role` em lugar nenhum | `service_role` ignora RLS; vazada, entrega o banco |
| `supabase-js` vendorizado, sem CDN | Script de terceiro em página de login é superfície de ataque gratuita |
| CSP restritiva em `/admin/*` | Reduz XSS, que é o que permitiria roubar a sessão |
| `X-Robots-Tag: noindex` e `robots.txt` | O painel não aparece em busca; isso é higiene, não proteção |
| Sem "esqueci minha senha" automático | SMTP padrão do Supabase Free só entrega para membros do time; redefinição é manual |
| Erro de login genérico | "E-mail ou senha inválidos" não revela quem tem conta |

## 8. Fluxo de upload e gravação

1. Usuário escolhe a foto. Navegador valida tipo (JPEG, PNG, WebP) e tamanho
   (até 15 MB), avisando antes de tentar.
2. Canvas corta em 1,26:1 (proporção da caixa do card, 364x290) e converte para
   WebP qualidade 0.82, resultando em algo perto de 1100x870 e 150 KB.
3. Sobe para `ofertas/oferta-{slot}/{timestamp}.webp`.
4. Grava a linha com `PATCH` condicional no `atualizado_em` lido.
5. Só depois do sucesso apaga a imagem anterior.

Nunca apagar antes: um erro no meio deixaria o card apontando para arquivo
inexistente.

## 9. Tratamento de erro

| Situação | Comportamento |
|---|---|
| Supabase pausado ou fora | Site serve os cards do HTML, sem erro visível. Painel mostra falha de conexão com botão de tentar de novo |
| Upload falhou | Nada é gravado, card antigo continua no ar |
| Upload ok, gravação falhou | Arquivo órfão no bucket, card não muda, painel avisa |
| Duas pessoas salvando | `PATCH` filtrado por `atualizado_em` não pega linha; painel avisa "salvo por outra pessoa, recarregue" |
| Sessão expira com formulário | Rascunho em `sessionStorage`, restaurado depois do login |
| Foto HEIC de iPhone | Canvas não abre HEIC; mensagem pedindo JPG ou PNG |
| Foto acima de 15 MB | Recusa antes de processar |
| Preço "49,90" ou "R$ 49,90" | Converte para 4990. Texto não numérico é recusado |

## 10. Testes

- `scripts/testar-rls.mjs`: prova que `anon` não escreve, `anon` não lê card
  oculto e usuário logado grava. Roda contra o projeto real, com as chaves em
  variável de ambiente.
- Checklist manual de 8 passos: editar, ocultar, trocar foto, recarregar, sair,
  entrar com senha errada, simular offline, exportar.

## 11. Log de decisões

| # | Decisão | Alternativas descartadas | Motivo |
|---|---|---|---|
| D1 | Supabase para auth, banco e storage | Decap CMS com git, admin próprio com Netlify Functions, Netlify Identity | Operadores incluem pessoas da loja sem conta no GitHub; Supabase resolve login e storage sem código de autenticação próprio, e é a stack que o Douglas já domina |
| D2 | Conteúdo lido em runtime, HTML como semente | Só build-time (deploy por edição), só runtime (sem fallback) | Deploy custa 15 créditos de 300/mês; runtime mantém o projeto ativo e evita pausa; semente protege SEO e falha do banco |
| D3 | Três slots fixos | Lista dinâmica de ofertas | O desenho do site tem três colunas com numeração; lista dinâmica cria estados visuais que ninguém pediu |
| D4 | Preço em centavos | Texto livre, float | Formatação de moeda no cliente é trivial; texto livre gera erro de digitação invisível |
| D5 | Redimensionar no navegador | Supabase Image Transformations, função de servidor | Transformação de imagem é recurso pago; função de servidor exigiria build e custaria compute |
| D6 | WebP único no upload | WebP + JPEG | Todos os navegadores atuais abrem WebP; manter dois formatos dobra o trabalho por compatibilidade que não existe mais |
| D7 | `supabase-js` vendorizado | CDN `jsdelivr` | CSP mais restritiva e um fornecedor a menos na cadeia de confiança |
| D8 | PATCH condicional por `atualizado_em` | Last-write-wins puro | O caso "salvei e voltou o preço velho" é o mais difícil de explicar para o dono |
| D9 | Rascunho em `sessionStorage` | Só memória | Perder texto digitado por sessão expirada queima a confiança no painel |
| D10 | Autorização por tabela `admins` | Policy em `authenticated` | Fecha a escalada de privilégio se o cadastro público for reaberto |
| D11 | Modo demonstração com `localStorage` | Esperar o Supabase existir | Permite validar UI e preview antes do projeto existir; tarja deixa claro que não salva |

## 12. Riscos registrados

- Projeto Free pausa após 7 dias sem atividade. O site em runtime costuma evitar,
  mas um mês parado exige despertar manual pelo dashboard.
- Sem backup automático no Free: mitigado pelo botão de exportar JSON.
- Redefinição de senha é manual, feita pelo Douglas no dashboard do Supabase.
- Se o Supabase cair, ofertas novas não aparecem até voltar; o site não quebra.

## 14. Achados de implementação

- **Prévia do card:** começou como iframe `srcdoc` e foi trocada por Shadow DOM. O iframe herdava o CSP do `/admin` e a Netlify injetava um script inline dentro dele, gerando erro de CSP no console. Shadow DOM também evita recarregar o CSS a cada tecla. Os tokens do site (`:root`) são reescritos para `:host` no momento de injetar, então a prévia usa o CSS real sem cópia.
- **Erro de CSP no console do `/admin` é esperado e é da Netlify.** O HUD da plataforma (`hud?variant=public`) cria um iframe `id="nl-badge-frame"` com `srcdoc` e tenta rodar script inline; o CSP bloqueia. Consequência: o selo do HUD não aparece no painel. Não liberar `unsafe-inline` para "resolver" isso.
- **Cache do CSS:** `/src/*` tem `max-age=3600` na borda. Alteração de CSS só chega ao navegador de quem já visitou se o `?v=` no `index.html` subir junto.

- **RLS esconde a linha, não apenas o conteúdo.** A policy pública devolve só `ativo = true`, então a posição oculta não vem na resposta e o site não sabia que ela existia: o card do HTML continuava visível. Correção: o script esconde todo card cuja posição não voltou na resposta (com guarda para resposta vazia).
- **Conexão direta do banco é só IPv6.** De VPS sem IPv6, usar o pooler `aws-1-us-west-2.pooler.supabase.com:5432` com usuário `postgres.<ref>`.

- **Apagar foto exige policy de SELECT no bucket.** A Storage API consulta o objeto antes de remover; sem policy de `select` para `authenticated`, o delete responde `Access denied` e a foto antiga fica órfã no bucket. Além disso, `delete from storage.objects` direto no SQL é bloqueado pelo trigger `storage.protect_delete`: remoção tem que ser pela Storage API.
- **Usuário criado direto em `auth.users` precisa dos campos de token como string vazia** (`confirmation_token`, `recovery_token`, `email_change_token_new`, `email_change` e afins). Com eles nulos, o login responde `500 Database error querying schema`. `auth.identities.email` é coluna gerada e não aceita valor no insert.
## 13. Plano de implementação

| Fase | Entrega | Depende do Supabase |
|---|---|---|
| 1 | `supabase/schema.sql`, `scripts/testar-rls.mjs`, `.env.example` | não (pronto para colar) |
| 2 | `src/js/config.js`, `src/js/ofertas.js`, `data-slot` nos cards, `?v` no HTML | não |
| 3 | `/admin` completo com login, edição, canvas e preview, mais modo demonstração | não (demo) |
| 4 | Headers de segurança e `noindex` no `netlify.toml`, `robots.txt` | não |
| 5 | Documentação: README, LEIA-ME, passo a passo de configuração | não |
| 6 | Projeto criado, SQL aplicado, `config.js` preenchido. Falta o usuário de acesso | sim (feito) |
| 7 | Validar no site publicado e liberar acesso para o Sandro e a loja | sim |
