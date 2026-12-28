# Agenda do Google — como ligar

Sem isto o app funciona igual: cada chamado mostra um botão
**"Pôr na agenda"** que abre o Google Agenda já preenchido, e você
confirma. O que está abaixo serve para o compromisso ser criado
pelo botão **Sincronizar agenda Google**, depois que o status foi confirmado —
e, ao remarcar, mudar a data no mesmo compromisso em vez de criar outro.

Faz-se uma vez só.

## 1. Criar o projeto

1. Abra <https://console.cloud.google.com/>
2. No alto, à esquerda, clique em **Selecionar um projeto** → **NOVO PROJETO**
3. Nome: `Chopeiras` → **CRIAR**

## 2. Ligar a API da agenda

1. Na busca do topo, escreva `Google Calendar API`
2. Abra o resultado e clique em **ATIVAR**

## 3. Tela de consentimento

1. Menu à esquerda → **APIs e serviços** → **Tela de permissão OAuth**
2. Tipo: **Externo** → **CRIAR**
3. Preencha só o obrigatório (nome do app: `Chopeiras`, e o seu e-mail)
4. Salve até o fim
5. Em **Usuários de teste**, clique em **+ ADD USERS** e ponha
   `gibasolucoes@gmail.com`

   Sem isso o Google recusa a permissão, porque o app não é público.

## 4. Criar a credencial

1. Menu → **Credenciais** → **+ CRIAR CREDENCIAIS** → **ID do cliente OAuth**
2. Tipo: **Aplicativo da Web**
3. Em **Origens JavaScript autorizadas**, clique em **+ ADICIONAR URI** e
   ponha exatamente:

   ```
   https://jiomavj-tech.github.io
   ```

   Só isso, sem `/chopeiras` no fim. É a origem, não o endereço da página.

4. **CRIAR**
5. Copie o **ID do cliente** (termina em `.apps.googleusercontent.com`)

## 5. Colar no aplicativo

1. Abra o app e entre como administrador
2. Vá na aba **Acessos** e desça até **Agenda do Google**
3. Cole o ID do cliente no campo e clique em **Guardar**
4. Clique em **Conectar agenda** — confira a conta e a permissão solicitada
5. Se houver aviso de aplicativo não verificado, confira se o projeto, conta e ID do cliente são realmente os seus. Não prossiga com projeto desconhecido. Se a autorização não for possível, mantenha o modo manual e revise a configuração do projeto.

Pronto.

## O que passa a acontecer

Registre a alteração no chamado, aguarde a confirmação, depois clique em **Sincronizar agenda Google** e confirme a ação. Nenhum compromisso é criado ou modificado automaticamente ao salvar o status.

- Recolha e entrega usam datas registradas. Na prévia, 9h e 14h e 120 minutos são sugestões, não horários confirmados. Escolha horário e duração válidos antes de sincronizar.
- A data/hora de entrega registrada deve ser respeitada; datas inválidas ou ambíguas não são inferidas.
- **Remarcar** altera o mesmo compromisso vinculado, após confirmar a identidade. Uma recriação exige ausência comprovada e autorização explícita; erros temporários não criam outro evento.
- **Retirar uma data** só remove compromisso vinculado após a confirmação da integração; se a exclusão não se confirmar, o ID anterior é preservado.
- O fuso é America/Sao_Paulo. O aplicativo não inventa roteiro, horário ou compromisso; confira conflitos antes de confirmar.
- Se houver aviso de sincronização sem confirmação, consulte os compromissos antes de tentar novamente. A API foi exercitada em teste simulado, não com eventos reais.

## Se parar de funcionar

O token vale por tempo limitado e o aplicativo tenta renová-lo; a renovação pode falhar. Se
você trocar de navegador, volte na aba **Acessos**, confira o ID do cliente e clique em **Conectar agenda** de novo. Não limpe dados do site para reconectar: o ID é guardado localmente e pode precisar ser informado novamente.
