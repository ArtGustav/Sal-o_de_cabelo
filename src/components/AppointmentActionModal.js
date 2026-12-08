import React from 'react';
import { Modal, StyleSheet } from 'react-native';
import { ActivityIndicator, Pressable, SafeAreaView, Text, View } from './AdaptiveUI';
import colors, { designTokens } from '../theme';

export default function AppointmentActionModal({
  visible,
  title,
  message,
  confirmLabel,
  destructive = false,
  loading = false,
  error = '',
  onCancel,
  onConfirm,
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
          <View style={styles.card}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.message}>{message}</Text>
            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <View style={styles.actions}>
              <Pressable onPress={onCancel} disabled={loading} style={[styles.button, styles.cancel]}>
                <Text style={styles.cancelText}>Voltar</Text>
              </Pressable>
              <Pressable
                onPress={onConfirm}
                disabled={loading}
                style={[styles.button, destructive ? styles.delete : styles.confirm, loading && styles.disabled]}
                accessibilityRole="button"
              >
                {loading && <ActivityIndicator color="#FFFFFF" size="small" />}
                <Text style={styles.confirmText}>{loading ? 'Aguarde...' : confirmLabel}</Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: 22, backgroundColor: 'rgba(24, 16, 20, 0.58)' },
  safeArea: { justifyContent: 'center' },
  card: { padding: 20, borderRadius: designTokens.radii.panel, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  title: { color: colors.ink, fontSize: 20, fontWeight: '800' },
  message: { color: colors.muted, fontSize: 15, lineHeight: 21, marginTop: 9 },
  error: { color: colors.danger, fontSize: 14, marginTop: 10 },
  actions: { flexDirection: 'row', gap: 9, marginTop: 20 },
  button: { minHeight: 46, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 11 },
  cancel: { backgroundColor: colors.soft, borderWidth: 1, borderColor: colors.border },
  confirm: { backgroundColor: colors.primaryDark },
  delete: { backgroundColor: colors.danger },
  cancelText: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  confirmText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  disabled: { opacity: 0.65 },
});
