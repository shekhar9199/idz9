import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  SectionList,
  Pressable,
  ActivityIndicator,
  Platform,
  RefreshControl,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/useTheme";
import { Notifications as NotificationsService } from "@/lib/firestore";
import type { NotificationData } from "@/lib/firestore";
import { cardShadow } from "@/lib/shadows";

function getNotifStyle(notif: NotificationData) {
  const t = (notif.title || "") + " " + (notif.message || "");
  if (/cancel/i.test(t) || /rejected/i.test(t))
    return { icon: "close-circle" as const, color: "#EF4444", bg: "rgba(239,68,68,0.15)" };
  if (/spin|unlocked|reward/i.test(t))
    return { icon: "gift" as const, color: "#F59E0B", bg: "rgba(245,158,11,0.15)" };
  if (/wallet.*approved|recharge.*approved/i.test(t))
    return { icon: "wallet" as const, color: "#22C55E", bg: "rgba(34,197,94,0.15)" };
  if (/withdrawal.*approved/i.test(t))
    return { icon: "cash" as const, color: "#22C55E", bg: "rgba(34,197,94,0.15)" };
  if (/completed|accepted|approved/i.test(t))
    return { icon: "checkmark-circle" as const, color: "#22C55E", bg: "rgba(34,197,94,0.15)" };
  if (/in progress/i.test(t))
    return { icon: "time" as const, color: "#3B82F6", bg: "rgba(59,130,246,0.15)" };
  if (/message.*support|support.*message|chat/i.test(t))
    return { icon: "chatbubble-ellipses" as const, color: "#8B5CF6", bg: "rgba(139,92,246,0.15)" };
  return { icon: "notifications" as const, color: "#3B82F6", bg: "rgba(59,130,246,0.15)" };
}

function timeAgo(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = now - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function getDateGroup(dateStr: string): string {
  const now = new Date();
  const d = new Date(dateStr);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86400000);
  const notifDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());

  if (notifDay.getTime() >= today.getTime()) return "Today";
  if (notifDay.getTime() >= yesterday.getTime()) return "Yesterday";
  return "Older";
}

export default function NotificationsScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : insets.bottom;

  const [notifications, setNotifications] = useState<NotificationData[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchNotifications = useCallback(async (showSpinner: boolean) => {
    if (!user?.id) {
      setNotifications([]);
      setLoading(false);
      return;
    }
    if (showSpinner) setLoading(true);
    try {
      const data = await NotificationsService.getByUser(user.id);
      setNotifications(data);
    } catch (err) {
      console.error("Failed to fetch notifications:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      fetchNotifications(true).then(() => {
        if (user?.id) {
          NotificationsService.markAllRead(user.id).catch(() => {});
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        }
      });
    }, [fetchNotifications, user?.id])
  );

  const handleMarkRead = useCallback(async (notifId: string) => {
    try {
      setNotifications((prev) => prev.map((n) => n.id === notifId ? { ...n, read: true } : n));
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await NotificationsService.markRead(notifId);
    } catch {}
  }, []);

  const handleMarkAllRead = useCallback(async () => {
    if (!user?.id) return;
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await NotificationsService.markAllRead(user.id);
    } catch {}
  }, [user?.id, notifications]);

  const handleRefresh = () => {
    setRefreshing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    fetchNotifications(false);
  };

  const sections = React.useMemo(() => {
    const groups: Record<string, NotificationData[]> = {};
    const order = ["Today", "Yesterday", "Older"];
    notifications.forEach((n) => {
      const group = getDateGroup(n.created_at);
      if (!groups[group]) groups[group] = [];
      groups[group].push(n);
    });
    return order
      .filter((key) => groups[key] && groups[key].length > 0)
      .map((key) => ({ title: key, data: groups[key] }));
  }, [notifications]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 12 }]}>
        <View style={styles.headerLeft}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Notifications</Text>
        </View>
        {unreadCount > 0 && (
          <Pressable onPress={handleMarkAllRead} hitSlop={8}>
            <Text style={[styles.markAllText, { color: colors.tint }]}>Mark all read</Text>
          </Pressable>
        )}
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.tint} />
        </View>
      ) : notifications.length === 0 ? (
        <View style={[styles.emptyContainer, { paddingBottom: bottomPadding + 90 }]}>
          <View style={[styles.emptyIconWrap, { backgroundColor: isDark ? "rgba(59,130,246,0.12)" : "rgba(59,130,246,0.08)" }]}>
            <Ionicons name="notifications-off-outline" size={48} color={colors.textSecondary} />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>No Notifications</Text>
          <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
            You're all caught up! We'll notify you when something happens.
          </Text>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          renderSectionHeader={({ section }) => (
            <View style={[styles.sectionHeader, { backgroundColor: colors.background }]}>
              <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>{section.title}</Text>
            </View>
          )}
          renderItem={({ item }) => {
            const style = getNotifStyle(item);
            return (
              <Pressable
                style={[
                  styles.notifCard,
                  {
                    backgroundColor: isDark
                      ? item.read ? "#111111" : "rgba(59,130,246,0.08)"
                      : item.read ? colors.card : "rgba(59,130,246,0.05)",
                    borderColor: isDark
                      ? item.read ? "rgba(255,255,255,0.06)" : "rgba(59,130,246,0.2)"
                      : item.read ? "rgba(0,0,0,0.06)" : "rgba(59,130,246,0.15)",
                  },
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setExpandedId((prev) => prev === item.id ? null : item.id);
                  if (!item.read) handleMarkRead(item.id);
                }}
              >
                <View style={[styles.notifIconWrap, { backgroundColor: style.bg }]}>
                  <Ionicons name={style.icon} size={20} color={style.color} />
                </View>
                <View style={styles.notifContent}>
                  <Text style={[styles.notifTitle, { color: colors.text, fontFamily: item.read ? "Inter_500Medium" : "Inter_600SemiBold" }]} numberOfLines={expandedId === item.id ? undefined : 1}>
                    {item.title}
                  </Text>
                  <Text style={[styles.notifMessage, { color: colors.textSecondary }]} numberOfLines={expandedId === item.id ? undefined : 2}>
                    {item.message}
                  </Text>
                  {expandedId === item.id && (
                    <Text style={[styles.notifFullTime, { color: colors.textSecondary }]}>
                      {new Date(item.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}, {new Date(item.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
                    </Text>
                  )}
                  {expandedId !== item.id && (
                    <Text style={[styles.notifTime, { color: colors.textSecondary + "90" }]}>
                      {timeAgo(item.created_at)}
                    </Text>
                  )}
                </View>
                {!item.read && (
                  <View style={[styles.unreadDot, { backgroundColor: colors.tint }]} />
                )}
              </Pressable>
            );
          }}
          contentContainerStyle={[styles.listContent, { paddingBottom: bottomPadding + 40 }]}
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={true}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.tint}
              colors={[colors.tint]}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  headerTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.3,
  },
  markAllText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  sectionHeader: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  listContent: {
    paddingHorizontal: 16,
  },
  notifCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
    gap: 12,
  },
  notifIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  notifContent: {
    flex: 1,
  },
  notifTitle: {
    fontSize: 14,
    marginBottom: 2,
  },
  notifMessage: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
  notifTime: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    marginTop: 4,
  },
  notifFullTime: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    marginTop: 8,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  emptyIconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: "Inter_700Bold",
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
});
