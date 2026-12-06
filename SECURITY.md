# Auditoria de Segurança — Site Vian

Escopo: `index.html`, `index.js`, `hero-shader.js`, `hero-shader.css`, `hero-motion.css`, `inter.css`, fontes `inter-latin.woff2`/`inter-latin-ext.woff2`, `_headers`, `vercel.json`, `.gitignore`, `.env.example` e assets estáticos mantidos na raiz e referenciados por caminho relativo.

Premissa: o site é uma landing page estática. Não há login, painel administrativo, banco de dados, upload de visitante, checkout, cookies de sessão, API própria ou webhook no código atual.

## Resumo executivo

- Nenhum segredo hardcoded foi encontrado.
- Nenhum uso de `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval()` ou `new Function()` foi encontrado.
- Nenhum endpoint, rota de API, formulário server-side, cookie de sessão ou upload foi encontrado.
- O formulário de pacote personalizado apenas monta uma URL do WhatsApp no navegador; não persiste dados.
- Foram adicionados CSP, headers de segurança, fallback em meta tag, validação de tamanho/controle no formulário, honeypot, proteção de links externos e arquivos de configuração de segredos.
- Como o projeto não é um repositório Git (`Test-Path .git` retornou `False`), não foi possível auditar histórico de commits. Não há package.json, lockfile ou dependências instaladas para auditar.

## Achados

| ID | Severidade | Achado | Evidência original | Correção aplicada |
|---|---|---|---|---|
| V-01 | Alto | Ausência de CSP, HSTS, `X-Frame-Options`, `nosniff`, `Referrer-Policy` e `Permissions-Policy` | Cabeçalhos não existiam no projeto | Criados `_headers` e `vercel.json`; CSP também em `<meta>` na página |
| V-02 | Médio | URLs absolutas do workspace OpenDesign com `workspaceId`/`workspaceMemberId` no HTML público | `index.html` linhas 7-9, 608 e 1066 (antes) | Trocadas por `favicon-otimizado.png` e `logo_inteira.png`; linhas atuais 9-11, 610 e 1072 |
| V-03 | Médio | Scripts inline impediam CSP estrita para JavaScript | `index.html:1148-1291` (antes) | Extraídos para `index.js`; tag atual em `index.html:1154` |
| V-04 | Médio | Falta de `.gitignore` e de exemplo de ambiente seguro | Não existiam no projeto | Criados `.gitignore` e `.env.example` apenas com nomes fictícios |
| V-05 | Baixo | Campos do formulário sem limite de tamanho e sem limpeza de caracteres de controle | `index.html:894-900` (estado atual) | `maxlength` 80/800, honeypot, tempo mínimo e sanitização em `index.js:77-99` |
| V-06 | Baixo | Links `target="_blank"` com `noopener`, mas sem `noreferrer` | 19 links externos na página | Todos agora usam `rel="noopener noreferrer"` |
| V-07 | Baixo | Dependência externa do Google Fonts | `index.html:14-16` (antes) | Inter auto-hospedado: `inter.css` + `inter-latin.woff2`/`inter-latin-ext.woff2`; CSP sem origens de fonte externas |
| V-08 | Baixo | Ausência de histórico Git para varredura de segredos commitados | `.git` inexistente | Documentado; recomenda-se `gitleaks` após criar o repositório |

### Observações sem severidade

- `hero-shader.js:129` e `hero-shader.js:147` usam `console.warn` apenas para falha de compilação de shader. Não há dados pessoais, tokens ou stack traces no aviso.
- Não há source maps (`*.map`), `sourceMappingURL`, `debugger` ou `console.log` no código da página.
- Não há conteúdo misto: os únicos links externos são `wa.me`, `instagram.com` e `iamor34.github.io`, todos via HTTPS. Nenhum recurso (fonte, imagem, script ou estilo) é carregado de domínio externo.
- `http://www.w3.org` aparece apenas como namespace XML dentro de SVGs `data:`, não como requisição de rede.
- Os arquivos `*.artifact.json` contêm apenas metadados de exportação do OpenDesign; não contêm segredos. Foram incluídos no `.gitignore`.

## Checklist marcado como N/A

| Item | Status | Motivo verificado no código |
|---|---|---|
| Login, JWT, sessão, RBAC, IDOR de conta | N/A | Não existe autenticação, conta, painel ou rota protegida |
| CSRF | N/A | Não existe cookie de sessão nem rota server-side POST/PUT/PATCH/DELETE |
| Rate limiting e anti-bot server-side | N/A no servidor | Não há endpoint próprio; o formulário só abre o WhatsApp. Honeypot e tempo mínimo foram adicionados como defesa de cliente |
| Cloudflare Turnstile ativo | N/A | Exigiria site key, widget e verificação server-side; não há backend de formulário no escopo atual |
| CORS | N/A | Não há API, webhook ou recurso que receba `Origin` |
| SQL/NoSQL/ORM/Prepared Statements | N/A | Não há banco de dados nem consultas |
| Upload de arquivos | N/A | Não há campo de upload; imagens/vídeos são assets estáticos versionados |
| Path traversal / leitura de arquivos | N/A | Não há leitura/escrita de arquivos por input de usuário |
| Error handling de backend | N/A | Não há backend; não há stack trace exposto ao cliente |
| SRI em CDN | N/A | Fontes auto-hospedadas localmente; nenhum CSS, JS ou fonte vem de CDN externo |
| Dependências npm e lockfile | N/A | Não existe `package.json` nem lockfile no projeto |
| Rotas `/admin`, `/debug`, `/test`, `.bak`, `.sql`, `.log` | N/A | Varredura de arquivos não encontrou esses itens |

## Arquivos de hardening

- `_headers`: headers para Cloudflare Pages/Netlify. Inclui CSP, `frame-ancestors`, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS, COOP e política Adobe.
- `vercel.json`: mesmos headers para Vercel. Use apenas o arquivo da plataforma de destino; os demais são ignorados.
- CSP em `<meta>`: fallback para hospedagens que não aplicam `_headers`/`vercel.json`. `frame-ancestors` não funciona via meta e fica somente nos headers.
- `.gitignore`: bloqueia `.env*`, chaves, mapas, backups, logs, SQL, artefatos de build e metadados locais.
- `.env.example`: somente nomes fictícios, sem valores.
- `.nojekyll`: impede o processamento Jekyll no GitHub Pages, preservando os assets e arquivos iniciados por `_`.
- `index.js`: script extraído do HTML para permitir `script-src 'self'`.
- `SECURITY-CLIENT-MODULE.md`: referência para projetos futuros com login, banco, storage e API.

## Compatibilidade de hospedagem

- Cloudflare Pages ou Netlify: use `_headers`.
- Vercel: use `vercel.json`.
- Nginx/Apache: replique os mesmos headers no servidor/proxy.
- GitHub Pages: não permite headers HTTP customizados; o `<meta>` CSP funciona, mas `X-Frame-Options`, HSTS e `frame-ancestors` não. Mantenha `.nojekyll` na raiz e envie os assets no mesmo diretório de `index.html`, pois o GitHub Pages diferencia maiúsculas de minúsculas. Para headers completos, use Cloudflare na frente ou outra hospedagem.
- Se a plataforma adicionar `Server` ou `X-Powered-By`, remova no proxy. Arquivo estático não consegue apagar header de servidor.

## Decisões importantes

- `style-src` mantém `'unsafe-inline'` porque o projeto usa um bloco `<style>` extenso e atributos `style=""`. `script-src` não usa `'unsafe-inline'` nem `'unsafe-eval'`.
- `script-src-attr 'none'` bloqueia handlers inline (`onclick`, `onerror` etc.); a varredura confirmou que não existem.
- HSTS foi configurado com `preload`; remova `preload` se o domínio ainda não estiver pronto para a lista de pré-carregamento.
- `Cross-Origin-Opener-Policy: same-origin` é seguro para os links atuais com `noopener`. Se no futuro houver OAuth em popup, troque para `same-origin-allow-popups`.
- Headers `Server` e `X-Powered-By` não são controláveis por arquivo estático. Remova-os na plataforma/proxy (Cloudflare, Nginx ou Vercel) e confirme com `curl -I`.

## Checklist pós-deploy

Substitua `SEU-DOMINIO` pelo domínio real e execute em HTTPS.

```powershell
# 1. Headers de segurança
curl.exe -sSI https://SEU-DOMINIO/ | Select-String -Pattern 'content-security-policy|x-frame-options|x-content-type-options|referrer-policy|permissions-policy|strict-transport-security|cross-origin-opener-policy'

# 2. Arquivos sensíveis devem retornar 404 (não 200)
curl.exe -sS -o NUL -w "%{http_code}`n" https://SEU-DOMINIO/.env
curl.exe -sS -o NUL -w "%{http_code}`n" https://SEU-DOMINIO/.env.local
curl.exe -sS -o NUL -w "%{http_code}`n" https://SEU-DOMINIO/index.js.map
curl.exe -sS -o NUL -w "%{http_code}`n" https://SEU-DOMINIO/backup.sql
curl.exe -sS -o NUL -w "%{http_code}`n" https://SEU-DOMINIO/.git/config

# 3. Métodos indevidos não devem executar ação
curl.exe -sS -o NUL -w "%{http_code}`n" -X TRACE https://SEU-DOMINIO/
curl.exe -sS -o NUL -w "%{http_code}`n" -X OPTIONS https://SEU-DOMINIO/

# 4. CORS não deve liberar origem arbitrária
curl.exe -sSI -H "Origin: https://evil.example" https://SEU-DOMINIO/ | Select-String -Pattern 'access-control-allow-origin'

# 5. Confirmar que o HTML não contém IDs do workspace nem scripts inline
curl.exe -sS https://SEU-DOMINIO/ | Select-String -Pattern 'workspaceId|workspaceMemberId|<script>'
```

No DevTools (Console e Network):

1. Recarregue `index.html` com o console aberto.
2. Confirme que não aparece `Refused to load` ou `Refused to execute inline script`.
3. Confirme que `index.js` e `hero-shader.js` retornam 200 e são executados.
4. Confirme que o shader e o vídeo da hero continuam animando.
5. No Console, após 1,5 s do carregamento, teste o formulário sem abrir uma janela real:

```js
const originalOpen = window.open;
let openedUrl = '';
window.open = (url) => { openedUrl = url; return null; };

document.getElementById('customName').value = '<img src=x onerror=alert(1)>';
document.getElementById('customNeed').value = 'A'.repeat(5000);
document.getElementById('customPackageForm').dispatchEvent(
  new Event('submit', { cancelable: true, bubbles: true })
);

console.log('URL gerada:', openedUrl);
console.log('Tamanho:', openedUrl.length);
console.log('Payload escapado:', openedUrl.includes('%3Cimg'));

window.open = originalOpen;
```

Resultado esperado: a URL começa com `https://wa.me/5562993075352?text=`, o payload aparece percent-encoded, o tamanho fica limitado e nenhum `alert(1)` executa.

6. No DevTools > Application > Storage, confirme que o site não cria cookies de sessão.
7. No DevTools > Security, confirme que não há mixed content.

## Validação executada nesta entrega

- `node --check` passou em `index.js` e `hero-shader.js`.
- `prettier` conseguiu parsear `index.html`, `hero-shader.css` e `hero-motion.css`.
- `vercel.json` foi validado com `ConvertFrom-Json`.
- Renderização headless no Edge em `http://127.0.0.1:8765/index.html`: sem violações de CSP, sem `Refused to`, com `in-view` aplicado pelos scripts externos.
- Teste automatizado do formulário: payload com `<img onerror>` foi percent-encoded, `alert` não executou, nome ficou em 80 caracteres, mensagem em 800 e a URL final ficou em 1.037 caracteres.
- Os links `target="_blank"` foram contados e todos usam `rel="noopener noreferrer"`; não há script inline nem handler inline.

## Rotação e Git

- Se este projeto for versionado depois, rode `gitleaks detect --source . --verbose` antes do primeiro push.
- Se qualquer chave real tiver sido colada em chat, arquivo, print ou histórico, rotacione imediatamente no provedor.
- Nunca commite `.env`, `.env.local`, `.pem`, `.key`, tokens de webhook ou service role do Supabase.
- O `.env.example` deve continuar sem valores reais.
