import { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Calendar,
  CheckSquare,
  Code,
  Compass,
  Download,
  FileText,
  Folder,
  Heading1,
  Heading2,
  Heading3,
  Layers,
  List,
  ListOrdered,
  Minus,
  Pin,
  Plus,
  Quote,
  Search,
  Sparkles,
  Trash2,
  Type,
  Users,
  Wallet,
} from 'lucide-react';
import { LanguageCode } from '../../types/finance';
import {
  NOTE_TEMPLATES,
  NoteBlock,
  NoteBlockType,
  NoteFolder,
  PlannerNote,
  PlannerNoteInput,
} from '../../types/planner';
import { generateSafeId } from '../../services/firestoreService';
import { getPlannerTranslations } from '../../utils/plannerI18n';

interface NotesViewProps {
  notes: PlannerNote[];
  language: LanguageCode;
  initialSelectedNoteId?: string | null;
  onCreateNote: (partial?: Partial<PlannerNoteInput>, templateId?: string) => Promise<string | null>;
  onSaveNote: (noteId: string, input: PlannerNoteInput) => Promise<boolean>;
  onTogglePinned: (noteId: string, pinned: boolean) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onExportMarkdown: (note: PlannerNote) => void;
  onJumpToCalendarDate: (dateISO: string) => void;
}

const NOTE_ICONS: Array<{ id: string; icon: typeof FileText }> = [
  { id: 'file-text', icon: FileText },
  { id: 'book', icon: BookOpen },
  { id: 'layers', icon: Layers },
  { id: 'users', icon: Users },
  { id: 'compass', icon: Compass },
  { id: 'wallet', icon: Wallet },
  { id: 'sparkles', icon: Sparkles },
];

const BLOCK_TYPE_DEFS: Array<{ type: NoteBlockType; icon: typeof Type; shortcut: string }> = [
  { type: 'paragraph', icon: Type, shortcut: '/text' },
  { type: 'h1', icon: Heading1, shortcut: '/h1' },
  { type: 'h2', icon: Heading2, shortcut: '/h2' },
  { type: 'h3', icon: Heading3, shortcut: '/h3' },
  { type: 'todo', icon: CheckSquare, shortcut: '/todo' },
  { type: 'bullet', icon: List, shortcut: '/bullet' },
  { type: 'numbered', icon: ListOrdered, shortcut: '/num' },
  { type: 'callout', icon: Sparkles, shortcut: '/callout' },
  { type: 'quote', icon: Quote, shortcut: '/quote' },
  { type: 'code', icon: Code, shortcut: '/code' },
  { type: 'divider', icon: Minus, shortcut: '/hr' },
];

const FOLDER_LIST: NoteFolder[] = ['general', 'projects', 'meetings', 'journal', 'finance', 'wiki'];

function getNoteIconComponent(iconId: string) {
  return NOTE_ICONS.find((item) => item.id === iconId)?.icon ?? FileText;
}

export function NotesView({
  notes,
  language,
  initialSelectedNoteId,
  onCreateNote,
  onSaveNote,
  onTogglePinned,
  onDeleteNote,
  onExportMarkdown,
  onJumpToCalendarDate,
}: NotesViewProps) {
  const pt = getPlannerTranslations(language);
  const activeNotes = useMemo(() => notes.filter((n) => !n.archived), [notes]);

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    initialSelectedNoteId || activeNotes[0]?.id || null
  );
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState<'all' | NoteFolder>('all');
  const [slashBlockId, setSlashBlockId] = useState<string | null>(null);
  const [iconPickerOpen, setIconPickerOpen] = useState(false);
  const [saveState, setSaveState] = useState<'saved' | 'editing' | 'saving'>('saved');

  // Local draft of selected note (debounced save >= 1.1s per Firestore quota discipline)
  const [draftTitle, setDraftTitle] = useState('');
  const [draftIcon, setDraftIcon] = useState('file-text');
  const [draftFolder, setDraftFolder] = useState<NoteFolder>('general');
  const [draftLinkedDate, setDraftLinkedDate] = useState('');
  const [draftTagsRaw, setDraftTagsRaw] = useState('');
  const [draftBlocks, setDraftBlocks] = useState<NoteBlock[]>([]);

  const saveTimerRef = useRef<number | null>(null);
  const hydratedIdRef = useRef<string | null>(null);
  const focusBlockIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (initialSelectedNoteId && activeNotes.some((n) => n.id === initialSelectedNoteId)) {
      setSelectedNoteId(initialSelectedNoteId);
    }
  }, [initialSelectedNoteId, activeNotes]);

  useEffect(() => {
    if (!selectedNoteId && activeNotes.length > 0) {
      setSelectedNoteId(activeNotes[0].id);
    } else if (selectedNoteId && !activeNotes.some((n) => n.id === selectedNoteId)) {
      setSelectedNoteId(activeNotes[0]?.id ?? null);
    }
  }, [selectedNoteId, activeNotes]);

  const selectedNote = useMemo(
    () => activeNotes.find((n) => n.id === selectedNoteId) ?? null,
    [activeNotes, selectedNoteId]
  );

  // Hydrate draft when switching pages
  useEffect(() => {
    if (!selectedNote) {
      hydratedIdRef.current = null;
      return;
    }
    if (hydratedIdRef.current === selectedNote.id) return;
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    hydratedIdRef.current = selectedNote.id;
    setDraftTitle(selectedNote.title);
    setDraftIcon(selectedNote.icon || 'file-text');
    setDraftFolder(selectedNote.folder);
    setDraftLinkedDate(selectedNote.linkedDate || '');
    setDraftTagsRaw(selectedNote.tags.join(', '));
    setDraftBlocks(
      selectedNote.blocks.length > 0
        ? selectedNote.blocks
        : [{ id: generateSafeId('blk'), type: 'paragraph', content: '', checked: false }]
    );
    setSaveState('saved');
    setSlashBlockId(null);
    setIconPickerOpen(false);
  }, [selectedNote]);

  const scheduleAutosave = (next: {
    title: string;
    icon: string;
    folder: NoteFolder;
    linkedDate: string;
    tagsRaw: string;
    blocks: NoteBlock[];
  }) => {
    if (!selectedNote) return;
    const noteId = selectedNote.id;
    const pinned = selectedNote.pinned;
    const parentId = selectedNote.parentId;
    setSaveState('editing');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      setSaveState('saving');
      const tags = next.tagsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);
      const ok = await onSaveNote(noteId, {
        title: next.title.trim() || pt.notes.untitled,
        icon: next.icon,
        folder: next.folder,
        parentId,
        pinned,
        archived: false,
        tags,
        linkedDate: next.linkedDate,
        blocks: next.blocks,
      });
      setSaveState(ok ? 'saved' : 'editing');
    }, 1100);
  };

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const commitDraftChange = (patch: {
    title?: string;
    icon?: string;
    folder?: NoteFolder;
    linkedDate?: string;
    tagsRaw?: string;
    blocks?: NoteBlock[];
  }) => {
    const next = {
      title: patch.title ?? draftTitle,
      icon: patch.icon ?? draftIcon,
      folder: patch.folder ?? draftFolder,
      linkedDate: patch.linkedDate ?? draftLinkedDate,
      tagsRaw: patch.tagsRaw ?? draftTagsRaw,
      blocks: patch.blocks ?? draftBlocks,
    };
    if (patch.title !== undefined) setDraftTitle(patch.title);
    if (patch.icon !== undefined) setDraftIcon(patch.icon);
    if (patch.folder !== undefined) setDraftFolder(patch.folder);
    if (patch.linkedDate !== undefined) setDraftLinkedDate(patch.linkedDate);
    if (patch.tagsRaw !== undefined) setDraftTagsRaw(patch.tagsRaw);
    if (patch.blocks !== undefined) setDraftBlocks(patch.blocks);
    scheduleAutosave(next);
  };

  const updateBlock = (blockId: string, patch: Partial<NoteBlock>) => {
    const nextBlocks = draftBlocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b));
    commitDraftChange({ blocks: nextBlocks });
  };

  const insertBlockAfter = (afterId: string | null, type: NoteBlockType = 'paragraph') => {
    if (draftBlocks.length >= 120) return;
    const newBlock: NoteBlock = {
      id: generateSafeId('blk'),
      type,
      content: '',
      checked: false,
    };
    const nextBlocks = [...draftBlocks];
    if (!afterId) {
      nextBlocks.push(newBlock);
    } else {
      const idx = nextBlocks.findIndex((b) => b.id === afterId);
      nextBlocks.splice(idx === -1 ? nextBlocks.length : idx + 1, 0, newBlock);
    }
    focusBlockIdRef.current = newBlock.id;
    commitDraftChange({ blocks: nextBlocks });
  };

  const removeBlock = (blockId: string) => {
    if (draftBlocks.length <= 1) {
      updateBlock(blockId, { type: 'paragraph', content: '', checked: false });
      return;
    }
    const idx = draftBlocks.findIndex((b) => b.id === blockId);
    const prevBlock = idx > 0 ? draftBlocks[idx - 1] : null;
    if (prevBlock) focusBlockIdRef.current = prevBlock.id;
    const nextBlocks = draftBlocks.filter((b) => b.id !== blockId);
    commitDraftChange({ blocks: nextBlocks });
  };

  const moveBlock = (blockId: string, dir: -1 | 1) => {
    const idx = draftBlocks.findIndex((b) => b.id === blockId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= draftBlocks.length) return;
    const nextBlocks = [...draftBlocks];
    const [item] = nextBlocks.splice(idx, 1);
    nextBlocks.splice(target, 0, item);
    commitDraftChange({ blocks: nextBlocks });
  };

  const handleBlockKeyDown = (e: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>, block: NoteBlock) => {
    if (e.key === 'Enter' && !e.shiftKey && block.type !== 'code') {
      e.preventDefault();
      setSlashBlockId(null);
      const nextType: NoteBlockType =
        block.type === 'todo' || block.type === 'bullet' || block.type === 'numbered'
          ? block.type
          : 'paragraph';
      insertBlockAfter(block.id, nextType);
    } else if (e.key === 'Backspace' && block.content === '' && block.type !== 'divider') {
      if (block.type !== 'paragraph') {
        e.preventDefault();
        updateBlock(block.id, { type: 'paragraph' });
      } else if (draftBlocks.length > 1) {
        e.preventDefault();
        removeBlock(block.id);
      }
    } else if (e.key === 'Escape') {
      setSlashBlockId(null);
    }
  };

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeNotes.filter((n) => {
      if (folderFilter !== 'all' && n.folder !== folderFilter) return false;
      if (q) {
        const blockText = n.blocks.map((b) => b.content).join(' ');
        const hay = `${n.title} ${n.tags.join(' ')} ${blockText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeNotes, search, folderFilter]);

  const pinnedNotes = useMemo(() => filteredNotes.filter((n) => n.pinned), [filteredNotes]);
  const regularNotes = useMemo(() => filteredNotes.filter((n) => !n.pinned), [filteredNotes]);

  const wordCount = useMemo(() => {
    const text = [draftTitle, ...draftBlocks.map((b) => b.content)].join(' ').trim();
    if (!text) return 0;
    return text.split(/\s+/).filter(Boolean).length;
  }, [draftTitle, draftBlocks]);

  const handleCreatePage = async (templateId?: string) => {
    const id = await onCreateNote(
      folderFilter !== 'all' && !templateId ? { folder: folderFilter } : undefined,
      templateId
    );
    if (id) {
      hydratedIdRef.current = null;
      setSelectedNoteId(id);
    }
  };

  const SelectedIcon = getNoteIconComponent(draftIcon);

  let numberedCounter = 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ger-ink)]">
            {pt.notes.title}
          </h1>
          <p className="text-sm text-[var(--ger-muted)]">{pt.notes.slashHint}</p>
        </div>

        <button
          type="button"
          onClick={() => handleCreatePage()}
          style={{ boxShadow: 'var(--ger-btn-shadow)' }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ger-btn-bg)] px-4 py-2 text-xs font-semibold text-[var(--ger-btn-text)] hover:bg-[var(--ger-btn-hover)] whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{pt.notes.newPageBtn}</span>
        </button>
      </div>

      {/* Notion Split Workspace: Page Tree Sidebar + Block Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-5 items-start">
        {/* Left Page Tree & Templates */}
        <aside className="rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] p-3.5 space-y-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--ger-subtle)]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={pt.notes.searchPlaceholder}
              className="w-full rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] pl-8 pr-3 py-2 text-xs text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)]"
            />
          </div>

          {/* Folder Filter Pills (interactive buttons) */}
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setFolderFilter('all')}
              className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                folderFilter === 'all'
                  ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)]'
                  : 'text-[var(--ger-muted)] hover:bg-[var(--ger-hover)]'
              }`}
            >
              All
            </button>
            {FOLDER_LIST.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFolderFilter(f)}
                className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  folderFilter === f
                    ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)]'
                    : 'text-[var(--ger-muted)] hover:bg-[var(--ger-hover)]'
                }`}
              >
                {pt.notes.folders[f]}
              </button>
            ))}
          </div>

          {/* Pinned Section */}
          {pinnedNotes.length > 0 ? (
            <div className="space-y-1">
              <p className="px-2 text-[11px] font-medium text-[var(--ger-subtle)]">
                {pt.notes.pinnedSection}
              </p>
              {pinnedNotes.map((note) => {
                const Icon = getNoteIconComponent(note.icon);
                const isSelected = note.id === selectedNoteId;
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => setSelectedNoteId(note.id)}
                    className={`w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--ger-accent-soft)] text-[var(--ger-ink)] border border-[var(--ger-accent)]/30'
                        : 'text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] border border-transparent'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--ger-muted)]" aria-hidden="true" />
                    <span className="truncate flex-1">{note.title || pt.notes.untitled}</span>
                    <Pin className="h-3 w-3 shrink-0 text-[var(--ger-accent)]" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Workspace Pages */}
          <div className="space-y-1">
            <p className="px-2 text-[11px] font-medium text-[var(--ger-subtle)]">
              {pt.notes.allPages}
            </p>
            {regularNotes.length === 0 && pinnedNotes.length === 0 ? (
              <p className="px-2 py-3 text-xs text-[var(--ger-subtle)]">
                {pt.notes.emptyWorkspaceHint}
              </p>
            ) : (
              <div className="space-y-0.5 max-h-[300px] overflow-y-auto pr-0.5">
                {regularNotes.map((note) => {
                  const Icon = getNoteIconComponent(note.icon);
                  const isSelected = note.id === selectedNoteId;
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => setSelectedNoteId(note.id)}
                      className={`w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--ger-accent-soft)] text-[var(--ger-ink)] border border-[var(--ger-accent)]/30'
                          : 'text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] border border-transparent'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--ger-muted)]" aria-hidden="true" />
                      <span className="truncate flex-1">{note.title || pt.notes.untitled}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Starter Templates */}
          <div className="space-y-1.5 border-t border-[var(--ger-border)] pt-3">
            <p className="px-2 text-[11px] font-medium text-[var(--ger-subtle)]">
              {pt.notes.templatesTitle}
            </p>
            <div className="space-y-1">
              {NOTE_TEMPLATES.map((tpl) => {
                const Icon = getNoteIconComponent(tpl.icon);
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleCreatePage(tpl.id)}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors cursor-pointer"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {language === 'mn' ? tpl.titleMn : tpl.titleEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Main Block Editor Canvas */}
        <div className="min-w-0 rounded-2xl border border-[var(--ger-border)] bg-[var(--ger-surface)] overflow-hidden">
          {!selectedNote ? (
            <div className="p-12 text-center space-y-4">
              <div className="space-y-1.5">
                <h2 className="font-display text-lg font-semibold text-[var(--ger-ink)]">
                  {pt.notes.emptyWorkspaceTitle}
                </h2>
                <p className="text-sm text-[var(--ger-muted)]">{pt.notes.emptyWorkspaceHint}</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCreatePage()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--ger-btn-bg)] px-4 py-2 text-xs font-semibold text-[var(--ger-btn-text)] cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>{pt.notes.createBlankPage}</span>
                </button>
                {NOTE_TEMPLATES.slice(0, 3).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleCreatePage(tpl.id)}
                    className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-3.5 py-2 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] cursor-pointer"
                  >
                    + {language === 'mn' ? tpl.titleMn : tpl.titleEn}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div>
              {/* Document Top Utility Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ger-border)] bg-[var(--ger-recessed)] px-5 py-2.5">
                <div className="flex items-center gap-2 text-xs text-[var(--ger-muted)]">
                  <Folder className="h-3.5 w-3.5" aria-hidden="true" />
                  <select
                    value={draftFolder}
                    onChange={(e) => commitDraftChange({ folder: e.target.value as NoteFolder })}
                    className="bg-transparent text-xs font-medium text-[var(--ger-ink-secondary)] focus:outline-none cursor-pointer"
                  >
                    {FOLDER_LIST.map((f) => (
                      <option key={f} value={f}>
                        {pt.notes.folders[f]}
                      </option>
                    ))}
                  </select>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{pt.notes.wordsCount(wordCount)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {saveState === 'saving'
                      ? pt.notes.saving
                      : saveState === 'editing'
                        ? pt.notes.unsaved
                        : pt.notes.saved}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onTogglePinned(selectedNote.id, !selectedNote.pinned)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      selectedNote.pinned
                        ? 'text-[var(--ger-accent)] bg-[var(--ger-accent-soft)]'
                        : 'text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)]'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{selectedNote.pinned ? pt.notes.unpinPage : pt.notes.pinPage}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onExportMarkdown({
                        ...selectedNote,
                        title: draftTitle,
                        linkedDate: draftLinkedDate,
                        blocks: draftBlocks,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">{pt.notes.exportMarkdown}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteNote(selectedNote.id)}
                    aria-label={pt.notes.deletePage}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-[var(--ger-muted)] hover:bg-[var(--ger-negative)]/10 hover:text-[var(--ger-negative)] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Notion Document Canvas */}
              <div className="max-w-3xl mx-auto px-6 sm:px-10 py-8 space-y-6">
                {/* Page Icon + Editable Title */}
                <div className="space-y-3">
                  <div className="relative flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setIconPickerOpen((prev) => !prev)}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] text-[var(--ger-ink)] hover:bg-[var(--ger-hover)] cursor-pointer"
                      aria-label="Choose page icon"
                    >
                      <SelectedIcon className="h-5 w-5" aria-hidden="true" />
                    </button>

                    {iconPickerOpen ? (
                      <div className="absolute left-0 top-12 z-30 flex items-center gap-1 rounded-xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] p-1.5 shadow-xl">
                        {NOTE_ICONS.map((item) => {
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                commitDraftChange({ icon: item.id });
                                setIconPickerOpen(false);
                              }}
                              className={`flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer ${
                                draftIcon === item.id
                                  ? 'bg-[var(--ger-segment-active)] text-[var(--ger-ink)]'
                                  : 'text-[var(--ger-muted)] hover:bg-[var(--ger-hover)]'
                              }`}
                            >
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </button>
                          );
                        })}
                      </div>
                    ) : null}

                    <input
                      type="text"
                      maxLength={140}
                      value={draftTitle}
                      onChange={(e) => commitDraftChange({ title: e.target.value })}
                      placeholder={pt.notes.titlePlaceholder}
                      className="w-full bg-transparent font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:outline-none"
                    />
                  </div>

                  {/* Page Properties Strip (Linked Date + Tags) */}
                  <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ger-muted)] border-b border-[var(--ger-border)] pb-4">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{pt.notes.linkedDateLabel}:</span>
                      <input
                        type="date"
                        value={draftLinkedDate}
                        onChange={(e) => commitDraftChange({ linkedDate: e.target.value })}
                        className="rounded-md border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-2 py-0.5 font-mono text-xs tabular-nums text-[var(--ger-ink)]"
                      />
                      {draftLinkedDate ? (
                        <button
                          type="button"
                          onClick={() => onJumpToCalendarDate(draftLinkedDate)}
                          className="text-[var(--ger-accent)] hover:underline cursor-pointer"
                        >
                          {pt.notes.jumpToCalendar}
                        </button>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1.5 flex-1 min-w-[160px]">
                      <span>Tags:</span>
                      <input
                        type="text"
                        value={draftTagsRaw}
                        onChange={(e) => commitDraftChange({ tagsRaw: e.target.value })}
                        placeholder={pt.notes.tagsPlaceholder}
                        className="flex-1 bg-transparent text-xs text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Block List */}
                <div className="space-y-1.5">
                  {draftBlocks.map((block, index) => {
                    if (block.type === 'numbered') {
                      numberedCounter += 1;
                    } else {
                      numberedCounter = 0;
                    }
                    const currentNumber = numberedCounter;
                    const showSlashMenu = slashBlockId === block.id;

                    return (
                      <div
                        key={block.id}
                        className="group relative flex items-start gap-2 rounded-xl px-2 py-1 hover:bg-[var(--ger-hover)]/35 transition-colors"
                      >
                        {/* Left Block Controls */}
                        <div className="flex items-center gap-0.5 pt-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setSlashBlockId((prev) => (prev === block.id ? null : block.id))
                            }
                            title={pt.notes.addBlock}
                            className="flex h-6 w-6 items-center justify-center rounded text-[var(--ger-muted)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveBlock(block.id, -1)}
                            aria-label="Move block up"
                            className="flex h-6 w-5 items-center justify-center rounded text-[var(--ger-muted)] hover:text-[var(--ger-ink)] disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowUp className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={index === draftBlocks.length - 1}
                            onClick={() => moveBlock(block.id, 1)}
                            aria-label="Move block down"
                            className="flex h-6 w-5 items-center justify-center rounded text-[var(--ger-muted)] hover:text-[var(--ger-ink)] disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>

                        {/* Block Body */}
                        <div className="flex-1 min-w-0">
                          {block.type === 'divider' ? (
                            <div className="py-3">
                              <hr className="border-[var(--ger-border-strong)]" />
                            </div>
                          ) : block.type === 'todo' ? (
                            <div className="flex items-start gap-2.5 py-0.5">
                              <input
                                type="checkbox"
                                checked={Boolean(block.checked)}
                                onChange={(e) =>
                                  updateBlock(block.id, { checked: e.target.checked })
                                }
                                className="mt-1 h-4 w-4 rounded accent-[var(--ger-accent)] cursor-pointer"
                              />
                              <input
                                type="text"
                                ref={(el) => {
                                  if (el && focusBlockIdRef.current === block.id) {
                                    el.focus();
                                    focusBlockIdRef.current = null;
                                  }
                                }}
                                value={block.content}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  updateBlock(block.id, { content: val });
                                  if (val === '/') setSlashBlockId(block.id);
                                  else if (slashBlockId === block.id && !val.startsWith('/'))
                                    setSlashBlockId(null);
                                }}
                                onKeyDown={(e) => handleBlockKeyDown(e, block)}
                                placeholder={pt.notes.blockPlaceholders.todo}
                                className={`w-full bg-transparent text-[15px] leading-relaxed focus:outline-none ${
                                  block.checked
                                    ? 'line-through text-[var(--ger-muted)]'
                                    : 'text-[var(--ger-ink-secondary)]'
                                }`}
                              />
                            </div>
                          ) : block.type === 'bullet' || block.type === 'numbered' ? (
                            <div className="flex items-start gap-2.5 py-0.5">
                              <span className="mt-0.5 w-5 text-right font-mono text-xs text-[var(--ger-muted)] select-none shrink-0">
                                {block.type === 'bullet' ? '•' : `${currentNumber}.`}
                              </span>
                              <input
                                type="text"
                                ref={(el) => {
                                  if (el && focusBlockIdRef.current === block.id) {
                                    el.focus();
                                    focusBlockIdRef.current = null;
                                  }
                                }}
                                value={block.content}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  updateBlock(block.id, { content: val });
                                  if (val === '/') setSlashBlockId(block.id);
                                  else if (slashBlockId === block.id && !val.startsWith('/'))
                                    setSlashBlockId(null);
                                }}
                                onKeyDown={(e) => handleBlockKeyDown(e, block)}
                                placeholder={pt.notes.blockPlaceholders[block.type]}
                                className="w-full bg-transparent text-[15px] leading-relaxed text-[var(--ger-ink-secondary)] placeholder:text-[var(--ger-subtle)] focus:outline-none"
                              />
                            </div>
                          ) : block.type === 'callout' ? (
                            <div className="rounded-xl border border-[var(--ger-border-strong)] bg-[var(--ger-recessed)] px-4 py-3">
                              <textarea
                                rows={2}
                                ref={(el) => {
                                  if (el && focusBlockIdRef.current === block.id) {
                                    el.focus();
                                    focusBlockIdRef.current = null;
                                  }
                                }}
                                value={block.content}
                                onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                                onKeyDown={(e) => handleBlockKeyDown(e, block)}
                                placeholder={pt.notes.blockPlaceholders.callout}
                                className="w-full bg-transparent text-sm leading-relaxed text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:outline-none resize-none"
                              />
                            </div>
                          ) : block.type === 'quote' ? (
                            <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)]/50 px-4 py-2.5 italic">
                              <textarea
                                rows={2}
                                ref={(el) => {
                                  if (el && focusBlockIdRef.current === block.id) {
                                    el.focus();
                                    focusBlockIdRef.current = null;
                                  }
                                }}
                                value={block.content}
                                onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                                onKeyDown={(e) => handleBlockKeyDown(e, block)}
                                placeholder={pt.notes.blockPlaceholders.quote}
                                className="w-full bg-transparent text-[15px] leading-relaxed text-[var(--ger-ink-secondary)] placeholder:text-[var(--ger-subtle)] focus:outline-none resize-none"
                              />
                            </div>
                          ) : block.type === 'code' ? (
                            <div className="rounded-xl border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-4 py-3">
                              <textarea
                                rows={3}
                                ref={(el) => {
                                  if (el && focusBlockIdRef.current === block.id) {
                                    el.focus();
                                    focusBlockIdRef.current = null;
                                  }
                                }}
                                value={block.content}
                                onChange={(e) => updateBlock(block.id, { content: e.target.value })}
                                placeholder={pt.notes.blockPlaceholders.code}
                                className="w-full bg-transparent font-mono text-xs leading-relaxed text-[var(--ger-ink)] placeholder:text-[var(--ger-subtle)] focus:outline-none resize-y"
                              />
                            </div>
                          ) : (
                            <input
                              type="text"
                              ref={(el) => {
                                if (el && focusBlockIdRef.current === block.id) {
                                  el.focus();
                                  focusBlockIdRef.current = null;
                                }
                              }}
                              value={block.content}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateBlock(block.id, { content: val });
                                if (val === '/') setSlashBlockId(block.id);
                                else if (slashBlockId === block.id && !val.startsWith('/'))
                                  setSlashBlockId(null);
                              }}
                              onKeyDown={(e) => handleBlockKeyDown(e, block)}
                              placeholder={pt.notes.blockPlaceholders[block.type]}
                              className={`w-full bg-transparent placeholder:text-[var(--ger-subtle)] focus:outline-none ${
                                block.type === 'h1'
                                  ? 'font-display text-2xl font-bold text-[var(--ger-ink)] pt-3 pb-1'
                                  : block.type === 'h2'
                                    ? 'font-display text-xl font-semibold text-[var(--ger-ink)] pt-2.5 pb-0.5'
                                    : block.type === 'h3'
                                      ? 'font-display text-base font-semibold text-[var(--ger-ink)] pt-2'
                                      : 'text-[15px] leading-relaxed text-[var(--ger-ink-secondary)] py-0.5'
                              }`}
                            />
                          )}

                          {/* Slash Command Menu */}
                          {showSlashMenu ? (
                            <div className="mt-1.5 z-30 grid grid-cols-2 sm:grid-cols-3 gap-1 rounded-xl border border-[var(--ger-border-strong)] bg-[var(--ger-surface)] p-2 shadow-2xl">
                              {BLOCK_TYPE_DEFS.map((def) => {
                                const Icon = def.icon;
                                return (
                                  <button
                                    key={def.type}
                                    type="button"
                                    onClick={() => {
                                      const cleaned = block.content === '/' ? '' : block.content;
                                      updateBlock(block.id, {
                                        type: def.type,
                                        content: def.type === 'divider' ? '' : cleaned,
                                      });
                                      setSlashBlockId(null);
                                      focusBlockIdRef.current = block.id;
                                    }}
                                    className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] cursor-pointer"
                                  >
                                    <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--ger-muted)]" aria-hidden="true" />
                                    <span className="truncate">{pt.notes.blockTypes[def.type]}</span>
                                  </button>
                                );
                              })}
                            </div>
                          ) : null}
                        </div>

                        {/* Remove block button */}
                        <button
                          type="button"
                          onClick={() => removeBlock(block.id)}
                          aria-label="Delete block"
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 mt-1 p-1 rounded text-[var(--ger-subtle)] hover:text-[var(--ger-negative)] transition-opacity cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Quick Block Insertion Bar */}
                <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--ger-border)] pt-4">
                  <span className="text-xs font-medium text-[var(--ger-muted)] mr-1">
                    {pt.notes.addBlock}:
                  </span>
                  {BLOCK_TYPE_DEFS.map((def) => {
                    const Icon = def.icon;
                    return (
                      <button
                        key={def.type}
                        type="button"
                        onClick={() => insertBlockAfter(null, def.type)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--ger-border)] bg-[var(--ger-recessed)] px-2.5 py-1 text-xs font-medium text-[var(--ger-ink-secondary)] hover:bg-[var(--ger-hover)] hover:text-[var(--ger-ink)] transition-colors cursor-pointer"
                      >
                        <Icon className="h-3 w-3 text-[var(--ger-muted)]" aria-hidden="true" />
                        <span>{pt.notes.blockTypes[def.type]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
