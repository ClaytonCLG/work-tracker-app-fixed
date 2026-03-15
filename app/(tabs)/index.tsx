import React, { useState, useCallback, useMemo } from "react";
import {
  View, Text, ScrollView, Pressable, Modal, TextInput,
  StyleSheet, ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useColors } from "@/hooks/use-colors";
import { trpc } from "@/lib/trpc";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { MONTH_NAMES, WEEKDAY_NAMES } from "@/shared/types";
import { formatCurrency, toDateString, parseDateParts, computeMonthSummary } from "@/lib/store";
import * as Haptics from "expo-haptics";

type DayStatus = "none" | "pending" | "received";
type SelectionMode = "idle" | "selecting";

export default function CalendarScreen() {
  const colors = useColors();
  const today = new Date();
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth() + 1);
  const [selectionMode, setSelectionMode] = useState<SelectionMode>("idle");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Modal states
  const [dayModal, setDayModal] = useState<{ visible: boolean; date: string; existingId?: number; existingValue?: string; existingDesc?: string; existingStatus?: DayStatus }>({
    visible: false, date: "",
  });
  const [advanceModal, setAdvanceModal] = useState(false);
  const [modalValue, setModalValue] = useState("");
  const [modalDesc, setModalDesc] = useState("");
  const [advanceValue, setAdvanceValue] = useState("");
  const [advanceDesc, setAdvanceDesc] = useState("");

  // Data fetching
  const { data: workDays = [], refetch: refetchDays, isLoading } = trpc.workDays.byMonth.useQuery({ year: currentYear, month: currentMonth });
  const { data: advances = [], refetch: refetchAdvances } = trpc.advances.byMonth.useQuery({ year: currentYear, month: currentMonth });
  const { data: settings } = trpc.settings.get.useQuery();

  // Preset values dinâmicos das configurações do usuário
  const dynamicPresets: number[] = (() => {
    try { return JSON.parse(settings?.presetValues ?? "[60,100,120,150,200]"); } catch { return [60, 100, 120, 150, 200]; }
  })();
  const defaultDayValue = settings?.defaultDayValue?.toString() ?? "";

  const createDay = trpc.workDays.create.useMutation({ onSuccess: () => refetchDays() });
  const updateDay = trpc.workDays.update.useMutation({ onSuccess: () => refetchDays() });
  const deleteDay = trpc.workDays.delete.useMutation({ onSuccess: () => refetchDays() });
  const markReceived = trpc.workDays.markReceived.useMutation({ onSuccess: () => { refetchDays(); setSelectionMode("idle"); setSelectedIds([]); } });
  const markPending = trpc.workDays.markPending.useMutation({ onSuccess: () => { refetchDays(); setSelectionMode("idle"); setSelectedIds([]); } });
  const createAdvance = trpc.advances.create.useMutation({ onSuccess: () => refetchAdvances() });

  // Build day map — normalize workDate to "YYYY-MM-DD" string regardless of DB format
  const dayMap = useMemo(() => {
    const map = new Map<string, typeof workDays[0]>();
    for (const d of workDays) {
      let key: string;
      if (d.workDate && typeof d.workDate === 'object' && 'toISOString' in d.workDate) {
        key = (d.workDate as any).toISOString().split("T")[0];
      } else if (typeof d.workDate === "string") {
        key = d.workDate.split("T")[0];
      } else {
        key = String(d.workDate).split("T")[0];
      }
      map.set(key, d);
    }
    return map;
  }, [workDays]);

  // Calendar grid
  const calendarDays = useMemo(() => {
    const firstDay = new Date(currentYear, currentMonth - 1, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth, 0).getDate();
    const prevMonthDays = new Date(currentYear, currentMonth - 1, 0).getDate();
    const grid: { day: number; currentMonth: boolean; dateStr: string }[] = [];

    for (let i = firstDay - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
      const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;
      grid.push({ day: d, currentMonth: false, dateStr: toDateString(prevYear, prevMonth, d) });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      grid.push({ day: d, currentMonth: true, dateStr: toDateString(currentYear, currentMonth, d) });
    }
    const remaining = 42 - grid.length;
    for (let d = 1; d <= remaining; d++) {
      const nextMonth = currentMonth === 12 ? 1 : currentMonth + 1;
      const nextYear = currentMonth === 12 ? currentYear + 1 : currentYear;
      grid.push({ day: d, currentMonth: false, dateStr: toDateString(nextYear, nextMonth, d) });
    }
    return grid;
  }, [currentYear, currentMonth]);

  const todayStr = toDateString(today.getFullYear(), today.getMonth() + 1, today.getDate());

  const summary = useMemo(() => computeMonthSummary(workDays, advances, currentYear, currentMonth), [workDays, advances, currentYear, currentMonth]);

  const navigateMonth = useCallback((dir: 1 | -1) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCurrentMonth((m) => {
      const next = m + dir;
      if (next < 1) { setCurrentYear((y) => y - 1); return 12; }
      if (next > 12) { setCurrentYear((y) => y + 1); return 1; }
      return next;
    });
  }, []);

  const handleDayPress = useCallback((dateStr: string, isCurrentMonth: boolean) => {
    if (!isCurrentMonth) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const existing = dayMap.get(dateStr);

    if (selectionMode === "selecting") {
      if (!existing || existing.status !== "pending") return;
      setSelectedIds((prev) =>
        prev.includes(existing.id) ? prev.filter((id) => id !== existing.id) : [...prev, existing.id]
      );
      return;
    }

    if (existing) {
      setDayModal({
        visible: true,
        date: dateStr,
        existingId: existing.id,
        existingValue: existing.value,
        existingDesc: existing.description ?? "",
        existingStatus: existing.status as DayStatus,
      });
      setModalValue(existing.value);
      setModalDesc(existing.description ?? "");
    } else {
      setDayModal({ visible: true, date: dateStr });
      setModalValue(defaultDayValue);
      setModalDesc("");
    }
  }, [dayMap, selectionMode]);

  const handleSaveDay = useCallback(async () => {
    if (!modalValue || parseFloat(modalValue) <= 0) {
      Alert.alert("Valor inválido", "Informe um valor maior que zero.");
      return;
    }
    if (dayModal.existingId) {
      await updateDay.mutateAsync({ id: dayModal.existingId, value: modalValue, description: modalDesc || null });
    } else {
      await createDay.mutateAsync({ workDate: dayModal.date, value: modalValue, description: modalDesc || undefined });
    }
    setDayModal({ visible: false, date: "" });
  }, [modalValue, modalDesc, dayModal, createDay, updateDay]);

  const handleDeleteDay = useCallback(async () => {
    if (!dayModal.existingId) return;
    Alert.alert("Excluir registro", "Deseja remover este dia?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Excluir", style: "destructive",
        onPress: async () => {
          await deleteDay.mutateAsync({ id: dayModal.existingId! });
          setDayModal({ visible: false, date: "" });
        },
      },
    ]);
  }, [dayModal.existingId, deleteDay]);

  const handleSaveAdvance = useCallback(async () => {
    if (!advanceValue || parseFloat(advanceValue) <= 0) {
      Alert.alert("Valor inválido", "Informe um valor maior que zero.");
      return;
    }
    await createAdvance.mutateAsync({ month: currentMonth, year: currentYear, value: advanceValue, description: advanceDesc || undefined });
    setAdvanceModal(false);
    setAdvanceValue("");
    setAdvanceDesc("");
  }, [advanceValue, advanceDesc, currentMonth, currentYear, createAdvance]);

  const getDayStatus = (dateStr: string): DayStatus => {
    const d = dayMap.get(dateStr);
    if (!d) return "none";
    return d.status as DayStatus;
  };

  const getDayValue = (dateStr: string): string | null => {
    const d = dayMap.get(dateStr);
    return d ? formatCurrency(d.value) : null;
  };

  const isSelected = (dateStr: string): boolean => {
    const d = dayMap.get(dateStr);
    return d ? selectedIds.includes(d.id) : false;
  };

  const getDayBg = (dateStr: string, isCurrentMonth: boolean): string => {
    if (!isCurrentMonth) return "transparent";
    const status = getDayStatus(dateStr);
    if (status === "pending") return colors.success;
    if (status === "received") return colors.warning;
    return colors.primary;
  };

  const isToday = (dateStr: string) => dateStr === todayStr;

  return (
    <ScreenContainer containerClassName="bg-background">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        {/* Month Navigator */}
        <View style={[styles.monthNav, { backgroundColor: colors.background }]}>
          <Pressable onPress={() => navigateMonth(-1)} style={({ pressed }) => [styles.navBtn, { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 }]}>
            <IconSymbol name="chevron.left" size={20} color={colors.foreground} />
          </Pressable>
          <Text style={[styles.monthTitle, { color: colors.foreground }]}>
            {MONTH_NAMES[currentMonth - 1]}{currentYear !== today.getFullYear() ? ` ${currentYear}` : ""}
          </Text>
          <Pressable onPress={() => navigateMonth(1)} style={({ pressed }) => [styles.navBtn, { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 }]}>
            <IconSymbol name="chevron.right" size={20} color={colors.foreground} />
          </Pressable>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              if (selectionMode === "selecting") {
                setSelectionMode("idle");
                setSelectedIds([]);
              } else {
                setSelectionMode("selecting");
              }
            }}
            style={({ pressed }) => [
              styles.actionBtn,
              { backgroundColor: selectionMode === "selecting" ? colors.warning : colors.surface, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Text style={[styles.actionBtnText, { color: selectionMode === "selecting" ? "#fff" : colors.foreground }]}>
              {selectionMode === "selecting" ? "Selecionando..." : "Marcar Recebido"}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setAdvanceModal(true); }}
            style={({ pressed }) => [styles.actionBtn, { backgroundColor: colors.surface, opacity: pressed ? 0.85 : 1 }]}
          >
            <Text style={[styles.actionBtnText, { color: colors.error }]}>+ Adiantamento</Text>
          </Pressable>
        </View>

        {/* Weekday Headers */}
        <View style={[styles.weekdayRow, { backgroundColor: colors.background }]}>
          {WEEKDAY_NAMES.map((w) => (
            <Text key={w} style={[styles.weekdayText, { color: colors.muted }]}>{w}</Text>
          ))}
        </View>

        {/* Calendar Grid */}
        <View style={[styles.calendarGrid, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {isLoading ? (
            <ActivityIndicator color={colors.primary} style={{ margin: 32 }} />
          ) : (
            calendarDays.map((cell, idx) => {
              const status = getDayStatus(cell.dateStr);
              const value = getDayValue(cell.dateStr);
              const bg = getDayBg(cell.dateStr, cell.currentMonth);
              const today = isToday(cell.dateStr);
              const selected = isSelected(cell.dateStr);

              return (
                <Pressable
                  key={idx}
                  onPress={() => handleDayPress(cell.dateStr, cell.currentMonth)}
                  style={({ pressed }) => [styles.dayCell, { opacity: pressed ? 0.75 : 1 }]}
                >
                  <View style={[
                    styles.dayCircle,
                    { backgroundColor: cell.currentMonth ? bg : "transparent", borderRadius: 22 },
                    today && status === "none" && { borderWidth: 2, borderColor: colors.warning },
                    selected && { borderWidth: 2.5, borderColor: "#fff" },
                  ]}>
                    <Text style={[
                      styles.dayNumber,
                      { color: cell.currentMonth ? (status !== "none" ? "#fff" : "#fff") : colors.border },
                    ]}>
                      {cell.day}
                    </Text>
                    {value && cell.currentMonth && (
                      <Text style={styles.dayValue}>{value.replace("R$", "R$")}</Text>
                    )}
                  </View>
                </Pressable>
              );
            })
          )}
        </View>

        {/* Selection Mode Buttons */}
        {selectionMode === "selecting" && (
          <View style={styles.selectionActions}>
            <Pressable
              onPress={() => { if (selectedIds.length > 0) markReceived.mutate({ ids: selectedIds }); }}
              style={({ pressed }) => [styles.selectionBtn, { backgroundColor: colors.warning, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={styles.selectionBtnText}>Marcar como Recebido</Text>
            </Pressable>
            <Pressable
              onPress={() => { if (selectedIds.length > 0) markPending.mutate({ ids: selectedIds }); }}
              style={({ pressed }) => [styles.selectionBtn, { backgroundColor: colors.success, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={styles.selectionBtnText}>Desmarcar como Pendente</Text>
            </Pressable>
            <Pressable
              onPress={() => { setSelectionMode("idle"); setSelectedIds([]); }}
              style={({ pressed }) => [styles.selectionBtn, { backgroundColor: colors.muted, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={styles.selectionBtnText}>Cancelar</Text>
            </Pressable>
          </View>
        )}

        {/* Legend */}
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
            <Text style={[styles.legendText, { color: colors.muted }]}>Sem registro</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.success }]} />
            <Text style={[styles.legendText, { color: colors.muted }]}>A receber</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colors.warning }]} />
            <Text style={[styles.legendText, { color: colors.muted }]}>Recebido</Text>
          </View>
        </View>

        {/* Month Summary Card */}
        <View style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.summaryTitle, { color: colors.foreground }]}>Resumo do Mês</Text>
          <View style={styles.summaryGrid}>
            <View style={styles.summaryCell}>
              <Text style={[styles.summaryValue, { color: colors.success }]}>{summary.pendingDays}</Text>
              <Text style={[styles.summaryLabel, { color: colors.muted }]}>dias pendentes</Text>
            </View>
            <View style={[styles.summarySeparator, { backgroundColor: colors.border }]} />
            <View style={styles.summaryCell}>
              <Text style={[styles.summaryValue, { color: colors.success }]}>{formatCurrency(summary.pendingValue)}</Text>
              <Text style={[styles.summaryLabel, { color: colors.muted }]}>a receber</Text>
            </View>
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
          <View style={styles.summaryGrid}>
            <View style={styles.summaryCell}>
              <Text style={[styles.summaryValue, { color: colors.warning }]}>{summary.receivedDays}</Text>
              <Text style={[styles.summaryLabel, { color: colors.muted }]}>dias recebidos</Text>
            </View>
            <View style={[styles.summarySeparator, { backgroundColor: colors.border }]} />
            <View style={styles.summaryCell}>
              <Text style={[styles.summaryValue, { color: colors.warning }]}>{formatCurrency(summary.receivedValue)}</Text>
              <Text style={[styles.summaryLabel, { color: colors.muted }]}>já recebido</Text>
            </View>
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
          <View style={styles.summaryGrid}>
            <View style={styles.summaryCell}>
              <Text style={[styles.summaryValue, { color: colors.primary }]}>{summary.totalDays}</Text>
              <Text style={[styles.summaryLabel, { color: colors.muted }]}>total de dias</Text>
            </View>
            <View style={[styles.summarySeparator, { backgroundColor: colors.border }]} />
            <View style={styles.summaryCell}>
              <Text style={[styles.summaryValue, { color: colors.primary }]}>{formatCurrency(summary.balance)}</Text>
              <Text style={[styles.summaryLabel, { color: colors.muted }]}>saldo a receber</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Day Registration Modal */}
      <Modal visible={dayModal.visible} transparent animationType="slide" onRequestClose={() => setDayModal({ visible: false, date: "" })}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setDayModal({ visible: false, date: "" })} />
          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>
              {dayModal.existingId ? "Editar Registro" : "Registrar Dia Trabalhado"}
            </Text>
            {dayModal.date && (
              <Text style={[styles.modalSubtitle, { color: colors.muted }]}>
                {(() => {
                  const { year, month, day } = parseDateParts(dayModal.date);
                  return `${day} de ${MONTH_NAMES[month - 1]} de ${year}`;
                })()}
              </Text>
            )}

            {/* Preset Values */}
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>Valor do dia (R$)</Text>
            <View style={styles.presetRow}>
              {dynamicPresets.map((v) => (
                <Pressable
                  key={v}
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setModalValue(String(v)); }}
                  style={({ pressed }) => [
                    styles.presetBtn,
                    { backgroundColor: modalValue === String(v) ? colors.success : colors.background, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
                  ]}
                >
                  <Text style={[styles.presetBtnText, { color: modalValue === String(v) ? "#fff" : colors.foreground }]}>
                    R${v}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Custom Value */}
            <TextInput
              value={modalValue}
              onChangeText={setModalValue}
              placeholder="Outro valor..."
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              style={[styles.input, { backgroundColor: colors.background, color: colors.foreground, borderColor: colors.border }]}
            />

            {/* Description */}
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>Descrição (opcional)</Text>
            <TextInput
              value={modalDesc}
              onChangeText={setModalDesc}
              placeholder="Ex: Serviço de campo, Entrega de mercadoria..."
              placeholderTextColor={colors.muted}
              style={[styles.input, { backgroundColor: colors.background, color: colors.foreground, borderColor: colors.border }]}
            />

            <Pressable
              onPress={handleSaveDay}
              style={({ pressed }) => [styles.modalBtn, { backgroundColor: colors.success, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={styles.modalBtnText}>Salvar</Text>
            </Pressable>
            {dayModal.existingId && (
              <Pressable
                onPress={handleDeleteDay}
                style={({ pressed }) => [styles.modalBtn, { backgroundColor: colors.error, opacity: pressed ? 0.85 : 1 }]}
              >
                <Text style={styles.modalBtnText}>Excluir Registro</Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => setDayModal({ visible: false, date: "" })}
              style={({ pressed }) => [styles.modalBtn, { backgroundColor: colors.border, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={[styles.modalBtnText, { color: colors.foreground }]}>Cancelar</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Advance Modal */}
      <Modal visible={advanceModal} transparent animationType="slide" onRequestClose={() => setAdvanceModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setAdvanceModal(false)} />
          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <Text style={[styles.modalTitle, { color: colors.error }]}>Registrar Adiantamento</Text>
            <Text style={[styles.modalSubtitle, { color: colors.muted }]}>
              {MONTH_NAMES[currentMonth - 1]} {currentYear}
            </Text>

            <Text style={[styles.fieldLabel, { color: colors.muted }]}>Valor do Adiantamento (R$)</Text>
            <TextInput
              value={advanceValue}
              onChangeText={setAdvanceValue}
              placeholder="Ex: 200"
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              style={[styles.input, { backgroundColor: colors.background, color: colors.foreground, borderColor: colors.border }]}
            />

            <Text style={[styles.fieldLabel, { color: colors.muted }]}>Descrição (opcional)</Text>
            <TextInput
              value={advanceDesc}
              onChangeText={setAdvanceDesc}
              placeholder="Ex: Adiantamento para despesas"
              placeholderTextColor={colors.muted}
              style={[styles.input, { backgroundColor: colors.background, color: colors.foreground, borderColor: colors.border }]}
            />

            <Pressable
              onPress={handleSaveAdvance}
              style={({ pressed }) => [styles.modalBtn, { backgroundColor: colors.error, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={styles.modalBtnText}>Registrar Adiantamento</Text>
            </Pressable>
            <Pressable
              onPress={() => setAdvanceModal(false)}
              style={({ pressed }) => [styles.modalBtn, { backgroundColor: colors.border, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={[styles.modalBtnText, { color: colors.foreground }]}>Cancelar</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  monthNav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 12 },
  navBtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  monthTitle: { fontSize: 22, fontWeight: "700" },
  actionRow: { flexDirection: "row", gap: 10, paddingHorizontal: 16, marginBottom: 8 },
  actionBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: "center" },
  actionBtnText: { fontSize: 14, fontWeight: "600" },
  weekdayRow: { flexDirection: "row", paddingHorizontal: 8, marginBottom: 4 },
  weekdayText: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "600" },
  calendarGrid: { marginHorizontal: 8, borderRadius: 16, padding: 8, flexDirection: "row", flexWrap: "wrap", borderWidth: 0.5 },
  dayCell: { width: "14.28%", alignItems: "center", paddingVertical: 3 },
  dayCircle: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", overflow: "hidden", aspectRatio: 1 },
  dayNumber: { fontSize: 13, fontWeight: "700", lineHeight: 15 },
  dayValue: { fontSize: 7.5, color: "#fff", fontWeight: "600", lineHeight: 9, textAlign: "center" },
  selectionActions: { marginHorizontal: 16, marginTop: 12, gap: 8 },
  selectionBtn: { paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  selectionBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  legend: { flexDirection: "row", justifyContent: "center", gap: 20, marginTop: 12, marginBottom: 4 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 12 },
  summaryCard: { marginHorizontal: 16, marginTop: 16, borderRadius: 16, padding: 16, borderWidth: 0.5 },
  summaryTitle: { fontSize: 17, fontWeight: "700", textAlign: "center", marginBottom: 16 },
  summaryGrid: { flexDirection: "row", alignItems: "center" },
  summaryCell: { flex: 1, alignItems: "center", paddingVertical: 8 },
  summarySeparator: { width: 0.5, height: 40 },
  summaryDivider: { height: 0.5, marginVertical: 4 },
  summaryValue: { fontSize: 22, fontWeight: "700" },
  summaryLabel: { fontSize: 12, marginTop: 2 },
  // Modal
  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40, gap: 12 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 8 },
  modalTitle: { fontSize: 20, fontWeight: "700", textAlign: "center" },
  modalSubtitle: { fontSize: 14, textAlign: "center", marginTop: -4 },
  fieldLabel: { fontSize: 13, fontWeight: "600", marginBottom: -4 },
  presetRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  presetBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
  presetBtnText: { fontSize: 14, fontWeight: "600" },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  modalBtn: { paddingVertical: 14, borderRadius: 14, alignItems: "center" },
  modalBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
