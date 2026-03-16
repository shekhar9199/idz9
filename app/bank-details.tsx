import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Pressable,
  TextInput,
  Platform,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/useTheme";
import { Users } from "@/lib/firestore";

export default function BankDetailsScreen() {
  const { colors, isDark } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const topPadding = Platform.OS === "web" ? 60 : insets.top;

  const [accountName, setAccountName] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [pan, setPan] = useState("");
  const [dob, setDob] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [verified, setVerified] = useState(false);
  const [editing, setEditing] = useState(false);
  const [hasSavedDetails, setHasSavedDetails] = useState(false);
  const [editRequested, setEditRequested] = useState(false);
  const [editReason, setEditReason] = useState("");
  const [editAllowed, setEditAllowed] = useState(false);
  const [bankRejected, setBankRejected] = useState(false);
  const [bankRejectedMessage, setBankRejectedMessage] = useState("");
  const [panVerified, setPanVerified] = useState(false);
  const [panRejected, setPanRejected] = useState(false);
  const [panRejectedMessage, setPanRejectedMessage] = useState("");
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [requestReason, setRequestReason] = useState("");
  const [submittingRequest, setSubmittingRequest] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    Users.getById(user.id).then((profile) => {
      if (profile) {
        setAccountName(profile.bankAccountName || "");
        setBankName(profile.bankName || "");
        setAccountNumber(profile.bankAccountNumber || "");
        setConfirmAccountNumber(profile.bankAccountNumber || "");
        setIfsc(profile.bankIfsc || "");
        setPan(profile.bankPan || "");
        setDob(profile.bankDob || "");
        setVerified(profile.bankVerified || false);
        setEditRequested(profile.bankEditRequested || false);
        setEditReason(profile.bankEditReason || "");
        setEditAllowed(profile.bankEditAllowed || false);
        setBankRejected(profile.bankRejected || false);
        setBankRejectedMessage(profile.bankRejectedMessage || "");
        setPanVerified(profile.panVerified || false);
        setPanRejected(profile.panRejected || false);
        setPanRejectedMessage(profile.panRejectedMessage || "");
        if (profile.bankAccountName && profile.bankAccountNumber) {
          setHasSavedDetails(true);
        }
      }
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [user?.id]);

  function formatAccNum(num: string) {
    return num.replace(/(.{4})/g, "$1  ").trim();
  }

  async function handleSave() {
    if (!accountName.trim()) { Alert.alert("Required", "Please enter account holder name."); return; }
    if (!bankName.trim()) { Alert.alert("Required", "Please enter bank name."); return; }
    if (!accountNumber.trim()) { Alert.alert("Required", "Please enter account number."); return; }
    if (accountNumber.trim() !== confirmAccountNumber.trim()) { Alert.alert("Mismatch", "Account numbers do not match."); return; }
    if (!ifsc.trim()) { Alert.alert("Required", "Please enter IFSC code."); return; }
    if (ifsc.trim().length !== 11) { Alert.alert("Invalid", "IFSC code must be 11 characters."); return; }
    if (pan.trim() && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan.trim().toUpperCase())) { Alert.alert("Invalid", "Please enter a valid PAN number (e.g. ABCDE1234F)."); return; }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSaving(true);
    try {
      await Users.update(user!.id, {
        bankAccountName: accountName.trim(),
        bankName: bankName.trim(),
        bankAccountNumber: accountNumber.trim(),
        bankIfsc: ifsc.trim().toUpperCase(),
        bankPan: pan.trim().toUpperCase(),
        bankDob: dob.trim(),
        bankVerified: false,
        bankEditRequested: false,
        bankEditReason: "",
        bankEditAllowed: false,
        bankRejected: false,
        bankRejectedMessage: "",
        panVerified: false,
        panRejected: false,
        panRejectedMessage: "",
      });
      setSaved(true);
      setVerified(false);
      setEditRequested(false);
      setEditReason("");
      setEditAllowed(false);
      setBankRejected(false);
      setBankRejectedMessage("");
      setPanVerified(false);
      setPanRejected(false);
      setPanRejectedMessage("");
      setHasSavedDetails(true);
      setEditing(false);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      Alert.alert("Error", "Failed to save account details. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function handleEditBankPress() {
    if (editAllowed || bankRejected) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setConfirmAccountNumber(accountNumber);
      setEditing(true);
      return;
    }
    if (!verified) {
      Alert.alert("Not Verified", "Your bank details are pending verification. Please wait for admin to verify them first.");
      return;
    }
    if (editRequested) {
      Alert.alert("Request Pending", "Your edit request is already pending. Admin will review it shortly.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRequestReason("");
    setShowRequestModal(true);
  }

  function handleEditPanPress() {
    if (editAllowed || panRejected) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setEditing(true);
      return;
    }
    if (!panVerified && pan) {
      Alert.alert("Not Verified", "Your PAN card is pending verification. Please wait for admin to verify it first.");
      return;
    }
    if (editRequested) {
      Alert.alert("Request Pending", "Your edit request is already pending. Admin will review it shortly.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRequestReason("");
    setShowRequestModal(true);
  }

  async function handleSubmitEditRequest() {
    if (!requestReason.trim()) {
      Alert.alert("Required", "Please provide a reason for editing your account details.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSubmittingRequest(true);
    try {
      await Users.update(user!.id, {
        bankEditRequested: true,
        bankEditReason: requestReason.trim(),
        bankEditAllowed: false,
      });
      setEditRequested(true);
      setEditReason(requestReason.trim());
      setEditAllowed(false);
      setShowRequestModal(false);
      Alert.alert("Request Sent", "Your edit request has been sent to admin for review.");
    } catch (e) {
      Alert.alert("Error", "Failed to submit request. Please try again.");
    } finally {
      setSubmittingRequest(false);
    }
  }

  const showCard = hasSavedDetails && !editing;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 10, backgroundColor: colors.background, borderBottomColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }]}>
        <Pressable onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); if (editing) { setEditing(false); } else { router.back(); } }} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Account Details</Text>
        <View style={{ width: 36 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {loading ? (
            <ActivityIndicator size="large" color={colors.tint} style={{ marginTop: 60 }} />
          ) : showCard ? (
            <>
              <View style={[styles.bankCardOuter, { shadowColor: isDark ? "#0f3460" : "#6366F1" }]}>
                <LinearGradient
                  colors={isDark ? ["#1a1a2e", "#16213e", "#0f3460"] : ["#4338CA", "#6366F1", "#818CF8"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.bankCard}
                >
                  <View style={styles.cardCircle1} />
                  <View style={styles.cardCircle2} />
                  <View style={styles.cardCircle3} />

                  <View style={styles.bankCardTopRow}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <View style={styles.bankCardChip}>
                        <View style={styles.chipInner}>
                          <View style={[styles.chipLineH, { top: "30%" }]} />
                          <View style={[styles.chipLineH, { top: "60%" }]} />
                          <View style={[styles.chipLineV, { left: "50%" }]} />
                        </View>
                      </View>
                      <View style={styles.contactlessIcon}>
                        <Ionicons name="wifi" size={16} color="rgba(255,255,255,0.35)" style={{ transform: [{ rotate: "90deg" }] }} />
                      </View>
                    </View>
                    {verified ? (
                      <View style={styles.verifiedBadge}>
                        <Ionicons name="shield-checkmark" size={12} color="#34D399" />
                        <Text style={styles.verifiedText}>Verified</Text>
                      </View>
                    ) : bankRejected ? (
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: "rgba(239,68,68,0.2)" }}>
                        <Ionicons name="close-circle" size={12} color="#EF4444" />
                        <Text style={{ fontSize: 10, fontFamily: "Inter_600SemiBold", color: "#EF4444" }}>Rejected</Text>
                      </View>
                    ) : (
                      <View style={styles.pendingBadge}>
                        <Ionicons name="time-outline" size={12} color="#FBBF24" />
                        <Text style={styles.pendingText}>Pending</Text>
                      </View>
                    )}
                  </View>

                  <View style={styles.bankCardAccSection}>
                    <Text style={styles.bankCardAccLabel}>ACCOUNT NUMBER</Text>
                    <Text style={styles.bankCardAccNum} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{formatAccNum(accountNumber)}</Text>
                  </View>

                  <View style={styles.bankCardDetailsRow}>
                    <View style={{ flex: 1, marginRight: 12 }}>
                      <Text style={styles.bankCardDetailLabel}>ACCOUNT HOLDER</Text>
                      <Text style={styles.bankCardDetailValue} numberOfLines={1}>{accountName.toUpperCase()}</Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={styles.bankCardDetailLabel}>IFSC</Text>
                      <Text style={styles.bankCardDetailValue}>{ifsc}</Text>
                    </View>
                  </View>

                  <View style={styles.bankCardDivider} />

                  <View style={styles.bankCardBankRow}>
                    <Ionicons name="business-outline" size={14} color="rgba(255,255,255,0.5)" />
                    <Text style={styles.bankCardBankName}>{bankName.toUpperCase()}</Text>
                    <View style={{ flex: 1 }} />
                    <Text style={{ fontSize: 10, fontFamily: "Inter_500Medium", color: "rgba(255,255,255,0.25)", letterSpacing: 1 }}>SAVINGS</Text>
                  </View>
                </LinearGradient>
              </View>

              {!!pan && (
                <View style={[styles.bankCardOuter, { shadowColor: isDark ? "#4A1A8A" : "#7C3AED" }]}>
                  <LinearGradient
                    colors={isDark ? ["#1B1B3A", "#2D1B69", "#4A1A8A"] : ["#7C3AED", "#8B5CF6", "#A78BFA"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.bankCard, { paddingVertical: 20 }]}
                  >
                    <View style={[styles.cardCircle1, { backgroundColor: "rgba(139,92,246,0.12)" }]} />
                    <View style={[styles.cardCircle2, { backgroundColor: "rgba(139,92,246,0.08)" }]} />

                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.1)", alignItems: "center", justifyContent: "center" }}>
                          <Ionicons name="document-text" size={18} color="rgba(255,255,255,0.7)" />
                        </View>
                        <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: "rgba(255,255,255,0.7)", letterSpacing: 1 }}>PAN CARD</Text>
                      </View>
                      {panVerified ? (
                        <View style={styles.verifiedBadge}>
                          <Ionicons name="shield-checkmark" size={12} color="#34D399" />
                          <Text style={styles.verifiedText}>Verified</Text>
                        </View>
                      ) : panRejected ? (
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: "rgba(239,68,68,0.2)" }}>
                          <Ionicons name="close-circle" size={12} color="#EF4444" />
                          <Text style={{ fontSize: 10, fontFamily: "Inter_600SemiBold", color: "#EF4444" }}>Rejected</Text>
                        </View>
                      ) : (
                        <View style={styles.pendingBadge}>
                          <Ionicons name="time-outline" size={12} color="#FBBF24" />
                          <Text style={styles.pendingText}>Pending</Text>
                        </View>
                      )}
                    </View>

                    <Text style={{ fontSize: 10, fontFamily: "Inter_500Medium", color: "rgba(255,255,255,0.4)", letterSpacing: 1.5, marginBottom: 4 }}>PAN NUMBER</Text>
                    <Text style={{ fontSize: 22, fontFamily: "Inter_700Bold", color: "#FFF", letterSpacing: 3, marginBottom: 16 }}>{pan}</Text>

                    <View style={[styles.bankCardDivider, { backgroundColor: "rgba(139,92,246,0.25)" }]} />

                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 }}>
                      <View style={{ flex: 1, marginRight: 12 }}>
                        <Text style={{ fontSize: 10, fontFamily: "Inter_500Medium", color: "rgba(255,255,255,0.4)", letterSpacing: 1 }}>NAME</Text>
                        <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: "rgba(255,255,255,0.85)", marginTop: 2 }} numberOfLines={1}>{accountName.toUpperCase()}</Text>
                      </View>
                      {!!dob && (
                        <View style={{ alignItems: "flex-end" }}>
                          <Text style={{ fontSize: 10, fontFamily: "Inter_500Medium", color: "rgba(255,255,255,0.4)", letterSpacing: 1 }}>DOB</Text>
                          <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: "rgba(255,255,255,0.85)", marginTop: 2 }}>{dob}</Text>
                        </View>
                      )}
                    </View>
                    <View style={{ alignItems: "flex-end", marginTop: 8 }}>
                      <Text style={{ fontSize: 10, fontFamily: "Inter_500Medium", color: "rgba(255,255,255,0.2)", letterSpacing: 1 }}>INCOME TAX DEPT.</Text>
                    </View>
                  </LinearGradient>
                </View>
              )}

              {verified ? (
                <View style={[styles.statusCard, { backgroundColor: isDark ? "#052E16" : "#F0FDF4", borderColor: isDark ? "#16A34A30" : "#22C55E30" }]}>
                  <Ionicons name="checkmark-circle" size={18} color="#22C55E" />
                  <Text style={{ flex: 1, fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#22C55E" }}>Bank Account Verified</Text>
                </View>
              ) : bankRejected ? (
                <View style={[styles.statusCard, { backgroundColor: isDark ? "#1C1917" : "#FEF2F2", borderColor: isDark ? "#7F1D1D30" : "#EF444430" }]}>
                  <Ionicons name="close-circle" size={18} color="#EF4444" />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#EF4444" }}>Bank Details Rejected</Text>
                    <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: isDark ? "#FCA5A5" : "#991B1B", marginTop: 2 }}>
                      {bankRejectedMessage || "Please enter correct information"}
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={[styles.statusCard, { backgroundColor: isDark ? "#1C1917" : "#FFFBEB", borderColor: isDark ? "#92400E30" : "#F59E0B30" }]}>
                  <Ionicons name="hourglass-outline" size={18} color="#F59E0B" />
                  <Text style={{ flex: 1, fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#F59E0B" }}>Bank Verification Pending</Text>
                </View>
              )}

              <Pressable
                style={({ pressed }) => [styles.editBtn, {
                  backgroundColor: (editAllowed || bankRejected)
                    ? (isDark ? "#065F46" : "#D1FAE5")
                    : (isDark ? "#1F2937" : "#F3F4F6"),
                  opacity: pressed ? 0.7 : 1,
                  marginBottom: 20,
                }]}
                onPress={handleEditBankPress}
              >
                <Ionicons
                  name={(editAllowed || bankRejected) ? "create-outline" : (verified ? "lock-closed-outline" : (editRequested ? "hourglass-outline" : "time-outline"))}
                  size={16}
                  color={(editAllowed || bankRejected) ? (isDark ? "#34D399" : "#059669") : colors.textSecondary}
                />
                <Text style={[styles.editBtnText, { color: (editAllowed || bankRejected) ? (isDark ? "#34D399" : "#059669") : colors.textSecondary }]}>
                  {(editAllowed || bankRejected) ? "Edit Bank Details" : (verified ? "Request to Edit Bank" : (editRequested ? "Edit Request Pending..." : "Pending Verification"))}
                </Text>
              </Pressable>

              {!!pan && (
                <>
                  {panVerified ? (
                    <View style={[styles.statusCard, { backgroundColor: isDark ? "#052E16" : "#F0FDF4", borderColor: isDark ? "#16A34A30" : "#22C55E30" }]}>
                      <Ionicons name="checkmark-circle" size={18} color="#22C55E" />
                      <Text style={{ flex: 1, fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#22C55E" }}>PAN Card Verified</Text>
                    </View>
                  ) : panRejected ? (
                    <View style={[styles.statusCard, { backgroundColor: isDark ? "#1C1917" : "#FEF2F2", borderColor: isDark ? "#7F1D1D30" : "#EF444430" }]}>
                      <Ionicons name="close-circle" size={18} color="#EF4444" />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#EF4444" }}>PAN Card Rejected</Text>
                        <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: isDark ? "#FCA5A5" : "#991B1B", marginTop: 2 }}>
                          {panRejectedMessage || "Please enter correct PAN information"}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <View style={[styles.statusCard, { backgroundColor: isDark ? "#1C1917" : "#FFFBEB", borderColor: isDark ? "#92400E30" : "#F59E0B30" }]}>
                      <Ionicons name="hourglass-outline" size={18} color="#F59E0B" />
                      <Text style={{ flex: 1, fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#F59E0B" }}>PAN Verification Pending</Text>
                    </View>
                  )}

                  <Pressable
                    style={({ pressed }) => [styles.editBtn, {
                      backgroundColor: (editAllowed || panRejected)
                        ? (isDark ? "#065F46" : "#D1FAE5")
                        : (isDark ? "#1F2937" : "#F3F4F6"),
                      opacity: pressed ? 0.7 : 1,
                    }]}
                    onPress={handleEditPanPress}
                  >
                    <Ionicons
                      name={(editAllowed || panRejected) ? "create-outline" : (panVerified ? "lock-closed-outline" : (editRequested ? "hourglass-outline" : "time-outline"))}
                      size={16}
                      color={(editAllowed || panRejected) ? (isDark ? "#34D399" : "#059669") : colors.textSecondary}
                    />
                    <Text style={[styles.editBtnText, { color: (editAllowed || panRejected) ? (isDark ? "#34D399" : "#059669") : colors.textSecondary }]}>
                      {(editAllowed || panRejected) ? "Edit PAN Details" : (panVerified ? "Request to Edit PAN" : (editRequested ? "Edit Request Pending..." : "Pending Verification"))}
                    </Text>
                  </Pressable>
                </>
              )}

              {editRequested && !editAllowed && (
                <View style={[styles.statusCard, { backgroundColor: isDark ? "#1E1B4B" : "#EEF2FF", borderColor: isDark ? "#4338CA30" : "#6366F130", marginTop: 10 }]}>
                  <Ionicons name="mail-outline" size={18} color="#6366F1" />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#6366F1" }}>Edit Request Pending</Text>
                    <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: isDark ? "#A5B4FC" : "#3730A3", marginTop: 2, fontStyle: "italic" }}>
                      Reason: "{editReason}"
                    </Text>
                  </View>
                </View>
              )}

              {editAllowed && (
                <View style={[styles.statusCard, { backgroundColor: isDark ? "#052E16" : "#F0FDF4", borderColor: isDark ? "#16A34A30" : "#22C55E30", marginTop: 10 }]}>
                  <Ionicons name="checkmark-done-circle" size={18} color="#22C55E" />
                  <Text style={{ flex: 1, fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#22C55E" }}>Edit Approved — You can now update your details</Text>
                </View>
              )}
            </>
          ) : (
            <>
              <View style={[styles.infoCard, { backgroundColor: isDark ? "#0F1A2E" : "#FFF7ED", borderColor: isDark ? "#92400E40" : "#F59E0B30" }]}>
                <Ionicons name="shield-checkmark" size={20} color="#F59E0B" />
                <Text style={[styles.infoText, { color: isDark ? "#FCD34D" : "#92400E" }]}>
                  Your account details are securely stored and used only for withdrawals.
                </Text>
              </View>

              <View style={[styles.formSectionCard, { backgroundColor: isDark ? "#111827" : "#FFF", borderColor: isDark ? "#1F293780" : "#E5E7EB" }]}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 }}>
                  <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: isDark ? "#1E3A5F" : "#DBEAFE", alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name="card-outline" size={18} color={isDark ? "#60A5FA" : "#2563EB"} />
                  </View>
                  <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: colors.text }}>Bank Account Details</Text>
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Account Holder Name</Text>
                <View style={[styles.inputWrap, { backgroundColor: isDark ? "#0D1117" : "#F9FAFB", borderColor: isDark ? "#1F2937" : "#E5E7EB" }]}>
                  <Ionicons name="person-outline" size={18} color={colors.textSecondary} style={styles.inputIcon} />
                  <TextInput style={[styles.input, { color: colors.text }]} placeholder="Enter account holder name" placeholderTextColor={colors.textSecondary} value={accountName} onChangeText={setAccountName} autoCapitalize="words" />
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Bank Name</Text>
                <View style={[styles.inputWrap, { backgroundColor: isDark ? "#0D1117" : "#F9FAFB", borderColor: isDark ? "#1F2937" : "#E5E7EB" }]}>
                  <Ionicons name="business-outline" size={18} color={colors.textSecondary} style={styles.inputIcon} />
                  <TextInput style={[styles.input, { color: colors.text }]} placeholder="Enter bank name" placeholderTextColor={colors.textSecondary} value={bankName} onChangeText={setBankName} autoCapitalize="words" />
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Account Number</Text>
                <View style={[styles.inputWrap, { backgroundColor: isDark ? "#0D1117" : "#F9FAFB", borderColor: isDark ? "#1F2937" : "#E5E7EB" }]}>
                  <Ionicons name="card-outline" size={18} color={colors.textSecondary} style={styles.inputIcon} />
                  <TextInput style={[styles.input, { color: colors.text }]} placeholder="Enter account number" placeholderTextColor={colors.textSecondary} value={accountNumber} onChangeText={setAccountNumber} keyboardType="number-pad" />
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Confirm Account Number</Text>
                <View style={[styles.inputWrap, { backgroundColor: isDark ? "#0D1117" : "#F9FAFB", borderColor: isDark ? "#1F2937" : "#E5E7EB" }]}>
                  <Ionicons name="card-outline" size={18} color={colors.textSecondary} style={styles.inputIcon} />
                  <TextInput style={[styles.input, { color: colors.text }]} placeholder="Re-enter account number" placeholderTextColor={colors.textSecondary} value={confirmAccountNumber} onChangeText={setConfirmAccountNumber} keyboardType="number-pad" />
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>IFSC Code</Text>
                <View style={[styles.inputWrap, { backgroundColor: isDark ? "#0D1117" : "#F9FAFB", borderColor: isDark ? "#1F2937" : "#E5E7EB" }]}>
                  <Ionicons name="code-outline" size={18} color={colors.textSecondary} style={styles.inputIcon} />
                  <TextInput style={[styles.input, { color: colors.text }]} placeholder="Enter IFSC code (e.g. SBIN0001234)" placeholderTextColor={colors.textSecondary} value={ifsc} onChangeText={(t) => setIfsc(t.toUpperCase())} autoCapitalize="characters" maxLength={11} />
                </View>
              </View>

              <View style={[styles.formSectionCard, { backgroundColor: isDark ? "#111827" : "#FFF", borderColor: isDark ? "#1F293780" : "#E5E7EB" }]}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 16 }}>
                  <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: isDark ? "#2D1B69" : "#EDE9FE", alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name="document-text-outline" size={18} color={isDark ? "#A78BFA" : "#7C3AED"} />
                  </View>
                  <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: colors.text }}>PAN Card Details</Text>
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>PAN Number</Text>
                <View style={[styles.inputWrap, { backgroundColor: isDark ? "#0D1117" : "#F9FAFB", borderColor: isDark ? "#1F2937" : "#E5E7EB" }]}>
                  <Ionicons name="document-text-outline" size={18} color={colors.textSecondary} style={styles.inputIcon} />
                  <TextInput style={[styles.input, { color: colors.text }]} placeholder="Enter PAN number (e.g. ABCDE1234F)" placeholderTextColor={colors.textSecondary} value={pan} onChangeText={(t) => setPan(t.toUpperCase())} autoCapitalize="characters" maxLength={10} />
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Date of Birth</Text>
                <View style={[styles.inputWrap, { backgroundColor: isDark ? "#0D1117" : "#F9FAFB", borderColor: isDark ? "#1F2937" : "#E5E7EB" }]}>
                  <Ionicons name="calendar-outline" size={18} color={colors.textSecondary} style={styles.inputIcon} />
                  <TextInput style={[styles.input, { color: colors.text }]} placeholder="DD/MM/YYYY" placeholderTextColor={colors.textSecondary} value={dob} onChangeText={(t) => {
                    const cleaned = t.replace(/[^0-9]/g, "");
                    let formatted = cleaned;
                    if (cleaned.length > 2) formatted = cleaned.slice(0, 2) + "/" + cleaned.slice(2);
                    if (cleaned.length > 4) formatted = cleaned.slice(0, 2) + "/" + cleaned.slice(2, 4) + "/" + cleaned.slice(4, 8);
                    setDob(formatted);
                  }} keyboardType="number-pad" maxLength={10} />
                </View>
              </View>

              <Pressable
                style={({ pressed }) => [styles.saveBtn, { opacity: pressed ? 0.85 : 1, backgroundColor: saved ? "#22C55E" : "#F59E0B" }]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <>
                    <Ionicons name={saved ? "checkmark-circle" : "save-outline"} size={18} color="#FFF" />
                    <Text style={styles.saveBtnText}>{saved ? "Saved!" : "Save Account Details"}</Text>
                  </>
                )}
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={showRequestModal} transparent animationType="fade">
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <Pressable style={styles.modalOverlay} onPress={() => setShowRequestModal(false)}>
            <Pressable style={[styles.modalContent, { backgroundColor: isDark ? "#1F2937" : "#FFF" }]} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalHeader}>
                <Ionicons name="create-outline" size={24} color="#F59E0B" />
                <Text style={[styles.modalTitle, { color: colors.text }]}>Request to Edit</Text>
              </View>
              <Text style={[styles.modalDesc, { color: colors.textSecondary }]}>
                Please provide a reason why you need to edit your verified account details. Admin will review your request.
              </Text>
              <TextInput
                style={[styles.reasonInput, {
                  color: colors.text,
                  backgroundColor: isDark ? "#111827" : "#F9FAFB",
                  borderColor: isDark ? "#374151" : "#E5E7EB",
                }]}
                placeholder="e.g. Changed account, Wrong IFSC entered..."
                placeholderTextColor={colors.textSecondary}
                value={requestReason}
                onChangeText={setRequestReason}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
              <View style={styles.modalActions}>
                <Pressable
                  style={({ pressed }) => [styles.modalCancelBtn, { backgroundColor: isDark ? "#374151" : "#F3F4F6", opacity: pressed ? 0.7 : 1 }]}
                  onPress={() => setShowRequestModal(false)}
                >
                  <Text style={[styles.modalCancelText, { color: colors.text }]}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [styles.modalSubmitBtn, { opacity: pressed ? 0.85 : 1 }]}
                  onPress={handleSubmitEditRequest}
                  disabled={submittingRequest}
                >
                  {submittingRequest ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={styles.modalSubmitText}>Submit Request</Text>
                  )}
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1,
  },
  backBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 18 },
  headerTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  scrollContent: { padding: 20, paddingBottom: 40 },

  bankCardOuter: {
    borderRadius: 18, overflow: "hidden", marginBottom: 20,
    shadowColor: "#0f3460", shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.4, shadowRadius: 20, elevation: 14,
  },
  bankCard: {
    borderRadius: 18, padding: 22, paddingBottom: 18, position: "relative", overflow: "hidden",
  },
  cardCircle1: {
    position: "absolute", top: -50, right: -30, width: 160, height: 160,
    borderRadius: 80, backgroundColor: "rgba(255,255,255,0.04)",
  },
  cardCircle2: {
    position: "absolute", bottom: -70, left: -40, width: 200, height: 200,
    borderRadius: 100, backgroundColor: "rgba(255,255,255,0.025)",
  },
  cardCircle3: {
    position: "absolute", top: 30, right: 60, width: 80, height: 80,
    borderRadius: 40, backgroundColor: "rgba(255,255,255,0.015)",
  },
  bankCardTopRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 22,
  },
  bankCardChip: {
    width: 40, height: 28, borderRadius: 6, backgroundColor: "#D4A853",
    overflow: "hidden", position: "relative",
  },
  chipInner: { flex: 1, position: "relative" },
  chipLineH: {
    position: "absolute", left: 0, right: 0, height: 1,
    backgroundColor: "rgba(0,0,0,0.18)",
  } as any,
  chipLineV: {
    position: "absolute", top: 0, bottom: 0, width: 1,
    backgroundColor: "rgba(0,0,0,0.18)",
  } as any,
  contactlessIcon: {
    opacity: 0.6,
  },
  verifiedBadge: {
    flexDirection: "row", alignItems: "center", gap: 5,
    backgroundColor: "rgba(52,211,153,0.12)", paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20,
    borderWidth: 1, borderColor: "rgba(52,211,153,0.2)",
  },
  verifiedText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#34D399" },
  pendingBadge: {
    flexDirection: "row", alignItems: "center", gap: 5,
    backgroundColor: "rgba(251,191,36,0.12)", paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20,
    borderWidth: 1, borderColor: "rgba(251,191,36,0.2)",
  },
  pendingText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#FBBF24" },
  bankCardAccSection: { marginBottom: 20 },
  bankCardAccLabel: {
    fontSize: 9, fontFamily: "Inter_500Medium", color: "rgba(255,255,255,0.35)",
    letterSpacing: 1.8, marginBottom: 6,
  },
  bankCardAccNum: {
    fontSize: 16, fontFamily: "Inter_600SemiBold", color: "rgba(255,255,255,0.9)", letterSpacing: 3,
  },
  bankCardDetailsRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 14,
  },
  bankCardDetailLabel: {
    fontSize: 8, fontFamily: "Inter_500Medium", color: "rgba(255,255,255,0.3)",
    letterSpacing: 1.4, marginBottom: 3,
  },
  bankCardDetailValue: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "rgba(255,255,255,0.85)" },
  bankCardDivider: {
    height: StyleSheet.hairlineWidth, backgroundColor: "rgba(255,255,255,0.1)", marginBottom: 10,
  },
  bankCardBankRow: {
    flexDirection: "row", alignItems: "center", gap: 6,
  },
  bankCardBankName: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "rgba(255,255,255,0.45)", letterSpacing: 0.8 },

  statusCard: {
    flexDirection: "row", alignItems: "flex-start", gap: 12,
    padding: 16, borderRadius: 14, borderWidth: 1, marginBottom: 16,
  },
  statusTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  statusDesc: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 17 },

  editBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    paddingVertical: 14, borderRadius: 12,
  },
  editBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },

  infoCard: {
    flexDirection: "row", alignItems: "center", gap: 10,
    padding: 14, borderRadius: 12, borderWidth: 1, marginBottom: 24,
  },
  infoText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  formSection: { marginBottom: 24 },
  formSectionCard: {
    borderRadius: 16, borderWidth: 1, padding: 18, marginBottom: 18,
  },
  fieldLabel: { fontSize: 12, fontFamily: "Inter_500Medium", marginBottom: 6, marginTop: 14 },
  inputWrap: {
    flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 12,
    paddingHorizontal: 14, height: 48,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 15, fontFamily: "Inter_400Regular" },
  saveBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    paddingVertical: 14, borderRadius: 12,
  },
  saveBtnText: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#FFF" },

  modalOverlay: {
    flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", alignItems: "center", padding: 24,
  },
  modalContent: {
    width: "100%", maxWidth: 400, borderRadius: 20, padding: 24,
    shadowColor: "#000", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.3, shadowRadius: 20, elevation: 15,
  },
  modalHeader: {
    flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12,
  },
  modalTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  modalDesc: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 19, marginBottom: 16 },
  reasonInput: {
    borderWidth: 1, borderRadius: 12, padding: 14, fontSize: 14, fontFamily: "Inter_400Regular",
    minHeight: 90, marginBottom: 20,
  },
  modalActions: {
    flexDirection: "row", gap: 12,
  },
  modalCancelBtn: {
    flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: "center",
  },
  modalCancelText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  modalSubmitBtn: {
    flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: "center",
    backgroundColor: "#F59E0B",
  },
  modalSubmitText: { fontSize: 14, fontFamily: "Inter_700Bold", color: "#FFF" },
});
