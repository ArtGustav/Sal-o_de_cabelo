import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Icon, Image, Text, View } from './AdaptiveUI';
import colors from '../theme';

export default function ClientAvatar({ client, name, size = 40 }) {
  const [imageFailed, setImageFailed] = useState(false);
  const image = client?.avatar;
  const displayName = name || client?.name || '';
  const initial = displayName.trim().charAt(0).toLocaleUpperCase('pt-BR');

  useEffect(() => {
    setImageFailed(false);
  }, [image]);

  return (
    <View
      style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}
      accessibilityLabel={displayName ? `Foto de ${displayName}` : 'Foto da cliente'}
    >
      {image && !imageFailed ? (
        <Image
          source={{ uri: image }}
          style={styles.image}
          onError={() => setImageFailed(true)}
        />
      ) : initial ? (
        <Text style={[styles.initial, { fontSize: Math.max(12, size * 0.42) }]}>{initial}</Text>
      ) : (
        <Icon name="person-outline" size={size * 0.48} color={colors.primary} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    flexShrink: 0,
    overflow: 'hidden',
    backgroundColor: colors.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
  initial: { color: colors.primary, fontWeight: '800', textAlign: 'center' },
});
