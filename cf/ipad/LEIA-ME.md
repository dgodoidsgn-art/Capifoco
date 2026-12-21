# CapiFoco no iPad: app nativo (grátis, sem App Store)

O app é o próprio CapiFoco (o mesmo site do PC, com o visual novo do iPad) dentro de um app de verdade, que guarda o site no iPad e funciona até sem internet. Ele ainda traz:

- **Widgets** na tela inicial (pequeno, médio, grande e extragrande) com o tempo correndo, o anel, a tarefa, os focos do dia e o **play/pausa** direto no widget. Na tela bloqueada há widgets redondo, retangular e de linha.
- **Widget de atalhos**: Foco, Flow, nova tarefa e Respirar com um toque.
- **Timer flutuante** (imagem dentro da imagem): abre sozinho quando você sai do app com o timer rodando (ou pelo botão de mini timer no app). Ele mostra o tempo, o anel e a tarefa, e o play/pausa da janelinha pausa o timer de verdade.
- **Timer fixo na tela bloqueada** (Live Activity), no iPadOS 26.
- **Aviso de fim de foco e de pausa** com o app fechado. Só no fim, sem aviso de "quase acabando".
- Atalhos para a Siri e o app Atalhos ("Pausar o CapiFoco").
- Cópia de segurança semanal em **Arquivos › No meu iPad › CapiFoco › Backups**.

## 1. Pôr o código no GitHub (uma vez só, pelo PC)

1. Crie uma conta em github.com, se ainda não tiver.
2. Instale o **GitHub Desktop** no Windows.
3. Descompacte este zip numa pasta (por exemplo `Documentos\CapiFoco`).
4. No GitHub Desktop: **File › Add local repository**, escolha a pasta e aceite criar o repositório. Depois toque em **Publish repository** e **desmarque "Keep this code private"**. O repositório precisa ser público para o SideStore baixar o app sozinho.
5. O GitHub já começa a montar o app. Acompanhe na aba **Actions** do repositório ("App do iPad"). Leva uns 10 minutos.
6. Quando terminar, a aba **Releases** mostra `CapiFoco iPad 1.0.N` com o arquivo `CapiFoco.ipa`.

Toda vez que você mudar algo e clicar em **Push** no GitHub Desktop, sai uma versão nova sozinha.

## 2. Instalar o SideStore no iPad (uma vez só)

Siga o guia oficial do SideStore (iloader no PC, LocalDevVPN no iPad). Resumindo:

1. No iPad, instale o **LocalDevVPN** pela App Store e toque em **Connect**.
2. No PC, instale o **iTunes** (não o Apple Music) e o **iloader**.
3. Ligue o iPad no PC pelo cabo. No iloader, entre com o seu ID Apple e escolha instalar o SideStore.
4. No iPad: **Ajustes › Privacidade e Segurança › Modo de Desenvolvedor** (ligar e reiniciar). Depois, em **Ajustes › Geral › VPN e Gerenciamento de Dispositivo**, confie no seu ID Apple.
5. Abra o SideStore, entre com o mesmo ID Apple e, em **My Apps**, toque no contador **7 DAYS** para terminar a configuração.

## 3. Instalar o CapiFoco pelo SideStore

1. Com o LocalDevVPN conectado, abra o SideStore › **Sources** › **+** e cole:
   `https://github.com/SEU-USUARIO/SEU-REPOSITORIO/releases/latest/download/sidestore.json`
2. Abra a fonte "CapiFoco" e toque em **Install**. Se perguntar, mantenha as **extensões do app**: elas são os widgets.
3. Abra o CapiFoco, permita as **notificações** e entre com o seu e-mail e senha do CapiFoco (uma vez).

Versões novas aparecem em **My Apps › Updates**.

**Não instale o CapiFoco dentro do LiveContainer.** Lá dentro, os widgets, o timer flutuante e os avisos não funcionam.

## 4. Deixar tudo ligado

- **Widgets**: toque e segure na tela inicial › **Editar** › **Adicionar widget** › CapiFoco. Na tela bloqueada: toque e segure › **Personalizar**.
- **Timer flutuante automático**: Ajustes › Geral › Imagem Dentro da Imagem › **Iniciar automaticamente**.
- **Tela bloqueada (Live Activity)**: Ajustes › CapiFoco › **Atividades ao Vivo** ligado.
- **Avisos**: Ajustes › Notificações › CapiFoco: **Permitir**, com som. Se usar um modo Foco do iPad, adicione o CapiFoco aos apps permitidos.

## Limites da conta grátis da Apple

- Cada app vale por 7 dias. O SideStore renova sozinho quando o LocalDevVPN está conectado. Se passar do prazo, basta abrir o SideStore e tocar no contador.
- No máximo 3 apps instalados por fora da App Store, contando o próprio SideStore. O CapiFoco usa 1 desses lugares.
- O widget conta como um "App ID" a mais. A Apple libera até 10 App IDs por semana, então isso só pesa se você instalar muitos apps.

## O visual novo também vale no Safari

O visual do iPad está no site (`cf/web`). Publique a pasta `cf/web` no Cloudflare como de costume, e o iPad passa a mostrar o visual novo também no Safari. No PC e no Android nada muda. Para ver o visual do iPad em outro aparelho, abra o site com `?ipx=1`; para voltar, use `?ipx=0`.

## Onde está cada coisa

- `cf/src18/ipad29.css` e `cf/src18/ipad29.js`: o visual e as animações do iPad.
- `cf/src18/ios28.js`: a ponte entre o site e o app (estado do timer, comandos dos widgets, timer flutuante, backup).
- `tools/build18.py`: junta os arquivos de `cf/src18` no `cf/web/index.html` (rode depois de mudar algo em `src18`).
- `cf/ipad/`: o app nativo (Swift). `project.yml` descreve o projeto; o GitHub Actions gera e compila sozinho.
- `.github/workflows/ipad.yml`: o passo a passo que o GitHub segue para montar o `.ipa`.
