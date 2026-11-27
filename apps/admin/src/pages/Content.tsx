import { Content, ContentShape } from '@hifive/contracts';
import { useMemo, useState } from 'react';
import { SchemaForm } from '../components/SchemaForm';
import { Spinner } from '../components/ui';
import { useDraft } from '../lib/queries';
import { schemaAt } from '../lib/schema';
import { useEditor } from '../store/editor';

const TABS = [['site', 'Business & contact'], ['about', 'Our story'], ['services', 'Services'], ['packages', 'Packages'], ['faq', 'FAQ'], ['categories', 'Categories'], ['gallery', 'Gallery'], ['home', 'Homepage (all)']] as const;
export default function ContentPage() {
  const q = useDraft(); const { draft, save } = useEditor(); const edit = useEditor((s) => s.edit); const [tab, setTab] = useState<(typeof TABS)[number][0]>('site');
  const issues = useMemo(() => { if (!draft || !q.data) return {}; const r = Content.safeParse({ ...draft, products: q.data.content.products }); return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message])); }, [draft, q.data]);
  if (!draft) return <Spinner />;
  const sub = Object.fromEntries(Object.entries(issues).filter(([k]) => k.startsWith(tab)).map(([k, v]) => [k.slice(tab.length + 1), v]));
  return (
    <div className="grid gap-4"><div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl">Content</h1><span className="chip chip-gray" role="status">{save === 'saving' ? 'Saving…' : save === 'dirty' ? 'Unsaved…' : save === 'conflict' ? 'Conflict (open the editor)' : 'Saved'}</span></div>
      <div className="flex flex-wrap gap-1" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-10 rounded-full border px-4 font-semibold ${tab === k ? 'border-primary bg-primary text-white' : 'border-line bg-white'}`}>{l}{Object.keys(issues).some((i) => i.startsWith(k)) && ' ⚠'}</button>)}</div>
      <div className="card max-w-3xl p-4"><SchemaForm key={tab} schema={schemaAt(ContentShape, [tab])!} value={(draft as Record<string, unknown>)[tab]} onChange={(v) => edit([tab], v, tab)} issues={sub} label={tab} /></div>
      <p className="text-sm text-ink-soft">Edits autosave to your draft. Publish from the Visual editor when you’re ready; the live site is unchanged until then.</p></div>
  );
}
