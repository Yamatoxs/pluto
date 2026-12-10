# Criar o Supabase do Pluto

## 1. Criar o projeto

Crie um projeto no Supabase e escolha uma senha forte para o banco. O Pluto usa Supabase Auth para contas, Postgres para os registros e um bucket privado para fotos e vídeos.

## 2. Criar tabelas e políticas

No painel do projeto, abra **SQL Editor**, crie uma consulta, cole o conteúdo de `schema.sql` e execute. Se você já executou uma versão anterior, execute o arquivo atualizado novamente: ele acrescenta a tabela de sincronização e recria as políticas com segurança.

O script cria:

- Perfis vinculados aos usuários do Supabase Auth.
- Planos, momentos e reflexões, sempre isolados por usuário com Row Level Security.
- A tabela de fotos e vídeos e o bucket privado `pluto-private`.
- Políticas para cada usuário ler e alterar somente os próprios dados e arquivos.
- A tabela privada `diary_snapshots`, usada pelo PWA para sincronizar o diário completo entre aparelhos.

O bucket limita cada arquivo a 100 MB. Os caminhos de arquivos devem começar com o ID do usuário, por exemplo `USER_ID/2026-12-10/ARQUIVO.mp4`; as políticas do Storage usam essa primeira pasta para validar o acesso.

## 3. Configurar autenticação

Em **Authentication → URL Configuration**, defina:

- **Site URL:** `https://pluto-iota-green.vercel.app`
- **Redirect URLs:** `https://pluto-iota-green.vercel.app/**` e `http://localhost:8000/**`

Em **Authentication → Providers → Email**, deixe ativo o provedor de e-mail e senha. Se a confirmação de e-mail estiver ligada, a pessoa precisará abrir o link recebido antes de entrar.

## 4. Conectar o app

O PWA já está configurado em `supabase-config.js` com a URL do projeto e a chave pública que você forneceu. A URL e a publishable key são destinadas ao navegador; as políticas RLS protegem os dados.

Nunca coloque a `service_role` ou outra chave secreta no PWA. O app salva os dados localmente primeiro e tenta sincronizar quando há conexão. Fotos e vídeos usam o bucket privado; os demais registros ficam na tabela `diary_snapshots` protegida por RLS.

## Atualizar a publicação

Depois de executar o SQL, publique os arquivos atualizados do PWA no domínio cadastrado. Ao abrir o app, crie uma conta ou entre; no primeiro login, você pode copiar os registros que já existiam no modo local.
