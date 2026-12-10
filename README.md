# Pluto

PWA de diário pessoal para planejar o dia, registrar momentos, guardar fotos e vídeos de uma atividade e fazer uma reflexão no fim do dia.

A primeira tela oferece **Entrar** e **Criar conta**, seguindo a composição da referência de login. A autenticação ainda precisa ser conectada ao Supabase; enquanto isso, **Continuar sem conta** abre o modo local.

## Abrir localmente

Na pasta do projeto, execute `py -m http.server 8000` e abra `http://localhost:8000` no navegador. O service worker e a instalação do PWA precisam de `localhost` ou HTTPS.

## Dados e sincronização

Esta primeira versão guarda planos, momentos e reflexões no armazenamento local do navegador; fotos de perfil ficam nesse armazenamento e arquivos de mídia ficam no IndexedDB do navegador. A exportação de dados fica em **Meu perfil** e inclui os metadados das mídias, não os arquivos de vídeo.

A criação de contas e a sincronização entre dispositivos ainda não estão conectadas. Para preparar o backend, siga [supabase/README.md](supabase/README.md) e execute [supabase/schema.sql](supabase/schema.sql) no SQL Editor do projeto. Depois, conecte a URL e a chave pública do projeto ao app; nunca use a `service_role` no navegador.
