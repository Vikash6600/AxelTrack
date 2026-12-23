import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import React, { type ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../store/useAuth';
import { useAppTheme } from '../../ui/theme/ThemeProvider';
import { fonts, radius, space } from '../../ui/theme/theme';

export const AuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const {
    status,
    roleError,
    signIn,
    signOut,
    retryMembership,
    enterOfflineDemo,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  if (status === 'signedIn' || status === 'offlineDemo') {
    return <>{children}</>;
  }

  if (status === 'loading') {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text
          style={{
            marginTop: space.md,
            fontFamily: fonts.semibold,
            fontSize: 14,
            color: colors.inkMuted,
          }}
        >
          Connecting to Supabase…
        </Text>
      </View>
    );
  }

  if (status === 'roleError') {
    return (
      <View
        style={[
          styles.center,
          { backgroundColor: colors.bg, paddingHorizontal: space.lg },
        ]}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View
            style={[styles.iconBadge, { backgroundColor: colors.halfSoft }]}
          >
            <MaterialCommunityIcons
              name="shield-alert-outline"
              size={22}
              color={colors.half}
            />
          </View>
          <Text
            style={{
              fontFamily: fonts.bold,
              fontSize: 17,
              color: colors.ink,
              marginTop: space.sm,
            }}
          >
            Fleet Account Not Linked
          </Text>
          <Text
            style={{
              fontFamily: fonts.regular,
              fontSize: 13,
              color: colors.inkMuted,
              marginTop: space.xs,
              lineHeight: 19,
            }}
          >
            {roleError ?? 'Missing row in public.org_members.'}
          </Text>

          <View style={styles.rowBtns}>
            <Pressable
              onPress={() => void retryMembership()}
              style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.accent }]}
            >
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 13,
                  color: colors.onAccent,
                }}
              >
                Retry Check
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void signOut()}
              style={[
                styles.secondaryBtn,
                { backgroundColor: colors.surfaceMuted, borderColor: colors.line },
              ]}
            >
              <Text
                style={{
                  fontFamily: fonts.semibold,
                  fontSize: 13,
                  color: colors.ink,
                }}
              >
                Sign Out
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  const handleSubmit = async () => {
    setFormError(null);
    setSubmitting(true);
    const res = await signIn(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setFormError(res.error ?? 'Sign-in failed.');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1, backgroundColor: colors.bg }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}
        contentContainerStyle={[
          styles.scrollCenter,
          {
            paddingTop: insets.top + space.lg,
            paddingBottom: insets.bottom + space.lg,
            paddingHorizontal: space.lg,
          },
        ]}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.line },
          ]}
        >
          <View style={styles.brandRow}>
            <View style={[styles.iconBadge, { backgroundColor: colors.accent }]}>
              <MaterialCommunityIcons
                name="truck-outline"
                size={22}
                color={colors.onAccent}
              />
            </View>
            <View>
              <Text
                style={{
                  fontFamily: fonts.bold,
                  fontSize: 18,
                  color: colors.ink,
                }}
              >
                AxlePulse Fleet
              </Text>
              <Text
                style={{
                  fontFamily: fonts.medium,
                  fontSize: 12,
                  color: colors.inkMuted,
                }}
              >
                Owner Sign-In · Supabase Cloud
              </Text>
            </View>
          </View>

          <Text
            style={{
              fontFamily: fonts.bold,
              fontSize: 11,
              color: colors.inkMuted,
              letterSpacing: 0.7,
              marginTop: space.md,
              marginBottom: 6,
            }}
          >
            EMAIL ADDRESS
          </Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => passwordInputRef.current?.focus()}
            placeholder="owner@example.com"
            placeholderTextColor={colors.inkFaint}
            style={[
              styles.input,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.line,
                color: colors.ink,
              },
            ]}
          />

          <Text
            style={{
              fontFamily: fonts.bold,
              fontSize: 11,
              color: colors.inkMuted,
              letterSpacing: 0.7,
              marginTop: space.md,
              marginBottom: 6,
            }}
          >
            PASSWORD
          </Text>
          <TextInput
            ref={passwordInputRef}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={() => void handleSubmit()}
            placeholder="••••••••"
            placeholderTextColor={colors.inkFaint}
            style={[
              styles.input,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.line,
                color: colors.ink,
              },
            ]}
          />

          {formError && (
            <View
              style={{
                marginTop: space.sm,
                padding: space.sm,
                borderRadius: radius.md,
                backgroundColor: colors.absentSoft,
              }}
            >
              <Text
                style={{
                  fontFamily: fonts.semibold,
                  fontSize: 12,
                  color: colors.absent,
                }}
              >
                {formError}
              </Text>
            </View>
          )}

          <Pressable
            disabled={submitting}
            onPress={() => void handleSubmit()}
            style={[
              styles.primaryBtn,
              {
                marginTop: space.md,
                backgroundColor: colors.accent,
                opacity: submitting ? 0.65 : 1,
              },
            ]}
          >
            <Text
              style={{
                fontFamily: fonts.bold,
                fontSize: 14,
                color: colors.onAccent,
              }}
            >
              {submitting ? 'Signing In…' : 'Sign In'}
            </Text>
          </Pressable>

          <Pressable
            onPress={enterOfflineDemo}
            style={{ marginTop: space.md, alignItems: 'center', paddingVertical: 6 }}
          >
            <Text
              style={{
                fontFamily: fonts.semibold,
                fontSize: 12,
                color: colors.inkMuted,
              }}
            >
              Continue in Offline Demo Mode
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollCenter: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: space.lg,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  iconBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  primaryBtn: {
    borderRadius: radius.md,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtn: {
    borderRadius: radius.md,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBtns: {
    flexDirection: 'row',
    gap: space.sm,
    marginTop: space.md,
  },
});
