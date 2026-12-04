import React from 'react';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { ActivityIndicator, Icon, Text, View } from './src/components/AdaptiveUI';
import { SalonProvider, useSalon } from './src/services/SalonContext';
import { useAppearance } from './src/services/AppearanceContext';
import colors from './src/theme';
import AgendaScreen from './src/screens/AgendaScreen';
import ClientsScreen from './src/screens/ClientsScreen';
import AssistantScreen from './src/screens/AssistantScreen';
import ClientDetailScreen from './src/screens/ClientDetailScreen';
import AppointmentDetailScreen from './src/screens/AppointmentDetailScreen';
import SettingsScreen from './src/screens/SettingsScreen';

const Tab = createMaterialTopTabNavigator();
const Stack = createNativeStackNavigator();

function MainTabs() {
  const { colors, fontScale, largeTargets } = useAppearance();
  return (
    <Tab.Navigator
      tabBarPosition="bottom"
      screenOptions={({ route }) => ({
        headerShown: false,
        swipeEnabled: true,
        animationEnabled: true,
        lazy: true,
        lazyPreloadDistance: 1,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          paddingTop: 4,
        },
        tabBarIndicatorStyle: { backgroundColor: 'transparent' },
        tabBarItemStyle: largeTargets ? { minHeight: 62 } : undefined,
        tabBarLabelStyle: { fontSize: 12 * fontScale, fontWeight: '700', textTransform: 'none' },
        tabBarIcon: ({ color, size }) => {
          const icons = {
            Agenda: 'calendar-outline',
            'Clientes & Galeria': 'people-outline',
            'IA Secretaria': 'sparkles-outline',
            Configurações: 'settings-outline',
          };
          return <Icon name={icons[route.name]} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Agenda" component={AgendaScreen} />
      <Tab.Screen name="Clientes & Galeria" component={ClientsScreen} />
      <Tab.Screen name="IA Secretaria" component={AssistantScreen} options={{ title: 'IA Secretária' }} />
      <Tab.Screen name="Configurações" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { loading, error } = useSalon();
  const { colors, fontScale, preferences } = useAppearance();

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={styles.loadingText}>Carregando os dados do salão...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={styles.errorTitle}>Não foi possível carregar os dados</Text>
        <Text style={styles.loadingText}>{error}</Text>
      </View>
    );
  }

  return (
    <NavigationContainer
      theme={{
        ...DefaultTheme,
        dark: preferences.theme === 'dark',
        colors: {
          ...DefaultTheme.colors,
          primary: colors.primary,
          background: colors.background,
          card: colors.surface,
          text: colors.ink,
          border: colors.border,
          notification: colors.accent,
        },
      }}
    >
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.ink, fontWeight: '700', fontSize: 20 * fontScale },
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
          gestureEnabled: true,
        }}
      >
        <Stack.Screen name="Início" component={MainTabs} options={{ headerShown: false }} />
        <Stack.Screen
          name="ClientDetail"
          component={ClientDetailScreen}
          options={{ title: 'Perfil da cliente' }}
        />
        <Stack.Screen
          name="AppointmentDetail"
          component={AppointmentDetailScreen}
          options={{ title: 'Detalhes do agendamento' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function AppStatusBar() {
  const { preferences } = useAppearance();
  return <StatusBar style={preferences.theme === 'dark' ? 'light' : 'dark'} />;
}

export default function App() {
  return (
    <SalonProvider>
      <AppStatusBar />
      <RootNavigator />
    </SalonProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  loadingText: { marginTop: 12, color: colors.muted, textAlign: 'center', fontSize: 15 },
  errorTitle: { color: '#9B2C2C', fontWeight: '700', fontSize: 19, textAlign: 'center' },
});
