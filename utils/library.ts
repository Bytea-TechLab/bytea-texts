import type { TextoListItem } from '../database/types';
import { stripHtmlToPlainText } from './sanitizer';

export const LIBRARY_FILTERS = [
  'Todos',
  'Favoritos',
  'Anotações',
  'Poemas',
  'Histórias',
  'Contos',
  'Outros',
  'Arquivados',
  'Lixeira',
] as const;

export type LibraryFilter = (typeof LIBRARY_FILTERS)[number];

const FILTER_TO_CLASS: Partial<Record<LibraryFilter, string>> = {
  Anotações: 'Anotação',
  Poemas: 'Poema',
  Histórias: 'História',
  Contos: 'Conto',
  Outros: 'Outro',
};

export interface PreparedLibraryItem {
  texto: TextoListItem;
  resumo: string;
  tags: string[];
  dataFormatada: string;
  searchTitle: string;
  searchBody: string;
  searchTags: string;
}

export function normalizeSearchText(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function formatLibraryDate(rawDate: string | null | undefined): string {
  if (!rawDate) return '';
  try {
    let dateString = rawDate.toString();
    if (dateString.includes(' ') && !dateString.includes('Z')) {
      dateString = dateString.replace(' ', 'T') + 'Z';
    }
    const dataObj = new Date(dateString);
    if (!isNaN(dataObj.getTime())) {
      const dia = String(dataObj.getDate()).padStart(2, '0');
      const mes = String(dataObj.getMonth() + 1).padStart(2, '0');
      const ano = dataObj.getFullYear();
      return `${dia}/${mes}/${ano}`;
    }
    return rawDate;
  } catch {
    return rawDate;
  }
}

export function prepareLibraryItems(textos: TextoListItem[]): PreparedLibraryItem[] {
  return textos.map((texto) => {
    const resumo = stripHtmlToPlainText(texto.conteudo || '');
    const tags = texto.tags_array
      ? Array.from(
          new Set(
            texto.tags_array
              .split(',')
              .map((t) => t.trim())
              .filter((t) => t.length > 0)
          )
        )
      : [];

    return {
      texto,
      resumo,
      tags,
      dataFormatada: formatLibraryDate(texto.atualizado_em),
      searchTitle: normalizeSearchText(texto.titulo || ''),
      searchBody: normalizeSearchText(resumo),
      searchTags: normalizeSearchText(tags.join(' ')),
    };
  });
}

export function filterLibraryItems(
  items: PreparedLibraryItem[],
  filtroAtivo: LibraryFilter,
  busca: string
): PreparedLibraryItem[] {
  const termo = normalizeSearchText(busca);

  return items.filter((item) => {
    const t = item.texto;

    if (filtroAtivo === 'Lixeira') {
      if (t.excluido !== 1) return false;
    } else {
      if (t.excluido === 1) return false;

      if (filtroAtivo === 'Arquivados') {
        if (t.arquivado !== 1) return false;
      } else {
        if (t.arquivado === 1) return false;

        if (filtroAtivo === 'Favoritos') {
          if (t.favorito !== 1) return false;
        } else if (filtroAtivo !== 'Todos') {
          const classeEsperada = FILTER_TO_CLASS[filtroAtivo] ?? filtroAtivo;
          if (t.classe !== classeEsperada) return false;
        }
      }
    }

    if (!termo) return true;
    return (
      item.searchTitle.includes(termo) ||
      item.searchBody.includes(termo) ||
      item.searchTags.includes(termo)
    );
  });
}

export function getEmptyStateCopy(
  filtroAtivo: LibraryFilter,
  busca: string
): { title: string; subtitle: string } {
  if (busca.trim() !== '') {
    return {
      title: 'Nenhum resultado encontrado',
      subtitle: 'Tente buscar por outro título, palavra-chave ou tag.',
    };
  }
  switch (filtroAtivo) {
    case 'Lixeira':
      return {
        title: 'A lixeira está vazia',
        subtitle: 'Textos excluídos aparecem aqui antes da remoção definitiva.',
      };
    case 'Arquivados':
      return {
        title: 'Nenhum texto arquivado',
        subtitle: 'Arquive textos concluídos para manter sua biblioteca organizada.',
      };
    case 'Favoritos':
      return {
        title: 'Nenhum favorito ainda',
        subtitle: 'Marque seus textos preferidos no menu do editor para acesso rápido.',
      };
    case 'Todos':
      return {
        title: 'Sua biblioteca está vazia',
        subtitle: 'Toque no botão + para começar a escrever seu primeiro texto.',
      };
    default:
      return {
        title: `Nenhum texto em ${filtroAtivo}`,
        subtitle: 'Crie um novo texto ou altere a classe de um documento existente.',
      };
  }
}
