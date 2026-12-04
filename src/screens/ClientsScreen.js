import React, { useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { FlatList, Icon as Ionicons, Pressable, SafeAreaView, Text, TextInput, View } from '../components/AdaptiveUI';
import ClientCard from '../components/ClientCard';
import ClientEditModal from '../components/ClientEditModal';
import EmptyState from '../components/EmptyState';
import { useSalon } from '../services/SalonContext';
import colors from '../theme';

export default function ClientsScreen({ navigation }) {
  const { clients, preferences, addClient } = useSalon();
  const [query, setQuery] = useState('');
  const [createVisible, setCreateVisible] = useState(false);
  const filteredClients = useMemo(() => clients.filter((client) =>
    `${client.name} ${client.phone || ''} ${client.email || ''}`.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')),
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
                <Text style={styles.resultCount} accessibilityLiveRegion="polite">
                  {query.trim()
                    ? `${filteredClients.length} ${filteredClients.length === 1 ? 'cliente encontrado' : 'clientes encontrados'}`
                    : `${filteredClients.length} ${filteredClients.length === 1 ? 'cliente' : 'clientes'}`}
                </Text>
              </View>
              <Pressable
                onPress={() => setCreateVisible(true)}
                style={styles.newClientButton}
                accessibilityRole="button"
                accessibilityLabel="Cadastrar novo cliente"
              >
                <Ionicons name="add" size={18} color="#FFFFFF" />
                <Text style={styles.newClientText}>Novo cliente</Text>
              </Pressable>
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
  content: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 16, flexGrow: 1 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  eyebrow: { color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1, marginBottom: 3 },
  heading: { color: colors.ink, fontSize: 23, fontWeight: '800', letterSpacing: -0.5 },
  resultCount: { color: colors.muted, fontSize: 13, marginTop: 1 },
  newClientButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 42, borderRadius: 10, backgroundColor: colors.primaryDark, paddingHorizontal: 9 },
  newClientText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  search: { backgroundColor: colors.surface, borderRadius: 11, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 13, paddingVertical: 11, marginBottom: 11, color: colors.ink, fontSize: 15 },
});
