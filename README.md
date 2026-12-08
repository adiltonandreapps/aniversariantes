# 🎂 Aniversariantes – mensagens de aniversário para empresas

App web (Google Sheets + Apps Script) para o RH enviar mensagens de aniversário com **cartão personalizado com a foto do colaborador e o logo/brasão da empresa**. Serve para **qualquer empresa ou órgão público**.

- **Login com usuário e senha**, com os perfis *Administrador* e *Operador*
- **Cadastro da empresa**: nome, CNPJ, endereço, cidade, contatos, **logo/brasão** e **cores**
- **Colaboradores com foto**, uma a uma (pelo celular) ou **em lote**
- Envio por **WhatsApp pessoal**, **grupo**, **Instagram (Direct)** e **Facebook (Messenger)**
- **Envio automático diário** pelo WhatsApp, com resumo por e-mail
- Vários modelos de mensagem, com variáveis, mensagem personalizada por pessoa e histórico de envios (com o nome de quem enviou)

---

## 1. Instalação

### Opção A – pelo PowerShell (recomendado)
1. Crie uma planilha nova no Google Drive da conta da empresa e abra **Extensões → Apps Script**.
2. Copie o **ID do script** em ⚙️ Configurações do projeto.
3. Na pasta do projeto, rode:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\publicar.ps1
   ```
   Detalhes na seção 6.

### Opção B – copiando e colando
1. **Extensões → Apps Script** e crie os arquivos `Code.gs`, `Index` (HTML), `Estilo` (HTML) e `Script` (HTML).
2. Em ⚙️ Configurações do projeto, marque "Mostrar appsscript.json" e cole o conteúdo de `appsscript.json` (ele ativa o serviço **Google Slides API**).

### Depois, nas duas opções
1. **Implantar → Nova implantação → App da Web**
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa** (o app tem login próprio)
2. Abra o link. Na primeira vez, autorize as permissões (*Avançado → Acessar*).
3. Aparece a tela **Primeiro acesso**: cadastre a empresa, o logo e o seu **usuário administrador**.
   > ⚠️ Faça o primeiro acesso logo depois de publicar: enquanto não houver usuário, quem tiver o link pode criar o administrador.
4. Pronto. Entre com o usuário e a senha e salve o link na tela inicial do celular.

### Onde ficam os arquivos
Tudo fica **na mesma pasta da planilha** no Google Drive: fotos dos colaboradores, cartões gerados, modelo do cartão e logo. Para organizar, coloque a planilha numa pasta (ex.: `App`) **antes** do primeiro acesso. Se mudar depois, o app leva os arquivos para a pasta nova na próxima atualização.

## 2. Usuários e senhas
- **Ajustes → Usuários**: crie logins para o pessoal do RH.
  - **Administrador**: acesso total.
  - **Operador**: vê aniversariantes, envia mensagens e cadastra colaboradores, mas não acessa Ajustes.
- Cada pessoa troca a própria senha tocando no seu nome, no topo do app.
- **Esqueceu a senha?** O administrador redefine em Ajustes → Usuários. Se o próprio administrador esquecer, use na planilha o menu **🎂 Aniversários → Redefinir senha de um usuário**.
- Proteções: as senhas são guardadas com hash e salt (nunca em texto), a sessão expira após 6 horas sem uso e o login é bloqueado por 15 minutos depois de 5 tentativas erradas.

## 3. Empresa, logo e cartão
- **Ajustes → Empresa**: envie o logo/brasão (de preferência PNG com fundo transparente), preencha os dados e escolha as cores. O app sugere as cores a partir do brasão.
- **Ajustes → Cartão de aniversário (formato 9:16, para stories e status)**:
  - **3 modelos**: 1 Polaroid, 2 Moderno e 3 Festa. Escolha o padrão; cada colaborador pode ter um modelo próprio no cadastro.
  - **Feminino e masculino**: cada um com 3 cores (fundo, destaque, detalhes) e a sua saudação ("Parabéns, querida/querido …"). Quem está sem sexo informado recebe o cartão com as cores da empresa.
  - **Foto no fundo**: a própria foto da pessoa, ampliada e apagada (de 0% a 30%).
  - **Usar cores do brasão nos dois**, **Cores originais**, título, saudações e frase editáveis.
  - **Prévias ao vivo** e **Cartão de teste** (gera um cartão real no Google Slides para conferir).
- Os modelos ficam na pasta **Modelos do cartão** e são recriados sozinhos quando as cores ou a foto de fundo mudam. Depois de salvar, use **Refazer cartão** na tela Hoje para atualizar os cartões do dia.

## 4. Colaboradores e fotos
- **Equipe → Novo**: cadastro com foto. No celular, dá para tirar a foto na hora.
- **Fotos em lote**: em Equipe, selecione várias fotos de uma vez. Cada arquivo precisa ter o nome do colaborador (ex.: `Maria da Silva.jpg` ou `Maria Silva.jpg`). O app reconhece pelo nome, mostra a lista para conferir e envia tudo.
- **Ativar/desativar**: use o interruptor ao lado de cada pessoa. Quem está desativado não recebe mensagens, mas continua salvo.
- **Completar cadastros**: o app mostra quem está sem foto, WhatsApp ou cargo e abre um assistente que passa por cada pessoa ("Salvar e próximo").
- **Direto na planilha**: na aba `Funcionarios`, basta preencher **Nome** e **Nascimento** (`dd/mm/aaaa`). O ID e o "SIM" em Ativo são criados sozinhos. Cada cabeçalho tem uma nota explicando a coluna, a coluna Ativo tem uma lista SIM/NAO e as linhas desativadas ficam cinza.

## 5. Envio
### Modo manual (funciona sem configurar nada)
| Botão | No celular | No computador |
|---|---|---|
| **WhatsApp** | Abre o compartilhamento com o cartão e a mensagem. Escolha o WhatsApp e o contato | Abre a conversa com a mensagem e copia o cartão. Cole com **Ctrl+V** |
| **Grupo** | Compartilhamento com o cartão e a mensagem. Escolha o grupo | Copia o cartão e abre o grupo (link de convite) |
| **Instagram / Facebook** | Copia a mensagem e abre o compartilhamento do cartão | Copia a mensagem, baixa o cartão e abre o Direct/Messenger |

### 1 clique e automático (WhatsApp via API)
Conecte um número de WhatsApp (de preferência um chip só do RH) à **Evolution API** (gratuita, no seu servidor) ou à **Z-API** (paga). Depois, em **Ajustes → WhatsApp**: preencha os dados → **Salvar** → **Enviar teste** → **Listar grupos** → **Ativar automático**.

> Instagram e Facebook **não permitem** envio automático. A Meta bloqueia mensagens automáticas para pessoas, então nesses dois o envio é sempre pelo botão.

## 6. Publicar pelo PowerShell (Apps Script + GitHub)
Pré-requisitos: [Node.js LTS](https://nodejs.org), [Git](https://git-scm.com/download/win) e, opcionalmente, o [GitHub CLI](https://cli.github.com). Também é preciso ativar a **API do Apps Script** em https://script.google.com/home/usersettings, **na mesma conta** que é dona da planilha.

```powershell
powershell -ExecutionPolicy Bypass -File .\publicar.ps1                  # Apps Script + GitHub
.\publicar.ps1 -Mensagem "Novo modelo de mensagem"
.\publicar.ps1 -SoAppsScript
.\publicar.ps1 -SoGit
```
Salve o **ID da implantação** (Implantar → Gerenciar implantações) num arquivo `.deploy-id` para o script atualizar o app sem mudar o link.

## 7. Usar em outra empresa
Cada empresa tem **a sua própria planilha** e o seu próprio link. Os dados ficam totalmente separados.

**Jeito mais rápido:**
1. Abra uma planilha que já funciona → **Arquivo → Fazer uma cópia**. O código vem junto.
2. Na cópia, use o menu **🎂 Aniversários → Preparar para nova empresa**. Isso apaga colaboradores, usuários, histórico e dados da empresa da cópia.
3. **Implantar → Nova implantação → App da Web**, abra o link e faça o **Primeiro acesso** com os dados da nova empresa.

> Dica: deixe a planilha da nova empresa na conta Google dela, para que as fotos e os cartões fiquem no Drive da própria empresa.

**Com o PowerShell:** crie uma pasta por empresa (ex.: `C:\Aniversariantes\Empresa-X`), copie os arquivos, apague o `.clasp.json` e o `.deploy-id` e rode o `publicar.ps1` informando o ID do script da nova planilha.

## 8. Atualizando da versão 1
Envie o código novo (`publicar.ps1`) e abra o link. O app mostra o **Primeiro acesso** já com o nome da empresa preenchido: envie o brasão, crie o seu usuário administrador e o modelo do cartão é refeito com o logo. Colaboradores, mensagens e configurações da API são mantidos.
