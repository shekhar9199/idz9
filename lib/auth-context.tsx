import React, { createContext, useContext, useState, useEffect, useRef, useMemo, type ReactNode } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateEmail,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
} from "firebase/auth";
import { Alert } from "react-native";
import { auth } from "@/lib/firebase";
import { Users, Earnings } from "@/lib/firestore";
import { removePushToken } from "@/lib/notifications";

interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
}

interface UpdateProfileData {
  name?: string;
  email?: string;
  phone?: string;
  currentPassword?: string;
  newPassword?: string;
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  signup: (name: string, email: string, phone: string, password: string, sponsorCode?: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: UpdateProfileData) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [suspendedReason, setSuspendedReason] = useState<string | null>(null);
  const firebaseUidRef = useRef<string | null>(null);
  const profileUnsubRef = useRef<(() => void) | null>(null);
  const isSuspendedRef = useRef(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (profileUnsubRef.current) {
        profileUnsubRef.current();
        profileUnsubRef.current = null;
      }

      if (firebaseUser) {
        firebaseUidRef.current = firebaseUser.uid;

        try {
          const profile = await Users.getById(firebaseUser.uid);
          if (profile) {
            if (!profile.uniqueId) {
              try {
                const newId = await Users.generateUniqueId();
                await Users.update(firebaseUser.uid, { uniqueId: newId });
              } catch (e) {
                console.warn("Failed to assign DE ID:", e);
              }
            } else if (profile.uniqueId.startsWith("DZ")) {
              try {
                const updates: Partial<{ uniqueId: string; referredBy: string }> = { uniqueId: "DE" + profile.uniqueId.slice(2) };
                if (profile.referredBy?.startsWith("DZ")) updates.referredBy = "DE" + profile.referredBy.slice(2);
                await Users.update(firebaseUser.uid, updates);
              } catch (e) {
                console.warn("Failed to migrate DZ to DE ID:", e);
              }
            } else if (profile.referredBy?.startsWith("DZ")) {
              try {
                await Users.update(firebaseUser.uid, { referredBy: "DE" + profile.referredBy.slice(2) });
              } catch (e) {
                console.warn("Failed to migrate sponsor DZ to DE:", e);
              }
            }
            if (profile.suspended) {
              setUser(null);
              isSuspendedRef.current = true;
              setSuspendedReason(profile.suspendReason || "Account suspended by admin");
              setupProfileListener(firebaseUser.uid);
              setIsLoading(false);
              return;
            }
            isSuspendedRef.current = false;
            setSuspendedReason(null);
            setUser({
              id: profile.id,
              name: profile.name,
              email: profile.email,
              phone: profile.phone,
            });
            setupProfileListener(firebaseUser.uid);
          } else {
            await auth.signOut();
            setUser(null);
            setIsLoading(false);
            return;
          }
        } catch {
          await auth.signOut();
          setUser(null);
          setIsLoading(false);
          return;
        }
      } else {
        firebaseUidRef.current = null;
        setUser(null);
        setSuspendedReason(null);
      }
      setIsLoading(false);
    });
    return () => {
      unsubscribe();
      if (profileUnsubRef.current) {
        profileUnsubRef.current();
        profileUnsubRef.current = null;
      }
    };
  }, []);

  function setupProfileListener(uid: string) {
    if (profileUnsubRef.current) {
      profileUnsubRef.current();
    }
    profileUnsubRef.current = Users.subscribeToProfile(uid, (profile) => {
      if (!profile) return;
      if (profile.suspended) {
        if (!isSuspendedRef.current) {
          const reason = profile.suspendReason || "Account suspended by admin";
          isSuspendedRef.current = true;
          setUser(null);
          setSuspendedReason(reason);
          Alert.alert(
            "Account Suspended",
            `Your account has been suspended.\n\nReason: ${reason}\n\nPlease contact support for assistance.`
          );
        }
      } else if (isSuspendedRef.current) {
        isSuspendedRef.current = false;
        setSuspendedReason(null);
        setUser({
          id: profile.id,
          name: profile.name,
          email: profile.email,
          phone: profile.phone,
        });
      }
    });
  }

  async function login(identifier: string, password: string) {
    const trimmed = identifier.toLowerCase().trim();
    let emailToUse = trimmed;

    if (!trimmed.includes("@")) {
      try {
        const profileByPhone = await Users.getByPhone(trimmed);
        if (!profileByPhone) {
          throw new Error("No account found with this phone number");
        }
        emailToUse = profileByPhone.email;
      } catch (err: any) {
        if (err.message === "No account found with this phone number") throw err;
        throw new Error("Unable to look up phone number. Please try with your email instead.");
      }
    }

    try {
      const cred = await signInWithEmailAndPassword(auth, emailToUse, password);
      try {
        const profile = await Users.getById(cred.user.uid);
        if (profile) {
          if (!profile.uniqueId) {
            try {
              const newId = await Users.generateUniqueId();
              await Users.update(cred.user.uid, { uniqueId: newId });
            } catch (e) {
              console.warn("Failed to assign DE ID on login:", e);
            }
          } else if (profile.uniqueId.startsWith("DZ")) {
            try {
              const updates: Partial<{ uniqueId: string; referredBy: string }> = { uniqueId: "DE" + profile.uniqueId.slice(2) };
              if (profile.referredBy?.startsWith("DZ")) updates.referredBy = "DE" + profile.referredBy.slice(2);
              await Users.update(cred.user.uid, updates);
            } catch (e) {
              console.warn("Failed to migrate DZ to DE ID on login:", e);
            }
          } else if (profile.referredBy?.startsWith("DZ")) {
            try {
              await Users.update(cred.user.uid, { referredBy: "DE" + profile.referredBy.slice(2) });
            } catch (e) {
              console.warn("Failed to migrate sponsor DZ to DE on login:", e);
            }
          }
          if (profile.suspended) {
            const reason = profile.suspendReason || "Account suspended by admin";
            throw new Error(`Your account has been suspended.\n\nReason: ${reason}\n\nPlease contact support for assistance.`);
          }
          setUser({ id: profile.id, name: profile.name, email: profile.email, phone: profile.phone });
        } else {
          await auth.signOut();
          throw new Error("Account not found. Please contact support.");
        }
      } catch (profileErr: any) {
        if (profileErr.message?.includes("suspended") || profileErr.message?.includes("not found")) {
          throw profileErr;
        }
        await auth.signOut();
        throw new Error("Account not found. Please contact support.");
      }
    } catch (err: any) {
      if (err.code === "auth/invalid-credential" || err.code === "auth/user-not-found" || err.code === "auth/wrong-password") {
        throw new Error("Invalid email/phone or password");
      }
      throw new Error(err.message || "Login failed");
    }
  }

  async function signup(name: string, email: string, phone: string, password: string, sponsorCode?: string) {
    const emailLower = email.toLowerCase().trim();

    let sponsorUniqueId: string | undefined;
    if (sponsorCode && sponsorCode.trim()) {
      const sponsor = await Users.getByUniqueId(sponsorCode.trim());
      if (!sponsor) {
        throw new Error("Invalid DE ID. Please check and try again.");
      }
      sponsorUniqueId = sponsor.uniqueId;
    }

    try {
      const cred = await createUserWithEmailAndPassword(auth, emailLower, password);

      let uniqueId = "";
      try {
        uniqueId = await Users.generateUniqueId();
      } catch (e) {
        console.warn("Failed to generate uniqueId:", e);
      }

      try {
        await Users.save(cred.user.uid, {
          name,
          email: emailLower,
          phone: phone || "",
          createdAt: new Date().toISOString(),
          referredBy: sponsorUniqueId || "",
          uniqueId,
          walletCoins: 0,
        });

        if (sponsorUniqueId) {
          Earnings.awardJoiningBonus(cred.user.uid).catch(() => {});
          const sponsor = await Users.getByUniqueId(sponsorUniqueId);
          if (sponsor) {
            Earnings.awardReferralSignupBonus(sponsor.id, cred.user.uid, name).catch(() => {});
          }
        }
      } catch (saveErr) {
        console.warn("Failed to save profile to Firestore:", saveErr);
      }
      setUser({ id: cred.user.uid, name, email: emailLower, phone: phone || "" });
    } catch (err: any) {
      if (err.code === "auth/email-already-in-use") {
        throw new Error("Email already in use");
      }
      if (err.code === "auth/weak-password") {
        throw new Error("Password should be at least 6 characters");
      }
      throw new Error(err.message || "Failed to create account");
    }
  }

  async function updateProfileFn(data: UpdateProfileData) {
    if (!user) throw new Error("Not logged in");
    const firebaseUser = auth.currentUser;
    if (!firebaseUser) throw new Error("Not authenticated");

    if (data.currentPassword) {
      const credential = EmailAuthProvider.credential(firebaseUser.email!, data.currentPassword);
      try {
        await reauthenticateWithCredential(firebaseUser, credential);
      } catch {
        throw new Error("Current password is incorrect");
      }
    }

    if (data.email && data.email.toLowerCase().trim() !== firebaseUser.email) {
      await updateEmail(firebaseUser, data.email.toLowerCase().trim());
    }

    if (data.newPassword) {
      await updatePassword(firebaseUser, data.newPassword);
    }

    const updates: Record<string, string> = {};
    if (data.name && data.name.trim()) updates.name = data.name.trim();
    if (data.email && data.email.trim()) updates.email = data.email.toLowerCase().trim();
    if (data.phone !== undefined) updates.phone = data.phone;

    if (Object.keys(updates).length > 0) {
      const updated = await Users.update(user.id, updates);
      if (updated) {
        setUser({ id: updated.id, name: updated.name, email: updated.email, phone: updated.phone });
      }
    }
  }

  async function logout() {
    await removePushToken();
    await signOut(auth);
    setUser(null);
  }

  const value = useMemo(
    () => ({
      user,
      isLoading,
      isAuthenticated: !!user,
      login,
      signup,
      logout,
      updateProfile: updateProfileFn,
    }),
    [user, isLoading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
