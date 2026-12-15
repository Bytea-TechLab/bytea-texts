import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  Switch,
  Alert,
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  ChevronLeft,
  Moon,
  Fingerprint,
  CloudUpload,
  CloudDownload,
  ChevronRight,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import * as LocalAuthentication from 'expo-local-authentication';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, type AppTheme } from '../context/ThemeContext';
import {
  BackupValidationError,
  exportarDadosJSON,
  importarDadosJSON,
} from '../database/db';

const GITHUB_REPO_URL = 'https://github.com/Bytea-TechLab/bytea-texts';

const OPEN_SOURCE_LICENSES = [
  { name: 'React & React Native', license: 'MIT License' },
  { name: 'Expo SDK & Expo Router', license: 'MIT License' },
  { name: 'expo-sqlite / AsyncStorage', license: 'MIT License' },
  { name: 'react-native-reanimated', license: 'MIT License' },
  { name: 'react-native-pell-rich-editor', license: 'MIT License' },
  { name: 'lucide-react-native', license: 'ISC License' },
] as const;

export default function ConfigScreen() {
  const router = useRouter();
  const { theme, isDark, toggleTheme, isBiometricEnabled, toggleBiometric } = useTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  const [processando, setProcessando] = useState(false);
  const [biometriaDisponivel, setBiometriaDisponivel] = useState<boolean | null>(null);
  const [modalLicencasVisivel, setModalLicencasVisivel] = useState(false);

  const appVersion = Constants.expoConfig?.version ?? '2.5.1';

  useEffect(() => {
    let isMounted = true;
    async function checkBiometricAvailability() {
      try {
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = await LocalAuthentication.isEnrolledAsync();
        if (isMounted) setBiometriaDisponivel(hasHardware && isEnrolled);
      } catch {
        if (isMounted) setBiometriaDisponivel(false);
      }
    }
    checkBiometricAvailability();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleToggleTheme = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    void toggleTheme();
  };

  const handleToggleBiometric = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      if (!isBiometricEnabled) {
        const hasHardware = await LocalAuthentication.hasHardwareAsync();
        const isEnrolled = await LocalAuthentication.isEnrolledAsync();

        if (!hasHardware || !isEnrolled) {
          setBiometriaDisponivel(false);
          Alert.alert('Aviso', 'O seu dispositivo não possui biometria configurada.');
          return;
        }
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: 'Confirme sua identidade para proteger o aplicativo',
          cancelLabel: 'Cancelar',
          fallbackLabel: 'Usar Senha',
        });
        if (result.success) await toggleBiometric();
      } else {
        await toggleBiometric();
      }
    } catch (error) {
      console.error('Erro ao alternar biometria:', error);
      Alert.alert('Erro', 'Não foi possível alterar a configuração biométrica.');
    }
  };

  const handleExportarBackup = async () => {
    if (processando) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setProcessando(true);
    try {
      const dadosJson = await exportarDadosJSON();
      const dataFormatada = new Date().toISOString().split('T')[0];
      const baseDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
      if (!baseDir) {
        Alert.alert('Indisponível', 'O armazenamento de arquivos não está disponível neste ambiente.');
        return;
      }

      const fileUri = `${baseDir}bytea_backup_${dataFormatada}.json`;
      await FileSystem.writeAsStringAsync(fileUri, dadosJson, { encoding: 'utf8' });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'application/json',
          dialogTitle: 'Exportar Backup da Biblioteca',
        });
      } else {
        Alert.alert('Erro', 'A partilha de ficheiros não está disponível.');
      }
    } catch (error) {
      console.error('Erro ao exportar backup:', error);
      Alert.alert('Erro', 'Não foi possível gerar a cópia de segurança.');
    } finally {
      setProcessando(false);
    }
  };

  const handleImportarBackup = async () => {
    if (processando) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      'Substituir Biblioteca?',
      'Esta ação irá substituir os textos atuais pelos dados do ficheiro JSON selecionado.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Restaurar',
          style: 'destructive',
          onPress: async () => {
            setProcessando(true);
            try {
              const result = await DocumentPicker.getDocumentAsync({
                type: 'application/json',
                copyToCacheDirectory: true,
              });
              if (!result.canceled && result.assets && result.assets[0]) {
                const uri = result.assets[0].uri;
                const conteudoFicheiro = await FileSystem.readAsStringAsync(uri, {
                  encoding: 'utf8',
                });
                await importarDadosJSON(conteudoFicheiro);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                Alert.alert('Sucesso', 'Biblioteca restaurada com sucesso!');
              }
            } catch (error) {
              console.error('Erro ao importar backup:', error);
              const mensagem =
                error instanceof BackupValidationError
                  ? error.message
                  : 'Não foi possível restaurar o backup. Os seus dados atuais foram preservados.';
              Alert.alert('Erro na Restauração', mensagem);
            } finally {
              setProcessando(false);
            }
          },
        },
      ]
    );
  };

  const handleAbrirGitHub = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const supported = await Linking.canOpenURL(GITHUB_REPO_URL);
      if (supported) {
        await Linking.openURL(GITHUB_REPO_URL);
      } else {
        Alert.alert('Aviso', 'Não foi possível abrir o link do repositório neste dispositivo.');
      }
    } catch (error) {
      console.error('Erro ao abrir GitHub:', error);
      Alert.alert('Erro', 'Não foi possível abrir o repositório no navegador.');
    }
  };

  const headerTopPadding = Math.max(insets.top + 8, Platform.OS === 'ios' ? 48 : 24);

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: headerTopPadding }]}>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.back();
          }}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel="Voltar para a biblioteca"
        >
          <ChevronLeft size={28} color={theme.text} strokeWidth={2.5} />
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          Configurações
        </Text>
        <View style={{ width: 48 }} />
      </View>

      {processando && (
        <View style={styles.loaderOverlay}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      )}

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom + 40, 64) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionTitle}>Visual & Segurança</Text>
        <View style={styles.card}>
          <Pressable
            style={styles.row}
            onPress={handleToggleTheme}
            accessibilityRole="switch"
            accessibilityState={{ checked: isDark }}
            accessibilityLabel="Alternar tema escuro"
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: theme.bg }]}>
                <Moon size={20} color={theme.text} />
              </View>
              <View style={styles.rowTextGroup}>
                <Text style={styles.rowText}>Tema Escuro</Text>
                <Text style={styles.rowSubtext}>
                  {isDark ? 'Aparência escura ativa' : 'Aparência clara ativa'}
                </Text>
              </View>
            </View>
            <Switch
              value={isDark}
              onValueChange={handleToggleTheme}
              trackColor={{ true: theme.primary, false: theme.border }}
            />
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            style={styles.row}
            onPress={handleToggleBiometric}
            accessibilityRole="switch"
            accessibilityState={{ checked: isBiometricEnabled }}
            accessibilityLabel="Alternar bloqueio biométrico"
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: theme.bg }]}>
                <Fingerprint size={20} color={theme.text} />
              </View>
              <View style={styles.rowTextGroup}>
                <Text style={styles.rowText}>Bloqueio Biométrico</Text>
                <Text style={styles.rowSubtext}>
                  {biometriaDisponivel === false
                    ? 'Biometria não configurada neste dispositivo'
                    : isBiometricEnabled
                      ? 'Exigir biometria ao abrir o app'
                      : 'Proteja sua biblioteca com biometria ou PIN'}
                </Text>
              </View>
            </View>
            <Switch
              value={isBiometricEnabled}
              onValueChange={handleToggleBiometric}
              trackColor={{ true: theme.primary, false: theme.border }}
            />
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Backup Local</Text>
        <View style={styles.card}>
          <Pressable
            style={styles.row}
            onPress={handleExportarBackup}
            accessibilityRole="button"
            accessibilityLabel="Exportar backup em arquivo JSON"
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: theme.bg }]}>
                <CloudUpload size={20} color={theme.text} />
              </View>
              <View style={styles.rowTextGroup}>
                <Text style={styles.rowText}>Exportar Backup (JSON)</Text>
                <Text style={styles.rowSubtext}>Gera um arquivo local para guardar ou partilhar</Text>
              </View>
            </View>
            <ChevronRight size={20} color={theme.textMuted} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            style={styles.row}
            onPress={handleImportarBackup}
            accessibilityRole="button"
            accessibilityLabel="Restaurar biblioteca a partir de arquivo JSON"
          >
            <View style={styles.rowLeft}>
              <View style={[styles.iconBox, { backgroundColor: theme.bg }]}>
                <CloudDownload size={20} color={theme.text} />
              </View>
              <View style={styles.rowTextGroup}>
                <Text style={styles.rowText}>Restaurar Biblioteca</Text>
                <Text style={styles.rowSubtext}>Importa um backup JSON validado com segurança</Text>
              </View>
            </View>
            <ChevronRight size={20} color={theme.textMuted} />
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Sobre o Aplicativo</Text>
        <View style={[styles.card, { paddingBottom: 24 }]}>
          <View style={styles.aboutHeader}>
            <View style={styles.logoWrapper}>
              <Image
                source={require('../assets/images/bytea-logo.png')}
                style={styles.logoImage}
                resizeMode="cover"
                accessibilityLabel="Logotipo Bytea Texts"
              />
            </View>

            <Text style={styles.appName}>Bytea Texts</Text>
            <Text style={styles.appVersion}>Versão {appVersion}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Desenvolvedor</Text>
            <Text style={styles.infoValue}>Bytea TechLab</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Design System</Text>
            <Text style={styles.infoValue}>BDL v2.0</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Tecnologias Utilizadas</Text>
            <Text style={styles.infoValue}>React Native, Expo, SQLite</Text>
          </View>

          <View style={styles.divider} />

          <Pressable
            style={styles.linkRow}
            onPress={handleAbrirGitHub}
            accessibilityRole="link"
            accessibilityLabel="Ver código fonte no GitHub"
          >
            <View style={styles.rowLeft}>
              <Terminal size={20} color={theme.textMuted} />
              <Text style={styles.linkText}>Ver código fonte (GitHub)</Text>
            </View>
            <ChevronRight size={20} color={theme.textMuted} />
          </Pressable>
          <Pressable
            style={styles.linkRow}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setModalLicencasVisivel(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Abrir licenças de código aberto"
          >
            <View style={styles.rowLeft}>
              <ShieldCheck size={20} color={theme.textMuted} />
              <Text style={styles.linkText}>Licenças de Código Aberto</Text>
            </View>
            <ChevronRight size={20} color={theme.textMuted} />
          </Pressable>

          <Text style={styles.copyright}>© 2026 Bytea TechLab. Todos os direitos reservados.</Text>
        </View>
      </ScrollView>

      <Modal
        visible={modalLicencasVisivel}
        transparent
        animationType="fade"
        onRequestClose={() => setModalLicencasVisivel(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Licenças de Código Aberto</Text>
              <Pressable
                onPress={() => setModalLicencasVisivel(false)}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel="Fechar licenças"
              >
                <X size={20} color={theme.text} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {OPEN_SOURCE_LICENSES.map((item) => (
                <View key={item.name} style={styles.licenseRow}>
                  <Text style={styles.licenseName}>{item.name}</Text>
                  <Text style={styles.licenseType}>{item.license}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const getStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 12,
      paddingBottom: 14,
    },
    iconButton: {
      padding: 8,
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: { fontSize: 22, fontWeight: '800', color: theme.text, letterSpacing: -0.5 },
    content: { padding: 16 },
    sectionTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.textMuted,
      marginBottom: 12,
      marginLeft: 8,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    card: {
      backgroundColor: theme.surface,
      borderRadius: 24,
      marginBottom: 24,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: theme.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.02,
      shadowRadius: 8,
      elevation: 1,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 12,
      paddingHorizontal: 16,
      minHeight: 68,
      gap: 12,
    },
    rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 },
    rowTextGroup: { flex: 1 },
    iconBox: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    rowText: { fontSize: 16, color: theme.text, fontWeight: '600' },
    rowSubtext: { fontSize: 13, color: theme.textMuted, marginTop: 2, lineHeight: 18 },
    divider: { height: 1, backgroundColor: theme.border, marginVertical: 4, marginHorizontal: 16 },

    aboutHeader: { alignItems: 'center', paddingVertical: 28 },
    logoWrapper: {
      width: 72,
      height: 72,
      borderRadius: 24,
      marginBottom: 16,
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.25,
      shadowRadius: 16,
      elevation: 8,
      backgroundColor: theme.surface,
    },
    logoImage: { width: '100%', height: '100%', borderRadius: 24 },

    appName: { fontSize: 28, fontWeight: '800', color: theme.text, letterSpacing: -0.5, marginBottom: 4 },
    appVersion: { fontSize: 15, color: theme.textMuted, fontWeight: '600' },

    infoRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      paddingVertical: 12,
      paddingHorizontal: 16,
      gap: 24,
    },
    infoLabel: { fontSize: 15, color: theme.textMuted, fontWeight: '500', marginTop: 2 },
    infoValue: { fontSize: 15, color: theme.text, fontWeight: '700', flexShrink: 1, textAlign: 'right' },

    linkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 16,
      paddingHorizontal: 16,
      minHeight: 54,
    },
    linkText: { fontSize: 15, color: theme.text, fontWeight: '600' },
    copyright: {
      fontSize: 13,
      color: theme.textHint,
      textAlign: 'center',
      marginTop: 24,
      fontWeight: '500',
    },

    loaderOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: theme.modalOverlay,
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 999,
    },

    modalOverlay: {
      flex: 1,
      backgroundColor: theme.modalOverlay,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    modalCard: {
      width: '100%',
      maxHeight: '75%',
      backgroundColor: theme.surface,
      borderRadius: 24,
      padding: 20,
      borderWidth: 1,
      borderColor: theme.border,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 16,
    },
    modalTitle: { fontSize: 18, fontWeight: '800', color: theme.text },
    closeBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.bg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    licenseRow: {
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    licenseName: { fontSize: 15, fontWeight: '700', color: theme.text },
    licenseType: { fontSize: 13, color: theme.textMuted, marginTop: 2 },
  });
