import { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, Node, mergeAttributes, useEditor, InputRule } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import katex from 'katex';
import { Bold, Code, ImagePlus, Italic, List, ListOrdered, Sigma, Smartphone } from 'lucide-react';
import { MobileUploadDialog } from '@/features/errors/MobileUploadDialog';
import { attachmentUrl, ipc, type AttachmentInfo } from '@/lib/ipc';
import { useAppPaths } from '@/lib/queries';

// Custom inline KaTeX math node supporting $...$
const InlineMath = Node.create({
  name: 'inlineMath',
  group: 'inline',
  inline: true,
  atom: true,

  addAttributes() {
    return {
      latex: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-latex') ?? '',
        renderHTML: (attrs) => ({ 'data-latex': attrs.latex }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-latex]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { class: 'notion-math-inline' })];
  },

  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('span');
      dom.className = 'notion-math-inline';
      dom.contentEditable = 'false';
      const latex = String(node.attrs.latex ?? '');
      try {
        katex.render(latex, dom, { throwOnError: false, displayMode: false });
      } catch {
        dom.textContent = `$${latex}$`;
      }
      return { dom };
    };
  },

  addInputRules() {
    return [
      new InputRule({
        find: /\$([^$\n]+)\$$/,
        handler: ({ state, range, match }) => {
          const latex = match[1];
          if (!latex) return null;
          state.tr.replaceWith(range.from, range.to, this.type.create({ latex }));
        },
      }),
    ];
  },
});

const AttachmentImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      'data-sha256': { default: null },
      'data-ext': { default: null },
    };
  },
});

interface RichEditorProps {
  initialJson: string | null | undefined;
  placeholder?: string;
  assessmentId?: string;
  errorEntryId?: string;
  onChange: (json: string, text: string) => void;
  readOnly?: boolean;
}

export function RichEditor({
  initialJson,
  placeholder = 'Write what went wrong and the correct approach… (supports $math$, paste images, markdown)',
  assessmentId,
  errorEntryId,
  onChange,
  readOnly = false,
}: RichEditorProps) {
  const { data: paths } = useAppPaths();
  const attachmentsDirRef = useRef<string | undefined>(paths?.attachments_dir);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    attachmentsDirRef.current = paths?.attachments_dir;
  }, [paths?.attachments_dir]);

  const parsedContent = (() => {
    if (!initialJson) return '';
    try {
      return JSON.parse(initialJson);
    } catch {
      return initialJson;
    }
  })();

  const importImageFile = async (file: File) => {
    const buf = await file.arrayBuffer();
    const bytes = Array.from(new Uint8Array(buf));
    const info = await ipc.attachmentImportBytes(
      bytes,
      file.type || null,
      errorEntryId ?? null,
      assessmentId ?? null,
    );
    const dir = attachmentsDirRef.current;
    const src = dir ? attachmentUrl(dir, info.sha256, info.ext) : '';
    return { src, sha256: info.sha256, ext: info.ext };
  };

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder }),
      AttachmentImage.configure({ allowBase64: true }),
      InlineMath,
    ],
    content: parsedContent,
    editable: !readOnly,
    onUpdate: ({ editor: ed }) => {
      onChange(JSON.stringify(ed.getJSON()), ed.getText());
    },
    editorProps: {
      handlePaste: (view, event) => {
        if (readOnly) return false;
        const files = Array.from(event.clipboardData?.files ?? []).filter((f) =>
          f.type.startsWith('image/'),
        );
        if (files.length === 0) return false;
        event.preventDefault();
        void (async () => {
          for (const file of files) {
            const { src, sha256, ext } = await importImageFile(file);
            if (!src) continue;
            const node = view.state.schema.nodes.image.create({
              src,
              'data-sha256': sha256,
              'data-ext': ext,
            });
            view.dispatch(view.state.tr.replaceSelectionWith(node));
          }
        })();
        return true;
      },
      handleDrop: (view, event) => {
        if (readOnly) return false;
        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) =>
          f.type.startsWith('image/'),
        );
        if (files.length === 0) return false;
        event.preventDefault();
        void (async () => {
          for (const file of files) {
            const { src, sha256, ext } = await importImageFile(file);
            if (!src) continue;
            const node = view.state.schema.nodes.image.create({
              src,
              'data-sha256': sha256,
              'data-ext': ext,
            });
            view.dispatch(view.state.tr.replaceSelectionWith(node));
          }
        })();
        return true;
      },
    },
  });

  // Resolve stored data-sha256 images once attachments_dir loads
  useEffect(() => {
    if (!editor || !paths?.attachments_dir) return;
    const { doc, tr } = editor.state;
    let modified = false;
    doc.descendants((node, pos) => {
      if (node.type.name === 'image') {
        const sha = node.attrs['data-sha256'] as string | null;
        const ext = node.attrs['data-ext'] as string | null;
        if (sha && ext) {
          const expected = attachmentUrl(paths.attachments_dir, sha, ext);
          if (expected && node.attrs.src !== expected) {
            tr.setNodeMarkup(pos, undefined, { ...node.attrs, src: expected });
            modified = true;
          }
        }
      }
    });
    if (modified) {
      editor.view.dispatch(tr);
    }
  }, [editor, paths?.attachments_dir]);

  const handleMobilePhotoUploaded = useCallback(
    (att: AttachmentInfo) => {
      if (!editor) return;
      const dir = attachmentsDirRef.current;
      const src = dir ? attachmentUrl(dir, att.sha256, att.ext) : '';
      if (!src) return;
      editor
        .chain()
        .focus()
        .setImage({
          src,
          ...({ 'data-sha256': att.sha256, 'data-ext': att.ext } as object),
        })
        .run();
    },
    [editor],
  );

  if (!editor) return null;

  const insertMath = () => {
    const latex = window.prompt('Enter LaTeX expression (e.g. \\int x^2 \\, dx):');
    if (latex) {
      editor.chain().focus().insertContent({ type: 'inlineMath', attrs: { latex } }).run();
    }
  };

  return (
    <div className="w-full min-w-0">
      {!readOnly && (
        <div className="flex items-center gap-0.5 pb-1.5 mb-1.5 border-b border-[var(--divider)]">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBold().run()}
            title="Bold"
            className={`p-1 rounded-[4px] cursor-pointer ${
              editor.isActive('bold')
                ? 'bg-[var(--active)] text-[var(--text)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--hover)]'
            }`}
          >
            <Bold size={13.5} />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            title="Italic"
            className={`p-1 rounded-[4px] cursor-pointer ${
              editor.isActive('italic')
                ? 'bg-[var(--active)] text-[var(--text)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--hover)]'
            }`}
          >
            <Italic size={13.5} />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            title="Bullet list"
            className={`p-1 rounded-[4px] cursor-pointer ${
              editor.isActive('bulletList')
                ? 'bg-[var(--active)] text-[var(--text)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--hover)]'
            }`}
          >
            <List size={13.5} />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            title="Numbered list"
            className={`p-1 rounded-[4px] cursor-pointer ${
              editor.isActive('orderedList')
                ? 'bg-[var(--active)] text-[var(--text)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--hover)]'
            }`}
          >
            <ListOrdered size={13.5} />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            title="Code block"
            className={`p-1 rounded-[4px] cursor-pointer ${
              editor.isActive('codeBlock')
                ? 'bg-[var(--active)] text-[var(--text)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--hover)]'
            }`}
          >
            <Code size={13.5} />
          </button>
          <button
            type="button"
            onClick={insertMath}
            title="Insert math ($...$)"
            className="p-1 rounded-[4px] text-[var(--text-secondary)] hover:bg-[var(--hover)] cursor-pointer"
          >
            <Sigma size={13.5} />
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Attach image"
            className="p-1 rounded-[4px] text-[var(--text-secondary)] hover:bg-[var(--hover)] cursor-pointer"
          >
            <ImagePlus size={13.5} />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            title="Upload from phone (QR code)"
            className="inline-flex items-center gap-1 px-1.5 py-1 rounded-[4px] text-[12px] text-[var(--text-secondary)] hover:bg-[var(--hover)] hover:text-[var(--text)] cursor-pointer"
          >
            <Smartphone size={13} />
            <span className="hidden sm:inline">Phone</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const { src, sha256, ext } = await importImageFile(file);
              if (src) {
                editor
                  .chain()
                  .focus()
                  .setImage({ src, ...({ 'data-sha256': sha256, 'data-ext': ext } as object) })
                  .run();
              }
              e.target.value = '';
            }}
          />
        </div>
      )}
      <EditorContent editor={editor} />
      {!readOnly && (
        <MobileUploadDialog
          open={mobileOpen}
          onOpenChange={setMobileOpen}
          errorEntryId={errorEntryId}
          assessmentId={assessmentId}
          onPhotoUploaded={handleMobilePhotoUploaded}
        />
      )}
    </div>
  );
}
