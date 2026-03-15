# Design do Aplicativo - Marcador de Dias Trabalhados

## Conceito Visual

Tema escuro (dark mode) como padrão, com fundo azul-escuro (#0F1117 / #1A1F2E), cards em azul-escuro mais claro (#1C2333), bolinhas coloridas no calendário e acentos em verde (#22C55E), azul (#4A9EF8) e amarelo (#F59E0B). Inspirado nas imagens de referência fornecidas pelo usuário.

---

## Paleta de Cores

| Token | Valor | Uso |
|-------|-------|-----|
| `background` | `#0F1117` | Fundo das telas |
| `surface` | `#1C2333` | Cards, calendário, modais |
| `foreground` | `#F0F2F5` | Textos principais |
| `muted` | `#8892A4` | Textos secundários |
| `border` | `#2D3748` | Bordas, separadores |
| `primary` | `#4A9EF8` | Bolinhas azuis (sem registro), botão calendário ativo |
| `success` | `#22C55E` | Bolinhas verdes (a receber/pendente), badge Pendente |
| `warning` | `#F59E0B` | Bolinhas amarelas (recebido), badge Recebido |
| `error` | `#EF4444` | Adiantamento (valor negativo) |
| `totalCard` | `#4A9EF8` | Card de Total Geral no Resumo |

---

## Lista de Telas

### 1. Tela de Login (`/login`)
- Fundo escuro com logo centralizado
- Título do app
- Botão "Entrar com sua conta"

### 2. Tela Calendário (`/(tabs)/index`)
- **Header**: Navegação de mês (< Março >) centralizado
- **Botões de ação**: "Marcar Recebido" (branco) | "+ Adiantamento" (laranja/vermelho)
- **Dias da semana**: Dom, Seg, Ter, Qua, Qui, Sex, Sáb
- **Grade de bolinhas**: 
  - Azul = sem registro
  - Verde = dia trabalhado (a receber/pendente) — mostra valor embaixo (R$100)
  - Amarelo = dia recebido
  - Borda amarela = hoje
- **Legenda**: 🔵 Sem registro  🟢 A receber  🟡 Recebido
- **Resumo do Mês** (card no fundo):
  - Dias pendentes | R$ a receber
  - Dias recebidos | R$ já recebido
  - Total de dias | Saldo a receber

### 3. Tela Resumo/Histórico (`/(tabs)/history`)
- **Header**: "Histórico" (texto grande, branco)
- **Card Total Geral** (azul): Total em R$, quantidade de dias trabalhados
- **4 Cards de métricas** (2x2):
  - A receber (verde)
  - Recebido (amarelo)
  - Adiantado (vermelho)
  - Média/dia (azul)
- **Lista por mês** (expansível):
  - Cabeçalho: "Março 2026" | R$550 | seta
  - Subtítulo: "5 dias | 5 pendentes | 0 recebidos"
  - Itens: bolinha verde com número do dia | R$valor | badge "Pendente"/"Recebido" | descrição
  - Rodapé: "Saldo a receber: R$550"

---

## Modal de Registro de Dia Trabalhado

Ao tocar em uma bolinha azul (sem registro):
1. **Modal bottom sheet** aparece
2. Título: "Dia X de [Mês]"
3. **Valores pré-definidos** (chips/botões): R$60 | R$100 | R$120 | R$150 | R$200
4. **Campo de valor personalizado**: input numérico
5. **Campo de descrição**: texto livre (ex: "Mato soja", "Levei a soja")
6. **Botão "Salvar"** (verde)
7. **Botão "Cancelar"**

Ao tocar em uma bolinha verde (a receber):
- Abre modal com dados preenchidos para editar ou excluir

---

## Fluxos Principais

### Marcar Dia Trabalhado
1. Usuário toca bolinha azul → Modal abre
2. Seleciona valor pré-definido OU digita valor personalizado
3. Opcionalmente adiciona descrição
4. Toca "Salvar" → Bolinha vira verde com valor embaixo
5. Resumo do mês atualiza automaticamente

### Marcar como Recebido
1. Usuário toca "Marcar Recebido"
2. Seleciona os dias pendentes que foram pagos
3. Confirma → Bolinhas viram amarelas
4. Valores movem de "A receber" para "Recebido"

### Adiantamento
1. Usuário toca "+ Adiantamento"
2. Digita valor adiantado
3. Confirma → Aparece como valor negativo em "Adiantado"

---

## Navegação

- **Tab Bar** com 2 abas: Calendário (ícone calendário) | Resumo (ícone lista)
- Orientação: somente retrato (portrait)
