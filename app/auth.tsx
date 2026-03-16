import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  Pressable,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Animated,

  Alert,
  Modal,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth as firebaseAuth } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/useTheme";
import { Image } from "expo-image";
import { Users } from "@/lib/firestore";

export default function AuthScreen() {
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { login, signup } = useAuth();

  const [activeTab, setActiveTab] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [sponsorCode, setSponsorCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [sponsorValid, setSponsorValid] = useState<boolean | null>(null);
  const [sponsorChecking, setSponsorChecking] = useState(false);
  const [sponsorName, setSponsorName] = useState("");
  const sponsorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fadeIn = useRef(new Animated.Value(0)).current;
  const slideUp = useRef(new Animated.Value(50)).current;
  const tabIndicator = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeIn, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.spring(slideUp, { toValue: 0, tension: 40, friction: 8, useNativeDriver: true }),
    ]).start();
  }, []);

  const handleSponsorChange = useCallback((text: string) => {
    const upper = text.toUpperCase();
    setSponsorCode(upper);
    setSponsorValid(null);
    setSponsorName("");
    setSponsorChecking(false);
    if (sponsorTimerRef.current) clearTimeout(sponsorTimerRef.current);
    const trimmed = upper.trim();
    if (!trimmed || trimmed.length < 3) {
      return;
    }
    setSponsorChecking(true);
    sponsorTimerRef.current = setTimeout(async () => {
      try {
        const user = await Users.getByUniqueId(trimmed);
        if (user && !user.suspended) {
          setSponsorValid(true);
          setSponsorName(user.name || "");
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else {
          setSponsorValid(false);
          setSponsorName("");
        }
      } catch {
        setSponsorValid(null);
        setSponsorName("");
      } finally {
        setSponsorChecking(false);
      }
    }, 1000);
  }, []);

  function switchTab(tab: "login" | "signup") {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Animated.spring(tabIndicator, {
      toValue: tab === "login" ? 0 : 1,
      tension: 60,
      friction: 10,
      useNativeDriver: true,
    }).start();
    setActiveTab(tab);
    setError("");
  }

  function validate(): boolean {
    if (activeTab === "login") {
      if (!identifier.trim()) { setError("Please enter your email or phone number"); return false; }
      if (!password.trim() || password.length < 6) { setError("Password must be at least 6 characters"); return false; }
    } else {
      if (!name.trim()) { setError("Please enter your name"); return false; }
      if (!email.trim()) { setError("Please enter your email"); return false; }
      if (!/\S+@\S+\.\S+/.test(email.trim())) { setError("Please enter a valid email"); return false; }
      if (!phone.trim()) { setError("Please enter your phone number"); return false; }
      if (!/^\d{10,}$/.test(phone.trim().replace(/[^0-9]/g, ""))) { setError("Please enter a valid phone number (min 10 digits)"); return false; }
      if (!password.trim() || password.length < 6) { setError("Password must be at least 6 characters"); return false; }
    }
    return true;
  }

  async function handleSubmit() {
    setError("");
    if (!validate()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setLoading(true);
    try {
      if (activeTab === "login") {
        await login(identifier.trim(), password);
      } else {
        await signup(name.trim(), email.trim(), phone.trim().replace(/[^0-9]/g, ""), password, sponsorCode.trim() || undefined);
      }
      router.replace("/(tabs)");
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Something went wrong";
      setError(message);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  }

  const [resetModalVisible, setResetModalVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSending, setResetSending] = useState(false);

  function handleForgotPassword() {
    setResetEmail(identifier.includes("@") ? identifier : "");
    setResetModalVisible(true);
  }

  async function handleSendResetEmail() {
    if (!resetEmail.trim()) { Alert.alert("Error", "Please enter a valid email address."); return; }
    setResetSending(true);
    try {
      await sendPasswordResetEmail(firebaseAuth, resetEmail.trim());
      setResetModalVisible(false);
      Alert.alert("Success", "Password reset email sent! Check your inbox.");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to send password reset email. Please try again.";
      Alert.alert("Error", message);
    } finally {
      setResetSending(false);
    }
  }

  const C = {
    bg: isDark ? "#050505" : "#EEE5F5",
    card: isDark ? "rgba(18, 18, 18, 0.85)" : "rgba(255, 255, 255, 0.92)",
    cardBorder: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
    input: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
    inputFocusBorder: isDark ? "#14B8A6" : "#0D9488",
    border: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)",
    text: isDark ? "#F1F5F9" : "#0F172A",
    sub: isDark ? "#94A3B8" : "#64748B",
    muted: isDark ? "#64748B" : "#94A3B8",
    tint: isDark ? "#14B8A6" : "#0D9488",
    tintLight: isDark ? "#0F766E" : "#14B8A6",
    accent: isDark ? "#FB923C" : "#F97316",
    tabBg: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)",
    tabActive: isDark ? "#14B8A6" : "#0D9488",
    gradientStart: isDark ? "#0F766E" : "#0D9488",
    gradientEnd: isDark ? "#115E59" : "#0F766E",
  };

  const [tabContainerWidth, setTabContainerWidth] = useState(280);

  return (
    <View style={[styles.container, { backgroundColor: C.bg }]}>
      <LinearGradient
        colors={isDark
          ? ["#050505", "#0F0A28", "#1A0F30", "#050505"]
          : ["#EEE5F5", "#E8DEF8", "#D0BCFF", "#EEE5F5"]}
        style={StyleSheet.absoluteFill}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 1 }}
      />

      <View style={[styles.orb1, { backgroundColor: isDark ? "rgba(103,58,183,0.1)" : "rgba(149,117,205,0.12)" }]} />
      <View style={[styles.orb2, { backgroundColor: isDark ? "rgba(249,115,22,0.06)" : "rgba(249,115,22,0.06)" }]} />
      <View style={[styles.orb3, { backgroundColor: isDark ? "rgba(20,184,166,0.05)" : "rgba(13,148,136,0.03)" }]} />

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 16 + (Platform.OS === "web" ? 60 : 0), paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <Animated.View style={[styles.headerSection, { opacity: fadeIn }]}>
            <Image
              source={require("@/assets/images/icon.png")}
              style={styles.appLogo}
              contentFit="cover"
            />
            <Text style={[styles.brandName, { color: C.tint }]}>Powering Your Digital World.</Text>
          </Animated.View>

          <Animated.View style={[styles.titleSection, { opacity: fadeIn, transform: [{ translateY: slideUp }] }]}>
            <Text style={[styles.heading, { color: C.text }]}>
              {activeTab === "login" ? "Welcome\nBack" : "Create\nAccount"}
            </Text>
            <Text style={[styles.subtitle, { color: C.sub }]}>
              {activeTab === "login" ? "Sign in to your account" : "Start your journey with us"}
            </Text>
          </Animated.View>

          <Animated.View style={[styles.formCard, { backgroundColor: C.card, borderColor: C.cardBorder, opacity: fadeIn, transform: [{ translateY: slideUp }] }]}>
            {activeTab === "signup" && (
              <View style={[styles.bonusCard, { backgroundColor: isDark ? "rgba(20,184,166,0.08)" : "rgba(13,148,136,0.05)", borderColor: isDark ? "rgba(20,184,166,0.2)" : "rgba(13,148,136,0.15)" }]}>
                <View style={styles.bonusRow}>
                  <View style={[styles.bonusCoinCircle, { backgroundColor: isDark ? "rgba(20,184,166,0.15)" : "rgba(13,148,136,0.1)" }]}>
                    <Ionicons name="gift" size={16} color={C.tint} />
                  </View>
                  <View style={styles.bonusContent}>
                    <Text style={[styles.bonusTitle, { color: C.text }]}>Signup Bonus</Text>
                    <Text style={[styles.bonusDesc, { color: C.sub }]}>Enter DE ID to claim your bonus</Text>
                  </View>
                  <View style={[styles.bonusAmountWrap, { backgroundColor: isDark ? "rgba(20,184,166,0.15)" : "rgba(13,148,136,0.08)" }]}>
                    <Text style={[styles.bonusAmount, { color: C.tint }]}>{"\u20B9"}10</Text>
                  </View>
                </View>
              </View>
            )}

            <View
              style={[styles.tabContainer, { backgroundColor: C.tabBg }]}
              onLayout={(e) => setTabContainerWidth(e.nativeEvent.layout.width)}
            >
              <Animated.View
                style={[
                  styles.tabSlider,
                  {
                    backgroundColor: C.tabActive,
                    transform: [{
                      translateX: tabIndicator.interpolate({
                        inputRange: [0, 1],
                        outputRange: [4, tabContainerWidth / 2],
                      }),
                    }],
                    width: tabContainerWidth / 2 - 8,
                  },
                ]}
              />
              <Pressable style={styles.tabButton} onPress={() => switchTab("login")}>
                <Text style={[styles.tabText, { color: activeTab === "login" ? "#FFFFFF" : C.sub }]}>Sign In</Text>
              </Pressable>
              <Pressable style={styles.tabButton} onPress={() => switchTab("signup")}>
                <Text style={[styles.tabText, { color: activeTab === "signup" ? "#FFFFFF" : C.sub }]}>Sign Up</Text>
              </Pressable>
            </View>

            <View style={styles.fieldsContainer}>
              {activeTab === "signup" && (
                <>
                  <AuthInput
                    icon="person-outline"
                    placeholder="Full name"
                    value={name}
                    onChangeText={setName}
                    autoCapitalize="words"
                    colors={C}
                  />
                  <AuthInput
                    icon="mail-outline"
                    placeholder="Email address"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    colors={C}
                  />
                  <AuthInput
                    icon="call-outline"
                    placeholder="Phone number"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    colors={C}
                  />
                  <AuthInput
                    icon="people-outline"
                    placeholder="DE ID (optional)"
                    value={sponsorCode}
                    onChangeText={handleSponsorChange}
                    autoCapitalize="characters"
                    colors={C}
                  />
                  <View style={{ minHeight: sponsorCode.trim().length >= 3 ? 24 : 0 }}>
                    {sponsorCode.trim().length >= 3 && sponsorChecking && (
                      <View style={styles.sponsorStatus}>
                        <ActivityIndicator size="small" color={C.muted} />
                      </View>
                    )}
                    {sponsorCode.trim().length >= 3 && !sponsorChecking && sponsorValid === false && (
                      <View style={styles.sponsorStatus}>
                        <View style={styles.sponsorValidRow}>
                          <Ionicons name="close-circle" size={14} color="#EF4444" />
                          <Text style={[styles.sponsorValidText, { color: "#EF4444" }]}>Invalid DE ID</Text>
                        </View>
                      </View>
                    )}
                    {sponsorValid === true && sponsorCode.trim().length > 0 && (
                      <View style={[styles.bonusSponsorRow, { backgroundColor: isDark ? "rgba(16,185,129,0.1)" : "rgba(16,185,129,0.06)", borderColor: isDark ? "rgba(16,185,129,0.2)" : "rgba(16,185,129,0.15)" }]}>
                        <Ionicons name="checkmark-circle" size={14} color="#10B981" />
                        <Text style={[styles.bonusSponsorText, { color: "#10B981" }]}>
                          {"\u20B9"}10 Referral Bonus Applied {sponsorName ? `(${sponsorName})` : ""}
                        </Text>
                      </View>
                    )}
                  </View>
                </>
              )}

              {activeTab === "login" && (
                <AuthInput
                  icon="person-outline"
                  placeholder="Email or phone"
                  value={identifier}
                  onChangeText={setIdentifier}
                  autoCapitalize="none"
                  colors={C}
                />
              )}

              <View style={[
                styles.inputRow,
                { backgroundColor: C.input, borderColor: passwordFocused ? C.inputFocusBorder : C.border },
                passwordFocused && styles.inputRowFocused,
              ]}>
                <Ionicons name="lock-closed-outline" size={18} color={passwordFocused ? C.inputFocusBorder : C.muted} style={styles.inputIcon} />
                <TextInput
                  style={[styles.inputText, { color: C.text }]}
                  placeholder="Password"
                  placeholderTextColor={C.muted}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                />
                <Pressable onPress={() => setShowPassword(!showPassword)} hitSlop={12} style={styles.eyeButton}>
                  <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={18} color={C.muted} />
                </Pressable>
              </View>

              {activeTab === "login" && (
                <Pressable onPress={handleForgotPassword} style={styles.forgotRow}>
                  <Text style={[styles.forgotText, { color: C.tint }]}>Forgot password?</Text>
                </Pressable>
              )}
            </View>

            {!!error && (
              <View style={styles.errorContainer}>
                <View style={styles.errorIconWrap}>
                  <Ionicons name="alert-circle" size={16} color="#FFF" />
                </View>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <Pressable
              style={({ pressed }) => [styles.ctaButton, pressed && { transform: [{ scale: 0.98 }] }]}
              onPress={handleSubmit}
              disabled={loading}
            >
              <LinearGradient
                colors={loading ? ["#475569", "#475569"] : [C.gradientStart, C.gradientEnd]}
                style={styles.ctaGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.ctaText}>
                      {activeTab === "login" ? "Sign In" : "Create Account"}
                    </Text>
                    <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
                  </>
                )}
              </LinearGradient>
            </Pressable>

            <Pressable style={styles.switchRow} onPress={() => switchTab(activeTab === "login" ? "signup" : "login")}>
              <Text style={[styles.switchLabel, { color: C.sub }]}>
                {activeTab === "login" ? "Don\u0027t have an account? " : "Already have an account? "}
              </Text>
              <Text style={[styles.switchAction, { color: C.tint }]}>
                {activeTab === "login" ? "Sign Up" : "Sign In"}
              </Text>
            </Pressable>
          </Animated.View>

          <View style={styles.footer}>
            <View style={[styles.footerDivider, { backgroundColor: C.border }]} />
            <View style={styles.footerContent}>
              <View style={styles.footerItem}>
                <Ionicons name="shield-checkmark" size={13} color="#10B981" />
                <Text style={[styles.footerText, { color: C.muted }]}>Secure & Encrypted</Text>
              </View>
              <View style={[styles.footerDot, { backgroundColor: C.muted }]} />
              <View style={styles.footerItem}>
                <Text style={{ fontSize: 11 }}>🇮🇳</Text>
                <Text style={[styles.footerText, { color: C.muted }]}>Made in India</Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={resetModalVisible} transparent animationType="fade" onRequestClose={() => setResetModalVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setResetModalVisible(false)}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <Pressable style={[styles.modalCard, { backgroundColor: isDark ? "rgba(18,18,18,0.95)" : "rgba(255,255,255,0.97)", borderColor: C.cardBorder }]} onPress={() => {}}>
              <View style={[styles.modalIconCircle, { backgroundColor: isDark ? "rgba(20,184,166,0.12)" : "rgba(13,148,136,0.08)" }]}>
                <Ionicons name="key-outline" size={26} color={C.tint} />
              </View>
              <Text style={[styles.modalTitle, { color: C.text }]}>Reset Password</Text>
              <Text style={[styles.modalDesc, { color: C.sub }]}>Enter your email and we will send you a link to reset your password.</Text>
              <View style={[styles.modalInputWrap, { backgroundColor: C.input, borderColor: C.border }]}>
                <Ionicons name="mail-outline" size={18} color={C.muted} style={{ marginLeft: 14 }} />
                <TextInput
                  style={[styles.modalInput, { color: C.text }]}
                  placeholder="Email address"
                  placeholderTextColor={C.muted}
                  value={resetEmail}
                  onChangeText={setResetEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  editable={!resetSending}
                />
              </View>
              <View style={styles.modalActions}>
                <Pressable style={[styles.modalCancelBtn, { borderColor: C.border }]} onPress={() => setResetModalVisible(false)}>
                  <Text style={[styles.modalCancelText, { color: C.sub }]}>Cancel</Text>
                </Pressable>
                <Pressable style={[styles.modalSendBtn, { backgroundColor: C.tint }, resetSending && { opacity: 0.6 }]} onPress={handleSendResetEmail} disabled={resetSending}>
                  {resetSending ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.modalSendText}>Send Link</Text>
                  )}
                </Pressable>
              </View>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>
    </View>
  );
}

interface AuthInputColors {
  input: string;
  inputFocusBorder: string;
  border: string;
  muted: string;
  text: string;
}

interface AuthInputProps extends Omit<React.ComponentProps<typeof TextInput>, "style" | "placeholderTextColor" | "onFocus" | "onBlur"> {
  icon: keyof typeof Ionicons.glyphMap;
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  colors: AuthInputColors;
}

function AuthInput({ icon, placeholder, value, onChangeText, colors, ...rest }: AuthInputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[
      styles.inputRow,
      { backgroundColor: colors.input, borderColor: focused ? colors.inputFocusBorder : colors.border },
      focused && styles.inputRowFocused,
    ]}>
      <Ionicons name={icon} size={18} color={focused ? colors.inputFocusBorder : colors.muted} style={styles.inputIcon} />
      <TextInput
        style={[styles.inputText, { color: colors.text }]}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  orb1: {
    position: "absolute",
    top: -80,
    right: -60,
    width: 220,
    height: 220,
    borderRadius: 110,
  },
  orb2: {
    position: "absolute",
    bottom: 100,
    left: -80,
    width: 200,
    height: 200,
    borderRadius: 100,
  },
  orb3: {
    position: "absolute",
    top: "40%",
    right: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  headerSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 32,
  },
  appLogo: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  brandName: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 0.3,
  },
  titleSection: {
    marginBottom: 18,
  },
  heading: {
    fontSize: 28,
    fontFamily: "Inter_700Bold",
    lineHeight: 34,
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    lineHeight: 22,
  },
  formCard: {
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    gap: 16,
  },
  bonusCard: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  bonusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  bonusCoinCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  bonusContent: {
    flex: 1,
    gap: 1,
  },
  bonusTitle: {
    fontSize: 13,
    fontFamily: "Inter_700Bold",
  },
  bonusDesc: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  bonusAmountWrap: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  bonusAmount: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  bonusSponsorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  bonusSponsorText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  sponsorStatus: {
    marginTop: 6,
    paddingHorizontal: 4,
  },
  sponsorValidRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  sponsorValidText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    color: "#10B981",
  },
  tabContainer: {
    flexDirection: "row",
    borderRadius: 14,
    padding: 4,
    position: "relative",
  },
  tabSlider: {
    position: "absolute",
    top: 4,
    height: "100%",
    borderRadius: 11,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    zIndex: 1,
  },
  tabText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  fieldsContainer: {
    gap: 12,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    height: 54,
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 2,
  },
  inputRowFocused: {
    borderWidth: 1.5,
  },
  inputIcon: {
    marginLeft: 14,
    marginRight: 10,
  },
  inputText: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    paddingRight: 14,
  },
  eyeButton: {
    paddingHorizontal: 14,
    height: "100%",
    justifyContent: "center",
  },
  forgotRow: {
    alignSelf: "flex-end",
    paddingVertical: 2,
  },
  forgotText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#DC2626",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  errorIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  errorText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    color: "#FFFFFF",
    flex: 1,
    lineHeight: 18,
  },
  ctaButton: {
    borderRadius: 16,
    overflow: "hidden",
  },
  ctaGradient: {
    height: 56,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  ctaText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
    color: "#FFFFFF",
    letterSpacing: 0.3,
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  switchLabel: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  switchAction: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
  footer: {
    marginTop: 24,
    paddingBottom: 8,
  },
  footerDivider: {
    height: 1,
    marginBottom: 16,
    opacity: 0.5,
  },
  footerContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  footerItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  footerText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  footerDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalCard: {
    width: "100%",
    maxWidth: 400,
    borderRadius: 24,
    padding: 28,
    borderWidth: 1,
    gap: 4,
  },
  modalIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
    marginBottom: 6,
  },
  modalDesc: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  modalInputWrap: {
    flexDirection: "row",
    alignItems: "center",
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    marginBottom: 20,
    gap: 8,
  },
  modalInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    paddingRight: 14,
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: "center",
  },
  modalCancelText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  modalSendBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  modalSendText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#FFFFFF",
  },
});
