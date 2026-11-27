import { ChevronRight } from 'lucide-react-native';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';

export function SectionHeader({
  title,
  right,
  style,
}: {
  title: string;
  right?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.sectionHeader, style]}>
      <Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>{title}</Text>
      {right}
    </View>
  );
}

export function SectionFooter({ text }: { text: string }) {
  const theme = useTheme();
  return <Text style={[styles.sectionFooter, { color: theme.textSecondary }]}>{text}</Text>;
}

export function GroupedCard({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.surface }, style]}>
      {children}
    </View>
  );
}

export function HairlineDivider({ inset = 16 }: { inset?: number }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.divider,
        {
          backgroundColor: theme.separator,
          marginLeft: inset,
        },
      ]}
    />
  );
}

export function GroupedRow({
  title,
  subtitle,
  value,
  left,
  right,
  showChevron = false,
  destructive = false,
  onPress,
  showDivider = false,
  dividerInset = 16,
}: {
  title: string;
  subtitle?: string;
  value?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
  showChevron?: boolean;
  destructive?: boolean;
  onPress?: () => void;
  showDivider?: boolean;
  dividerInset?: number;
}) {
  const theme = useTheme();

  const inner = (
    <View style={styles.rowInner}>
      {left ? <View style={styles.rowLeft}>{left}</View> : null}
      <View style={styles.rowTextWrap}>
        <Text
          numberOfLines={1}
          style={[
            styles.rowTitle,
            { color: destructive ? theme.destructive : theme.textPrimary },
          ]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} style={[styles.rowSubtitle, { color: theme.textSecondary }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text numberOfLines={1} style={[styles.rowValue, { color: theme.textSecondary }]}>
          {value}
        </Text>
      ) : null}
      {right}
      {showChevron ? (
        <ChevronRight
          size={18}
          strokeWidth={2}
          color={theme.textTertiary}
          style={styles.chevron}
        />
      ) : null}
    </View>
  );

  return (
    <View>
      {onPress ? (
        <Pressable
          onPress={onPress}
          style={({ pressed }) => [
            pressed && { backgroundColor: theme.surfacePressed },
          ]}
        >
          {inner}
        </Pressable>
      ) : (
        inner
      )}
      {showDivider ? <HairlineDivider inset={dividerInset} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 8,
  },
  sectionTitle: {
    fontSize: 12.5,
    fontWeight: '600',
    letterSpacing: 0.45,
    textTransform: 'uppercase',
  },
  sectionFooter: {
    fontSize: 12.5,
    lineHeight: 17.5,
    paddingHorizontal: 20,
    paddingTop: 7,
  },
  card: {
    marginHorizontal: 16,
    borderRadius: 14,
    overflow: 'hidden',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  rowInner: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  rowLeft: {
    marginRight: 12,
  },
  rowTextWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '500',
    letterSpacing: -0.2,
  },
  rowSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  rowValue: {
    fontSize: 15,
    marginLeft: 8,
    maxWidth: 140,
  },
  chevron: {
    marginLeft: 6,
  },
});
