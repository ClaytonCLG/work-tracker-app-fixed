import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { trpc } from "@/lib/trpc";

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ email: string }>();
  const email = params.email || "";
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const resetMutation = trpc.auth.resetPassword.useMutation({
    onSuccess: () => {
      setDone(true);
    },
    onError: (err) => {
      setError(err.message);
    },
  });

  const handleReset = () => {
    setError(null);
    if (code.length !== 6) {
      setError("Digite o código de 6 dígitos.");
      return;
    }
    if (!password || password.length < 6) {
      setError("A senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }
    resetMutation.mutate({ email, code, newPassword: password });
  };

  if (done) {
    return (
      <View style={styles.container}>
        <View style={styles.successContainer}>
          <Text style={styles.successIcon}>✅</Text>
          <Text style={styles.successTitle}>Senha redefinida!</Text>
          <Text style={styles.successText}>
            Sua senha foi alterada com sucesso. Faça login com a nova senha.
          </Text>
          <TouchableOpacity
            style={styles.loginBtn}
            onPress={() => router.replace("/login")}
          >
            <Text style={styles.loginBtnText}>Ir para o login</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backText}>← Voltar</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.iconContainer}>
          <Text style={styles.icon}>🔒</Text>
          <Text style={styles.title}>Redefinir senha</Text>
          <Text style={styles.subtitle}>
            Digite o código enviado para{"\n"}
            <Text style={styles.emailHighlight}>{email}</Text>
          </Text>
        </View>

        <View style={styles.form}>
          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Text style={styles.label}>Código de verificação</Text>
          <TextInput
            style={styles.codeInput}
            placeholder="000000"
            placeholderTextColor="#444"
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            textAlign="center"
          />

          <Text style={styles.label}>Nova senha</Text>
          <TextInput
            style={styles.input}
            placeholder="Mínimo 6 caracteres"
            placeholderTextColor="#666"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            returnKeyType="next"
          />

          <Text style={styles.label}>Confirmar nova senha</Text>
          <TextInput
            style={styles.input}
            placeholder="Repita a nova senha"
            placeholderTextColor="#666"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={handleReset}
          />

          <TouchableOpacity
            style={[styles.resetBtn, resetMutation.isPending && styles.btnDisabled]}
            onPress={handleReset}
            disabled={resetMutation.isPending}
          >
            {resetMutation.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.resetBtnText}>Redefinir senha</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0d1117" },
  scroll: { flexGrow: 1, padding: 24, paddingTop: 60 },
  header: { marginBottom: 12 },
  backBtn: { marginBottom: 8 },
  backText: { color: "#4CAF50", fontSize: 16 },
  iconContainer: { alignItems: "center", marginBottom: 32 },
  icon: { fontSize: 56, marginBottom: 16 },
  title: { fontSize: 26, fontWeight: "bold", color: "#fff", marginBottom: 10, textAlign: "center" },
  subtitle: { fontSize: 15, color: "#888", textAlign: "center", lineHeight: 24 },
  emailHighlight: { color: "#4CAF50", fontWeight: "600" },
  form: {
    backgroundColor: "#161b22",
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: "#21262d",
  },
  errorBox: {
    backgroundColor: "#3d1a1a",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#f87171",
  },
  errorText: { color: "#f87171", fontSize: 14, textAlign: "center" },
  label: { fontSize: 14, color: "#ccc", marginBottom: 6, fontWeight: "500" },
  codeInput: {
    backgroundColor: "#0d1117",
    borderWidth: 2,
    borderColor: "#4CAF50",
    borderRadius: 12,
    padding: 18,
    fontSize: 32,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 20,
    letterSpacing: 12,
  },
  input: {
    backgroundColor: "#0d1117",
    borderWidth: 1,
    borderColor: "#30363d",
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: "#fff",
    marginBottom: 16,
  },
  resetBtn: {
    backgroundColor: "#4CAF50",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    marginTop: 4,
  },
  btnDisabled: { opacity: 0.6 },
  resetBtnText: { color: "#fff", fontSize: 17, fontWeight: "bold" },
  // Success
  successContainer: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  successIcon: { fontSize: 64, marginBottom: 20 },
  successTitle: { fontSize: 26, fontWeight: "bold", color: "#fff", marginBottom: 12 },
  successText: { fontSize: 15, color: "#888", textAlign: "center", lineHeight: 24, marginBottom: 32 },
  loginBtn: {
    backgroundColor: "#4CAF50",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    width: "100%",
  },
  loginBtnText: { color: "#fff", fontSize: 17, fontWeight: "bold" },
});
