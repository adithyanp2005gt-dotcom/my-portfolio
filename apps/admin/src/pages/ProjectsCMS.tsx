import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Edit3, Trash2, Save, X, MoveUp, MoveDown, CheckCircle2, AlertCircle } from 'lucide-react';
import { projects as initialProjects } from '../../../portfolio/src/data/projects';
import { Project } from '../../../portfolio/src/types/portfolio';
import { Container, Section, Grid, Stack } from '../components/layout/LayoutPrimitives';
import { Button } from '../../../portfolio/src/components/ui/Button';
import { fadeUp, staggerContainer } from '../constants/animations';
import { apiFetch } from '../lib/api';

// Tiptap imports
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';

interface TiptapProps {
  content: string;
  onChange: (html: string) => void;
}

const TiptapEditor: React.FC<TiptapProps> = ({ content, onChange }) => {
  const editor = useEditor({
    extensions: [StarterKit],
    content: content,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    }
  });

  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content || '', false);
    }
  }, [content, editor]);

  if (!editor) return null;

  const btnClass = (active: boolean) =>
    `px-2.5 py-1.5 rounded-[6px] text-xs font-semibold uppercase tracking-wider transition-colors duration-300 ${
      active
        ? 'bg-accent text-bg border border-accent'
        : 'bg-surface text-secondary hover:bg-neutral-border border border-neutral-border/50'
    }`;

  return (
    <div className="border border-neutral-border rounded-[12px] bg-surface overflow-hidden">
      {/* Editor Toolbar */}
      <div className="flex flex-wrap gap-1.5 p-2 bg-bg/50 border-b border-neutral-border">
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBold().run()}
          className={btnClass(editor.isActive('bold'))}
        >
          Bold
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleItalic().run()}
          className={btnClass(editor.isActive('italic'))}
        >
          Italic
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          className={btnClass(editor.isActive('heading', { level: 2 }))}
        >
          H2
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          className={btnClass(editor.isActive('heading', { level: 3 }))}
        >
          H3
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          className={btnClass(editor.isActive('bulletList'))}
        >
          Bullet List
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          className={btnClass(editor.isActive('codeBlock'))}
        >
          Code Block
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          className={btnClass(editor.isActive('blockquote'))}
        >
          Quote
        </button>
      </div>

      {/* Editor Content Area */}
      <div className="p-4 bg-surface max-h-[300px] overflow-y-auto">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
};

const DEFAULT_PLACEHOLDER_IMAGE =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"%3E%3Crect width="800" height="450" fill="%23141414"/%3E%3Ccircle cx="400" cy="225" r="80" stroke="%234F8CFF" stroke-width="2" fill="none" opacity="0.3"/%3E%3Ctext x="400" y="235" fill="%23F5F5F5" font-family="sans-serif" font-size="16" text-anchor="middle" letter-spacing="4"%3ETEMPLATE%3C/text%3E%3C/svg%3E';

const createEmptyProject = (): Partial<Project> => ({
  title: '',
  tagline: '',
  description: '',
  problem: '',
  goals: [],
  hardware: [],
  software: [],
  keyTakeaways: [],
  architecture: { description: '' },
  overview: '',
  research: '',
  process: '',
  challenges: '',
  solutions: '',
  results: '',
  lessonsLearned: '',
  futureWork: '',
  githubUrl: '',
  demoUrl: '',
  imageUrl: DEFAULT_PLACEHOLDER_IMAGE
});

const slugify = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s-]+/g, '-') || `project-${Date.now()}`;

export const ProjectsCMS: React.FC = () => {
  const [projectsList, setProjectsList] = useState<Project[]>(() => {
    const saved = localStorage.getItem('adithyan_cms_projects');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved projects', e);
      }
    }
    return initialProjects;
  });
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [activeTab, setActiveTab] = useState<'details' | 'narrative'>('details');
  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [formState, setFormState] = useState<Partial<Project>>(createEmptyProject());

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  useEffect(() => {
    apiFetch<{ success: boolean; data: Project[] }>('/api/v1/projects')
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setProjectsList(res.data);
          localStorage.setItem('adithyan_cms_projects', JSON.stringify(res.data));
        }
      })
      .catch((err) => {
        console.warn('Could not fetch projects from API:', err);
        showNotification('error', `Could not load projects from server: ${err.message}`);
      });
  }, []);

  const syncProjectsToBackend = async (updated: Project[], successMsg: string): Promise<boolean> => {
    setSaving(true);
    try {
      const res = await apiFetch<{ success: boolean; data: Project[] }>('/api/v1/projects/sync', {
        method: 'POST',
        body: JSON.stringify(updated)
      });
      const persisted = Array.isArray(res.data) ? res.data : updated;
      setProjectsList(persisted);
      localStorage.setItem('adithyan_cms_projects', JSON.stringify(persisted));
      showNotification('success', successMsg);
      return true;
    } catch (err: any) {
      console.error('Failed to sync projects to backend:', err);
      showNotification('error', `Save failed: ${err?.message || 'Unable to reach backend'}`);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleEditClick = (project: Project) => {
    setEditingProject(project);
    setFormState({
      ...createEmptyProject(),
      ...project,
      architecture: project.architecture || { description: '' },
      goals: project.goals || [],
      hardware: project.hardware || [],
      software: project.software || [],
      keyTakeaways: project.keyTakeaways || []
    });
    setIsCreating(false);
    setActiveTab('details');
  };

  const handleCreateClick = () => {
    setEditingProject(null);
    setFormState(createEmptyProject());
    setIsCreating(true);
    setActiveTab('details');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedHardware = (formState.hardware || []).map((x) => x.trim()).filter(Boolean);
    const cleanedSoftware = (formState.software || []).map((x) => x.trim()).filter(Boolean);
    const derivedTags = [...cleanedHardware, ...cleanedSoftware].slice(0, 5);

    let nextList = [...projectsList];
    if (isCreating) {
      const id = slugify(formState.title || 'project');
      const newProj: Project = {
        ...createEmptyProject(),
        ...formState,
        id,
        slug: id,
        hardware: cleanedHardware,
        software: cleanedSoftware,
        tags: derivedTags.length > 0 ? derivedTags : (formState.tags || []),
        architecture: formState.architecture || { description: '' }
      } as Project;
      nextList = [newProj, ...nextList];
    } else if (editingProject) {
      nextList = nextList.map((p) =>
        p.id === editingProject.id
          ? ({
              ...p,
              ...formState,
              hardware: cleanedHardware,
              software: cleanedSoftware,
              tags: derivedTags.length > 0 ? derivedTags : p.tags,
              architecture: formState.architecture || p.architecture || { description: '' }
            } as Project)
          : p
      );
    }

    const ok = await syncProjectsToBackend(
      nextList,
      isCreating ? 'Project created and saved.' : 'Project changes saved.'
    );
    if (ok) {
      setEditingProject(null);
      setIsCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    const nextList = projectsList.filter((p) => p.id !== id);
    await syncProjectsToBackend(nextList, 'Project deleted and synced.');
  };

  const handleReorder = async (idx: number, dir: 'up' | 'down') => {
    const list = [...projectsList];
    const targetIdx = dir === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const temp = list[idx];
    list[idx] = list[targetIdx];
    list[targetIdx] = temp;
    await syncProjectsToBackend(list, 'Project order updated.');
  };

  return (
    <Section className="!py-12">
      <Container>
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="space-y-12"
        >
          {/* Top heading actions */}
          <motion.div variants={fadeUp} className="flex items-center justify-between border-b border-neutral-border/30 pb-6">
            <div>
              <span className="text-[10px] uppercase tracking-[0.25em] text-accent font-semibold block mb-2">
                Curate Public Work
              </span>
              <h1 className="text-3xl font-semibold tracking-tight text-primary uppercase">
                Selected Projects
              </h1>
            </div>
            {!editingProject && !isCreating && (
              <Button variant="primary" onClick={handleCreateClick}>
                <span className="flex items-center gap-2">
                  <Plus size={14} /> New Case Study
                </span>
              </Button>
            )}
          </motion.div>

          {notification && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-3 bg-surface border text-xs rounded-[12px] flex items-center gap-2 ${
                notification.type === 'error'
                  ? 'border-red-500/40 text-red-400'
                  : 'border-accent/40 text-primary'
              }`}
            >
              {notification.type === 'error' ? (
                <AlertCircle size={14} className="text-red-400 shrink-0" />
              ) : (
                <CheckCircle2 size={14} className="text-accent shrink-0" />
              )}
              <span>{notification.message}</span>
            </motion.div>
          )}

          <AnimatePresence mode="wait">
            {/* Project List View */}
            {!editingProject && !isCreating ? (
              <motion.div key="list" variants={fadeUp} className="space-y-4">
                {projectsList.map((project, idx) => (
                  <div
                    key={project.id}
                    className="flex items-center justify-between bg-surface border border-neutral-border p-5 rounded-[20px] shadow-premium hover:border-accent/25 transition-all duration-300"
                  >
                    <div className="flex items-center gap-4">
                      {/* Drag / Reorder Buttons */}
                      <div className="flex flex-col gap-1 text-secondary opacity-40">
                        <button
                          onClick={() => handleReorder(idx, 'up')}
                          disabled={idx === 0 || saving}
                          className="hover:text-accent disabled:opacity-30 disabled:hover:text-secondary focus:outline-none"
                        >
                          <MoveUp size={14} />
                        </button>
                        <button
                          onClick={() => handleReorder(idx, 'down')}
                          disabled={idx === projectsList.length - 1 || saving}
                          className="hover:text-accent disabled:opacity-30 disabled:hover:text-secondary focus:outline-none"
                        >
                          <MoveDown size={14} />
                        </button>
                      </div>
                      
                      {/* Info details */}
                      <div>
                        <h3 className="text-base font-semibold text-primary">{project.title}</h3>
                        <p className="text-secondary text-xs font-light mt-0.5">{project.tagline}</p>
                      </div>
                    </div>

                    {/* Actions panel */}
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => handleEditClick(project)}
                        disabled={saving}
                        className="p-2 bg-bg border border-neutral-border text-secondary hover:text-accent hover:border-accent rounded-[12px] transition-colors focus:outline-none"
                        title="Edit Project"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        onClick={() => handleDelete(project.id)}
                        disabled={saving}
                        className="p-2 bg-bg border border-neutral-border text-secondary hover:text-red-400 hover:border-red-950 rounded-[12px] transition-colors focus:outline-none"
                        title="Delete Project"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
                {projectsList.length === 0 && (
                  <div className="text-center py-12 bg-surface border border-neutral-border rounded-[20px] text-secondary text-xs">
                    No projects yet. Click "New Case Study" above to add one.
                  </div>
                )}
              </motion.div>
            ) : (
              /* Editor View */
              <motion.div
                key={`editor-${editingProject?.id || 'new'}`}
                variants={fadeUp}
                className="bg-surface border border-neutral-border p-8 rounded-[20px] shadow-premium"
              >
                <form onSubmit={handleSave} className="space-y-8">
                  {/* Editor Header Navigation */}
                  <div className="flex items-center justify-between border-b border-neutral-border/30 pb-4 mb-6">
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => setActiveTab('details')}
                        className={`text-xs uppercase tracking-wider pb-2 border-b-2 font-semibold transition-colors ${
                          activeTab === 'details' ? 'border-accent text-primary' : 'border-transparent text-secondary'
                        }`}
                      >
                        Metadata Specs
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('narrative')}
                        className={`text-xs uppercase tracking-wider pb-2 border-b-2 font-semibold transition-colors ${
                          activeTab === 'narrative' ? 'border-accent text-primary' : 'border-transparent text-secondary'
                        }`}
                      >
                        Storytelling Narrative
                      </button>
                    </div>
                    
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => {
                          setEditingProject(null);
                          setIsCreating(false);
                        }}
                        className="inline-flex items-center gap-1 text-[10px] tracking-wider uppercase font-semibold border border-neutral-border px-4 py-2 rounded-[20px] text-secondary hover:text-primary transition-colors focus:outline-none"
                      >
                        <X size={12} /> Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-1 text-[10px] tracking-wider uppercase font-semibold bg-accent text-bg px-4 py-2 rounded-[20px] border border-accent hover:bg-transparent hover:text-accent transition-all duration-300 focus:outline-none disabled:opacity-50"
                      >
                        <Save size={12} /> {saving ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </div>

                  {/* Tab Details */}
                  {activeTab === 'details' && (
                    <Grid cols={2} gap="lg">
                      {/* Left: General metadata */}
                      <Stack spacing="sm">
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase tracking-wider text-secondary">Project Title</label>
                          <input
                            required
                            type="text"
                            value={formState.title || ''}
                            onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                            className="w-full bg-bg border border-neutral-border focus:border-accent text-primary px-4 py-2.5 rounded-[12px] text-xs focus:outline-none transition-colors"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase tracking-wider text-secondary">Tagline</label>
                          <input
                            required
                            type="text"
                            value={formState.tagline || ''}
                            onChange={(e) => setFormState({ ...formState, tagline: e.target.value })}
                            className="w-full bg-bg border border-neutral-border focus:border-accent text-primary px-4 py-2.5 rounded-[12px] text-xs focus:outline-none transition-colors"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase tracking-wider text-secondary">Summary Description</label>
                          <textarea
                            required
                            rows={3}
                            value={formState.description || ''}
                            onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                            className="w-full bg-bg border border-neutral-border focus:border-accent text-primary px-4 py-2.5 rounded-[12px] text-xs focus:outline-none transition-colors resize-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase tracking-wider text-secondary">Repository Link</label>
                          <input
                            type="text"
                            value={formState.githubUrl || ''}
                            onChange={(e) => setFormState({ ...formState, githubUrl: e.target.value })}
                            className="w-full bg-bg border border-neutral-border focus:border-accent text-primary px-4 py-2.5 rounded-[12px] text-xs focus:outline-none transition-colors"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase tracking-wider text-secondary">Image URL</label>
                          <input
                            type="text"
                            value={formState.imageUrl || ''}
                            onChange={(e) => setFormState({ ...formState, imageUrl: e.target.value })}
                            className="w-full bg-bg border border-neutral-border focus:border-accent text-primary px-4 py-2.5 rounded-[12px] text-xs focus:outline-none transition-colors"
                          />
                        </div>
                      </Stack>

                      {/* Right: Spec variables */}
                      <Stack spacing="sm">
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase tracking-wider text-secondary">Hardware Layer BOM (Comma Separated)</label>
                          <input
                            type="text"
                            value={formState.hardware?.join(', ') || ''}
                            onChange={(e) =>
                              setFormState({
                                ...formState,
                                hardware: e.target.value.split(',')
                              })
                            }
                            placeholder="ESP32-S3, Solenoid valves..."
                            className="w-full bg-bg border border-neutral-border focus:border-accent text-primary px-4 py-2.5 rounded-[12px] text-xs focus:outline-none transition-colors"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase tracking-wider text-secondary">Software Layer API (Comma Separated)</label>
                          <input
                            type="text"
                            value={formState.software?.join(', ') || ''}
                            onChange={(e) =>
                              setFormState({
                                ...formState,
                                software: e.target.value.split(',')
                              })
                            }
                            placeholder="FreeRTOS, TensorFlow Lite..."
                            className="w-full bg-bg border border-neutral-border focus:border-accent text-primary px-4 py-2.5 rounded-[12px] text-xs focus:outline-none transition-colors"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase tracking-wider text-secondary">System Goals (One per line)</label>
                          <textarea
                            rows={3}
                            value={formState.goals?.join('\n') || ''}
                            onChange={(e) =>
                              setFormState({ ...formState, goals: e.target.value.split('\n').filter(Boolean) })
                            }
                            placeholder="Goal 1&#10;Goal 2"
                            className="w-full bg-bg border border-neutral-border focus:border-accent text-primary px-4 py-2.5 rounded-[12px] text-xs focus:outline-none transition-colors resize-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase tracking-wider text-secondary">System Architecture Description</label>
                          <textarea
                            rows={3}
                            value={formState.architecture?.description || ''}
                            onChange={(e) =>
                              setFormState({
                                ...formState,
                                architecture: { ...(formState.architecture || {}), description: e.target.value }
                              })
                            }
                            placeholder="Describe the system block diagram and data flow..."
                            className="w-full bg-bg border border-neutral-border focus:border-accent text-primary px-4 py-2.5 rounded-[12px] text-xs focus:outline-none transition-colors resize-none"
                          />
                        </div>
                      </Stack>
                    </Grid>
                  )}

                  {/* Tab Narrative - Using the Tiptap Editor */}
                  {activeTab === 'narrative' && (
                    <div className="space-y-6">
                      <div className="space-y-2">
                        <label className="text-[10px] uppercase tracking-wider text-secondary">Project Overview Narrative</label>
                        <TiptapEditor
                          content={formState.overview || ''}
                          onChange={(html) => setFormState((prev) => ({ ...prev, overview: html }))}
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <label className="text-[10px] uppercase tracking-wider text-secondary">Problem & Background Context</label>
                        <TiptapEditor
                          content={formState.problem || ''}
                          onChange={(html) => setFormState((prev) => ({ ...prev, problem: html }))}
                        />
                      </div>
                    </div>
                  )}

                </form>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </Container>
    </Section>
  );
};
export default ProjectsCMS;
