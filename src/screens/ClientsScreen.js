import React, { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { FlatList, SafeAreaView, Text, TextInput, View } from '../components/AdaptiveUI';
import ClientCard from '../components/ClientCard';
import EmptyState from '../components/EmptyState';
import { useSalon } from '../services/SalonContext';
import colors from '../theme';

export default function ClientsScreen({ navigation }) {
  const { clients, preferences } = useSalon();
  const [query, setQuery] = useState('');
  const filteredClients = useMemo(() => clients.filter((client) =>
    `${client.name} ${client.phone}`.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')),
  ), [clients, query]);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <FlatList
        contentContainerStyle={styles.content}
        data={filteredClients}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={(
          <View>
            <View style={styles.topRow}>
              <View>
                <Text style={styles.eyebrow}>RELACIONAMENTO</Text>
                <Text style={styles.heading}>Clientes</Text>
              </View>
              <View style={styles.countBadge}>
                <Text style={styles.count}>{clients.length}</Text>
                <Text style={styles.countLabel}>cadastros</Text>
              </View>
            </View>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar por nome ou telefone"
              placeholderTextColor="#A3918C"
              accessibilityLabel="Buscar clientes por nome ou telefone"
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
        ListEmptyComponent={<EmptyState compact title="Nenhuma cliente encontrada" message={query ? 'Tente outro nome ou telefone.' : 'As clientes cadastradas aparecerão aqui.'} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 16, flexGrow: 1 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  eyebrow: { color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1, marginBottom: 3 },
  heading: { color: colors.ink, fontSize: 23, fontWeight: '800', letterSpacing: -0.5 },
  countBadge: { backgroundColor: colors.primaryDark, borderRadius: 11, minWidth: 76, alignItems: 'center', paddingHorizontal: 11, paddingVertical: 7 },
  count: { color: colors.accent, fontWeight: '800', fontSize: 18, lineHeight: 21 },
  countLabel: { color: '#F7E5E3', fontSize: 12 },
  search: { backgroundColor: colors.surface, borderRadius: 11, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 13, paddingVertical: 11, marginBottom: 11, color: colors.ink, fontSize: 15 },
});
