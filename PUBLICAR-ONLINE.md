# 🎉 Confete online – um link para todas as empresas

> **Confete** é o novo nome do app (antes "Aniversariantes"). Endereço, repositório, pastas e planilhas continuam com o nome antigo, de propósito: assim nada do que já existe se perde.

Link do app (depois de publicado): **https://adiltonandreapps.github.io/aniversariantes/**

> O passo a passo completo, com prints, está no **Guia do desenvolvedor**: `docs/manual/desenvolvedor.html` (ou `<link do app>/manual/desenvolvedor.html`).

## Como funciona
- Qualquer empresa abre o mesmo link, clica em **Entrar com Google** e cadastra a empresa.
- O app cria **no Google Drive de quem cadastrou** a pasta **"Aniversariantes – nome da empresa"** (no Meu Drive ou dentro de uma pasta que a pessoa escolher), com:
  - a planilha da empresa (colaboradores, mensagens, configurações, equipe e histórico);
  - as fotos dos colaboradores e o logo;
  - as cópias de segurança semanais.
- **Você, o desenvolvedor, não vê nem guarda os dados de ninguém.** O app só acessa os arquivos que ele mesmo criou ou que a pessoa escolheu (permissão `drive.file` do Google).
- Cada pessoa da equipe entra com **a própria conta Google + um PIN**. O administrador adiciona a pessoa pelo e-mail em Ajustes → Usuários, e o app compartilha a pasta com ela e o Google envia o convite.
- Ou, sem Gmail: o administrador liga o **acesso com usuário e senha** (Ajustes → Usuários) e cria as contas. Quem entra assim conversa com o **robô**, que abre os dados da empresa no lugar da pessoa (para isso a pasta da empresa é compartilhada com a sua conta de desenvolvedor). Precisa do robô publicado (`.\publicar.ps1 -Robo`).
- **Autorização de imagem (LGPD)**: cada cadastro registra se a pessoa autorizou o uso da foto e a divulgação. O termo sai em PDF para imprimir ou é **assinado digitalmente** no aparelho; o PDF assinado fica na pasta "Termos assinados" da empresa. Sem a divulgação autorizada, a pessoa fica fora do grupo automático e dos stories.
- O cartão 9:16 (3 modelos, feminino/masculino, foto no fundo) é desenhado no próprio navegador.

### Diferenças para a versão Apps Script
| | Online (GitHub Pages) | Apps Script |
|---|---|---|
| Link | Um só para todas as empresas | Um por empresa |
| Onde ficam os dados | Drive de cada empresa | Drive da conta que publicou |
| Entrar | Conta Google + PIN, ou usuário + senha (pelo robô) | Usuário + senha |
| Envio automático diário | Stories da empresa pelo robô; mensagens com 1 toque / "Enviar para todos" | ✅ |
| Instalar como app no celular | ✅ (PWA) | Atalho na tela inicial |

As duas versões usam **as mesmas telas e regras**: o `node loja/build-loja.js` monta o site a partir de `Index.html`, `Estilo.html`, `Script.html` e das regras do `Code.gs`.

---

## Passo 1 – Google Cloud (uma vez só, grátis)
Use a conta **adiltonandreapps@gmail.com** em https://console.cloud.google.com

1. **Criar projeto:** no topo, *Selecionar projeto → Novo projeto* → nome **Aniversariantes** → Criar.
2. **Ativar as APIs** (*APIs e serviços → Biblioteca*), uma de cada vez:
   - **Google Drive API**
   - **Google Sheets API**
   - **Google Picker API**
3. **Tela de consentimento OAuth** (*APIs e serviços → Tela de consentimento OAuth* / *Google Auth Platform*):
   - Tipo de usuário: **Externo**
   - Nome do app: **Aniversariantes**. E-mail de suporte: o seu.
   - Página inicial: `https://adiltonandreapps.github.io/aniversariantes/`
   - Política de privacidade: `https://adiltonandreapps.github.io/aniversariantes/privacidade.html`
   - **Escopos:** `.../auth/drive.file`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` e `openid`. Todos são **não sensíveis**, então o Google não exige a verificação demorada.
   - Enquanto estiver em **Teste**, só os e-mails da lista "Usuários de teste" conseguem entrar. Quando tudo estiver ok, clique em **Publicar app** para liberar para qualquer pessoa.
4. **ID do cliente** (*Credenciais → Criar credenciais → ID do cliente OAuth*):
   - Tipo: **Aplicativo da Web**
   - Origens JavaScript autorizadas: `https://adiltonandreapps.github.io`
   - Copie o **ID do cliente** (termina em `.apps.googleusercontent.com`).
5. **Chave de API** (*Credenciais → Criar credenciais → Chave de API*), usada pelo seletor de pastas e para conferir a lista de liberação:
   - Em *Restrições de aplicativo*: **Sites** → `https://adiltonandreapps.github.io/*`
   - Em *Restrições de API*: **Google Picker API** e **Google Sheets API**
6. **Número do projeto:** *Painel do projeto* (ou *Configurações do projeto*) → **Número do projeto**.

## Passo 2 – Configurar o site
Abra `docs\config-loja.js` e preencha:
```js
window.CONFIG_LOJA = {
  CLIENT_ID: '123456789-xxxx.apps.googleusercontent.com',
  API_KEY: 'AIza…',
  APP_ID: '123456789',
  DEV_EMAIL: 'adiltonandreapps@gmail.com',   // só esta conta vê o Painel do desenvolvedor
  DEV_WHATSAPP: '5569XXXXXXXXX',             // seu WhatsApp, para receber os pedidos
  DEV_CONTATO: 'adiltonandre@gmail.com',     // seu e-mail, para receber os pedidos
  LICENCAS_ID: ''                            // preenchido no passo 4
};
```
Ao atualizar o app com um zip novo, este arquivo **não é sobrescrito**: o build só acrescenta campos novos e mantém o que você preencheu.
Esses valores **não são segredos**: o Google exige que fiquem na página. As restrições do passo 1 é que protegem.

## Passo 3 – Publicar
```powershell
cd C:\Aniversariantes
Unblock-File .\publicar.ps1
powershell -ExecutionPolicy Bypass -File .\publicar.ps1 -Loja -Mensagem "Versão online"
```
O script:
1. gera o site em `docs\`, sem apagar o seu `config-loja.js`;
2. envia ao GitHub (`adiltonandreapps/aniversariantes`);
3. liga o **GitHub Pages** na pasta `/docs`. O Pages gratuito exige repositório **público**: o script pergunta antes de mudar. O código não tem dados de clientes nem senhas.

Em 1 a 2 minutos o app fica no ar em **https://adiltonandreapps.github.io/aniversariantes/**.

## Passo 4 – Liberação pelo desenvolvedor

> **Com o robô publicado (`.\publicar.ps1 -Robo`), este passo é automático:** o app pergunta ao robô quem está liberado, e você não precisa copiar o `LICENCAS_ID`. Cada pedido também chega no seu e-mail com o botão **Abrir e liberar** (dá para liberar pelo celular), e o cliente recebe um e-mail automático quando é liberado. Os itens abaixo só valem se você **não** usar o robô.

### Sem o robô (opcional)
1. Abra o app com a conta **adiltonandreapps@gmail.com** e toque em **Área do desenvolvedor** 🛡, no rodapé do cartão da tela de empresas (ou no fim de *Minha conta*). É o painel do desenvolvedor.
2. Na primeira vez, o painel cria no seu Drive duas planilhas:
   - **Licenças (privado):** e-mails, nomes e observações. Só você abre.
   - **Licenças (público):** só um código embaralhado (hash) de cada e-mail, a situação, o limite e a validade. Qualquer pessoa com o link pode **ler**, mas não descobre os e-mails e não consegue alterar.
3. Copie o **ID** mostrado no painel, cole em `LICENCAS_ID` no `docs\config-loja.js` e publique de novo (`.\publicar.ps1 -Loja`).

### Como funciona a liberação
- **Primeiro acesso de qualquer pessoa:** ela entra com o Google e, se não estiver liberada, vê **"Peça a liberação do app"**. Preenche empresa, cidade e WhatsApp e toca em **Enviar pedido**: o WhatsApp abre com a mensagem pronta para você (por isso preencha `DEV_WHATSAPP`). Sem WhatsApp configurado, o pedido vai por e-mail (`DEV_CONTATO`).
- **Você libera com 1 toque:** a mensagem termina com um link **"Para liberar, toque aqui"**. Ele abre o painel já preenchido com os dados do pedido. Confira o limite e a validade e toque em **Liberar**. Depois, **Avisar o cliente pelo WhatsApp** manda a mensagem pronta com o link do app e do manual.
- A tela do cliente **muda sozinha** em até 30 segundos (ou ele toca em "Já fui liberado(a): verificar") e ele cadastra a empresa.
- Também dá para liberar sem pedido: *painel → Liberar conta*.
- **Só contas liberadas criam empresas**, até o limite que você definiu.
- **Bloquear** uma conta (ou deixar a validade vencer) faz **as empresas dela deixarem de abrir** para toda a equipe, mas os dados continuam no Drive do cliente. Ao liberar de novo, tudo volta.
- **Colegas convidados** por uma empresa liberada entram sem pedir liberação, com o e-mail convidado pelo administrador da empresa.
- Você, como desenvolvedor, não precisa de liberação.

> A proteção vale para o seu link oficial. Como o app roda no navegador, alguém com conhecimento técnico poderia copiar o código e publicar por conta própria, mas precisaria criar o próprio projeto no Google Cloud, sem usar o seu.

## Robô dos stories (Instagram e WhatsApp no horário)
As empresas podem ligar, em *Ajustes › Redes sociais*, a publicação automática do cartão de cada aniversariante, no **story do Instagram** e no **status do WhatsApp**, no horário que escolherem. Quem publica é o **robô**: um Apps Script grátis na **sua** conta (adiltonandreapps@gmail.com), que roda de hora em hora.

**Como funciona:** quando alguém da equipe abre o app, ele prepara os cartões dos próximos 45 dias e manda ao robô só o que mudou. No horário, o robô publica. Se ninguém abrir o app por muito tempo, ou se o acesso ao Instagram expirar, o robô avisa a empresa por e-mail.

**Publicar o robô (uma vez):**
1. `.\publicar.ps1 -Robo`: cria o projeto do robô, publica e grava o `ROBO_URL` no `docs\config-loja.js`. Também publica o site.
2. No editor do robô (o script abre), execute a função **instalar** e autorize.
3. Crie o app na Meta e cole os dados no painel do desenvolvedor (*Robô dos stories*). O passo a passo completo, com o pedido de aprovação, está no Guia do desenvolvedor: `<seu link>/manual/desenvolvedor.html#meta`.

**Pontos importantes:**
- **Instagram**: a empresa precisa de uma conta **profissional (comercial)** ligada a um **portfólio empresarial da Meta**. Até a Meta aprovar o seu app (Acesso avançado para `instagram_basic` e `instagram_content_publish`), só funcionam contas cadastradas como *Instagram Tester*.
- **WhatsApp**: usa a API da própria empresa (Evolution API ou Z-API). A Evolution marca a função de status como "em revisão"; se uma versão dela falhar, o robô mostra o erro e tenta de novo até 3 vezes.
- **TikTok e Facebook**: não permitem publicar stories por aplicativos; esses perfis ficam só no cadastro.
- **Privacidade**: com o recurso ligado, o robô guarda os cartões (até 7 dias depois da data), o acesso ao Instagram e a chave da API do WhatsApp da empresa. A política de privacidade (`privacidade.html`) explica isso e tem a parte de exclusão (`privacidade.html#exclusao`), que a Meta exige.

## A planilha do cliente fica protegida
O cliente não precisa (nem deve) abrir a planilha: o app não mostra links para ela nem para a pasta, e tudo (incluir, editar, excluir, fazer e restaurar cópias) é feito pelo app. Ao criar ou abrir uma empresa, o app:
- coloca em todas as abas uma **proteção com aviso**: quem tentar editar direto no Google Planilhas recebe um alerta para usar o app;
- **oculta as abas internas** (Config, Mensagens, Log e Usuários).

Como a planilha está no Drive do próprio cliente, ele continua sendo o dono e poderia tirar a proteção se insistisse. A proteção evita mudanças sem querer.

## Manuais (com prints das telas)
Ficam publicados junto com o app e aparecem no botão **Ajuda** (no alto de todas as telas), na tela inicial, na tela de pedido e no PIN:
- **Primeiros passos** (como começar e pedir a liberação): `<seu link>/manual/liberacao.html`
- **Guia do app** (da criação da empresa aos backups): `<seu link>/manual/uso.html`
- **Guia do desenvolvedor** (só na Área do desenvolvedor): `<seu link>/manual/desenvolvedor.html`

Os prints usam uma empresa fictícia ("Empresa Exemplo Ltda"). As fontes ficam em `loja/manual/` e o build copia tudo para `docs/manual/`.

## Atualizar depois
Mudou algo nas telas ou nas regras? Rode de novo:
```powershell
.\publicar.ps1 -Loja -Mensagem "O que mudou"
```
O app instalado se atualiza sozinho na próxima abertura.

## Dúvidas comuns
- **Os dados de uma empresa aparecem para outra?** Não. Cada empresa tem a sua planilha no próprio Drive, e o app só vê o que a conta logada criou ou escolheu.
- **E se a pessoa trocar de celular?** Entra com a mesma conta Google e o app acha a empresa sozinho. Depois é só digitar o PIN.
- **Esqueceu a senha (conta com usuário e senha)?** Um administrador abre Ajustes → Usuários e toca em **Nova senha** na pessoa.
- **Esqueceu o PIN?** Na tela do PIN, use "Esqueci o PIN": basta confirmar com a conta Google e criar um novo. O administrador também pode pedir um PIN novo para qualquer pessoa.
- **Envio automático?** Na versão online, o que é automático são os **stories da empresa** (Instagram e status do WhatsApp), feitos pelo robô. As mensagens para cada aniversariante e para o grupo continuam com 1 toque (ou "Enviar para todos" com a API do WhatsApp).
- **API do WhatsApp (Evolution / Z-API)?** Funciona, mas é chamada direto do navegador: na Evolution API, libere o endereço `https://adiltonandreapps.github.io` (CORS). Se não der, os botões manuais continuam funcionando.
- **Trazer dados da versão antiga:** em Ajustes → Empresa → "Trazer dados de uma planilha antiga", escolha a planilha (ela precisa estar compartilhada com a sua conta). As fotos precisam ser reenviadas (Equipe → Selecionar fotos).
