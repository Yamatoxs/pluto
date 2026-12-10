# Pluto

PWA de diário pessoal para planejar o dia, registrar momentos, guardar fotos e vídeos de uma atividade e fazer uma reflexão no fim do dia.

A tela inicial oferece **Entrar**, **Criar conta** e recuperação de senha pelo Supabase. Também é possível **Continuar sem conta**; nesse modo, os dados ficam apenas neste aparelho.

## Abrir localmente

Na pasta do projeto, execute `py -m http.server 8000` e abra `http://localhost:8000` no navegador. O service worker e a instalação do PWA precisam de `localhost` ou HTTPS.

## Dados e sincronização

Com uma conta, planos, momentos, reflexões, perfil e metadados das mídias sincronizam em uma tabela privada do Supabase. Fotos e vídeos são enviados ao bucket privado `pluto-private`; cada usuário acessa somente os próprios registros e arquivos. Sem conta, os registros e arquivos ficam no aparelho. A primeira entrada em uma conta oferece copiar os registros locais existentes.

Para preparar o backend, siga [supabase/README.md](supabase/README.md) e execute [supabase/schema.sql](supabase/schema.sql) no SQL Editor do projeto. O arquivo `supabase-config.js` contém a URL e a chave pública de cliente; nunca use a `service_role` no navegador.
