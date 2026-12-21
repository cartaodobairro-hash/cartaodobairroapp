# Roadmap

- [x] Corrigir leitura de JPG e PNG no envio de imagens: alternativa ao createImageBitmap compartilhada por logos, benefícios, banners e stories. Sete testes unitários e seis envios simulados na tela de perfil passaram; arquivo inválido continua bloqueado. Nenhum registro real foi alterado.

- [x] Conferir acesso de Breno à lista, dados cadastrais e contatos dos clientes; cadastro, conversa e cobrança validados em 1280 e 411 px na conta administrativa. Botões próximos ao nome; falha simulada mostra aviso e nova tentativa.
- [ ] Confirmar o desaparecimento relatado no aparelho de Breno após publicar os ajustes — não reproduzido na sessão de teste; aguarda teste no aparelho.

- [x] Separar Stories da página principal em área própria no ADM, restaurar Banners e preservar o carrossel dos associados; manter stories verticais passando antes do login/cadastro. Menu, formulário e tela móvel conferidos; não foi publicado anúncio real.

- [x] Criar carrossel público de empresas e descontos com fotos ou vídeos de até 10 segundos, gerenciado em Banners no ADM; limites testados, formulário e página sem login conferidos; publicação de anúncio real não testada porque a conta temporária não foi autorizada.

- [x] Usar link de nova aba e permitir copiar a mensagem de cobrança; cinco testes, compilação automática e cópia real na lista/ficha administrativa validados

- [x] Adicionar cobrança por WhatsApp na lista e ficha dos clientes; mensagem e link verificados com acesso administrativo e no celular, sem envio de mensagens

- [x] Destacar o aceite dos termos junto ao botão de cada plano em /app/planos; aceite e visual conferidos no celular e computador, sem iniciar cobranças

- [x] Otimizar uploads de imagens, carregamento sob demanda e cache de mídia; compressão medida no navegador e imagem pública real validada

- [x] Configurar infraestrutura e modelos de e-mail para cartaodobairro.online; seis modelos renderizados e rotas verificadas, envio aguarda verificação de DNS

- [x] Avisar cliente e administradores após uso do cartão; criação dos dois avisos validada, painel administrativo e leitura conferidos em computador/celular; tela do cliente preservada, sem novo teste autenticado

- [x] Cancelar a troca solicitada dos links de pagamento; links existentes e liberação automática preservados, sem alterações no pagamento

- [x] Ativar notificações de atendimento e avaliação do parceiro pelo cliente, com nota atualizada; teste autenticado concluído

- [x] Revisar páginas públicas e painéis administrativo e parceiro, corrigir consulta de cartão e relatórios, executar testes de regressão
- [ ] Validar operações como cliente, vendedor e colaborador — aguarda sessões dessas contas; telas administrativas e do parceiro verificadas
- [ ] Verificar pagamento real e leitura pela câmera do celular — aguarda transação de teste e aparelho físico

- [x] Corrigir vendedores e contas administrativas criados indevidamente como clientes, preservando seus perfis
- [x] Impedir e-mails repetidos em todos os cadastros e mostrar aviso claro

- [x] Usar a arte completa enviada, sem isolar o símbolo da família, na logo e nos ícones da tela inicial do celular

- [x] Permitir baixa manual de comissão do vendedor em Contas a pagar no Fluxo de Caixa, com data de pagamento e atualização nos painéis

- [x] Permitir entrada imediata do cliente após cadastro por e-mail e senha, sem confirmação de e-mail

- [x] Mostrar a logo cadastrada antes do nome do parceiro nas listas de empresas, destaques e favoritos

- [x] Permitir foto JPG/PNG de produto nos benefícios do parceiro e exibi-la para clientes

- [x] Mostrar imediatamente cada cadastro de cliente no painel administrativo e, quando indicado, no painel do vendedor, sem exigir pagamento
- [x] Manter pagamento InfinitePay acessível a novos cadastros e clientes existentes, inclusive renovação de assinatura ativa
- [ ] Confirmar liberação/renovação automática com uma transação real — aguarda pagamento de teste de um cliente; a conta disponível para validação não possui assinatura

- [x] Registrar imediatamente clientes indicados pelo link ou QR Code para acompanhamento administrativo antes do pagamento
- [x] Vincular proposta ao cadastro pelo e-mail e CPF e mostrar vendedor na lista administrativa
- [ ] Enviar aviso adicional de cadastro por e-mail — domínio em verificação de DNS; acionamento desse aviso ainda não configurado

- [x] Integrar retorno e confirmação automática do pagamento InfinitePay
- [x] Dar baixa na mensalidade e ativar cliente, assinatura e cartão automaticamente

- [x] Adicionar criação de login e senha ao cadastro de parceiros

- [x] Criar estrutura segura para lançamentos manuais, categorias, recorrências e saldos iniciais
- [x] Integrar assinaturas, pagamentos e comissões existentes sem duplicar dados
- [x] Criar dashboard Fluxo de Caixa com filtros, resumo, análise executiva e indicadores
- [x] Criar evolução mensal, comparação, projeção de 12 meses e detalhamento diário
- [x] Criar gestão de contas a receber e a pagar com edição de status
- [x] Criar alertas financeiros automáticos
- [x] Adicionar exportação para Excel, PDF e impressão
- [x] Adicionar Fluxo de Caixa ao menu administrativo
- [x] Validar acesso administrativo, cálculos e visual em computador e celular
- [x] Concluir e validar as janelas pendentes de edição/comprovante na ficha do cliente
- [x] Criar dashboard analítico por parceiro sem impacto no Fluxo de Caixa
- [x] Registrar valor de compra e desconto separadamente nos atendimentos
- [x] Adicionar exclusão administrativa de assinatura com todas as mensalidades vinculadas
- [x] Concluir painel completo do vendedor e fluxo de propostas por WhatsApp
- [x] Adicionar exclusão definitiva de cliente com acesso exclusivo da administração
- [x] Adicionar edição completa de vendedor com acesso exclusivo da administração
- [x] Adicionar exclusão definitiva de parceiro com acesso exclusivo da administração
- [x] Adicionar equipe de colaboradores com permissões por tela (ver/editar) no painel administrativo

- [ ] Concluir Google Search Console: identificação e sitemap publicados e conferidos; verificação Google não autorizada, envio aguarda essa aprovação

- [x] Adicionar botão "Conversar no WhatsApp" na ficha e na lista administrativa de clientes
- [x] Configurar WhatsApp oficial de suporte 5591980609281 no suporte do app, tela de acesso suspenso e Conta
- [x] Comunicados no app (sem push externo): admin envia para clientes/parceiros; parceiros têm aba Avisos
