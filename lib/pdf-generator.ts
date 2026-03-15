import { WorkDay, Advance } from "@/shared/types";
import { MONTH_NAMES } from "@/shared/types";
import { parseDateParts, formatCurrency } from "./store";

export interface PDFGeneratorOptions {
  title?: string;
  includeAdvances?: boolean;
}

/**
 * Gera um documento HTML para PDF dos dias trabalhados
 */
export function generatePDFHTML(
  allDays: WorkDay[],
  allAdvances: Advance[],
  options: PDFGeneratorOptions = {}
): string {
  const { title = "Relatório de Dias Trabalhados", includeAdvances = true } = options;

  // Agrupar por mês
  const monthGroups = new Map<string, {
    year: number;
    month: number;
    label: string;
    days: Array<{ day: number; value: string; status: string; description: string | null }>;
    advances: Array<{ value: string; description: string | null }>;
    totalValue: number;
    pendingValue: number;
    receivedValue: number;
    advanceValue: number;
  }>();

  for (const d of allDays) {
    const { year, month, day } = parseDateParts(d.workDate);
    const key = `${year}-${month}`;
    if (!monthGroups.has(key)) {
      monthGroups.set(key, {
        year,
        month,
        label: `${MONTH_NAMES[month - 1]} ${year}`,
        days: [],
        advances: [],
        totalValue: 0,
        pendingValue: 0,
        receivedValue: 0,
        advanceValue: 0,
      });
    }
    const group = monthGroups.get(key)!;
    const rawVal = (d.value as any)?.toString ? (d.value as any).toString() : String(d.value ?? 0);
    const val = parseFloat(rawVal) || 0;
    group.days.push({
      day,
      value: rawVal,
      status: d.status,
      description: d.description,
    });
    group.totalValue += val;
    if (d.status === "pending") {
      group.pendingValue += val;
    } else {
      group.receivedValue += val;
    }
  }

  if (includeAdvances) {
    for (const a of allAdvances) {
      const key = `${a.year}-${a.month}`;
      if (!monthGroups.has(key)) {
        monthGroups.set(key, {
          year: a.year,
          month: a.month,
          label: `${MONTH_NAMES[a.month - 1]} ${a.year}`,
          days: [],
          advances: [],
          totalValue: 0,
          pendingValue: 0,
          receivedValue: 0,
          advanceValue: 0,
        });
      }
      const group = monthGroups.get(key)!;
      const rawAdvVal = (a.value as any)?.toString ? (a.value as any).toString() : String(a.value ?? 0);
      const val = parseFloat(rawAdvVal) || 0;
      group.advances.push({
        value: rawAdvVal,
        description: a.description,
      });
      group.advanceValue += val;
    }
  }

  // Ordenar meses
  const sortedGroups = Array.from(monthGroups.values()).sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    return b.month - a.month;
  });

  // Calcular totais gerais
  let totalDays = 0;
  let totalValue = 0;
  let totalPending = 0;
  let totalReceived = 0;
  let totalAdvances = 0;

  for (const group of sortedGroups) {
    totalDays += group.days.length;
    totalValue += group.totalValue;
    totalPending += group.pendingValue;
    totalReceived += group.receivedValue;
    totalAdvances += group.advanceValue;
  }

  // Gerar HTML
  const html = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      color: #333;
      line-height: 1.6;
      background: #f5f5f5;
    }
    .container {
      max-width: 900px;
      margin: 0 auto;
      background: white;
      padding: 40px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    }
    .header {
      text-align: center;
      margin-bottom: 40px;
      border-bottom: 3px solid #2563eb;
      padding-bottom: 20px;
    }
    .header h1 {
      font-size: 28px;
      color: #1e40af;
      margin-bottom: 10px;
    }
    .header p {
      color: #666;
      font-size: 14px;
    }
    .summary-box {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 20px;
      margin-bottom: 40px;
      padding: 20px;
      background: #f0f9ff;
      border-radius: 8px;
    }
    .summary-item {
      text-align: center;
      padding: 15px;
      background: white;
      border-radius: 6px;
      border-left: 4px solid #2563eb;
    }
    .summary-item .value {
      font-size: 24px;
      font-weight: bold;
      color: #1e40af;
      margin: 10px 0;
    }
    .summary-item .label {
      font-size: 12px;
      color: #666;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .month-section {
      margin-bottom: 30px;
      page-break-inside: avoid;
    }
    .month-header {
      background: #1e40af;
      color: white;
      padding: 15px 20px;
      border-radius: 6px;
      margin-bottom: 15px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .month-header h2 {
      font-size: 18px;
      font-weight: 600;
    }
    .month-total {
      font-size: 18px;
      font-weight: bold;
    }
    .days-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 15px;
    }
    .days-table thead {
      background: #e0e7ff;
    }
    .days-table th {
      padding: 12px;
      text-align: left;
      font-weight: 600;
      color: #1e40af;
      border-bottom: 2px solid #2563eb;
    }
    .days-table td {
      padding: 12px;
      border-bottom: 1px solid #e5e7eb;
    }
    .days-table tr:hover {
      background: #f9fafb;
    }
    .status-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 600;
    }
    .status-pending {
      background: #dcfce7;
      color: #166534;
    }
    .status-received {
      background: #fef3c7;
      color: #92400e;
    }
    .amount {
      font-weight: 600;
      color: #1e40af;
      text-align: right;
    }
    .advances-section {
      background: #fef2f2;
      padding: 15px;
      border-radius: 6px;
      margin-top: 15px;
    }
    .advances-section h3 {
      color: #991b1b;
      font-size: 14px;
      margin-bottom: 10px;
    }
    .advance-item {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
      border-bottom: 1px solid #fee2e2;
    }
    .advance-item:last-child {
      border-bottom: none;
    }
    .advance-amount {
      color: #991b1b;
      font-weight: 600;
    }
    .month-footer {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 15px;
      padding: 15px;
      background: #f3f4f6;
      border-radius: 6px;
    }
    .footer-item {
      text-align: center;
    }
    .footer-label {
      font-size: 12px;
      color: #666;
      margin-bottom: 5px;
    }
    .footer-value {
      font-size: 16px;
      font-weight: bold;
      color: #1e40af;
    }
    .footer {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 2px solid #e5e7eb;
      text-align: center;
      color: #999;
      font-size: 12px;
    }
    @media print {
      body {
        background: white;
      }
      .container {
        box-shadow: none;
        padding: 20px;
      }
      .summary-box {
        grid-template-columns: repeat(2, 1fr);
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${title}</h1>
      <p>Gerado em ${new Date().toLocaleDateString("pt-BR", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      })}</p>
    </div>

    <div class="summary-box">
      <div class="summary-item">
        <div class="label">Total de Dias</div>
        <div class="value">${totalDays}</div>
      </div>
      <div class="summary-item">
        <div class="label">Total Geral</div>
        <div class="value">${formatCurrency(totalValue)}</div>
      </div>
      <div class="summary-item">
        <div class="label">A Receber (bruto)</div>
        <div class="value" style="color: #16a34a;">${formatCurrency(totalPending)}</div>
      </div>
      <div class="summary-item">
        <div class="label">Recebido</div>
        <div class="value" style="color: #ea580c;">${formatCurrency(totalReceived)}</div>
      </div>
      <div class="summary-item">
        <div class="label">Adiantamentos</div>
        <div class="value" style="color: #dc2626;">-${formatCurrency(totalAdvances)}</div>
      </div>
      <div class="summary-item" style="border-left-color: #0ea5e9;">
        <div class="label">Saldo Líquido</div>
        <div class="value" style="color: #0369a1;">${formatCurrency(totalPending - totalAdvances)}</div>
      </div>
    </div>

    ${sortedGroups
      .map(
        (group) => `
    <div class="month-section">
      <div class="month-header">
        <h2>${group.label}</h2>
        <div class="month-total">${formatCurrency(group.totalValue)}</div>
      </div>

      <table class="days-table">
        <thead>
          <tr>
            <th>Dia</th>
            <th>Valor</th>
            <th>Status</th>
            <th>Descrição</th>
          </tr>
        </thead>
        <tbody>
          ${group.days
            .map(
              (day) => `
          <tr>
            <td>${day.day}</td>
            <td class="amount">${formatCurrency(day.value)}</td>
            <td>
              <span class="status-badge ${day.status === "pending" ? "status-pending" : "status-received"}">
                ${day.status === "pending" ? "Pendente" : "Recebido"}
              </span>
            </td>
            <td>${day.description || "-"}</td>
          </tr>
          `
            )
            .join("")}
        </tbody>
      </table>

      ${
        group.advances.length > 0
          ? `
      <div class="advances-section">
        <h3>Adiantamentos</h3>
        ${group.advances
          .map(
            (adv) => `
        <div class="advance-item">
          <span>${adv.description || "Adiantamento"}</span>
          <span class="advance-amount">-${formatCurrency(adv.value)}</span>
        </div>
        `
          )
          .join("")}
      </div>
      `
          : ""
      }

      <div class="month-footer">
        <div class="footer-item">
          <div class="footer-label">Pendentes</div>
          <div class="footer-value" style="color: #16a34a;">${formatCurrency(group.pendingValue)}</div>
        </div>
        <div class="footer-item">
          <div class="footer-label">Recebidos</div>
          <div class="footer-value" style="color: #ea580c;">${formatCurrency(group.receivedValue)}</div>
        </div>
        <div class="footer-item">
          <div class="footer-label">Saldo</div>
          <div class="footer-value">${formatCurrency(group.pendingValue - group.advanceValue)}</div>
        </div>
      </div>
    </div>
    `
      )
      .join("")}

    <div class="footer">
      <p>Este relatório foi gerado automaticamente pelo aplicativo de rastreamento de dias trabalhados.</p>
    </div>
  </div>
</body>
</html>
  `;

  return html;
}

/**
 * Compartilha o relatório HTML (funciona em web e mobile)
 */
export async function downloadPDFFromHTML(html: string, filename: string = "relatorio.html") {
  try {
    // Web: criar blob e fazer download
    if (typeof document !== "undefined") {
      const blob = new Blob([html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return true;
    }

    // Mobile: usar Share API do React Native
    const { Share, Platform } = await import("react-native");
    const FileSystem = await import("expo-file-system").catch(() => null);

    if (FileSystem && FileSystem.default) {
      const docDir = (FileSystem.default as any).documentDirectory || (FileSystem as any).documentDirectory;
      const fileUri = `${docDir}${filename}`;
      const encoding = (FileSystem.default as any).EncodingType?.UTF8 || (FileSystem as any).EncodingType?.UTF8 || 'utf8';
      const writeAsync = FileSystem.default?.writeAsStringAsync || (FileSystem as any).writeAsStringAsync;
      await writeAsync(fileUri, html, { encoding });
      await Share.share({
        url: fileUri,
        title: "Relatório de Dias Trabalhados",
        message: "Relatório de dias trabalhados gerado pelo app Dias Trabalhados",
      });
    } else {
      // Fallback: compartilhar como texto
      await Share.share({
        message: `Relatório de Dias Trabalhados\n\nAcesse o app para ver o relatório completo.`,
        title: "Relatório de Dias Trabalhados",
      });
    }
    return true;
  } catch (error) {
    console.error("Erro ao gerar relatório:", error);
    return false;
  }
}
