# 🎂 Aniversariantes – Câmara Municipal de Presidente Médici

App web (Google Sheets + Apps Script) para o RH enviar mensagens de aniversário com **cartão personalizado com a foto** do aniversariante:

- **WhatsApp pessoal**, **grupo da Câmara**, **Instagram (Direct)** e **Facebook (Messenger)**
- **Envio automático** diário pelo WhatsApp (pessoa + grupo), com resumo por e-mail ao RH
- Vários modelos de mensagem, com variáveis e mensagem personalizada por funcionário
- Cadastro da equipe com foto, aniversariantes dos próximos 30 dias e histórico de envios

---

## 1. Instalação (10 minutos)

1. Crie uma **planilha nova** no Google Drive da conta do RH (ex.: *Aniversariantes – Câmara*).
2. Menu **Extensões → Apps Script**.
3. Crie os arquivos e cole o conteúdo de cada um:
   | Arquivo no editor | Tipo |
   |---|---|
   | `Code.gs` (substitua o conteúdo do `Código.gs`) | Script |
   | `Index` | HTML |
   | `Estilo` | HTML |
   | `Script` | HTML |
4. Em **Configurações do projeto (⚙️)**, marque **"Mostrar o arquivo de manifesto appsscript.json"** e cole o conteúdo de `appsscript.json` (ele ativa o serviço **Google Slides API**, usado para gerar o cartão).
5. Salve e, no editor, selecione a função **`configurarSistema`** → **Executar** → autorize as permissões.
   - Isso cria as abas `Funcionarios`, `Config`, `Mensagens` e `Log`, a pasta **"Aniversariantes – Câmara"** no Drive (fotos e cartões) e o **modelo do cartão no Google Slides**.
6. **Implantar → Nova implantação → App da Web**
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa com Conta do Google** (ou "Qualquer pessoa" se o RH não usar conta Google, mas aí defina uma senha no app)
7. Abra o link gerado e **adicione à tela inicial** do celular do RH.

> Recomendo definir uma **senha de acesso** em *Ajustes → Acesso e avisos*, já que o app tem telefones e datas de nascimento.

## 2. Cadastrar a equipe

- Pelo app: **Equipe → Novo** (com foto pelo celular, que já é redimensionada).
- Em massa: cole direto na aba `Funcionarios` (Nascimento em `dd/mm/aaaa`, WhatsApp com DDD). Para foto em massa, coloque na coluna `FotoID` o link ou ID da imagem no Drive.

## 3. Personalizar o cartão

No app, em **Ajustes → Cartão → Editar modelo no Slides**, você pode trocar cores e fundo e colocar o **brasão/logotipo da Câmara**. Regras:
- Mantenha os textos `{{NOME}}`, `{{CARGO}}`, `{{FRASE}}`, `{{INSTITUICAO}}`, `{{DATA}}` (também existem `{{SETOR}}` e `{{PRIMEIRO_NOME}}`).
- A caixa da foto é identificada pelo **texto alternativo com o título "FOTO"**. Pode mover ou redimensionar a caixa, mas não apague.

## 4. Como funciona o envio

### Modo manual (funciona sem configurar nada)
| Botão | No celular | No computador |
|---|---|---|
| **WhatsApp** | Abre o compartilhamento já com o cartão e a mensagem. Escolha o WhatsApp e o contato | Abre a conversa da pessoa com a mensagem pronta e copia o cartão. Cole com **Ctrl+V** |
| **Grupo** | Compartilhamento com cartão e mensagem. Escolha o grupo | Copia o cartão e abre o grupo (pelo link de convite). Depois é só colar |
| **Instagram / Facebook** | Copia a mensagem e abre o compartilhamento do cartão | Copia a mensagem, baixa o cartão e abre o Direct/Messenger da pessoa |

### Modo 1 clique e automático (WhatsApp via API)
Para o envio sair **sozinho**, ou em **um clique sem abrir o WhatsApp**, é preciso conectar um número de WhatsApp (sugestão: um chip só do RH) a uma API:

- **Evolution API**: gratuita e de código aberto, instalada em um servidor/VPS (Docker). Você gera uma instância, lê o QR Code com o WhatsApp do RH e copia a URL, o nome da instância e a API Key.
- **Z-API**: serviço brasileiro pago, sem servidor. Crie a instância, leia o QR Code e copie o ID da instância, o Token e o Client-Token.

Depois, em **Ajustes → WhatsApp**:
1. Escolha o provedor, preencha os dados e clique em **Salvar ajustes**.
2. Clique em **Enviar teste** para o seu número.
3. Clique em **Listar grupos**, toque no grupo da Câmara e salve.
4. Em **Envio automático**, escolha o horário e clique em **Ativar automático**.

Todo dia, no horário escolhido, o sistema gera o cartão, envia para o aniversariante e para o grupo, registra tudo no histórico e manda um resumo para o e-mail do RH. Ele não envia duas vezes para a mesma pessoa no mesmo dia, mesmo que o RH também clique no botão. Quem faz aniversário em 29/02 recebe em 28/02 nos anos não bissextos.

> ⚠️ **Instagram e Facebook não permitem envio automático.** A Meta só deixa contas comerciais responderem quem mandou mensagem antes. Por isso, nesses dois o envio é sempre pelo botão, que já deixa tudo pronto.
>
> ⚠️ APIs não oficiais de WhatsApp (Evolution e Z-API) têm risco de bloqueio do número se usadas para envio em massa. Para poucas mensagens por dia, como aqui, o uso é tranquilo, mas use um número dedicado.

## 5. Variáveis das mensagens
`{primeiro_nome}` (usa o apelido, se tiver) · `{nome}` · `{cargo}` · `{setor}` · `{instituicao}` · `{data}`

Se o cargo ou o setor estiver vazio, o texto se ajusta sozinho (ex.: remove os parênteses vazios).

## 6. Atualizar o app depois de mudar o código
**Implantar → Gerenciar implantações → ✏️ → Versão: Nova versão → Implantar.** O link continua o mesmo.

## 7. Publicar pelo PowerShell (Apps Script + GitHub)

O script `publicar.ps1` envia o código para o Apps Script e para o GitHub de uma vez.

**Pré-requisitos (só na primeira vez):**
- [Node.js LTS](https://nodejs.org). O script instala o `clasp` sozinho.
- [Git para Windows](https://git-scm.com/download/win)
- Opcional: [GitHub CLI](https://cli.github.com), que cria o repositório automaticamente
- Ativar a **API do Google Apps Script** em https://script.google.com/home/usersettings

**Uso**, na pasta do projeto:
```powershell
powershell -ExecutionPolicy Bypass -File .\publicar.ps1
```
Na primeira execução ele pede, uma única vez:
1. Login no Google (`clasp login`)
2. O **ID do script**: Apps Script → ⚙️ Configurações do projeto
3. O **ID da implantação**: Implantar → Gerenciar implantações. Com ele, o App da Web é atualizado sem mudar o link.
4. O login no GitHub. Depois ele cria o repositório privado `adiltonandreapps/aniversariantes-camara`.

Nas próximas vezes:
```powershell
.\publicar.ps1 -Mensagem "Novo modelo de mensagem"   # Apps Script + GitHub
.\publicar.ps1 -SoAppsScript                          # só atualiza o app
.\publicar.ps1 -SoGit                                 # só envia ao GitHub
```
`.clasp.json` e `.deploy-id` ficam fora do Git (`.gitignore`).

> Dica: se preferir criar o projeto do zero pelo PowerShell, crie a planilha, abra **Extensões → Apps Script** uma vez, copie o ID do script e rode `publicar.ps1`. Depois é só executar `configurarSistema` no editor.
