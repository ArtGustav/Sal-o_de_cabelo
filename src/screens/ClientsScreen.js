import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { FlatList, SafeAreaView, Text, TextInput, View } from '../components/AdaptiveUI';
import ClientCard from '../components/ClientCard';
import ClientEditModal from '../components/ClientEditModal';
import EmptyState from '../components/EmptyState';
import { useSalon } from '../services/SalonContext';
import colors, { designTokens } from '../theme';

export default function ClientsScreen({ navigation, route }) {
  const { clients, preferences, addClient } = useSalon();
  const [query, setQuery] = useState('');
  const [createVisible, setCreateVisible] = useState(false);
  useEffect(() => {
    if (route.params?.quickAction !== 'newClient') return;
    setCreateVisible(true);
    navigation.setParams({ quickAction: undefined, quickActionId: undefined });
  }, [navigation, route.params?.quickAction, route.params?.quickActionId]);
  const filteredClients = useMemo(() => clients.filter((client) =>
    `${client.name} ${client.phone || ''} ${client.email || ''}`.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')),
  ), [clients, query]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <FlatList
        contentContainerStyle={styles.content}
        data={filteredClients}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={(
          <View>
            <View style={styles.topRow}>
              <View>
                <Text style={styles.eyebrow}>RELACIONAMENTO</Text>
                <Text style={styles.heading}>Clientes</Text>
                <Text style={styles.resultCount} accessibilityLiveRegion="polite">
                  {query.trim()
                    ? `${filteredClients.length} ${filteredClients.length === 1 ? 'cliente encontrado' : 'clientes encontrados'}`
                    : `${filteredClients.length} ${filteredClients.length === 1 ? 'cliente' : 'clientes'}`}
                </Text>
              </View>
            </View>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar por nome, telefone ou e-mail"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Buscar clientes por nome, telefone ou e-mail"
              style={styles.search}
            />
          </View>
        )}
        renderItem={({ item }) => (
          <ClientCard
            client={item}
            showPhone={preferences.showClientPhone}
            onPress={() => navigation.navigate('ClientDetail', { clientId: item.id, client: item })}
          />
        )}
        ListEmptyComponent={<EmptyState compact title="Nenhuma cliente encontrada" message={query.trim() ? 'Tente outro nome, telefone ou e-mail.' : 'As clientes cadastradas aparecerão aqui.'} />}
      />
      <ClientEditModal
        visible={createVisible}
        client={null}
        onClose={() => setCreateVisible(false)}
        onSave={addClient}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: designTokens.spacing.md, paddingTop: designTokens.spacing.md, paddingBottom: 112, flexGrow: 1 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: designTokens.spacing.md },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 0.9, marginBottom: 3 },
  heading: { color: colors.ink, fontSize: 25, fontWeight: '800', letterSpacing: -0.5 },
  resultCount: { color: colors.muted, fontSize: 13, marginTop: 3 },
  search: { backgroundColor: colors.surface, borderRadius: designTokens.radii.control, borderWidth: 1, borderColor: colors.border, paddingHorizontal: designTokens.spacing.md, paddingVertical: 12, marginBottom: designTokens.spacing.md, color: colors.ink, fontSize: 15, ...designTokens.elevation.card },
});
