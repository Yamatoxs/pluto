# Criar o Supabase do Pluto

## 1. Criar o projeto

Crie um projeto no Supabase e escolha uma senha forte para o banco. O Pluto usa Supabase Auth para contas, Postgres para os registros e um bucket privado para fotos e vídeos.

## 2. Criar tabelas e políticas

No painel do projeto, abra **SQL Editor**, crie uma consulta, cole o conteúdo de `schema.sql` e execute. O script cria:

- Perfis vinculados aos usuários do Supabase Auth.
- Planos, momentos e reflexões, sempre isolados por usuário com Row Level Security.
- A tabela de fotos e vídeos e o bucket privado `pluto-private`.
- Políticas para cada usuário ler e alterar somente os próprios dados e arquivos.

O bucket limita cada arquivo a 100 MB. Os caminhos de arquivos devem começar com o ID do usuário, por exemplo `USER_ID/2026-12-10/ARQUIVO.mp4`; as políticas do Storage usam essa primeira pasta para validar o acesso.

## 3. Configurar autenticação

Em **Authentication → URL Configuration**, defina a URL local e a URL final do app em **Site URL** e **Redirect URLs**. Para desenvolvimento, use `http://localhost:8000/**`; na publicação, substitua pelo domínio HTTPS do Pluto. Ative o provedor de e-mail e senha em **Authentication → Providers → Email**.

## 4. Conectar o app

No painel **Project Settings → API**, copie a **Project URL** e a **publishable key** (ou a chave pública `anon` em projetos que ainda usam os nomes antigos). Esses valores são usados no navegador e podem ficar no código; as políticas RLS protegem os dados.

Nunca coloque a `service_role` ou outra chave secreta no PWA. Quando o projeto Supabase estiver criado, conecte a URL e a chave pública para ativar cadastro, login, sincronização e envio de mídia.

## Estado atual

A tela de entrada já oferece entrar, criar conta e recuperar senha, e o modo local continua disponível. A autenticação e a sincronização remota ainda não estão ligadas a um projeto Supabase. O `schema.sql` prepara o banco e as regras de privacidade para essa conexão.
