# Histórico beta

[Todos os changelogs públicos](CHANGELOG.md) · [English](../../CHANGELOG-beta.md)

Tipos: 🟧 Segurança · 🟩 Adicionado · 🟦 Alterado · 🟨 Obsoleto · 🟥 Removido · 🟪 Corrigido. Mudanças incompatíveis aparecem primeiro, numa caixa de aviso.

## v0.4.1-beta

**Ainda não validado.** Recusas e limites de uso da Twitch ao vivo não foram testados.

### 🟪 Corrigido

- Uma mensagem de chamada que não consegue ser entregue não é mais reenviada para sempre: o bot para depois de 8 tentativas. O painel ainda não mostra essa falha; se a chamada não apareceu no chat, use "Reenviar chamada".
- A ajuda longa no chat agora termina com "catálogo completo no painel" no idioma do painel, e não em português.

## v0.4.0-beta

> [!WARNING]
> **Mudanças incompatíveis**
>
> - `reset` e `restablecer` não podem mais ser salvos como nome da conta atual, em nenhum idioma do painel: digitar um deles depois do comando de conta (por exemplo `!fila conta restablecer`) agora restaura o nome padrão. Se você usava uma dessas palavras como nome, escolha outra.

**Ainda não validado nesta versão.** OBS nativo, Windows, macOS, uso com a Twitch ao vivo (inclusive os novos avisos no chat, a mensagem de chamada localizada e as palavras dos comandos) e uso com leitor de tela não foram validados. Testes automatizados não comprovam operações ao vivo na Twitch.

### 🟧 Segurança

- O valor do cookie de sessão do painel não é mais gravado nos registros do app; as ações são atribuídas a um identificador separado.
- O Node.js passou para 24.24.0 e o PostgreSQL para 18.7, e bibliotecas vulneráveis foram atualizadas.

### 🟩 Adicionado

- O público pode digitar os comandos do chat em português, inglês ou espanhol em qualquer idioma do painel, até misturando (`!queue filas`). A página Comandos tem uma nova tabela com todas as palavras aceitas. O bot continua respondendo no idioma do painel, e a ajuda do chat mostra só as palavras desse idioma.
- Avisos no chat por fila: posição de quem entra e motivo de um resgate recusado; atendimento terminado, ausente, adiado ou de volta; fila fechada, reaberta ou limpa; e, se quiser, quem mudou de lugar ao reordenar. Filas novas começam com todos ligados, menos o de reordenação; filas existentes continuam sem eles até você ligar. A opção sobre o que aconteceu com os pontos da pessoa fica salva, mas ainda não envia nada.
- O botão "Adiar" na pessoa chamada a mantém na fila, e o novo grupo "Ausentes" permite restaurar quem perdeu a chamada, a menos que os pontos já tenham sido devolvidos ou concluídos.
- Uma nova fonte de widget mostra a próxima pessoa em espera em uma fila.
- As Configurações têm a sua lista própria de devolução, com pessoas de confiança. Nenhuma fila a usa ainda.

### 🟦 Alterado

- Uma fila sem mensagem de chamada, ou ainda com o texto padrão antigo, agora chama no idioma atual e inclui o comando de presença da fila. As configurações da fila mostram o que será realmente enviado e explicam cada campo substituível.
- O bot agora anuncia o início do atendimento citando a pessoa e a fila. Esse aviso é sempre enviado e substitui a resposta curta ao comando de atender.
- As mensagens no chat agora têm um limite para não inundar o chat, com a chamada de "sua vez" em primeiro lugar.
- O formulário do widget mostra a altura recomendada da fonte Navegador do OBS e avisa quando a altura corta a linha de status. Os pesos da fonte têm nomes, as ações dizem qual widget afetam e fechar o editor com alterações não salvas pede confirmação.
- Operações explica uma divergência com a Twitch (o que foi pedido e o que a Twitch mostra) e permite marcar como revisada uma operação em conflito ou que falhou, sem mudar nada na Twitch.
- Os campos de formulário têm bordas mais fortes, e o seletor de idioma do painel mostra o nome completo do idioma e é mais fácil de usar com tecnologia assistiva.
- O banco de dados e o bot agora reiniciam sozinhos depois de uma falha ou de reiniciar o computador, a menos que você os tenha parado.
- O painel em português agora diz "recompensa" em todos os lugares, no lugar de "reward".

### 🟪 Corrigido

- O app não para mais quando o banco de dados reinicia, e o desligamento não trava mais em uma requisição presa.
- O painel agora explica quando foi aberto em um endereço diferente de `localhost`, deixa de esperar quando o app local não responde e permite copiar o código de referência do erro.
- Criar uma fila agora valida a mensagem de chamada e o prazo da chamada, como a edição já fazia.
- Agir sobre uma entrada que mudou nesse meio-tempo agora é recusado com um pedido para atualizar, e salvar permissões de comandos alteradas em outro lugar mantém a sua edição até você recarregar.
- O instalador do Windows preserva nomes de pasta com acentos no arquivo de configurações.
- Em espanhol, a página Comandos agora mostra a palavra de restaurar a conta que de fato funciona (`restablecer`).
- Os comandos de chat trazidos por um arquivo de idioma da comunidade agora funcionam também nas ações da fila, enquanto esse idioma for o do painel.

## v0.3.0-beta

> [!WARNING]
> **Mudanças incompatíveis**
>
> - Os links de widgets OBS agora usam o endereço `/overlay?...` em vez de `/overlay.html?...`. Uma fonte de navegador do OBS ainda configurada com um link antigo `/overlay.html` deixa de carregar o widget: gere o link de novo na página Widgets e cole-o na fonte do OBS.

**Ainda não validado nesta versão.** A causa raiz do estado degradado da conexão com a Twitch não foi observada (foi entregue um diagnóstico). A resposta do `ping` dentro da janela de 30 segundos não está comprovada. Ficam pendentes a build de produção no OBS nativo, o Windows e o macOS, o uso com leitor de tela, a verificação de aceite AC-W-3 e um teste intermitente do `compose-runtime` (M-2b), e o widget "Nome da fila" da cena OBS do próprio dono ainda precisa de ajuste. Testes automatizados não comprovam operações Twitch ao vivo.

### 🟧 Segurança

- Por padrão, o listener local da API de desenvolvimento agora fica vinculado ao loopback, em vez de expor a API em todas as interfaces de rede.

### 🟩 Adicionado

- Depois de criar uma fila, o painel agora abre a lista de filas na fila nova e diz o que aconteceu, sem prometer que a Twitch já aceitou a recompensa. Depois de excluir a sua última fila, ele abre Nova fila com o resultado.
- O resultado de excluir uma fila ou de cancelar a exclusão agora fica numa única área de mensagem no topo da página, e não some mais junto com o cartão da fila. Ele diz se a exclusão foi concluída, está pendente ou bloqueada (com um link para Operações), e o texto acompanha o tipo da fila: Pontos do Canal, local ou convertida. Cada motivo que a Twitch dá para não cancelar uma exclusão tem a sua própria mensagem.
- Operações agora mostra quando as tentativas automáticas terminaram, qual operação bloqueia a exclusão de qual fila, e o aviso de que a Twitch ainda lista um resgate depois de uma resolução manual.
- A criação de fila agora oferece uma prévia localizada e validada da mensagem de chamada no chat. Widgets OBS deixam claro qual fila e reward vinculada usam e indicam como criar uma fila quando não há opções. A edição de widgets e as operações da Twitch orientam melhor a recuperação quando uma atualização não pode ser confirmada.
- A página Next.js de comandos do chat agora permite ao streamer alterar a audiência mínima dos comandos configuráveis. Políticas novas ou sem override usam seguidores; políticas salvas explicitamente são preservadas, e comandos fixos de moderadores/streamer continuam somente leitura.
- Quando não é possível confirmar a exclusão de uma reward na Twitch, o streamer pode arquivar a fila local por um fluxo de confirmação separado; uma fila restaurada continua pausada até ser ativada pelo streamer.
- O comando de chat `ping` agora responde com a versão do produto (sem o commit) e a latência medida da API da Twitch, compartilhando uma única sonda com a verificação de saúde; quando a sonda falha, informa isso com um código seguro em vez de um número.

### 🟦 Alterado

- As janelas de excluir e de cancelar a exclusão têm título e botões próprios ("Voltar" e a ação) em vez de "Cancelar" e "Confirmar", e a janela de excluir agora diz que as entradas removidas não voltam, mesmo que você cancele a exclusão depois. "1 entradas" agora aparece corretamente como "1 entrada" nos três idiomas.
- O botão "Cancelar exclusão" só aparece quando o app confirma que a exclusão pode ser cancelada.
- Quando a Twitch não consegue confirmar uma devolução de pontos ou o atendimento de um resgate, o app agora confere de novo automaticamente até 6 vezes ao longo de cerca de duas horas, lendo a Twitch antes de qualquer mudança, e só então pede a sua revisão em Operações. "Reconciliar / tentar novamente" inicia um novo ciclo de 6 conferências e fica registrado com quem pediu.
- A página inicial agora é a Visão geral do painel Next. No primeiro acesso, sem conexão com a Twitch, ela mostra um cartão 'Conectar' em vez de abrir direto a Conexão.
- A inicialização de desenvolvimento agora verifica Node.js, dependências e Docker antes de provisionar o banco isolado; o usuário final continua pelo instalador da plataforma com imagem pré-compilada.
- Chamadas de fila agora tornam o viewer chamado a conta atual automaticamente. O OBS oferece uma única fonte de identidade do jogador, `Conta atual`; widgets antigos de atendimento continuam usando essa mesma fonte.
- Iniciar o atendimento de um viewer chamado agora solicita imediatamente o fulfillment do resgate de pontos na Twitch. O painel mantém o atendimento ativo e distingue estados pendentes, confirmados e conflitantes da recompensa do encerramento do serviço.
- Filas novas agora começam com uma mensagem de chamada localizada que inclui o comando de presença correto; ele acompanha o slug sugerido até o streamer editar a mensagem.
- Callbacks OAuth da Twitch agora retornam à página local estilizada de conexão, que mostra feedback localizado de sucesso ou falha sem expor detalhes do provider nem deixar o painel.
- A criação de fila preserva as configurações da recompensa ao alternar modos de entrada, acompanha o idioma selecionado para a mensagem de chamada padrão e mostra uma prévia de como ela aparecerá no chat. Modelos inválidos recebem orientações claras e localizadas antes do envio.
- Entradas diretas nas operações Twitch e nos widgets OBS agora aguardam a sessão local e o snapshot do painel antes de consultar dados protegidos. Filas novas começam com entrada manual local quando a Twitch está desconectada e oferecem um link direto para a configuração da conexão.
- A visão geral do Next.js agora mostra a saúde da API do bot e das dependências, a conta atual, a contagem exata de operações não resolvidas e a última conciliação desta execução da API; oferece atualização manual e automática enquanto a página está visível e preserva os últimos dados de saúde quando a atualização falha.
- A visão geral do Next.js diferencia a saúde dos serviços por cores: verde para funcional, amarelo para parcial/em andamento/desconhecido e vermelho para indisponível ou não configurado, com legenda localizada explícita. Em telas estreitas, a conciliação fica abaixo do título de saúde; a navegação móvel ganha uma barra roxa fina que indica rolagem horizontal.
- O painel local Next.js agora identifica o canal Twitch conectado e informa claramente quando o segredo do aplicativo ainda não foi salvo. A troca de idioma valida a resposta da API e reconcilia com o estado persistido após uma resposta incerta.

### 🟥 Removido

- O painel vanilla anterior e seus aliases `/overlay.html` foram removidos: o painel Next.js é o único painel.

### 🟪 Corrigido

- Cancelar a exclusão de uma fila de Pontos do Canal enquanto a Twitch está fora do ar por um instante não marca mais a exclusão como pendente de revisão: ela mantém o estado anterior e você pode tentar de novo.
- Excluir uma fila de Pontos do Canal não trava mais quando uma devolução de pontos precisa da sua revisão: a exclusão espera, retoma sozinha assim que a devolução é confirmada ou que você a resolve em Operações, e a recompensa só é excluída depois que a Twitch não mostra nenhum resgate em aberto. Se a conexão com a Twitch expirar durante uma exclusão, a exclusão retoma depois que você reconectar.
- As páginas dos widgets OBS são servidas pelo Next.js em produção e desenvolvimento; o overlay continua consultando dados atuais de conta e fila no bot.
- Links de widgets OBS agora abrem a página local do overlay durante o desenvolvimento.
- Falhas inesperadas nas ações de inclusão manual, atendimento, reenvio de aviso, chamada, reordenação, prioridade e limpeza de fila agora exibem uma referência diagnóstica segura. Se uma chamada puder ter sido aplicada sem uma resposta confiável, os dois controles de chamada ficam bloqueados até uma atualização bem-sucedida da fila; o alerta mantém a referência e oferece nova tentativa da atualização. Uma fila vazia confirmada mantém o resultado “ninguém aguardando”. Confirmações incertas de limpeza continuam exigindo atualização bem-sucedida antes de outra limpeza.
- Criação de fila, configurações e inclusão manual que a API já aceitou permanecem visíveis quando a atualização seguinte da lista falha; o painel oferece uma nova leitura sem repetir a mutação nem indicar rejeição indevida.
- O feedback de arquivamento/desarquivamento continua visível mesmo quando a fila sai da lista, e o reenvio diferencia um aviso já enfileirado sem afirmar que a mensagem foi entregue.

## v0.2.1-beta

### 🟪 Corrigido

- Corrigida a confirmação final de exclusão local da fila para exibir o nome da fila e o aviso completo, em vez do texto de indisponibilidade.

## v0.2.0-beta

### 🟩 Adicionado

- Streamers podem cancelar a exclusão pendente de uma fila vinculada a reward depois que o app verifica que a reward exata, gerenciada pela Twitch, ainda existe e está pausada. A fila e o histórico financeiro permanecem recuperáveis, e uma exclusão posterior retoma com segurança a mesma intenção.
- A página de operações agora distingue a sincronização com a Twitch da devolução de Pontos do Canal aos espectadores e da confirmação de resgates.

### 🟪 Corrigido

- A confirmação de exclusão local fica bloqueada enquanto o cancelamento estiver verificando a reward, preservando uma forma segura de retomar a operação.

## v0.1.2-beta

### 🟪 Corrigido

- Ao excluir uma fila vinculada a reward após concluir um atendimento, a conclusão pendente na Twitch agora é preservada e a exclusão da reward aguarda a confirmação.

## v0.1.1-beta

### 🟪 Corrigido

- Fontes de navegador do OBS mantêm a capacidade ativa do widget após recarregar, permitindo que o overlay de conta atual reconecte sem tela preta; a revogação continua desabilitando o widget.

## v0.1.0-beta

### 🟩 Adicionado

- Primeira build do stage beta para avaliação conduzida pelo proprietário do bot de filas Twitch e do painel do streamer.
- Inclui fluxos de filas manuais, recuperação segura de filas convertidas e os caminhos de instalação para Windows, macOS e Linux.

### 🟦 Alterado

- Todos os instaladores mostram a versão exata do produto derivada do commit; pulls negados no GHCR explicam que o pacote precisa ser público e preservam configurações/dados locais.
- Instalar/iniciar no Windows corrige uma tag Compose antiga após um pull bem-sucedido e inicia os serviços com a imagem exata da versão do instalador.
- A identidade runtime é materializada a partir do commit exato como `v0.1.0-HHHHHHH-beta`. As prereleases do GitHub só são publicadas quando o proprietário aciona manualmente o workflow de release.
- A operação das filas agora atualiza a conta atual e o overlay após chamadas individuais, salva corretamente permissões de comandos alteradas e permite que viewers chamados confirmem presença sem iniciar o atendimento.

### 🟥 Removido

- Removido Ocultar/Arquivar dos controles normais; filas antigas podem voltar a aparecer para viewers e continuam pausadas até serem ativadas separadamente.

### 🟪 Corrigido

- Quando a sincronização com a Twitch estiver incerta, o streamer pode excluir a fila deste painel após duas confirmações. Isso não exclui a reward na Twitch; a incerteza remota e o histórico financeiro são preservados. A reconciliação também recupera rewards removidas e resgates tardios sem tratar falhas de consulta como prova de exclusão.
