import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  Pressable,
  Text,
  Platform,
  Modal,
  ScrollView,
  Alert,
  Share,
  Animated,
  Keyboard,
  PanResponder,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ChevronLeft,
  Maximize2,
  Minimize2,
  Edit2,
  CheckCircle2,
  MoreHorizontal,
  Trash2,
  RefreshCcw,
  AlertTriangle,
  Star,
  Archive,
  Share2,
  FileText,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { RichEditor, RichToolbar, actions } from 'react-native-pell-rich-editor';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getTextoPorId,
  deletarTexto,
  getTagsDoTexto,
  alternarLixeira,
} from '../../database/db';
import { useTheme, type AppTheme } from '../../context/ThemeContext';
import { StatusBar } from 'expo-status-bar';
import { buildPdfHtml, stripHtmlToPlainText } from '../../utils/sanitizer';
import {
  EditorPersistenceController,
  type EditorDocumentState,
} from '../../utils/editorPersistence';

const STATUS_OPCOES = ['Rascunho', 'Em andamento', 'Concluído'] as const;
const CLASSES_OPCOES = ['Anotação', 'Poema', 'História', 'Conto', 'Outro'] as const;

type SaveFeedbackState = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

const SCRIPT_LISTAS_INTELIGENTES = `(function() { var ed = document.getElementById('editor'); if (!ed || ed.dataset.byteaListsBound) return; ed.dataset.byteaListsBound = '1'; ed.addEventListener('keydown', function(e) { if (e.key === 'Enter') { var selection = window.getSelection(); if (!selection || !selection.rangeCount) return; var range = selection.getRangeAt(0); var container = range.startContainer; var textoLinha = (container.textContent || '').trimStart(); var matchNumero = textoLinha.match(/^(\\d+)\\.\\s+\\S/); var matchLetra = textoLinha.match(/^([a-z])\\.\\s+\\S/); if (matchNumero) { var proximoNumero = parseInt(matchNumero[1], 10) + 1; setTimeout(function() { document.execCommand('insertHTML', false, proximoNumero + '.&nbsp;'); }, 10); } else if (matchLetra) { var code = matchLetra[1].charCodeAt(0); if (code < 122) { var proximaLetra = String.fromCharCode(code + 1); setTimeout(function() { document.execCommand('insertHTML', false, proximaLetra + '.&nbsp;'); }, 10); } } } }); })();`;

function parseRouteId(rawId: string | string[] | undefined): number | null {
  const value = Array.isArray(rawId) ? rawId[0] : rawId;
  if (!value || value === 'novo') return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export default function EditorScreen() {
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const richText = useRef<RichEditor>(null);
  const { height: screenHeight } = useWindowDimensions();
  const screenHeightRef = useRef(screenHeight);
  screenHeightRef.current = screenHeight;

  const initialNumericId = parseRouteId(id);

  const [currentId, setCurrentId] = useState<number | null>(initialNumericId);
  const [titulo, setTitulo] = useState('');
  const [conteudo, setConteudo] = useState('');
  const [classe, setClasse] = useState<string>('Anotação');
  const [statusDoc, setStatusDoc] = useState<string>('Rascunho');
  const [isFavorito, setIsFavorito] = useState(false);
  const [isArquivado, setIsArquivado] = useState(false);
  const [isExcluido, setIsExcluido] = useState(false);
  const [tagsInput, setTagsInput] = useState('');
  const [saveState, setSaveState] = useState<SaveFeedbackState>('idle');

  const [carregandoDados, setCarregandoDados] = useState(true);
  const [editorPronto, setEditorPronto] = useState(false);
  const [gerandoPdf, setGerandoPdf] = useState(false);

  const [isEditing, setIsEditing] = useState(initialNumericId === null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [menuVisivel, setMenuVisivel] = useState(false);
  const [modalExclusaoVisivel, setModalExclusaoVisivel] = useState(false);

  // Animações BML
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const animacaoHeaderY = useRef(new Animated.Value(0)).current;
  const keyboardTranslateY = useRef(new Animated.Value(0)).current;
  const panY = useRef(new Animated.Value(screenHeight)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const dialogScale = useRef(new Animated.Value(0.9)).current;
  const dialogOpacity = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0.3)).current;

  const isMountedRef = useRef(true);
  const hasHydratedRef = useRef(false);
  const statusResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dialogHapticTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dialogOpenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editorInitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dadosSalvarRef = useRef<EditorDocumentState>({
    titulo,
    conteudo,
    classe,
    statusDoc,
    isFavorito,
    isArquivado,
    tagsInput,
    currentId,
    carregandoDados,
    isExcluido,
  });

  dadosSalvarRef.current = {
    titulo,
    conteudo,
    classe,
    statusDoc,
    isFavorito,
    isArquivado,
    tagsInput,
    currentId,
    carregandoDados,
    isExcluido,
  };

  const persistenceRef = useRef<EditorPersistenceController | null>(null);
  if (!persistenceRef.current) {
    persistenceRef.current = new EditorPersistenceController(initialNumericId, {
      onCreated: (novoId) => {
        if (!isMountedRef.current) return;
        setCurrentId(novoId);
        router.setParams({ id: novoId.toString() });
      },
      onError: (err) => {
        console.error('Erro ao salvar documento:', err);
      },
    });
  }

  const textoLimpo = useMemo(() => stripHtmlToPlainText(conteudo), [conteudo]);

  // Shimmer do Skeleton
  useEffect(() => {
    if (!editorPronto) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 0.7, duration: 800, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 0.3, duration: 800, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => {
        loop.stop();
      };
    }
    return undefined;
  }, [editorPronto, pulseAnim]);

  const executarPersistenciaInviolavel = useCallback(async (): Promise<boolean> => {
    const controller = persistenceRef.current;
    if (!controller) return false;
    try {
      if (isMountedRef.current) setSaveState('saving');
      await controller.save(dadosSalvarRef.current);
      if (isMountedRef.current) {
        setSaveState('saved');
        if (statusResetTimerRef.current) clearTimeout(statusResetTimerRef.current);
        statusResetTimerRef.current = setTimeout(() => {
          if (isMountedRef.current) setSaveState('idle');
        }, 1500);
      }
      return true;
    } catch {
      if (isMountedRef.current) setSaveState('error');
      return false;
    }
  }, []);

  // Carga inicial e cleanup seguro no unmount
  useEffect(() => {
    isMountedRef.current = true;
    hasHydratedRef.current = false;
    const controller = persistenceRef.current;

    async function carregar() {
      if (initialNumericId !== null) {
        const texto = await getTextoPorId(initialNumericId);
        if (isMountedRef.current && texto) {
          setTitulo(texto.titulo || '');
          setConteudo(texto.conteudo || '');
          setClasse(texto.classe || 'Anotação');
          setStatusDoc(texto.status || 'Rascunho');
          setIsFavorito(texto.favorito === 1);
          setIsArquivado(texto.arquivado === 1);
          setIsExcluido(texto.excluido === 1);
          const tagsDoc = await getTagsDoTexto(initialNumericId);
          if (isMountedRef.current) {
            setTagsInput(tagsDoc);
          }
        }
      }
      if (isMountedRef.current) {
        setCarregandoDados(false);
      }
    }

    carregar();

    return () => {
      isMountedRef.current = false;
      if (statusResetTimerRef.current) clearTimeout(statusResetTimerRef.current);
      if (dialogHapticTimerRef.current) clearTimeout(dialogHapticTimerRef.current);
      if (dialogOpenTimerRef.current) clearTimeout(dialogOpenTimerRef.current);
      if (editorInitTimerRef.current) clearTimeout(editorInitTimerRef.current);
      if (controller) {
        void controller.flush(dadosSalvarRef.current).catch(() => undefined);
      }
    };
  }, [initialNumericId]);

  // Auto-save com indicação clara de alterações pendentes -> a guardar -> guardado
  useEffect(() => {
    if (carregandoDados || isExcluido) return;
    if (!hasHydratedRef.current) {
      hasHydratedRef.current = true;
      return;
    }
    if (!titulo.trim() && !conteudo.trim() && !currentId) return;

    setSaveState('pending');
    const timer = setTimeout(async () => {
      await executarPersistenciaInviolavel();
    }, 1200);

    return () => {
      clearTimeout(timer);
    };
  }, [
    titulo,
    conteudo,
    classe,
    statusDoc,
    isFavorito,
    isArquivado,
    tagsInput,
    carregandoDados,
    isExcluido,
    currentId,
    executarPersistenciaInviolavel,
  ]);

  useEffect(() => {
    Animated.spring(animacaoHeaderY, {
      toValue: isFullscreen ? -(insets.top + 100) : 0,
      tension: 80,
      friction: 12,
      useNativeDriver: true,
    }).start();
  }, [isFullscreen, animacaoHeaderY, insets.top]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const subShow = Keyboard.addListener(showEvent, (e) => {
      Animated.timing(keyboardTranslateY, {
        toValue: -e.endCoordinates.height,
        duration: 250,
        useNativeDriver: true,
      }).start();
    });
    const subHide = Keyboard.addListener(hideEvent, () => {
      Animated.timing(keyboardTranslateY, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start();
    });
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, [keyboardTranslateY]);

  const abrirMenu = () => {
    setMenuVisivel(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Animated.parallel([
      Animated.spring(panY, {
        toValue: 0,
        damping: 24,
        stiffness: 220,
        mass: 1,
        useNativeDriver: true,
      }),
      Animated.timing(overlayOpacity, { toValue: 1, duration: 350, useNativeDriver: true }),
    ]).start();
  };

  const fecharMenu = useCallback(() => {
    Keyboard.dismiss();
    Animated.parallel([
      Animated.timing(panY, {
        toValue: screenHeightRef.current,
        duration: 350,
        useNativeDriver: true,
      }),
      Animated.timing(overlayOpacity, { toValue: 0, duration: 350, useNativeDriver: true }),
    ]).start(() => {
      if (isMountedRef.current) setMenuVisivel(false);
    });
  }, [overlayOpacity, panY]);

  const abrirDialogExclusao = () => {
    fecharMenu();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    if (dialogHapticTimerRef.current) clearTimeout(dialogHapticTimerRef.current);
    if (dialogOpenTimerRef.current) clearTimeout(dialogOpenTimerRef.current);

    dialogHapticTimerRef.current = setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }, 150);

    dialogOpenTimerRef.current = setTimeout(() => {
      if (!isMountedRef.current) return;
      setModalExclusaoVisivel(true);
      Animated.parallel([
        Animated.spring(dialogScale, {
          toValue: 1,
          damping: 20,
          stiffness: 250,
          useNativeDriver: true,
        }),
        Animated.timing(dialogOpacity, { toValue: 1, duration: 250, useNativeDriver: true }),
      ]).start();
    }, 350);
  };

  const fecharDialogExclusao = () => {
    Animated.parallel([
      Animated.timing(dialogScale, { toValue: 0.9, duration: 200, useNativeDriver: true }),
      Animated.timing(dialogOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      if (isMountedRef.current) setModalExclusaoVisivel(false);
    });
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => Math.abs(gestureState.dy) > 5,
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) panY.setValue(gestureState.dy);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > screenHeightRef.current * 0.2 || gestureState.vy > 1.2) {
          fecharMenu();
        } else {
          Animated.spring(panY, {
            toValue: 0,
            damping: 24,
            stiffness: 220,
            mass: 1,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  const tratarMudancaConteudoRichText = (html: string) => {
    setConteudo(html);
  };

  const handleVoltar = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (persistenceRef.current) {
      try {
        await persistenceRef.current.flush(dadosSalvarRef.current);
      } catch {
        // Já registrado; prossegue com a navegação
      }
    }
    router.back();
  };

  const handleConcluirEdicao = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsEditing(false);
    richText.current?.dismissKeyboard();
    await executarPersistenciaInviolavel();
  };

  const confirmarExclusao = async () => {
    const targetId = persistenceRef.current?.getId() ?? currentId;
    if (targetId !== null) {
      try {
        if (isExcluido) {
          await deletarTexto(targetId);
        } else {
          await alternarLixeira(targetId, 1);
        }
        fecharDialogExclusao();
        router.back();
      } catch (error) {
        console.error('Erro ao excluir documento:', error);
        Alert.alert('Erro', 'Não foi possível concluir a exclusão do texto.');
      }
    }
  };

  const restaurarTexto = async () => {
    const targetId = persistenceRef.current?.getId() ?? currentId;
    if (targetId !== null) {
      try {
        await alternarLixeira(targetId, 0);
        if (isMountedRef.current) setIsExcluido(false);
        fecharMenu();
      } catch (error) {
        console.error('Erro ao restaurar texto:', error);
        Alert.alert('Erro', 'Não foi possível restaurar o texto.');
      }
    }
  };

  const gerarPDF = async () => {
    if (gerandoPdf) return;
    fecharMenu();
    setGerandoPdf(true);
    try {
      const htmlTemplate = buildPdfHtml(titulo, conteudo);
      const { uri } = await Print.printToFileAsync({ html: htmlTemplate });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Partilhar Documento',
        });
      } else {
        Alert.alert('Indisponível', 'A partilha de ficheiros não está disponível neste dispositivo.');
      }
    } catch (error) {
      console.error('Erro ao gerar PDF:', error);
      Alert.alert('Erro', 'Não foi possível gerar o PDF do documento.');
    } finally {
      if (isMountedRef.current) setGerandoPdf(false);
    }
  };

  const statusPill = useMemo(() => {
    if (isExcluido) {
      return { label: 'Na Lixeira', color: theme.dangerText, dotColor: theme.danger };
    }
    switch (saveState) {
      case 'pending':
        return { label: 'Alterações pendentes', color: theme.warning, dotColor: theme.warning };
      case 'saving':
        return { label: 'A guardar...', color: theme.primary, dotColor: theme.primary };
      case 'saved':
        return { label: 'Guardado', color: theme.success, dotColor: theme.success };
      case 'error':
        return { label: 'Erro ao guardar', color: theme.dangerText, dotColor: theme.danger };
      default:
        return { label: statusDoc, color: theme.textMuted, dotColor: null };
    }
  }, [isExcluido, saveState, statusDoc, theme]);

  const headerTopPadding = Math.max(insets.top + 8, Platform.OS === 'ios' ? 48 : 24);
  const headerTotalOffset = headerTopPadding + 64;

  return (
    <View style={styles.container}>
      <StatusBar hidden={isFullscreen} style={isDark ? 'light' : 'dark'} animated />

      <Animated.View
        style={[styles.animatedHeader, { transform: [{ translateY: animacaoHeaderY }] }]}
      >
        <View style={[styles.header, { paddingTop: headerTopPadding }]}>
          <Pressable
            onPress={handleVoltar}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel="Voltar para a biblioteca"
          >
            <ChevronLeft size={28} color={theme.text} strokeWidth={2.5} />
          </Pressable>
          <View
            style={styles.statusContainer}
            accessibilityLiveRegion="polite"
            accessibilityLabel={`Estado do documento: ${statusPill.label}`}
          >
            {statusPill.dotColor && (
              <View style={[styles.statusDot, { backgroundColor: statusPill.dotColor }]} />
            )}
            <Text style={[styles.statusText, { color: statusPill.color }]} numberOfLines={1}>
              {statusPill.label}
            </Text>
          </View>
          <View style={styles.headerRightActions}>
            {!isEditing && !isExcluido && (
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIsFullscreen(true);
                }}
                style={styles.iconButton}
                accessibilityRole="button"
                accessibilityLabel="Entrar em tela cheia"
              >
                <Maximize2 size={22} color={theme.text} />
              </Pressable>
            )}
            {!isEditing && !isExcluido && (
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setIsEditing(true);
                }}
                style={styles.iconButton}
                accessibilityRole="button"
                accessibilityLabel="Editar texto"
              >
                <Edit2 size={22} color={theme.text} />
              </Pressable>
            )}
            {isEditing && !isExcluido && (
              <Pressable
                onPress={handleConcluirEdicao}
                style={styles.iconButton}
                accessibilityRole="button"
                accessibilityLabel="Concluir edição e salvar"
              >
                <CheckCircle2 size={26} color={theme.primary} />
              </Pressable>
            )}
            <Pressable
              onPress={abrirMenu}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel="Mais opções do documento"
            >
              <MoreHorizontal size={26} color={theme.text} />
            </Pressable>
          </View>
        </View>
      </Animated.View>

      {isFullscreen && (
        <View style={[styles.fullscreenHeader, { top: Math.max(insets.top + 8, 24) }]}>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setIsFullscreen(false);
            }}
            style={styles.exitFullscreenBtn}
            accessibilityRole="button"
            accessibilityLabel="Sair da tela cheia"
          >
            <Minimize2 size={20} color={theme.text} />
            <Text style={[styles.exitFullscreenText, { color: theme.text }]}>Sair</Text>
          </Pressable>
        </View>
      )}

      {isExcluido && (
        <View
          style={[
            styles.trashBanner,
            { backgroundColor: theme.dangerBg, marginTop: headerTotalOffset },
          ]}
        >
          <Trash2 size={20} color={theme.dangerText} />
          <Text style={[styles.trashBannerText, { color: theme.dangerText }]}>
            Este texto está na lixeira. Restaure-o no menu para voltar a editar.
          </Text>
        </View>
      )}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.editorContainer,
          {
            paddingTop: isExcluido ? 16 : isFullscreen ? Math.max(insets.top + 24, 36) : headerTotalOffset + 12,
            paddingBottom: isEditing ? Math.max(insets.bottom + 140, 160) : Math.max(insets.bottom + 32, 40),
          },
          isExcluido && { opacity: 0.6 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <TextInput
          style={styles.titleInput}
          placeholder="Título..."
          placeholderTextColor={theme.textHint}
          value={titulo}
          onChangeText={setTitulo}
          maxLength={150}
          multiline
          onBlur={() => {
            void executarPersistenciaInviolavel();
          }}
          editable={isEditing && !isExcluido}
          accessibilityLabel="Título do documento"
        />

        {!editorPronto && !carregandoDados && (
          <Animated.View style={[styles.skeletonContainer, { opacity: pulseAnim }]}>
            <View style={[styles.skeletonLine, { width: '100%' }]} />
            <View style={[styles.skeletonLine, { width: '90%' }]} />
            <View style={[styles.skeletonLine, { width: '95%' }]} />
            <View style={[styles.skeletonLine, { width: '70%' }]} />
          </Animated.View>
        )}

        {!carregandoDados && (
          <Animated.View style={{ flex: 1, opacity: fadeAnim }}>
            <RichEditor
              ref={richText}
              initialContentHTML={conteudo}
              editorInitializedCallback={() => {
                if (editorInitTimerRef.current) clearTimeout(editorInitTimerRef.current);
                editorInitTimerRef.current = setTimeout(() => {
                  if (!isMountedRef.current) return;
                  if (dadosSalvarRef.current.conteudo) {
                    richText.current?.setContentHTML(dadosSalvarRef.current.conteudo);
                  }
                  richText.current?.injectJavascript(SCRIPT_LISTAS_INTELIGENTES);
                  setEditorPronto(true);
                  Animated.timing(fadeAnim, {
                    toValue: 1,
                    duration: 350,
                    useNativeDriver: true,
                  }).start();
                }, 350);
              }}
              onChange={tratarMudancaConteudoRichText}
              onBlur={() => {
                void executarPersistenciaInviolavel();
              }}
              disabled={!isEditing || isExcluido}
              placeholder={isEditing ? 'Comece a escrever sua obra...' : ''}
              containerStyle={{ backgroundColor: 'transparent' }}
              // @ts-ignore prop suportada pelo WebView subjacente
              webViewProps={{ backgroundColor: 'transparent', androidLayerType: 'software' }}
              editorStyle={{
                backgroundColor: theme.bg,
                color: theme.text,
                placeholderColor: theme.textHint,
                contentCSSText: `font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; font-size: 17px; line-height: 1.6; padding-bottom: 400px;`,
              }}
              useContainer={false}
              scrollEnabled={false}
              style={{ flex: 1, minHeight: 400, backgroundColor: theme.bg }}
            />
          </Animated.View>
        )}
      </ScrollView>

      {isEditing && !isExcluido && !carregandoDados && (
        <Animated.View
          style={[styles.floatingBarWrapper, { transform: [{ translateY: keyboardTranslateY }] }]}
        >
          <View
            style={[
              styles.richBarContainer,
              { paddingBottom: Math.max(insets.bottom, 12) },
            ]}
          >
            <RichToolbar
              editor={richText}
              actions={[
                actions.setBold,
                actions.setItalic,
                actions.setUnderline,
                actions.setStrikethrough,
                actions.heading1,
                actions.heading2,
                actions.insertBulletsList,
                actions.insertOrderedList,
                actions.alignLeft,
                actions.alignCenter,
              ]}
              iconMap={{
                [actions.heading1]: ({ tintColor }: { tintColor?: string }) => (
                  <Text style={{ color: tintColor, fontWeight: '800', fontSize: 18 }}>H1</Text>
                ),
                [actions.heading2]: ({ tintColor }: { tintColor?: string }) => (
                  <Text style={{ color: tintColor, fontWeight: '700', fontSize: 16 }}>H2</Text>
                ),
              }}
              style={styles.richBar}
              iconTint={theme.textMuted}
              selectedIconTint={theme.chipActiveText}
              selectedButtonStyle={styles.activeToolbarButton}
            />
          </View>
        </Animated.View>
      )}

      {/* Modal BDL 3.0 Bottom Sheet */}
      <Modal visible={menuVisivel} transparent animationType="none" onRequestClose={fecharMenu}>
        <Animated.View style={[styles.modalOverlay, { opacity: overlayOpacity }]}>
          <Pressable
            style={styles.modalBackground}
            onPress={fecharMenu}
            accessibilityRole="button"
            accessibilityLabel="Fechar menu de opções"
          />
        </Animated.View>
        <Animated.View
          style={[
            styles.modalContent,
            {
              transform: [{ translateY: panY }],
              paddingBottom: Math.max(insets.bottom + 24, 40),
            },
          ]}
        >
          <View {...panResponder.panHandlers} style={styles.panHeader}>
            <View style={styles.modalHandle} />
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.quickActionsWrapper}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.quickActions}
              >
                {isExcluido ? (
                  <>
                    <Pressable
                      style={styles.actionBtn}
                      onPress={restaurarTexto}
                      accessibilityRole="button"
                      accessibilityLabel="Restaurar texto da lixeira"
                    >
                      <View style={[styles.actionIcon, { backgroundColor: theme.tagFavBg }]}>
                        <RefreshCcw size={28} color={theme.tagFavText} />
                      </View>
                      <Text style={styles.actionText}>Restaurar</Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionBtn}
                      onPress={abrirDialogExclusao}
                      accessibilityRole="button"
                      accessibilityLabel="Excluir texto definitivamente"
                    >
                      <View style={[styles.actionIcon, { backgroundColor: theme.dangerBg }]}>
                        <AlertTriangle size={28} color={theme.dangerText} />
                      </View>
                      <Text style={[styles.actionText, { color: theme.dangerText }]} numberOfLines={1}>
                        Excluir
                      </Text>
                    </Pressable>
                  </>
                ) : (
                  <>
                    <Pressable
                      style={styles.actionBtn}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isFavorito }}
                      accessibilityLabel={isFavorito ? 'Remover dos favoritos' : 'Marcar como favorito'}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        setIsFavorito(!isFavorito);
                      }}
                    >
                      <View
                        style={[styles.actionIcon, isFavorito && { backgroundColor: theme.tagFavBg }]}
                      >
                        <Star
                          size={28}
                          color={isFavorito ? theme.tagFavText : theme.text}
                          fill={isFavorito ? theme.tagFavText : 'transparent'}
                        />
                      </View>
                      <Text style={styles.actionText} numberOfLines={1}>
                        {isFavorito ? 'Favorito' : 'Favoritar'}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionBtn}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isArquivado }}
                      accessibilityLabel={isArquivado ? 'Desarquivar texto' : 'Arquivar texto'}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        setIsArquivado(!isArquivado);
                      }}
                    >
                      <View
                        style={[styles.actionIcon, isArquivado && { backgroundColor: theme.tagBg }]}
                      >
                        <Archive size={28} color={isArquivado ? theme.tagText : theme.text} />
                      </View>
                      <Text style={styles.actionText} numberOfLines={1}>
                        {isArquivado ? 'Arquivado' : 'Arquivar'}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Compartilhar texto puro"
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        fecharMenu();
                        Share.share({ message: `${titulo}\n\n${textoLimpo}` });
                      }}
                    >
                      <View style={[styles.actionIcon, { backgroundColor: theme.statusAndamentoBg }]}>
                        <Share2 size={28} color={theme.statusAndamentoText} />
                      </View>
                      <Text
                        style={[styles.actionText, { color: theme.statusAndamentoText }]}
                        numberOfLines={1}
                      >
                        Enviar
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionBtn}
                      onPress={gerarPDF}
                      disabled={gerandoPdf}
                      accessibilityRole="button"
                      accessibilityLabel="Gerar PDF do documento"
                    >
                      <View style={[styles.actionIcon, { backgroundColor: theme.statusConcluidoBg }]}>
                        <FileText size={28} color={theme.statusConcluidoText} />
                      </View>
                      <Text
                        style={[styles.actionText, { color: theme.statusConcluidoText }]}
                        numberOfLines={1}
                      >
                        {gerandoPdf ? 'Gerando...' : 'Gerar PDF'}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.actionBtn}
                      onPress={abrirDialogExclusao}
                      accessibilityRole="button"
                      accessibilityLabel="Mover texto para a lixeira"
                    >
                      <View style={[styles.actionIcon, { backgroundColor: theme.dangerBg }]}>
                        <Trash2 size={28} color={theme.dangerText} />
                      </View>
                      <Text style={[styles.actionText, { color: theme.dangerText }]} numberOfLines={1}>
                        Apagar
                      </Text>
                    </Pressable>
                  </>
                )}
              </ScrollView>
            </View>

            {!isExcluido && (
              <>
                <Text style={styles.sectionTitle}>Status</Text>
                <View style={styles.chipGroup}>
                  {STATUS_OPCOES.map((item) => (
                    <Pressable
                      key={item}
                      accessibilityRole="button"
                      accessibilityState={{ selected: statusDoc === item }}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setStatusDoc(item);
                      }}
                      style={[styles.chip, statusDoc === item && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, statusDoc === item && styles.chipTextActive]}>
                        {item}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.sectionTitle}>Classe</Text>
                <View style={styles.chipGroup}>
                  {CLASSES_OPCOES.map((item) => (
                    <Pressable
                      key={item}
                      accessibilityRole="button"
                      accessibilityState={{ selected: classe === item }}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setClasse(item);
                      }}
                      style={[styles.chip, classe === item && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, classe === item && styles.chipTextActive]}>
                        {item}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.sectionTitle}>Tags</Text>
                <TextInput
                  style={styles.tagsInputUI}
                  placeholder="Ex: terror, romance..."
                  placeholderTextColor={theme.textHint}
                  value={tagsInput}
                  onChangeText={setTagsInput}
                  autoCapitalize="none"
                  accessibilityLabel="Tags do documento separadas por vírgula"
                />
              </>
            )}
          </ScrollView>
        </Animated.View>
      </Modal>

      {/* BML: Dialog de Exclusão */}
      <Modal
        visible={modalExclusaoVisivel}
        transparent
        animationType="none"
        onRequestClose={fecharDialogExclusao}
      >
        <Animated.View style={[styles.alertOverlay, { opacity: dialogOpacity }]}>
          <Animated.View style={[styles.alertBox, { transform: [{ scale: dialogScale }] }]}>
            <View style={styles.alertIconContainer}>
              <AlertTriangle size={36} color={theme.dangerText} />
            </View>
            <Text style={styles.alertTitle}>
              {isExcluido ? 'Apagar definitivamente?' : 'Mover para Lixeira?'}
            </Text>
            <Text style={styles.alertMessage}>
              {isExcluido ? 'Essa ação não pode ser desfeita.' : 'O texto sairá da sua biblioteca.'}
            </Text>
            <View style={styles.alertButtons}>
              <Pressable
                style={styles.alertCancelBtn}
                onPress={fecharDialogExclusao}
                accessibilityRole="button"
                accessibilityLabel="Cancelar exclusão"
              >
                <Text style={styles.alertCancelText}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={styles.alertDeleteBtn}
                onPress={confirmarExclusao}
                accessibilityRole="button"
                accessibilityLabel={isExcluido ? 'Confirmar exclusão definitiva' : 'Confirmar envio para lixeira'}
              >
                <Text style={styles.alertDeleteText}>{isExcluido ? 'Excluir' : 'Mover'}</Text>
              </Pressable>
            </View>
          </Animated.View>
        </Animated.View>
      </Modal>
    </View>
  );
}

const getStyles = (theme: AppTheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.bg },
    animatedHeader: {
      width: '100%',
      backgroundColor: theme.bg,
      zIndex: 10,
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 12,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    headerRightActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    fullscreenHeader: { position: 'absolute', right: 20, zIndex: 100 },
    exitFullscreenBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 24,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1,
      shadowRadius: 12,
      elevation: 4,
    },
    exitFullscreenText: { fontSize: 14, fontWeight: '700' },
    iconButton: {
      minWidth: 44,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 8,
    },
    statusContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: theme.surface,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 16,
      maxWidth: '46%',
    },
    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
    },
    statusText: { fontSize: 12, fontWeight: '800', color: theme.textMuted },
    editorContainer: {
      flexGrow: 1,
      paddingHorizontal: 20,
    },
    titleInput: {
      fontSize: 28,
      fontWeight: '800',
      color: theme.text,
      marginBottom: 12,
      paddingVertical: 8,
      lineHeight: 36,
      letterSpacing: -0.6,
    },

    skeletonContainer: {
      gap: 14,
      marginTop: 8,
      marginBottom: 16,
    },
    skeletonLine: { height: 18, backgroundColor: theme.surface, borderRadius: 8 },

    floatingBarWrapper: { position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 100 },
    richBarContainer: {
      backgroundColor: theme.surface,
      borderTopWidth: 1,
      borderColor: theme.border,
      paddingTop: 10,
      paddingHorizontal: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: theme.isDark ? 0.3 : 0.05,
      shadowRadius: 16,
      elevation: 10,
    },
    richBar: { height: 48, backgroundColor: 'transparent' },
    activeToolbarButton: { backgroundColor: theme.primary, borderRadius: 14, marginHorizontal: 4 },
    trashBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 12,
      paddingHorizontal: 20,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    trashBannerText: { flex: 1, fontSize: 14, fontWeight: '700', lineHeight: 20 },

    modalOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: theme.modalOverlay },
    modalBackground: { flex: 1 },
    modalContent: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: theme.surface,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      maxHeight: '85%',
    },
    panHeader: {
      width: '100%',
      alignItems: 'center',
      paddingTop: 16,
      paddingBottom: 24,
      backgroundColor: 'transparent',
    },
    modalHandle: { width: 44, height: 5, backgroundColor: theme.border, borderRadius: 3 },

    quickActionsWrapper: { marginBottom: 32 },
    quickActions: { flexDirection: 'row', paddingHorizontal: 24, gap: 16 },
    actionBtn: { alignItems: 'center', gap: 10, width: 80 },
    actionIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: theme.bg,
      justifyContent: 'center',
      alignItems: 'center',
    },
    actionText: { fontSize: 13, fontWeight: '600', color: theme.text, textAlign: 'center' },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.text,
      marginBottom: 16,
      paddingHorizontal: 24,
      letterSpacing: -0.2,
    },
    chipGroup: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
      marginBottom: 32,
      paddingHorizontal: 24,
    },
    chip: { backgroundColor: theme.bg, paddingVertical: 10, paddingHorizontal: 20, borderRadius: 20 },
    chipActive: { backgroundColor: theme.primary },
    chipText: { fontSize: 14, fontWeight: '600', color: theme.textMuted },
    chipTextActive: { color: theme.chipActiveText, fontWeight: '700' },
    tagsInputUI: {
      backgroundColor: theme.bg,
      borderRadius: 18,
      height: 56,
      paddingHorizontal: 20,
      fontSize: 16,
      color: theme.text,
      marginBottom: 24,
      marginHorizontal: 24,
    },

    alertOverlay: {
      ...StyleSheet.absoluteFillObject,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: theme.modalOverlay,
      padding: 24,
    },
    alertBox: {
      width: '100%',
      backgroundColor: theme.surface,
      borderRadius: 28,
      padding: 32,
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.15,
      shadowRadius: 24,
      elevation: 8,
    },
    alertIconContainer: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: theme.dangerBg,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 20,
    },
    alertTitle: {
      fontSize: 22,
      fontWeight: '800',
      color: theme.text,
      marginBottom: 12,
      letterSpacing: -0.3,
    },
    alertMessage: {
      fontSize: 16,
      color: theme.textMuted,
      textAlign: 'center',
      lineHeight: 24,
      marginBottom: 32,
    },
    alertButtons: { flexDirection: 'row', width: '100%', gap: 16 },
    alertCancelBtn: {
      flex: 1,
      height: 56,
      borderRadius: 18,
      backgroundColor: theme.bg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    alertCancelText: { fontSize: 16, fontWeight: '700', color: theme.text },
    alertDeleteBtn: {
      flex: 1,
      height: 56,
      borderRadius: 18,
      backgroundColor: theme.danger,
      alignItems: 'center',
      justifyContent: 'center',
    },
    alertDeleteText: { fontSize: 16, fontWeight: '800', color: '#FFF' },
  });
