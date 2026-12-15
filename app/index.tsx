import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TextInput,
  Pressable,
  ActivityIndicator,
  Platform,
  type ListRenderItem,
} from 'react-native';
import Animated, {
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { Search, XCircle, Plus, Settings, Trash2, Archive, Star } from 'lucide-react-native';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { buscarTextosPaginados, buscarTodosTextos } from '../database/db';
import type { TextoListItem } from '../database/types';
import { useTheme, type AppTheme } from '../context/ThemeContext';
import {
  LIBRARY_FILTERS,
  filterLibraryItems,
  getEmptyStateCopy,
  prepareLibraryItems,
  type LibraryFilter,
  type PreparedLibraryItem,
} from '../utils/library';

const PAGE_SIZE = 50;

interface CardTextoProps {
  item: PreparedLibraryItem;
  theme: AppTheme;
  styles: ReturnType<typeof getStyles>;
  filtroAtivo: LibraryFilter;
  onPress: (id: number) => void;
}

const CardTexto = React.memo(function CardTexto({
  item,
  theme,
  styles,
  filtroAtivo,
  onPress,
}: CardTextoProps) {
  const { texto, resumo, tags, dataFormatada } = item;
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePressIn = () => {
    scale.value = withSpring(0.97, { damping: 20, stiffness: 300 });
  };
  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 20, stiffness: 300 });
  };

  const tagsExibidas = tags.slice(0, 2);
  const tagsOcultas = tags.length - 2;
  const tituloExibido = texto.titulo || 'Sem título';

  return (
    <Pressable
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={() => onPress(texto.id)}
      accessibilityRole="button"
      accessibilityLabel={`Abrir texto ${tituloExibido}, classe ${texto.classe}, status ${texto.status || 'Rascunho'}`}
    >
      <Animated.View
        style={[styles.card, animatedStyle, filtroAtivo === 'Lixeira' && { opacity: 0.65 }]}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {tituloExibido}
          </Text>
          <View
            style={[
              styles.statusBadge,
              texto.status === 'Concluído' && { backgroundColor: theme.statusConcluidoBg },
              texto.status === 'Em andamento' && { backgroundColor: theme.statusAndamentoBg },
            ]}
          >
            <Text
              style={[
                styles.statusText,
                texto.status === 'Concluído' && { color: theme.statusConcluidoText },
                texto.status === 'Em andamento' && { color: theme.statusAndamentoText },
                (!texto.status || texto.status === 'Rascunho') && {
                  color: theme.statusRascunhoText,
                },
              ]}
            >
              {texto.status || 'Rascunho'}
            </Text>
          </View>
        </View>

        {resumo.length > 0 && (
          <Text style={styles.cardPreview} numberOfLines={2}>
            {resumo}
          </Text>
        )}

        <View style={styles.cardFooter}>
          <View style={styles.tagsContainer}>
            <Text
              style={[styles.tag, { backgroundColor: theme.tagClassBg, color: theme.tagClassText }]}
            >
              #{texto.classe}
            </Text>
            {texto.favorito === 1 && (
              <View
                style={[
                  styles.tag,
                  {
                    backgroundColor: theme.tagFavBg,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                  },
                ]}
              >
                <Star size={10} color={theme.tagFavText} fill={theme.tagFavText} />
                <Text style={{ fontSize: 11, fontWeight: '700', color: theme.tagFavText }}>
                  Favorito
                </Text>
              </View>
            )}
            {tagsExibidas.map((tag) => (
              <Text key={tag} style={styles.tag}>
                #{tag}
              </Text>
            ))}
            {tagsOcultas > 0 && <Text style={styles.tag}>+{tagsOcultas}</Text>}
          </View>
          <Text style={styles.date}>{dataFormatada}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
});

export default function HomeScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [textos, setTextos] = useState<TextoListItem[]>([]);
  const [filtroAtivo, setFiltroAtivo] = useState<LibraryFilter>('Todos');
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [temMais, setTemMais] = useState(true);

  const hasLoadedOnceRef = useRef(false);
  const loadedAllRef = useRef(false);

  const fabScale = useSharedValue(1);
  const fabAnimatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: fabScale.value }] }));

  const carregarInicial = useCallback(async () => {
    try {
      const dados = loadedAllRef.current
        ? await buscarTodosTextos()
        : await buscarTextosPaginados(PAGE_SIZE, 0);
      setTextos(dados || []);
      if (!loadedAllRef.current) {
        setTemMais((dados?.length ?? 0) >= PAGE_SIZE);
      }
      hasLoadedOnceRef.current = true;
    } catch (error) {
      console.warn('Erro ao carregar textos:', error);
    } finally {
      setCarregando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      async function syncOnFocus() {
        if (!hasLoadedOnceRef.current) {
          setCarregando(true);
        }
        try {
          const dados = loadedAllRef.current
            ? await buscarTodosTextos()
            : await buscarTextosPaginados(Math.max(textos.length, PAGE_SIZE), 0);
          if (!isMounted) return;
          setTextos(dados || []);
          if (!loadedAllRef.current) {
            setTemMais((dados?.length ?? 0) >= Math.max(textos.length, PAGE_SIZE));
          }
          hasLoadedOnceRef.current = true;
        } catch (error) {
          console.warn('Erro ao sincronizar textos:', error);
        } finally {
          if (isMounted) setCarregando(false);
        }
      }
      syncOnFocus();
      return () => {
        isMounted = false;
      };
    }, [textos.length])
  );

  // Ao pesquisar ou trocar para filtros específicos com paginação ativa, carrega o restante para não omitir resultados
  const garantirCargaCompleta = useCallback(async () => {
    if (loadedAllRef.current || !temMais) return;
    loadedAllRef.current = true;
    try {
      const todos = await buscarTodosTextos();
      setTextos(todos || []);
      setTemMais(false);
    } catch (error) {
      console.warn('Erro ao carregar biblioteca completa:', error);
      loadedAllRef.current = false;
    }
  }, [temMais]);

  const carregarProximaPagina = useCallback(async () => {
    if (carregandoMais || !temMais || loadedAllRef.current) return;
    setCarregandoMais(true);
    try {
      const proximos = await buscarTextosPaginados(PAGE_SIZE, textos.length);
      if (proximos.length < PAGE_SIZE) {
        setTemMais(false);
        loadedAllRef.current = true;
      }
      if (proximos.length > 0) {
        setTextos((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          const novos = proximos.filter((item) => !seen.has(item.id));
          return novos.length > 0 ? [...prev, ...novos] : prev;
        });
      }
    } catch (error) {
      console.warn('Erro ao carregar mais textos:', error);
    } finally {
      setCarregandoMais(false);
    }
  }, [carregandoMais, temMais, textos.length]);

  const handleChangeBusca = useCallback(
    (valor: string) => {
      setBusca(valor);
      if (valor.trim().length > 0 && temMais) {
        void garantirCargaCompleta();
      }
    },
    [garantirCargaCompleta, temMais]
  );

  const handleSelectFiltro = useCallback(
    (item: LibraryFilter) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setFiltroAtivo(item);
      if (item !== 'Todos' && temMais) {
        void garantirCargaCompleta();
      }
    },
    [garantirCargaCompleta, temMais]
  );

  const handleOpenTexto = useCallback(
    (id: number) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      router.push(`/editor/${id}`);
    },
    [router]
  );

  const preparedItems = useMemo(() => prepareLibraryItems(textos), [textos]);

  const textosFiltrados = useMemo(
    () => filterLibraryItems(preparedItems, filtroAtivo, busca),
    [preparedItems, filtroAtivo, busca]
  );

  const emptyCopy = useMemo(() => getEmptyStateCopy(filtroAtivo, busca), [filtroAtivo, busca]);

  const sectionTitle = useMemo(() => {
    if (busca.trim() !== '') return 'Resultados';
    if (filtroAtivo === 'Todos') return 'Recentes';
    return filtroAtivo;
  }, [busca, filtroAtivo]);

  const renderItem: ListRenderItem<PreparedLibraryItem> = useCallback(
    ({ item }) => (
      <CardTexto
        item={item}
        theme={theme}
        styles={styles}
        filtroAtivo={filtroAtivo}
        onPress={handleOpenTexto}
      />
    ),
    [theme, styles, filtroAtivo, handleOpenTexto]
  );

  const keyExtractor = useCallback((item: PreparedLibraryItem) => String(item.texto.id), []);

  const headerTopPadding = Math.max(insets.top + 8, Platform.OS === 'ios' ? 48 : 24);
  const fabBottom = Math.max(insets.bottom + 20, 32);

  return (
    <View style={styles.container}>
      <BlurView
        intensity={theme.isDark ? 30 : 65}
        tint={theme.blurTint}
        style={[styles.glassHeader, { paddingTop: headerTopPadding }]}
      >
        <View style={styles.headerTop}>
          <Text style={styles.title} accessibilityRole="header">
            Biblioteca
          </Text>
          <Link href="/config" asChild>
            <Pressable
              style={styles.settingsButton}
              onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
              accessibilityRole="button"
              accessibilityLabel="Abrir configurações"
            >
              <Settings size={22} color={theme.text} />
            </Pressable>
          </Link>
        </View>

        <View style={styles.searchContainer}>
          <Search size={20} color={theme.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            placeholder="Pesquisar títulos, conteúdo ou tags..."
            style={styles.searchInput}
            placeholderTextColor={theme.textHint}
            value={busca}
            onChangeText={handleChangeBusca}
            returnKeyType="search"
            accessibilityLabel="Pesquisar textos"
          />
          {busca.length > 0 && (
            <Pressable
              style={{ padding: 8 }}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setBusca('');
              }}
              accessibilityRole="button"
              accessibilityLabel="Limpar pesquisa"
            >
              <XCircle size={20} color={theme.textMuted} />
            </Pressable>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filtersWrapper}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}
        >
          {LIBRARY_FILTERS.map((item) => {
            const ativo = filtroAtivo === item;
            return (
              <Pressable
                key={item}
                onPress={() => handleSelectFiltro(item)}
                accessibilityRole="button"
                accessibilityState={{ selected: ativo }}
                accessibilityLabel={`Filtrar por ${item}`}
                style={[
                  styles.filterChip,
                  ativo &&
                    (item === 'Lixeira'
                      ? { backgroundColor: theme.dangerBg, borderColor: theme.dangerBg }
                      : styles.filterChipActive),
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    ativo &&
                      (item === 'Lixeira' ? { color: theme.dangerText } : styles.filterTextActive),
                  ]}
                >
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </BlurView>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{sectionTitle}</Text>
        {!carregando && (
          <Text style={styles.sectionCount} accessibilityLabel={`${textosFiltrados.length} textos`}>
            {textosFiltrados.length} {textosFiltrados.length === 1 ? 'texto' : 'textos'}
          </Text>
        )}
      </View>

      {carregando ? (
        <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: 64 }} />
      ) : (
        <FlatList
          data={textosFiltrados}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom + 104, 120) },
          ]}
          showsVerticalScrollIndicator={false}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          onEndReached={carregarProximaPagina}
          onEndReachedThreshold={0.4}
          refreshing={false}
          onRefresh={carregarInicial}
          ListFooterComponent={
            carregandoMais ? (
              <ActivityIndicator size="small" color={theme.primary} style={{ marginVertical: 16 }} />
            ) : null
          }
          ListEmptyComponent={
            <Animated.View entering={FadeInDown.duration(300)} style={styles.emptyContainer}>
              {filtroAtivo === 'Lixeira' ? (
                <Trash2 size={48} color={theme.border} style={{ marginBottom: 16 }} strokeWidth={1.5} />
              ) : filtroAtivo === 'Arquivados' ? (
                <Archive
                  size={48}
                  color={theme.border}
                  style={{ marginBottom: 16 }}
                  strokeWidth={1.5}
                />
              ) : filtroAtivo === 'Favoritos' ? (
                <Star size={48} color={theme.border} style={{ marginBottom: 16 }} strokeWidth={1.5} />
              ) : (
                <Search size={48} color={theme.border} style={{ marginBottom: 16 }} strokeWidth={1.5} />
              )}
              <Text style={styles.emptyTitle}>{emptyCopy.title}</Text>
              <Text style={styles.emptySubtitle}>{emptyCopy.subtitle}</Text>
            </Animated.View>
          }
        />
      )}

      {filtroAtivo !== 'Lixeira' && (
        <Pressable
          style={[styles.fabPosition, { bottom: fabBottom }]}
          accessibilityRole="button"
          accessibilityLabel="Criar novo texto"
          onPressIn={() => {
            fabScale.value = withSpring(0.97, { damping: 20, stiffness: 300 });
          }}
          onPressOut={() => {
            fabScale.value = withSpring(1, { damping: 20, stiffness: 300 });
          }}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push('/editor/novo');
          }}
        >
          <Animated.View style={[styles.fabShadow, fabAnimatedStyle]}>
            <View style={styles.fabContent}>
              <Plus size={32} color="#FFF" strokeWidth={2.5} />
            </View>
          </Animated.View>
        </Pressable>
      )}
    </View>
  );
}

const getStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.bg },
    glassHeader: {
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
      zIndex: 50,
    },
    headerTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      marginBottom: 12,
    },
    title: { fontSize: 32, fontWeight: '800', color: theme.text, letterSpacing: -1 },
    settingsButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: theme.surface,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.04,
      shadowRadius: 8,
      elevation: 2,
    },
    searchContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: 16,
      marginHorizontal: 16,
      paddingHorizontal: 16,
      height: 52,
      borderWidth: 1,
      borderColor: theme.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.02,
      shadowRadius: 8,
      elevation: 1,
      marginBottom: 12,
    },
    searchInput: { flex: 1, fontSize: 16, color: theme.text, padding: 0, height: '100%' },
    filtersWrapper: { maxHeight: 40 },
    filterChip: {
      backgroundColor: theme.surface,
      paddingHorizontal: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.border,
      height: 40,
      justifyContent: 'center',
    },
    filterChipActive: { backgroundColor: theme.chipActiveBg, borderColor: theme.chipActiveBg },
    filterText: { fontSize: 13, fontWeight: '600', color: theme.textMuted },
    filterTextActive: { color: theme.chipActiveText, fontWeight: '700' },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      marginTop: 16,
      marginBottom: 12,
    },
    sectionTitle: { fontSize: 22, fontWeight: '800', color: theme.text, letterSpacing: -0.5 },
    sectionCount: { fontSize: 13, fontWeight: '600', color: theme.textMuted },
    scrollContent: { paddingTop: 4, flexGrow: 1 },
    emptyContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingTop: 84,
      paddingHorizontal: 32,
    },
    emptyTitle: {
      fontSize: 17,
      color: theme.text,
      fontWeight: '700',
      textAlign: 'center',
      marginBottom: 6,
    },
    emptySubtitle: {
      fontSize: 14,
      color: theme.textMuted,
      fontWeight: '500',
      textAlign: 'center',
      lineHeight: 20,
    },

    card: {
      backgroundColor: theme.surface,
      borderRadius: 20,
      padding: 16,
      marginHorizontal: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: theme.border,
      shadowColor: theme.isDark ? '#000' : '#9CA3AF',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: theme.isDark ? 0.3 : 0.04,
      shadowRadius: 12,
      elevation: 2,
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
      gap: 8,
    },
    cardTitle: { fontSize: 17, fontWeight: '700', color: theme.text, flex: 1, letterSpacing: -0.3 },
    statusBadge: {
      backgroundColor: theme.statusRascunhoBg,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
    },
    statusText: { fontSize: 12, fontWeight: '700', color: theme.statusRascunhoText },
    cardPreview: { fontSize: 15, color: theme.textMuted, lineHeight: 22, marginBottom: 12 },
    cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
    date: { fontSize: 12, fontWeight: '600', color: theme.textHint },
    tagsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, flex: 1, marginRight: 8 },
    tag: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.tagText,
      backgroundColor: theme.tagBg,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 8,
      overflow: 'hidden',
    },
    fabPosition: { position: 'absolute', right: 16, zIndex: 99 },
    fabShadow: {
      shadowColor: theme.primary,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: theme.isDark ? 0.5 : 0.3,
      shadowRadius: 16,
      elevation: 8,
    },
    fabContent: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: theme.primary,
      justifyContent: 'center',
      alignItems: 'center',
    },
  });
