import React from 'react';
import {
  ActivityIndicator as NativeActivityIndicator,
  FlatList as NativeFlatList,
  Image as NativeImage,
  KeyboardAvoidingView as NativeKeyboardAvoidingView,
  Pressable as NativePressable,
  ScrollView as NativeScrollView,
  StyleSheet,
  Switch as NativeSwitch,
  Text as NativeText,
  TextInput as NativeTextInput,
  View as NativeView,
} from 'react-native';
import { SafeAreaView as NativeSafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { resolveThemeColor } from '../theme';
import { useAppearance } from '../services/AppearanceContext';

const colorProperties = new Set([
  'color',
  'backgroundColor',
  'borderColor',
  'borderTopColor',
  'borderBottomColor',
  'borderLeftColor',
  'borderRightColor',
  'shadowColor',
]);

function mapStyle(style, colors) {
  const flattened = StyleSheet.flatten(style) || {};
  const mapped = { ...flattened };
  for (const property of colorProperties) {
    if (mapped[property]) mapped[property] = resolveThemeColor(mapped[property], colors, property);
  }
  return mapped;
}

function touchTargetStyle(style, largeTargets) {
  if (!largeTargets) return style;
  const next = { ...style };
  if (typeof next.height === 'number' && next.height < 48) next.height = 48;
  else next.minHeight = Math.max(next.minHeight || 0, 48);
  if (typeof next.width === 'number' && next.width < 48) next.width = 48;
  else next.minWidth = Math.max(next.minWidth || 0, 48);
  next.paddingVertical = Math.max(next.paddingVertical || 0, 9);
  return next;
}

export const Text = React.forwardRef(function AdaptiveText({ style, ...props }, ref) {
  const { colors, fontScale } = useAppearance();
  const mapped = mapStyle(style, colors);
  const baseFontSize = typeof mapped.fontSize === 'number' ? mapped.fontSize : 16;
  mapped.color = mapped.color || colors.ink;
  if (typeof mapped.lineHeight === 'number') mapped.lineHeight *= fontScale;
  mapped.fontSize = baseFontSize * fontScale;
  return <NativeText ref={ref} {...props} style={mapped} />;
});

export const TextInput = React.forwardRef(function AdaptiveTextInput({ style, placeholderTextColor, ...props }, ref) {
  const { colors, fontScale } = useAppearance();
  const mapped = mapStyle(style, colors);
  const baseFontSize = typeof mapped.fontSize === 'number' ? mapped.fontSize : 16;
  mapped.color = mapped.color || colors.ink;
  if (typeof mapped.lineHeight === 'number') mapped.lineHeight *= fontScale;
  mapped.fontSize = baseFontSize * fontScale;
  return (
    <NativeTextInput
      ref={ref}
      {...props}
      placeholderTextColor={resolveThemeColor(placeholderTextColor || colors.muted, colors)}
      style={mapped}
    />
  );
});

export function View({ style, ...props }) {
  const { colors } = useAppearance();
  return <NativeView {...props} style={mapStyle(style, colors)} />;
}

export function Pressable({ style, disabled, ...props }) {
  const { colors, largeTargets } = useAppearance();
  const adaptiveStyle = (state) => {
    const resolved = typeof style === 'function' ? style(state) : style;
    const mapped = touchTargetStyle(mapStyle(resolved, colors), largeTargets);
    return state.pressed && !disabled ? [mapped, styles.pressed] : mapped;
  };
  return <NativePressable {...props} disabled={disabled} style={adaptiveStyle} />;
}

export function Image({ style, ...props }) {
  const { colors } = useAppearance();
  return <NativeImage {...props} style={mapStyle(style, colors)} />;
}

export function SafeAreaView({ style, ...props }) {
  const { colors } = useAppearance();
  return <NativeSafeAreaView {...props} style={mapStyle(style, colors)} />;
}

export const FlatList = React.forwardRef(function AdaptiveFlatList({ style, contentContainerStyle, ...props }, ref) {
  const { colors } = useAppearance();
  return (
    <NativeFlatList
      ref={ref}
      {...props}
      style={mapStyle(style, colors)}
      contentContainerStyle={mapStyle(contentContainerStyle, colors)}
    />
  );
});

export function ScrollView({ style, contentContainerStyle, ...props }) {
  const { colors } = useAppearance();
  return (
    <NativeScrollView
      {...props}
      style={mapStyle(style, colors)}
      contentContainerStyle={mapStyle(contentContainerStyle, colors)}
    />
  );
}

export function KeyboardAvoidingView({ style, ...props }) {
  const { colors } = useAppearance();
  return <NativeKeyboardAvoidingView {...props} style={mapStyle(style, colors)} />;
}

export function Switch({ style, ...props }) {
  const { colors } = useAppearance();
  return <NativeSwitch {...props} style={mapStyle(style, colors)} />;
}

export function ActivityIndicator({ color, size, ...props }) {
  const { colors, fontScale } = useAppearance();
  return (
    <NativeActivityIndicator
      {...props}
      color={resolveThemeColor(color || colors.primary, colors)}
      size={typeof size === 'number' ? size * fontScale : size}
    />
  );
}

export function Icon({ color, size = 20, ...props }) {
  const { colors, fontScale } = useAppearance();
  return (
    <Ionicons
      {...props}
      color={resolveThemeColor(color || colors.ink, colors)}
      size={size * fontScale}
    />
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.78, transform: [{ scale: 0.98 }] },
});
