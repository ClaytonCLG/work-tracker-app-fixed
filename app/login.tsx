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
  Image,
} from "react-native";
import { router, Redirect } from "expo-router";
import * as Auth from "@/lib/_core/auth";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/hooks/use-auth";

export default function LoginScreen() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notVerified, setNotVerified] = useState(false);

  const loginMutation = trpc.auth.login.useMutation({
    onSuccess: async (data) => {
      if (data.token) {
        await Auth.setSessionToken(data.token);
      }
      if (data.user) {
        await Auth.setUserInfo({
          id: data.user.id,
          openId: `email:${data.user.email}`,
          name: data.user.name ?? null,
          email: data.user.email ?? null,
          loginMethod: "email",
          lastSignedIn: new Date(),
        });
      }
      router.replace("/(tabs)");
    },
    onError: (err) => {
      const msg = err.message;
      if (msg.toLowerCase().includes("verif") || msg.toLowerCase().includes("confirm")) {
        setNotVerified(true);
      }
      setError(msg);
    },
  });

  if (authLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4CAF50" />
      </View>
    );
  }

  if (isAuthenticated) {
    return <Redirect href="/(tabs)" />;
  }

  const handleLogin = () => {
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError("Preencha o email e a senha.");
      return;
    }
    loginMutation.mutate({ email: email.trim().toLowerCase(), password });
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Logo */}
        <View style={styles.logoContainer}>
          <Image
            source={require("@/assets/images/icon.png")}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.appName}>Dias Trabalhados</Text>
          <Text style={styles.tagline}>Controle seus dias e ganhos</Text>
        </View>

        {/* Formulário */}
        <View style={styles.form}>
          <Text style={styles.title}>Entrar</Text>

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {notVerified && (
            <TouchableOpacity
              style={styles.verifyEmailBtn}
              onPress={() => router.push({ pathname: "/verify-email", params: { email: email.trim().toLowerCase() } })}
            >
              <Text style={styles.verifyEmailBtnText}>📧 Verificar meu email agora</Text>
            </TouchableOpacity>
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
            returnKeyType="next"
          />

          <Text style={styles.label}>Senha</Text>
          <TextInput
            style={styles.input}
            placeholder="Sua senha"
            placeholderTextColor="#666"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={handleLogin}
          />

          <TouchableOpacity
            style={styles.forgotBtn}
            onPress={() => router.push("/forgot-password")}
          >
            <Text style={styles.forgotText}>Esqueci minha senha</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.loginBtn, loginMutation.isPending && styles.btnDisabled]}
            onPress={handleLogin}
            disabled={loginMutation.isPending}
          >
            {loginMutation.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.loginBtnText}>Entrar</Text>
            )}
          </TouchableOpacity>

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>ou</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity
            style={styles.registerBtn}
            onPress={() => router.push("/register")}
          >
            <Text style={styles.registerBtnText}>Criar conta gratuita</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: "#0d1117",
    alignItems: "center",
    justifyContent: "center",
  },
  container: {
    flex: 1,
    backgroundColor: "#0d1117",
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
  },
  logoContainer: {
    alignItems: "center",
    marginBottom: 36,
  },
  logo: {
    width: 88,
    height: 88,
    borderRadius: 22,
    marginBottom: 14,
  },
  appName: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 4,
  },
  tagline: {
    fontSize: 14,
    color: "#888",
  },
  form: {
    backgroundColor: "#161b22",
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: "#21262d",
  },
  title: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 20,
    textAlign: "center",
  },
  errorBox: {
    backgroundColor: "#3d1a1a",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#f87171",
  },
  errorText: {
    color: "#f87171",
    fontSize: 14,
    textAlign: "center",
  },
  label: {
    fontSize: 14,
    color: "#ccc",
    marginBottom: 6,
    fontWeight: "500",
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
  forgotBtn: {
    alignSelf: "flex-end",
    marginBottom: 20,
    marginTop: -8,
  },
  forgotText: {
    color: "#4CAF50",
    fontSize: 13,
  },
  loginBtn: {
    backgroundColor: "#4CAF50",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
    marginBottom: 20,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  loginBtnText: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "bold",
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#30363d",
  },
  dividerText: {
    color: "#666",
    marginHorizontal: 12,
    fontSize: 14,
  },
  registerBtn: {
    borderWidth: 1.5,
    borderColor: "#4CAF50",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
  },
  registerBtnText: {
    color: "#4CAF50",
    fontSize: 17,
    fontWeight: "bold",
  },
  verifyEmailBtn: {
    backgroundColor: "#1a3a2a",
    borderWidth: 1.5,
    borderColor: "#4CAF50",
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
    marginBottom: 16,
  },
  verifyEmailBtnText: {
    color: "#4CAF50",
    fontSize: 15,
    fontWeight: "600",
  },
});
