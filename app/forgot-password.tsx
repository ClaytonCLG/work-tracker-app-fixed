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
import { router } from "expo-router";
import { trpc } from "@/lib/trpc";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const forgotMutation = trpc.auth.forgotPassword.useMutation({
    onSuccess: (_data) => {
      setSent(true);
    },
    onError: (err) => {
      setError(err.message);
    },
  });

  const handleSend = () => {
    setError(null);
    if (!email.trim()) {
      setError("Digite seu email.");
      return;
    }
    forgotMutation.mutate({ email: email.trim().toLowerCase() });
  };

  if (sent) {
    return (
      <View style={styles.container}>
        <View style={styles.successContainer}>
          <Text style={styles.successIcon}>📧</Text>
          <Text style={styles.successTitle}>Email enviado!</Text>
          <Text style={styles.successText}>
            Enviamos um código de 6 dígitos para{"\n"}
            <Text style={styles.emailHighlight}>{email.trim().toLowerCase()}</Text>
            {"\n\n"}Verifique sua caixa de entrada e spam.
          </Text>
          <TouchableOpacity
            style={styles.continueBtn}
            onPress={() =>
              router.push({
                pathname: "/reset-password",
                params: { email: email.trim().toLowerCase() },
              })
            }
          >
            <Text style={styles.continueBtnText}>Inserir código</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.backLink} onPress={() => router.back()}>
            <Text style={styles.backLinkText}>Voltar ao login</Text>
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
          <Text style={styles.icon}>🔑</Text>
          <Text style={styles.title}>Esqueci minha senha</Text>
          <Text style={styles.subtitle}>
            Digite seu email cadastrado. Enviaremos um código para você redefinir sua senha.
          </Text>
        </View>

        <View style={styles.form}>
          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="seu@email.com"
            placeholderTextColor="#666"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={handleSend}
          />

          <TouchableOpacity
            style={[styles.sendBtn, forgotMutation.isPending && styles.btnDisabled]}
            onPress={handleSend}
            disabled={forgotMutation.isPending}
          >
            {forgotMutation.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.sendBtnText}>Enviar código por email</Text>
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
  subtitle: { fontSize: 15, color: "#888", textAlign: "center", lineHeight: 22 },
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
  input: {
    backgroundColor: "#0d1117",
    borderWidth: 1,
    borderColor: "#30363d",
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: "#fff",
    marginBottom: 20,
  },
  sendBtn: {
    backgroundColor: "#F59E0B",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
  },
  btnDisabled: { opacity: 0.6 },
  sendBtnText: { color: "#fff", fontSize: 17, fontWeight: "bold" },
  // Success state
  successContainer: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  successIcon: { fontSize: 64, marginBottom: 20 },
  successTitle: { fontSize: 26, fontWeight: "bold", color: "#fff", marginBottom: 12 },
  successText: { fontSize: 15, color: "#888", textAlign: "center", lineHeight: 24, marginBottom: 32 },
  emailHighlight: { color: "#4CAF50", fontWeight: "bold" },
  continueBtn: {
    backgroundColor: "#4CAF50",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    width: "100%",
    marginBottom: 16,
  },
  continueBtnText: { color: "#fff", fontSize: 17, fontWeight: "bold" },
  backLink: { padding: 8 },
  backLinkText: { color: "#888", fontSize: 15 },
});
