import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';

export function LaciMark({ size = 56 }: { size?: number }) {
  const theme = useTheme();
  const radius = Math.round(size * 0.27);
  const svgSize = Math.round(size * 0.56);

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: theme.isDark ? '#1C1C1E' : '#1C1D22',
          borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
          borderColor: 'rgba(255, 255, 255, 0.14)',
        },
      ]}
    >
      <Svg width={svgSize} height={svgSize} viewBox="0 0 32 32">
        <Rect x="2" y="3" width="28" height="11.5" rx="3.4" fill="#FFFFFF" />
        <Rect x="11.5" y="7.4" width="9" height="2.7" rx="1.35" fill="#0A84FF" />
        <Rect x="2" y="17.5" width="28" height="11.5" rx="3.4" fill="#FFFFFF" fillOpacity={0.86} />
        <Rect x="11.5" y="21.9" width="9" height="2.7" rx="1.35" fill="#8E8E93" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
