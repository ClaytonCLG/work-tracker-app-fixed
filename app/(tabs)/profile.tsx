import React, { useState, useEffect, useCallback } from "react";
import {
  View, Text, Pressable, StyleSheet, Switch, Alert, ScrollView,
  Platform, TextInput, Modal, KeyboardAvoidingView, Image,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { useColors } from "@/hooks/use-colors";
import { useAuth } from "@/hooks/use-auth";
import { trpc } from "@/lib/trpc";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeContext } from "@/lib/theme-provider";
import { formatCurrency } from "@/lib/store";
import * as Haptics from "expo-haptics";
import * as Notifications from "expo-notifications";
// expo-image-picker não disponível - foto via URL

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export default function ProfileScreen() {
  const colors = useColors();
  const { user, refresh: refreshUser, logout } = useAuth();
  const { colorScheme, setColorScheme } = useThemeContext();

  // Notification settings
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [notifHour, setNotifHour] = useState(20);

  // Edit name modal
  const [editNameModal, setEditNameModal] = useState(false);
  const [newName, setNewName] = useState("");

  // Boss info modal
  const [bossModal, setBossModal] = useState(false);
  const [bossName, setBossName] = useState("");
  const [bossEmail, setBossEmail] = useState("");

  // Preset values modal
  const [presetModal, setPresetModal] = useState(false);
  const [presetInput, setPresetInput] = useState("");
  const [defaultDayValue, setDefaultDayValue] = useState("100");

  // Stats
  const { data: allDays = [] } = trpc.workDays.all.useQuery();
  const { data: settings, refetch: refetchSettings } = trpc.settings.get.useQuery();
  const updateSettings = trpc.settings.update.useMutation({ onSuccess: () => refetchSettings() });
  const updateName = trpc.profile.updateName.useMutation({ onSuccess: () => refreshUser() });
  const updatePhoto = trpc.profile.updatePhoto.useMutation({ onSuccess: () => refetchSettings() });

  // Parse preset values from settings
  const presetValues: number[] = (() => {
    try {
      return JSON.parse(settings?.presetValues ?? "[60,100,120,150,200]");
    } catch {
      return [60, 100, 120, 150, 200];
    }
  })();

  useEffect(() => {
    if (settings) {
      setNotifEnabled(settings.notificationEnabled);
      setNotifHour(settings.notificationHour);
      setBossName(settings.bossName ?? "");
      setBossEmail(settings.bossEmail ?? "");
      setDefaultDayValue(settings.defaultDayValue?.toString() ?? "100");
      setPresetInput(presetValues.join(", "));
    }
  }, [settings]);

  // Stats calculations
  const thisMonth = new Date();
  const normalizeDate = (wd: any): string => {
    if (wd instanceof Date) return wd.toISOString().split("T")[0];
    if (typeof wd === "string") return wd.split("T")[0];
    if (wd && typeof wd === "object" && wd.toISOString) return wd.toISOString().split("T")[0];
    return String(wd).split("T")[0];
  };
  const parseVal = (v: any): number => {
    if (typeof v === "number") return v;
    if (v && typeof v === "object" && v.toString) return parseFloat(v.toString()) || 0;
    return parseFloat(String(v ?? 0)) || 0;
  };
  const thisMonthDays = allDays.filter((d) => {
    const ds = normalizeDate(d.workDate);
    const [y, m] = ds.split("-").map(Number);
    return y === thisMonth.getFullYear() && m === thisMonth.getMonth() + 1;
  });
  const totalEarned = allDays.reduce((s, d) => s + parseVal(d.value), 0);
  const monthlyAvg = allDays.length > 0
    ? totalEarned / (new Set(allDays.map((d) => normalizeDate(d.workDate).substring(0, 7))).size || 1)
    : 0;

  const handleToggleNotification = async (value: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (value && Platform.OS !== "web") {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permissão negada", "Ative as notificações nas configurações do celular.");
        return;
      }
      await scheduleNotification(notifHour);
    } else if (!value && Platform.OS !== "web") {
      await Notifications.cancelAllScheduledNotificationsAsync();
    }
    setNotifEnabled(value);
    await updateSettings.mutateAsync({ notificationEnabled: value });
  };

  const scheduleNotification = async (hour: number) => {
    if (Platform.OS === "web") return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Dias Trabalhados 📅",
        body: "Não esqueça de registrar seu dia trabalhado!",
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute: 0,
      },
    });
  };

  const [photoUrlModal, setPhotoUrlModal] = useState(false);
  const [photoUrlInput, setPhotoUrlInput] = useState("");

  const handlePickPhoto = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPhotoUrlInput(profilePhoto ?? "");
    setPhotoUrlModal(true);
  };

  const handleSavePhotoUrl = async () => {
    if (photoUrlInput.trim()) {
      await updatePhoto.mutateAsync({ photoBase64: photoUrlInput.trim() });
    }
    setPhotoUrlModal(false);
  };

  const handleSaveName = async () => {
    if (!newName.trim() || newName.trim().length < 2) {
      Alert.alert("Nome inválido", "O nome deve ter pelo menos 2 caracteres.");
      return;
    }
    await updateName.mutateAsync({ name: newName.trim() });
    setEditNameModal(false);
    Alert.alert("Sucesso", "Nome atualizado com sucesso!");
  };

  const handleSaveBoss = async () => {
    await updateSettings.mutateAsync({
      bossName: bossName.trim() || null,
      bossEmail: bossEmail.trim() || null,
    });
    setBossModal(false);
    Alert.alert("Sucesso", "Dados do patrão salvos!");
  };

  const handleSavePresets = async () => {
    try {
      const values = presetInput
        .split(",")
        .map((v) => parseInt(v.trim()))
        .filter((v) => !isNaN(v) && v > 0);
      if (values.length === 0) {
        Alert.alert("Erro", "Informe pelo menos um valor válido.");
        return;
      }
      await updateSettings.mutateAsync({
        presetValues: JSON.stringify(values),
        defaultDayValue: defaultDayValue,
      });
      setPresetModal(false);
      Alert.alert("Sucesso", "Valores sugeridos atualizados!");
    } catch {
      Alert.alert("Erro", "Formato inválido. Use valores separados por vírgula. Ex: 60, 100, 150");
    }
  };

  const handleToggleTheme = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newScheme = colorScheme === "dark" ? "light" : "dark";
    setColorScheme(newScheme);
    await updateSettings.mutateAsync({ theme: newScheme });
  };

  const handleLogout = () => {
    Alert.alert("Sair", "Deseja realmente sair da sua conta?", [
      { text: "Cancelar", style: "cancel" },
      { text: "Sair", style: "destructive", onPress: logout },
    ]);
  };

  const profilePhoto = settings?.profilePhoto;
  const hours = Array.from({ length: 24 }, (_, i) => i);

  return (
    <ScreenContainer containerClassName="bg-background">
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Perfil</Text>
        </View>

        {/* User Card */}
        <View style={[styles.userCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Pressable onPress={handlePickPhoto} style={styles.avatarWrapper}>
            {profilePhoto ? (
              <Image source={{ uri: profilePhoto }} style={styles.avatarImage} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                <Text style={styles.avatarText}>
                  {user?.name ? user.name.charAt(0).toUpperCase() : "U"}
                </Text>
              </View>
            )}
            <View style={[styles.avatarEditBadge, { backgroundColor: colors.primary }]}>
              <Text style={{ color: "#fff", fontSize: 10 }}>✎</Text>
            </View>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[styles.userName, { color: colors.foreground }]}>{user?.name ?? "Usuário"}</Text>
            <Text style={[styles.userEmail, { color: colors.muted }]}>{user?.email ?? ""}</Text>
          </View>
          <Pressable
            onPress={() => { setNewName(user?.name ?? ""); setEditNameModal(true); }}
            style={({ pressed }) => [styles.editBtn, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}
          >
            <Text style={[styles.editBtnText, { color: colors.primary }]}>Editar</Text>
          </Pressable>
        </View>

        {/* Stats Card */}
        <View style={[styles.statsCard, { backgroundColor: colors.primary }]}>
          <Text style={styles.statsTitle}>Suas Estatísticas</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{thisMonthDays.length}</Text>
              <Text style={styles.statLabel}>dias este mês</Text>
            </View>
            <View style={[styles.statDivider]} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{allDays.length}</Text>
              <Text style={styles.statLabel}>total de dias</Text>
            </View>
            <View style={[styles.statDivider]} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{formatCurrency(monthlyAvg)}</Text>
              <Text style={styles.statLabel}>média/mês</Text>
            </View>
          </View>
        </View>

        {/* Valores Sugeridos */}
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.muted }]}>VALORES DO DIA</Text>
          <View style={[styles.settingRow, { borderBottomColor: colors.border }]}>
            <View style={styles.settingLeft}>
              <IconSymbol name="dollarsign.circle.fill" size={20} color={colors.success} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.foreground }]}>Valores sugeridos</Text>
                <Text style={[styles.settingSubLabel, { color: colors.muted }]}>
                  {presetValues.map(v => `R$${v}`).join(" · ")}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => { setPresetInput(presetValues.join(", ")); setPresetModal(true); }}
              style={({ pressed }) => [styles.editBtn, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}
            >
              <Text style={[styles.editBtnText, { color: colors.primary }]}>Editar</Text>
            </Pressable>
          </View>
          <View style={[styles.settingRow, { borderBottomColor: "transparent" }]}>
            <View style={styles.settingLeft}>
              <IconSymbol name="star.fill" size={20} color={colors.warning} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.foreground }]}>Valor padrão</Text>
                <Text style={[styles.settingSubLabel, { color: colors.muted }]}>Pré-selecionado ao abrir</Text>
              </View>
            </View>
            <Text style={[{ color: colors.success, fontWeight: "700", fontSize: 16 }]}>
              R${defaultDayValue}
            </Text>
          </View>
        </View>

        {/* Patrão */}
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.muted }]}>MEU PATRÃO</Text>
          <View style={[styles.settingRow, { borderBottomColor: "transparent" }]}>
            <View style={styles.settingLeft}>
              <IconSymbol name="person.fill" size={20} color={colors.primary} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.foreground }]}>
                  {bossName || "Não informado"}
                </Text>
                <Text style={[styles.settingSubLabel, { color: colors.muted }]}>
                  {bossEmail || "Toque para adicionar"}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => setBossModal(true)}
              style={({ pressed }) => [styles.editBtn, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}
            >
              <Text style={[styles.editBtnText, { color: colors.primary }]}>
                {bossName ? "Editar" : "Adicionar"}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Notifications Section */}
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.muted }]}>NOTIFICAÇÕES</Text>
          <View style={[styles.settingRow, { borderBottomColor: colors.border }]}>
            <View style={styles.settingLeft}>
              <IconSymbol name="bell.fill" size={20} color={colors.primary} />
              <Text style={[styles.settingLabel, { color: colors.foreground }]}>Lembrete diário</Text>
            </View>
            <Switch
              value={notifEnabled}
              onValueChange={handleToggleNotification}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#fff"
            />
          </View>
          {notifEnabled && (
            <View style={styles.hourPicker}>
              <Text style={[styles.hourPickerLabel, { color: colors.muted }]}>Horário do lembrete:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hourScroll}>
                {hours.map((h) => (
                  <Pressable
                    key={h}
                    onPress={async () => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setNotifHour(h);
                      await updateSettings.mutateAsync({ notificationHour: h });
                      if (notifEnabled) await scheduleNotification(h);
                    }}
                    style={({ pressed }) => [
                      styles.hourBtn,
                      { backgroundColor: notifHour === h ? colors.primary : colors.background, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
                    ]}
                  >
                    <Text style={[styles.hourBtnText, { color: notifHour === h ? "#fff" : colors.foreground }]}>
                      {String(h).padStart(2, "0")}h
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        {/* Appearance */}
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.muted }]}>APARÊNCIA</Text>
          <Pressable
            onPress={handleToggleTheme}
            style={[styles.settingRow, { borderBottomColor: "transparent" }]}
          >
            <View style={styles.settingLeft}>
              <IconSymbol name={colorScheme === "dark" ? "moon.fill" : "sun.max.fill"} size={20} color={colors.warning} />
              <View>
                <Text style={[styles.settingLabel, { color: colors.foreground }]}>Tema</Text>
                <Text style={[styles.settingSubLabel, { color: colors.muted }]}>
                  {colorScheme === "dark" ? "Escuro (toque para claro)" : "Claro (toque para escuro)"}
                </Text>
              </View>
            </View>
            <View style={[styles.themeBadge, { backgroundColor: colorScheme === "dark" ? "#1e3a8a" : "#fef3c7" }]}>
              <Text style={{ fontSize: 16 }}>{colorScheme === "dark" ? "🌙" : "☀️"}</Text>
            </View>
          </Pressable>
        </View>

        {/* App Info Section */}
        <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.muted }]}>SOBRE O APP</Text>
          <View style={[styles.infoRow, { borderBottomColor: colors.border }]}>
            <Text style={[styles.infoLabel, { color: colors.muted }]}>Versão</Text>
            <Text style={[styles.infoValue, { color: colors.foreground }]}>1.0.0</Text>
          </View>
          <View style={[styles.infoRow, { borderBottomColor: colors.border }]}>
            <Text style={[styles.infoLabel, { color: colors.muted }]}>Sincronização</Text>
            <Text style={[styles.infoValue, { color: colors.success }]}>✓ Em nuvem</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: colors.muted }]}>Compartilhamento</Text>
            <Text style={[styles.infoValue, { color: colors.foreground }]}>Via login e senha</Text>
          </View>
        </View>

        {/* Logout */}
        <Pressable
          onPress={handleLogout}
          style={({ pressed }) => [styles.logoutBtn, { backgroundColor: colors.error + "22", borderColor: colors.error, opacity: pressed ? 0.8 : 1 }]}
        >
          <Text style={[styles.logoutText, { color: colors.error }]}>Sair da conta</Text>
        </Pressable>
      </ScrollView>

      {/* Modal: Editar Nome */}
      <Modal visible={editNameModal} transparent animationType="slide" onRequestClose={() => setEditNameModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setEditNameModal(false)} />
          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Editar Nome</Text>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Seu nome completo"
              placeholderTextColor={colors.muted}
              style={[styles.input, { backgroundColor: colors.background, color: colors.foreground, borderColor: colors.border }]}
              autoFocus
            />
            <Pressable
              onPress={handleSaveName}
              style={({ pressed }) => [styles.modalBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={styles.modalBtnText}>Salvar Nome</Text>
            </Pressable>
            <Pressable
              onPress={() => setEditNameModal(false)}
              style={({ pressed }) => [styles.modalBtn, { backgroundColor: colors.border, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={[styles.modalBtnText, { color: colors.foreground }]}>Cancelar</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal: Dados do Patrão */}
      <Modal visible={bossModal} transparent animationType="slide" onRequestClose={() => setBossModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setBossModal(false)} />
          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Dados do Patrão</Text>
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>Nome do patrão</Text>
            <TextInput
              value={bossName}
              onChangeText={setBossName}
              placeholder="Ex: João Silva"
              placeholderTextColor={colors.muted}
              style={[styles.input, { backgroundColor: colors.background, color: colors.foreground, borderColor: colors.border }]}
            />
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>E-mail do patrão (opcional)</Text>
            <TextInput
              value={bossEmail}
              onChangeText={setBossEmail}
              placeholder="Ex: joao@empresa.com"
              placeholderTextColor={colors.muted}
              keyboardType="email-address"
              autoCapitalize="none"
              style={[styles.input, { backgroundColor: colors.background, color: colors.foreground, borderColor: colors.border }]}
            />
            <Pressable
              onPress={handleSaveBoss}
              style={({ pressed }) => [styles.modalBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={styles.modalBtnText}>Salvar</Text>
            </Pressable>
            <Pressable
              onPress={() => setBossModal(false)}
              style={({ pressed }) => [styles.modalBtn, { backgroundColor: colors.border, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={[styles.modalBtnText, { color: colors.foreground }]}>Cancelar</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal: Foto de Perfil */}
      <Modal visible={photoUrlModal} transparent animationType="slide" onRequestClose={() => setPhotoUrlModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setPhotoUrlModal(false)} />
          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Foto de Perfil</Text>
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>URL da foto (link de imagem)</Text>
            <TextInput
              value={photoUrlInput}
              onChangeText={setPhotoUrlInput}
              placeholder="https://..."
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              style={[styles.input, { backgroundColor: colors.background, color: colors.foreground, borderColor: colors.border }]}
            />
            <Pressable
              onPress={handleSavePhotoUrl}
              style={({ pressed }) => [styles.modalBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={styles.modalBtnText}>Salvar Foto</Text>
            </Pressable>
            <Pressable
              onPress={() => setPhotoUrlModal(false)}
              style={({ pressed }) => [styles.modalBtn, { backgroundColor: colors.border, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={[styles.modalBtnText, { color: colors.foreground }]}>Cancelar</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal: Valores Sugeridos */}
      <Modal visible={presetModal} transparent animationType="slide" onRequestClose={() => setPresetModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setPresetModal(false)} />
          <View style={[styles.modalSheet, { backgroundColor: colors.surface }]}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Valores Sugeridos</Text>
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>Valores separados por vírgula (R$)</Text>
            <TextInput
              value={presetInput}
              onChangeText={setPresetInput}
              placeholder="Ex: 60, 100, 120, 150, 200"
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              style={[styles.input, { backgroundColor: colors.background, color: colors.foreground, borderColor: colors.border }]}
            />
            <Text style={[styles.fieldLabel, { color: colors.muted }]}>Valor padrão (pré-selecionado)</Text>
            <TextInput
              value={defaultDayValue}
              onChangeText={setDefaultDayValue}
              placeholder="Ex: 100"
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              style={[styles.input, { backgroundColor: colors.background, color: colors.foreground, borderColor: colors.border }]}
            />
            <Pressable
              onPress={handleSavePresets}
              style={({ pressed }) => [styles.modalBtn, { backgroundColor: colors.success, opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={styles.modalBtnText}>Salvar Valores</Text>
            </Pressable>
            <Pressable
              onPress={() => setPresetModal(false)}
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
  header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  headerTitle: { fontSize: 32, fontWeight: "800" },
  userCard: { marginHorizontal: 16, borderRadius: 16, padding: 16, flexDirection: "row", alignItems: "center", gap: 14, borderWidth: 0.5, marginBottom: 12 },
  avatarWrapper: { position: "relative" },
  avatar: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center" },
  avatarImage: { width: 60, height: 60, borderRadius: 30 },
  avatarText: { color: "#fff", fontSize: 26, fontWeight: "700" },
  avatarEditBadge: { position: "absolute", bottom: 0, right: 0, width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  userName: { fontSize: 18, fontWeight: "700" },
  userEmail: { fontSize: 13, marginTop: 2 },
  editBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  editBtnText: { fontSize: 13, fontWeight: "600" },
  statsCard: { marginHorizontal: 16, borderRadius: 16, padding: 16, marginBottom: 12 },
  statsTitle: { color: "rgba(255,255,255,0.8)", fontSize: 12, fontWeight: "600", textAlign: "center", marginBottom: 12, letterSpacing: 0.5 },
  statsGrid: { flexDirection: "row", alignItems: "center", justifyContent: "space-around" },
  statItem: { alignItems: "center", flex: 1 },
  statValue: { color: "#fff", fontSize: 20, fontWeight: "800" },
  statLabel: { color: "rgba(255,255,255,0.7)", fontSize: 11, marginTop: 2, textAlign: "center" },
  statDivider: { width: 1, height: 36, backgroundColor: "rgba(255,255,255,0.2)" },
  section: { marginHorizontal: 16, borderRadius: 16, borderWidth: 0.5, marginBottom: 12, overflow: "hidden" },
  sectionTitle: { fontSize: 11, fontWeight: "700", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, letterSpacing: 0.8 },
  settingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 0.5 },
  settingLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  settingLabel: { fontSize: 16 },
  settingSubLabel: { fontSize: 12, marginTop: 1 },
  themeBadge: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  hourPicker: { paddingHorizontal: 16, paddingVertical: 12 },
  hourPickerLabel: { fontSize: 13, marginBottom: 8 },
  hourScroll: { gap: 6, paddingRight: 8 },
  hourBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  hourBtnText: { fontSize: 13, fontWeight: "600" },
  infoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 0.5 },
  infoLabel: { fontSize: 15 },
  infoValue: { fontSize: 15, fontWeight: "500" },
  logoutBtn: { marginHorizontal: 16, borderRadius: 14, paddingVertical: 16, alignItems: "center", borderWidth: 1 },
  logoutText: { fontSize: 16, fontWeight: "700" },
  // Modal
  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40, gap: 12 },
  modalHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 8 },
  modalTitle: { fontSize: 20, fontWeight: "700", textAlign: "center" },
  fieldLabel: { fontSize: 13, fontWeight: "600", marginBottom: -4 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  modalBtn: { paddingVertical: 14, borderRadius: 14, alignItems: "center" },
  modalBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
