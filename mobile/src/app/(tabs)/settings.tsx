import { isApiConfigured } from '../../api/fleetApi';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScrollHeader } from '../../components/shell/ScrollHeader';
import {
  HOME_SECTION_META,
  useHomeSections,
} from '../../store/homeSectionsStore';
import { useFleetStore } from '../../store/useFleetStore';
import { Card, Divider } from '../../ui/components/primitives';
import {
  useAppTheme,
  type ThemePreference,
} from '../../ui/theme/ThemeProvider';
import { fonts, radius, space } from '../../ui/theme/theme';

export default function MasterSettingsScreen() {
  const insets = useSafeAreaInsets();
  const { colors, type, preference, setPreference } = useAppTheme();
  const { sections, toggle, reset } = useHomeSections();
  const { resetDemoData } = useFleetStore();

  const themeOptions: {
    id: ThemePreference;
    label: string;
    hint: string;
  }[] = [
    { id: 'light', label: 'Glacier Light', hint: 'Bright cyan glass' },
    { id: 'dark', label: 'Obsidian Dark', hint: 'Smoked cyan glass' },
    { id: 'system', label: 'System', hint: 'Follows device' },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{
        padding: space.lg,
        paddingBottom: insets.bottom + 112,
        gap: space.lg,
      }}
    >
      <ScrollHeader caption="Namakkal Fleet" label="Master Settings" />

      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={type.display}>Master Settings</Text>
          <Text style={type.caption}>
            Customize your Home dashboard layout, theme &amp; fleet data
          </Text>
        </View>
      </View>

      {/* Customize Home Screen */}
      <View style={{ gap: 10 }}>
        <View style={styles.rowBetween}>
          <Text style={type.title}>Customize Home Screen</Text>
          <Pressable onPress={reset} hitSlop={8}>
            <Text style={[type.label, { color: colors.accentStrong }]}>
              Reset defaults
            </Text>
          </Pressable>
        </View>

        <Card padded={false}>
          {HOME_SECTION_META.map((item, idx) => {
            const enabled = sections[item.id];
            return (
              <View key={item.id}>
                {idx > 0 && <Divider />}
                <Pressable
                  onPress={() => toggle(item.id)}
                  style={styles.toggleRow}
                >
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={[type.subtitle, { fontSize: 14 }]}>
                      {item.title}
                    </Text>
                    <Text style={[type.caption, { marginTop: 2 }]}>
                      {item.description}
                    </Text>
                  </View>
                  <Switch
                    value={enabled}
                    onValueChange={() => toggle(item.id)}
                    trackColor={{
                      false: colors.surfaceMuted,
                      true: colors.accent,
                    }}
                    thumbColor={colors.onAccent}
                  />
                </Pressable>
              </View>
            );
          })}
        </Card>
      </View>

      {/* Appearance */}
      <View style={{ gap: 10 }}>
        <Text style={type.title}>Appearance</Text>
        <Card style={{ gap: 10 }}>
          <Text style={type.caption}>
            Choose Glacier Cyan (Light) or Obsidian Cyan (Dark)
          </Text>
          <View style={styles.themeRow}>
            {themeOptions.map((opt) => {
              const active = preference === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setPreference(opt.id)}
                  style={[
                    styles.themeBtn,
                    {
                      backgroundColor: active
                        ? colors.accent
                        : colors.surfaceMuted,
                      borderColor: active ? colors.accent : colors.line,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: fonts.bold,
                      fontSize: 12,
                      color: active ? colors.onAccent : colors.ink,
                    }}
                  >
                    {opt.label}
                  </Text>
                  <Text
                    style={{
                      fontFamily: fonts.medium,
                      fontSize: 10,
                      color: active ? colors.onAccent : colors.inkMuted,
                      marginTop: 2,
                    }}
                  >
                    {opt.hint}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      </View>

      {/* Data Controls */}
      {!isApiConfigured() && (      <View style={{ gap: 10 }}>
        <Text style={type.title}>Fleet Data</Text>
        <Card padded={false}>
          <Pressable
            onPress={() => {
              resetDemoData();
              router.navigate('/');
            }}
            style={styles.dataRow}
          >
            <View
              style={[styles.iconBox, { backgroundColor: colors.accentSoft }]}
            >
              <MaterialCommunityIcons
                name="restore"
                size={18}
                color={colors.accentStrong}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[type.subtitle, { fontSize: 14 }]}>
                Restore Sample Namakkal Fleet
              </Text>
              <Text style={type.caption}>
                Resets vehicles, trips, tyres, and oil intervals to demo state
              </Text>
            </View>
            <MaterialCommunityIcons
              name="chevron-right"
              size={18}
              color={colors.inkFaint}
            />
          </Pressable>
        </Card>
      </View>)}

      <Pressable
        onPress={() => router.navigate('/')}
        style={[styles.primaryBtn, { backgroundColor: colors.accent }]}
      >
        <Text
          style={{
            fontFamily: fonts.bold,
            fontSize: 13,
            color: colors.onAccent,
          }}
        >
          View Updated Home Screen
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingVertical: 13,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themeBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
  dataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: space.lg,
    paddingVertical: 14,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    paddingVertical: 13,
    borderRadius: radius.lg,
    alignItems: 'center',
  },
});
