# TODO - Marcador de Dias Trabalhados

## Setup e Configuração
- [x] Gerar logo do aplicativo
- [x] Configurar branding (nome, cores, ícone)
- [x] Configurar tema escuro como padrão
- [x] Configurar banco de dados (schema de dias trabalhados)
- [x] Configurar rotas tRPC (CRUD de dias trabalhados)

## Autenticação
- [x] Tela de login com Manus OAuth
- [x] Proteção de rotas (redirecionar para login se não autenticado)
- [x] Logout

## Tela Calendário
- [x] Grade de calendário com bolinhas circulares
- [x] Navegação entre meses (< >)
- [x] Bolinhas azuis (sem registro)
- [x] Bolinhas verdes com valor embaixo (a receber/pendente)
- [x] Bolinhas amarelas (recebido)
- [x] Destaque do dia atual (borda amarela)
- [x] Legenda de cores
- [x] Card "Resumo do Mês" na parte inferior
- [x] Botão "Marcar Recebido" (entra em modo seleção, fica laranja "Selecionando...")
- [x] Modo de seleção múltipla: tocar em dias verdes para selecionar
- [x] Botão "Marcar como Recebido" (laranja) no modo seleção
- [x] Botão "Desmarcar como Pendente" (verde) no modo seleção
- [x] Botão "Cancelar" no modo seleção
- [x] Ao confirmar recebimento: dias ficam amarelos e cálculo atualiza
- [x] Botão "+ Adiantamento"

## Modal de Registro
- [x] Modal bottom sheet ao tocar em bolinh- [x] Valores pré-definidos: R\$60, R\$100, R\$120, R\$150, R\$20- [x] Campo de valor personalizado- [x] Campo de descrição/observação
- [x] Botão Salvar (verde)
- [x] Botão Cancelar
- [x] Editar registro existente
- [x] Excluir registro

## Tela Resumo/Histórico- [x] Card Total Geral (azul) com total em R\$ e dias trabalhados
- [x] 4 cards de métricas: A receber, Recebido, Adiantado, Média/dia
- [x] Lista de meses expansível
- [x] Cabeçalho do mês com total
- [x] Lista de dias com bolinha, valor, badge status e descrição
- [x] Rodapé "Saldo a receber"

## Funcionalidades Extras
- [ ] Exportar relatório do mês em PDF
- [x] Notificação diária configurável (lembrete de registro)
- [ ] Modo offline com sincronização posterior
- [ ] Resumo semanal no calendário
- [x] Histórico de adiantamentos separado
- [ ] Tema claro/escuro (dark mode padrão)
- [x] Tela de Perfil com configurações

## Sincronização em Nuvem
- [x] Salvar dias trabalhados no banco de dados
- [x] Carregar dados do servidor ao abrir o app
- [x] Sincronização em tempo real entre dispositivos do mesmo login

## Atualização de Autenticação (v2)
- [x] Remover login Manus OAuth completamente
- [x] Criar tabela de usuários própria no banco (email, senha hash)
- [x] Rota backend: cadastro direto com email + senha (sem verificação)
- [x] Rota backend: login com email + senha
- [x] Rota backend: recuperar senha (código exibido na tela)
- [x] Tela de Cadastro (email + senha + confirmar senha)
- [x] Tela de Login (email + senha)
- [x] Tela de Esqueci minha senha (código exibido na tela)
- [x] Tela de Redefinir senha
- [x] Atualizar proteção de rotas para usar JWT próprio

## Correções de Bug (v3)
- [x] Após cadastro, redirecionar corretamente para tela de verificação de código
- [x] Na tela de login, mostrar botão "Verificar email" quando conta não verificada
- [x] Tela de verificação deve funcionar corretamente com o código recebido por email

## Correções de Bug (v4)
- [ ] Bug: dias de outros meses (que aparecem na grade do calendário) sendo contados no resumo do mês atual

## Correções de Bug (v5)
- [ ] Bug visual: bolinhas do calendário virando quadrado quando têm valor (R$100, R$150)
- [ ] Bug de contagem: resumo do mês mostrando dias a mais (ex: fevereiro mostra 11 em vez de 9)

## Backup / Checkpoint
- [x] Checkpoint completo salvo com todo o progresso atual (backup v5)
