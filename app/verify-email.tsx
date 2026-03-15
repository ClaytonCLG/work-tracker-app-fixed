import { useState, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/hooks/use-auth";

export default function VerifyEmailScreen() {
  const { email } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { refresh } = useAuth();

  const verifyMutation = trpc.auth.verifyEmail.useMutation({
    onSuccess: async () => {
      await refresh();
      router.replace("/(tabs)");
    },
    onError: (err) => {
      setError(err.message);
    },
  });

  const resendMutation = trpc.auth.register.useMutation({
    onSuccess: () => {
      setError(null);
      setCode("");
      alert("Novo código enviado para seu email!");
    },
    onError: (err) => {
      setError(err.message);
    },
  });

  const handleVerify = () => {
    setError(null);
    if (!code.trim() || code.trim().length < 6) {
      setError("Digite o código de 6 dígitos recebido no seu email.");
      return;
    }
    verifyMutation.mutate({ email: email || "", code: code.trim() });
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Ícone e título */}
        <View style={styles.iconContainer}>
          <Text style={styles.icon}>📧</Text>
          <Text style={styles.title}>Verifique seu email</Text>
          <Text style={styles.subtitle}>
            Enviamos um código de 6 dígitos para:
          </Text>
          <Text style={styles.emailText}>{email}</Text>
          <Text style={styles.hint}>
            Verifique sua caixa de entrada e pasta de spam.
          </Text>
        </View>

        {/* Formulário */}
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
            onChangeText={(text) => setCode(text.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            returnKeyType="done"
            onSubmitEditing={handleVerify}
            autoFocus
          />

          <TouchableOpacity
            style={[styles.verifyBtn, (verifyMutation.isPending || code.length < 6) && styles.btnDisabled]}
            onPress={handleVerify}
            disabled={verifyMutation.isPending || code.length < 6}
          >
            {verifyMutation.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.verifyBtnText}>✓ Verificar e entrar</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Reenviar código */}
        <View style={styles.resendContainer}>
          <Text style={styles.resendText}>Não recebeu o código?</Text>
          <TouchableOpacity
            onPress={() => router.replace("/login")}
            style={styles.resendBtn}
          >
            <Text style={styles.resendBtnText}>Voltar ao login</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0d1117" },
  scroll: { flexGrow: 1, padding: 24, paddingTop: 80, alignItems: "center" },
  iconContainer: { alignItems: "center", marginBottom: 36, width: "100%" },
  icon: { fontSize: 72, marginBottom: 20 },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 12,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    color: "#888",
    textAlign: "center",
    marginBottom: 6,
  },
  emailText: {
    fontSize: 16,
    color: "#4CAF50",
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 8,
  },
  hint: {
    fontSize: 13,
    color: "#666",
    textAlign: "center",
  },
  form: {
    backgroundColor: "#161b22",
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: "#21262d",
    width: "100%",
    marginBottom: 24,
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
  label: {
    fontSize: 14,
    color: "#ccc",
    marginBottom: 10,
    fontWeight: "500",
    textAlign: "center",
  },
  codeInput: {
    backgroundColor: "#0d1117",
    borderWidth: 2,
    borderColor: "#4CAF50",
    borderRadius: 14,
    padding: 18,
    fontSize: 32,
    color: "#fff",
    marginBottom: 24,
    textAlign: "center",
    letterSpacing: 12,
    fontWeight: "bold",
  },
  verifyBtn: {
    backgroundColor: "#4CAF50",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
  },
  btnDisabled: { opacity: 0.5 },
  verifyBtnText: { color: "#fff", fontSize: 17, fontWeight: "bold" },
  resendContainer: { alignItems: "center", gap: 8 },
  resendText: { color: "#888", fontSize: 14 },
  resendBtn: { padding: 8 },
  resendBtnText: { color: "#4CAF50", fontSize: 15, fontWeight: "600" },
});
