import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator, Alert } from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useColors } from "@/hooks/use-colors";
import { trpc } from "@/lib/trpc";
import { MONTH_NAMES } from "@/shared/types";
import { formatCurrency, parseDateParts, computeOverallSummary } from "@/lib/store";
import { generatePDFHTML, downloadPDFFromHTML } from "@/lib/pdf-generator";
import { generatePremiumPDFHTML } from "@/lib/pdf-generator-premium";
import { blockchainService } from "@/lib/blockchain-service";
import { sendReportEmail } from "@/server/email-service";
import * as Haptics from "expo-haptics";

type MonthGroup = {
  year: number;
  month: number;
  label: string;
  days: Array<{ id: number; day: number; value: string; status: string; description: string | null }>;
  advances: Array<{ id: number; value: string; description: string | null }>;
  totalValue: number;
  pendingValue: number;
  receivedValue: number;
  advanceValue: number;
  pendingDays: number;
  receivedDays: number;
};

export default function HistoryScreen() {
  const colors = useColors();
  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(new Set());

  const { data: allDays = [], isLoading: loadingDays } = trpc.workDays.all.useQuery();
  const { data: allAdvances = [], isLoading: loadingAdvances } = trpc.advances.all.useQuery();
  const deleteAdvance = trpc.advances.delete.useMutation({ onSuccess: () => {} });

  const overall = useMemo(() => computeOverallSummary(allDays, allAdvances), [allDays, allAdvances]);

  const handleExportPDF = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const html = generatePDFHTML(allDays, allAdvances);
      const filename = `relatorio-dias-trabalhados-${new Date().getTime()}.html`;
      await downloadPDFFromHTML(html, filename);
      Alert.alert("Sucesso", "Relatório exportado com sucesso!");
    } catch (error) {
      Alert.alert("Erro", "Não foi possível gerar o PDF. Tente novamente.");
      console.error(error);
    }
  };

  const monthGroups = useMemo((): MonthGroup[] => {
    const map = new Map<string, MonthGroup>();

    for (const d of allDays) {
      const { year, month, day } = parseDateParts(d.workDate);
      const key = `${year}-${month}`;
      if (!map.has(key)) {
        map.set(key, {
          year, month,
          label: `${MONTH_NAMES[month - 1]} ${year}`,
          days: [], advances: [],
          totalValue: 0, pendingValue: 0, receivedValue: 0, advanceValue: 0,
          pendingDays: 0, receivedDays: 0,
        });
      }
      const g = map.get(key)!;
      const rawVal = (d.value as any)?.toString ? (d.value as any).toString() : String(d.value ?? 0);
      const val = parseFloat(rawVal) || 0;
      g.days.push({ id: d.id, day, value: rawVal, status: d.status, description: d.description });
      g.totalValue += val;
      if (d.status === "pending") { g.pendingValue += val; g.pendingDays++; }
      else { g.receivedValue += val; g.receivedDays++; }
    }

    for (const a of allAdvances) {
      const key = `${a.year}-${a.month}`;
      if (!map.has(key)) {
        map.set(key, {
          year: a.year, month: a.month,
          label: `${MONTH_NAMES[a.month - 1]} ${a.year}`,
          days: [], advances: [],
          totalValue: 0, pendingValue: 0, receivedValue: 0, advanceValue: 0,
          pendingDays: 0, receivedDays: 0,
        });
      }
      const g = map.get(key)!;
      const rawAdvVal = (a.value as any)?.toString ? (a.value as any).toString() : String(a.value ?? 0);
      g.advances.push({ id: a.id, value: rawAdvVal, description: a.description });
      g.advanceValue += parseFloat(rawAdvVal) || 0;
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      return b.month - a.month;
    });
  }, [allDays, allAdvances]);

  const toggleMonth = (key: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setExpandedMonths((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  if (loadingDays || loadingAdvances) {
    return (
      <ScreenContainer containerClassName="bg-background">
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer containerClassName="bg-background">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={[styles.headerTitle, { color: colors.foreground }]}>Histórico</Text>
            <Pressable
              onPress={handleExportPDF}
              style={({ pressed }) => [{
                paddingHorizontal: 12,
                paddingVertical: 8,
                backgroundColor: colors.primary,
                borderRadius: 8,
                opacity: pressed ? 0.7 : 1,
              }]}
            >
              <Text style={{ color: "#fff", fontSize: 12, fontWeight: "600" }}>📄 PDF</Text>
            </Pressable>
          </View>
        </View>

        {/* Total Geral Card */}
        <View style={[styles.totalCard, { backgroundColor: colors.primary }]}>
          <Text style={styles.totalCardLabel}>Total Geral</Text>
          <Text style={styles.totalCardValue}>{formatCurrency(overall.totalValue)}</Text>
          <Text style={styles.totalCardSub}>{overall.totalDays} dias trabalhados</Text>
        </View>

        {/* 4 Metric Cards */}
        <View style={styles.metricsGrid}>
          <View style={[styles.metricCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.metricValue, { color: colors.success }]}>{formatCurrency(overall.pendingValue)}</Text>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>A receber</Text>
          </View>
          <View style={[styles.metricCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.metricValue, { color: colors.warning }]}>{formatCurrency(overall.receivedValue)}</Text>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>Recebido</Text>
          </View>
          <View style={[styles.metricCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.metricValue, { color: colors.error }]}>-{formatCurrency(overall.advanceValue)}</Text>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>Adiantado</Text>
          </View>
          <View style={[styles.metricCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.metricValue, { color: colors.primary }]}>{formatCurrency(overall.avgPerDay)}</Text>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>Média/dia</Text>
          </View>
        </View>

        {/* Month Groups */}
        {monthGroups.map((group) => {
          const key = `${group.year}-${group.month}`;
          const expanded = expandedMonths.has(key);
          const balance = group.pendingValue - group.advanceValue;

          return (
            <View key={key} style={[styles.monthCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {/* Month Header */}
              <Pressable onPress={() => toggleMonth(key)} style={styles.monthHeader}>
                <View style={{ flex: 1 }}>
                  <View style={styles.monthHeaderRow}>
                    <Text style={[styles.monthLabel, { color: colors.foreground }]}>{group.label}</Text>
                    <Text style={[styles.monthTotal, { color: colors.primary }]}>{formatCurrency(group.totalValue)}</Text>
                  </View>
                  <Text style={[styles.monthMeta, { color: colors.muted }]}>
                    {group.days.length} dias | {group.pendingDays} pendentes | {group.receivedDays} recebidos
                  </Text>
                </View>
                <Text style={[styles.expandArrow, { color: colors.muted }]}>{expanded ? "▲" : "▼"}</Text>
              </Pressable>

              {/* Day Items */}
              {expanded && (
                <>
                  {group.days.map((d) => (
                    <View key={d.id} style={[styles.dayItem, { borderTopColor: colors.border }]}>
                      <View style={[styles.dayBadge, { backgroundColor: d.status === "received" ? colors.warning : colors.success }]}>
                        <Text style={styles.dayBadgeText}>{d.day}</Text>
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <View style={styles.dayItemRow}>
                          <Text style={[styles.dayItemValue, { color: colors.foreground }]}>{formatCurrency(d.value)}</Text>
                          <View style={[styles.statusBadge, { backgroundColor: d.status === "received" ? colors.warning + "33" : colors.success + "33" }]}>
                            <Text style={[styles.statusBadgeText, { color: d.status === "received" ? colors.warning : colors.success }]}>
                              {d.status === "received" ? "Recebido" : "Pendente"}
                            </Text>
                          </View>
                        </View>
                        {d.description ? (
                          <Text style={[styles.dayItemDesc, { color: colors.muted }]}>{d.description}</Text>
                        ) : null}
                      </View>
                    </View>
                  ))}

                  {/* Advances */}
                  {group.advances.map((a) => (
                    <View key={`adv-${a.id}`} style={[styles.dayItem, { borderTopColor: colors.border }]}>
                      <View style={[styles.dayBadge, { backgroundColor: colors.error }]}>
                        <Text style={styles.dayBadgeText}>AD</Text>
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <View style={styles.dayItemRow}>
                          <Text style={[styles.dayItemValue, { color: colors.error }]}>-{formatCurrency(a.value)}</Text>
                          <View style={[styles.statusBadge, { backgroundColor: colors.error + "33" }]}>
                            <Text style={[styles.statusBadgeText, { color: colors.error }]}>Adiantamento</Text>
                          </View>
                          <Pressable
                            onPress={() => Alert.alert("Excluir", "Remover este adiantamento?", [
                              { text: "Cancelar", style: "cancel" },
                              { text: "Excluir", style: "destructive", onPress: () => deleteAdvance.mutate({ id: a.id }) },
                            ])}
                            style={{ padding: 4 }}
                          >
                            <Text style={{ color: colors.error, fontSize: 12 }}>✕</Text>
                          </Pressable>
                        </View>
                        {a.description ? (
                          <Text style={[styles.dayItemDesc, { color: colors.muted }]}>{a.description}</Text>
                        ) : null}
                      </View>
                    </View>
                  ))}

                  {/* Month Footer */}
                  <View style={[styles.monthFooter, { borderTopColor: colors.border }]}>
                    <Text style={[styles.monthFooterLabel, { color: colors.muted }]}>Saldo a receber:</Text>
                    <Text style={[styles.monthFooterValue, { color: colors.primary }]}>{formatCurrency(balance)}</Text>
                  </View>
                </>
              )}
            </View>
          );
        })}

        {monthGroups.length === 0 && (
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 40 }}>📅</Text>
            <Text style={[styles.emptyText, { color: colors.muted }]}>Nenhum registro ainda</Text>
            <Text style={[styles.emptySubText, { color: colors.muted }]}>Vá para o Calendário e marque seus dias trabalhados</Text>
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  headerTitle: { fontSize: 32, fontWeight: "800" },
  totalCard: { marginHorizontal: 16, borderRadius: 16, padding: 20, alignItems: "center", marginBottom: 12 },
  totalCardLabel: { color: "rgba(255,255,255,0.85)", fontSize: 14, fontWeight: "500" },
  totalCardValue: { color: "#fff", fontSize: 36, fontWeight: "800", marginVertical: 4 },
  totalCardSub: { color: "rgba(255,255,255,0.75)", fontSize: 14 },
  metricsGrid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 16, gap: 8, marginBottom: 12 },
  metricCard: { width: "47.5%", borderRadius: 14, padding: 14, borderWidth: 0.5 },
  metricValue: { fontSize: 20, fontWeight: "700" },
  metricLabel: { fontSize: 12, marginTop: 2 },
  monthCard: { marginHorizontal: 16, marginBottom: 10, borderRadius: 16, borderWidth: 0.5, overflow: "hidden" },
  monthHeader: { flexDirection: "row", alignItems: "center", padding: 16, gap: 8 },
  monthHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  monthLabel: { fontSize: 17, fontWeight: "700" },
  monthTotal: { fontSize: 17, fontWeight: "700" },
  monthMeta: { fontSize: 12, marginTop: 2 },
  expandArrow: { fontSize: 12, paddingLeft: 8 },
  dayItem: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 0.5 },
  dayBadge: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  dayBadgeText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  dayItemRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  dayItemValue: { fontSize: 16, fontWeight: "700" },
  dayItemDesc: { fontSize: 13, lineHeight: 18 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusBadgeText: { fontSize: 11, fontWeight: "700" },
  monthFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 0.5 },
  monthFooterLabel: { fontSize: 14 },
  monthFooterValue: { fontSize: 16, fontWeight: "700" },
  emptyState: { alignItems: "center", paddingVertical: 60, gap: 12 },
  emptyText: { fontSize: 18, fontWeight: "600" },
  emptySubText: { fontSize: 14, textAlign: "center", paddingHorizontal: 40 },
});
