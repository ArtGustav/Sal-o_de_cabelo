import React from 'react';
import { StyleSheet } from 'react-native';
import { Text, View } from './AdaptiveUI';

export default function EmptyState({ title, message, compact = false }) {
  return (
    <View style={[styles.container, compact && styles.compact]}>
      <Text style={styles.icon}>✦</Text>
      <Text style={styles.title}>{title}</Text>
      {!!message && <Text style={[styles.message, compact && styles.compactMessage]}>{message}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingHorizontal: 28, paddingVertical: 36 },
  compact: { paddingHorizontal: 18, paddingVertical: 20 },
  icon: { color: '#C28A86', fontSize: 28, marginBottom: 8 },
  title: { color: '#2C2023', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  message: { color: '#786A6D', marginTop: 7, textAlign: 'center', lineHeight: 22, fontSize: 15 },
  compactMessage: { fontSize: 14, lineHeight: 20 },
});
