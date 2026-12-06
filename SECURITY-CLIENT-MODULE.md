# Módulo de Segurança para Projetos de Clientes

Este guia é a referência para quando um site da Vian deixar de ser apenas estático e passar a ter formulário server-side, login, banco, storage ou área restrita. Nada aqui está ativo no site atual.

## 1. Separação de ambiente

Regra: segredo nunca entra no bundle público.

- `NEXT_PUBLIC_*`, `VITE_*`, `PUBLIC_*` e `NUXT_PUBLIC_*` só podem conter valores públicos por design.
- `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `LEAD_WEBHOOK_TOKEN`, `TURNSTILE_SECRET_KEY` e chaves privadas ficam somente no servidor/edge.
- O navegador fala com uma função server-side; a função fala com CRM, banco ou webhook.
- Use `.env.local` no desenvolvimento, variáveis do provedor em produção e `.env.example` apenas com nomes.

```ts
// server-only
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!serviceKey) throw new Error("Configuração de servidor ausente");
```

## 2. Autenticação e sessão

- Prefira cookie de sessão `HttpOnly; Secure; SameSite=Lax` (ou `Strict` quando não houver navegação externa).
- Valide a sessão no servidor em toda rota protegida. Nunca confie em `role`, `userId` ou `isAdmin` vindos do localStorage, query string ou body.
- Aplique RBAC e verificação de propriedade do recurso antes de ler ou alterar dados.

```ts
// middleware de exemplo (Express-like)
export async function requireUser(req, res, next) {
  const session = await verifySessionCookie(req.cookies.session);
  if (!session) return res.status(401).json({ error: "Não autorizado" });
  req.user = session.user;
  next();
}

export function requireRole(role) {
  return (req, res, next) => {
    if (req.user?.role !== role) {
      return res.status(403).json({ error: "Acesso negado" });
    }
    next();
  };
}
```

```ts
// toda consulta de recurso precisa provar dono, não só ID
const { data, error } = await supabase
  .from("projects")
  .select("id, name, owner_id")
  .eq("id", projectId)
  .eq("owner_id", req.user.id)
  .single();

if (error || !data) return res.status(404).json({ error: "Não encontrado" });
```

## 3. CSRF

Use CSRF quando existir sessão por cookie e rota que altera estado.

- Token anti-CSRF sincronizado ou double-submit.
- Valide `Origin` e, quando disponível, `Referer` contra a allowlist.
- Cookie de sessão: `HttpOnly; Secure; SameSite=Lax` ou `Strict`.
- Nunca aceite `POST` de formulário autenticado sem token e sem validação de origem.

```ts
const allowedOrigins = new Set(["https://www.seu-dominio.com"]);
const origin = req.headers.origin;

if (req.method !== "GET" && (!origin || !allowedOrigins.has(origin))) {
  return res.status(403).json({ error: "Origem não permitida" });
}
```

## 4. Banco e BaaS

- Usuário de banco com menor privilégio possível.
- 100% de queries parametrizadas ou ORM seguro. Nunca concatene input em SQL.
- No Supabase, habilite RLS em todas as tabelas e buckets.
- Nunca use `allow read, write: if true` em produção.

```sql
-- exemplo Supabase: cada usuário só vê e altera o próprio registro
alter table public.projects enable row level security;

create policy "projects_select_own"
on public.projects for select
using (auth.uid() = owner_id);

create policy "projects_insert_own"
on public.projects for insert
with check (auth.uid() = owner_id);

create policy "projects_update_own"
on public.projects for update
using (auth.uid() = owner_id)
with check (auth.uid() = owner_id);

create policy "projects_delete_own"
on public.projects for delete
using (auth.uid() = owner_id);
```

```ts
// SQL parametrizado, sem interpolação de string
await db.query(
  "select id, name from projects where id = $1 and owner_id = $2",
  [projectId, userId]
);
```

## 5. Endpoint de lead com validação dupla

Exemplo de referência para uma função serverless/edge. O site atual não usa este endpoint.

```ts
import { z } from "zod";

const LeadSchema = z.object({
  nome: z.string().trim().min(2).max(80),
  empresa: z.string().trim().max(120).optional().default(""),
  email: z.string().trim().email().max(160),
  telefone: z.string().trim().max(20).regex(/^\+?[1-9]\d{7,14}$/),
  mensagem: z.string().trim().max(2000).default(""),
  website: z.string().max(0).optional().default(""),
  turnstileToken: z.string().max(2048).optional()
}).strict();

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método não permitido" });
  }

  const allowedOrigins = new Set(["https://www.seu-dominio.com"]);
  const origin = req.headers.origin;
  if (!origin || !allowedOrigins.has(origin)) {
    return res.status(403).json({ error: "Origem não permitida" });
  }

  const parsed = LeadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Dados inválidos" });
  }

  const lead = parsed.data;

  // Honeypot: humano não preenche.
  if (lead.website) {
    return res.status(200).json({ ok: true });
  }

  // Turnstile: valide no servidor, nunca só no cliente.
  if (lead.turnstileToken) {
    const verify = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: new URLSearchParams({
          secret: process.env.TURNSTILE_SECRET_KEY!,
          response: lead.turnstileToken,
          remoteip: req.headers["x-forwarded-for"]?.toString() || ""
        })
      }
    );
    const result = await verify.json();
    if (!result.success) {
      return res.status(400).json({ error: "Verificação anti-bot falhou" });
    }
  }

  try {
    await db.query(
      "insert into leads (nome, empresa, email, telefone, mensagem) values ($1, $2, $3, $4, $5)",
      [lead.nome, lead.empresa, lead.email, lead.telefone, lead.mensagem]
    );

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("lead_failure", { requestId: req.headers["x-request-id"] });
    return res.status(500).json({ error: "Não foi possível processar sua solicitação." });
  }
}
```

Rate limiting (Upstash Redis ou equivalente):

```ts
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(5, "10 m")
});

const ip = req.headers["x-forwarded-for"]?.toString().split(",")[0] || "unknown";
const { success } = await ratelimit.limit(`lead:${ip}`);
if (!success) {
  return res.status(429).json({ error: "Muitas tentativas. Tente novamente em alguns minutos." });
}
```

## 6. Upload seguro

- Valide o tipo real por magic bytes, não por extensão ou `Content-Type`.
- Limite tamanho no servidor e no proxy.
- Renomeie com UUID.
- Guarde em bucket privado, fora da raiz executável.
- Nunca execute arquivo enviado; sirva por URL assinada ou CDN isolada.
- Aplique RLS no bucket e limite o dono do objeto.

```ts
import { fileTypeFromBuffer } from "file-type";
import { randomUUID } from "node:crypto";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

export async function uploadPrivate(fileBuffer: Buffer, ownerId: string) {
  if (fileBuffer.byteLength > MAX_BYTES) {
    throw new Error("Arquivo acima do limite");
  }

  const detected = await fileTypeFromBuffer(fileBuffer);
  if (!detected || !ALLOWED.has(detected.mime)) {
    throw new Error("Tipo de arquivo não permitido");
  }

  const key = `${ownerId}/${randomUUID()}.${detected.ext}`;
  await storage.from("private-uploads").upload(key, fileBuffer, {
    contentType: detected.mime,
    upsert: false
  });

  return key;
}
```

## 7. Headers e CORS

- Reutilize `_headers`/`vercel.json` como base, mas ajuste `connect-src` para a API real.
- Em rota de API, `Access-Control-Allow-Origin` deve listar apenas domínios oficiais; nunca `*` em rota que recebe ou altera dados.
- Restrinja métodos: `GET, POST, OPTIONS`.
- Restrinja headers permitidos ao necessário.
- Remova `Server` e `X-Powered-By` no proxy/plataforma.
- HSTS só depois de confirmar HTTPS em todos os subdomínios.

```ts
res.setHeader("Access-Control-Allow-Origin", "https://www.seu-dominio.com");
res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token");
res.setHeader("Vary", "Origin");
```

## 8. Erros e logs

- Log detalhado somente no servidor, com ID de correlação.
- Resposta ao cliente sempre genérica.
- Nunca retorne stack trace, caminho absoluto, versão de biblioteca, query SQL ou payload interno.
- Não logue senha, token, cookie, corpo completo de formulário ou dados sensíveis.

```ts
console.error("lead_failure", { requestId, route: "/api/leads" });
res.status(500).json({ error: "Não foi possível processar sua solicitação." });
```

## 9. Checklist para novo projeto de cliente

- [ ] `.env*` fora do Git; `.env.example` sem valores.
- [ ] Nenhum segredo em `NEXT_PUBLIC_*`, `VITE_*` ou `PUBLIC_*`.
- [ ] CSP sem `unsafe-eval`; `script-src` próprio, sem CDN desconhecida.
- [ ] `X-Frame-Options: DENY` e `frame-ancestors 'none'`.
- [ ] `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS.
- [ ] CORS allowlist, nunca `*` em rota de dados.
- [ ] Validação Zod/Valibot no cliente e no servidor, com `.strict()`.
- [ ] Limite de tamanho e normalização de telefone/e-mail.
- [ ] Honeypot, tempo mínimo, rate limit e Turnstile server-side.
- [ ] CSRF em rotas autenticadas por cookie.
- [ ] Sessão validada no servidor; RBAC e ownership em toda query.
- [ ] RLS ativa em 100% das tabelas e buckets.
- [ ] Queries parametrizadas/ORM; zero concatenação de input.
- [ ] Upload por magic bytes, limite, UUID e bucket privado.
- [ ] Erros genéricos ao cliente; logs internos com request ID.
- [ ] Nenhuma rota `/debug`, `/test`, `/admin` pública sem autenticação.
- [ ] Nenhum `.map`, `.bak`, `.sql`, `.log` ou `.env` no deploy.
- [ ] Dependências atualizadas e auditadas (`npm audit`, Dependabot/Renovate).
- [ ] Teste pós-deploy com `curl`, DevTools e tentativa de XSS/payload grande.
