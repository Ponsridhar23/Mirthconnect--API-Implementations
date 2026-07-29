import { useState } from 'react';
import { Check, Pencil, Plus, X } from 'lucide-react';
import { PRESET_TAG_COLORS, tagRgba } from './TagChip.jsx';
import ConfirmModal from './ConfirmModal.jsx';
import { timeAgo } from '../utils/dateFormat.js';

function TagForm({ initialName = '', initialColor = PRESET_TAG_COLORS[0], onCancel, onSubmit, submitLabel }) {
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState(initialColor);

  return (
    <div className="space-y-2 rounded-md border border-gray-200 bg-gray-50 p-2.5 dark:border-slate-700 dark:bg-slate-800">
      <input
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Tag name"
        className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-900 focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:bg-slate-700 dark:text-white"
      />
      <div className="flex flex-wrap gap-1.5">
        {PRESET_TAG_COLORS.map((c) => (
          <button
            key={c.name}
            type="button"
            onClick={() => setColor(c)}
            aria-label={c.name}
            className="flex h-6 w-6 items-center justify-center rounded-full ring-1 ring-inset ring-black/10"
            style={{ backgroundColor: tagRgba(c, 1) }}
          >
            {color.name === c.name && <Check size={12} className="text-white drop-shadow" />}
          </button>
        ))}
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <button
          onClick={onCancel}
          className="rounded-md px-2.5 py-1 text-xs font-medium text-gray-500 hover:bg-gray-200 dark:text-slate-400 dark:hover:bg-slate-700"
        >
          Cancel
        </button>
        <button
          onClick={() => name.trim() && onSubmit(name.trim(), { ...color, alpha: 255 })}
          disabled={!name.trim()}
          className="rounded-md bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-40"
        >
          {submitLabel}
        </button>
      </div>
    </div>
  );
}

export default function TagsPanel({
  tags,
  channels,
  selectedTagIds,
  noTagsSelected,
  onSelectAll,
  onSelectNoTags,
  onToggleTag,
  dataUpdatedAt,
  createTag,
  updateTag,
  deleteTag,
  onClose,
}) {
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deletingTag, setDeletingTag] = useState(null);

  const countFor = (tag) => channels.filter((c) => tag.channelIds.includes(c.id)).length;
  const noTagCount = channels.filter((c) => !tags.some((t) => t.channelIds.includes(c.id))).length;
  const isAllSelected = !noTagsSelected && selectedTagIds.size === 0;

  return (
    <div className="absolute left-0 top-full z-30 mt-2 flex w-[288px] flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center justify-between border-b border-gray-200 px-3 py-3 dark:border-slate-700">
        <div>
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Tags</h3>
          <p className="text-[10px] text-gray-400 dark:text-slate-500">
            Synced {dataUpdatedAt ? timeAgo(new Date(dataUpdatedAt)) : '—'}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCreating((v) => !v)}
            aria-label="Create tag"
            className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 dark:text-slate-400 dark:hover:bg-slate-700"
          >
            <Plus size={14} />
          </button>
          <button
            onClick={onClose}
            aria-label="Close tags menu"
            className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 dark:text-slate-400 dark:hover:bg-slate-700"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="max-h-[340px] space-y-1 overflow-y-auto p-2">
        {creating && (
          <TagForm
            submitLabel="Create"
            onCancel={() => setCreating(false)}
            onSubmit={async (name, backgroundColor) => {
              await createTag({ name, channelIds: [], backgroundColor });
              setCreating(false);
            }}
          />
        )}

        <button
          onClick={onSelectAll}
          className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm font-medium transition ${
            isAllSelected
              ? 'bg-blue-50 text-blue-700 dark:bg-blue-600/20 dark:text-blue-300'
              : 'text-gray-600 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-700'
          }`}
        >
          All Channels
          <span className="text-xs text-gray-400 dark:text-slate-500">{channels.length}</span>
        </button>

        <button
          onClick={onSelectNoTags}
          className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm font-medium transition ${
            noTagsSelected
              ? 'bg-blue-50 text-blue-700 dark:bg-blue-600/20 dark:text-blue-300'
              : 'text-gray-600 hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-700'
          }`}
        >
          No Tags
          <span className="text-xs text-gray-400 dark:text-slate-500">{noTagCount}</span>
        </button>

        <div className="my-2 border-t border-gray-100 dark:border-slate-700" />

        {tags.map((tag) =>
          editingId === tag.id ? (
            <TagForm
              key={tag.id}
              initialName={tag.name}
              initialColor={{ ...tag.backgroundColor, name: 'current' }}
              submitLabel="Save"
              onCancel={() => setEditingId(null)}
              onSubmit={async (name, backgroundColor) => {
                await updateTag(tag.id, { ...tag, name, backgroundColor });
                setEditingId(null);
              }}
            />
          ) : (
            <div
              key={tag.id}
              className={`group flex items-center justify-between rounded-md px-2.5 py-1.5 transition ${
                selectedTagIds.has(tag.id)
                  ? 'bg-blue-50 dark:bg-blue-600/20'
                  : 'hover:bg-gray-100 dark:hover:bg-slate-700'
              }`}
            >
              <button
                onClick={() => onToggleTag(tag.id)}
                className="flex flex-1 items-center gap-2 overflow-hidden text-left"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: tagRgba(tag.backgroundColor, 1) }}
                />
                <span className="truncate text-sm text-gray-700 dark:text-slate-200">{tag.name}</span>
                <span className="ml-auto shrink-0 rounded-full bg-gray-100 px-1.5 text-[10px] text-gray-500 dark:bg-slate-600 dark:text-slate-300">
                  {countFor(tag)}
                </span>
              </button>
              <div className="ml-1 hidden shrink-0 gap-0.5 group-hover:flex">
                <button
                  onClick={() => setEditingId(tag.id)}
                  aria-label={`Edit ${tag.name}`}
                  className="rounded p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-700 dark:text-slate-500 dark:hover:bg-slate-600 dark:hover:text-slate-200"
                >
                  <Pencil size={11} />
                </button>
                <button
                  onClick={() => setDeletingTag(tag)}
                  aria-label={`Delete ${tag.name}`}
                  className="rounded p-1 text-gray-400 hover:bg-red-100 hover:text-red-600 dark:text-slate-500 dark:hover:bg-red-500/20 dark:hover:text-red-400"
                >
                  <X size={11} />
                </button>
              </div>
            </div>
          )
        )}

        {tags.length === 0 && !creating && (
          <p className="px-2.5 py-4 text-center text-xs text-gray-400 dark:text-slate-500">
            No tags yet. Click + to create one.
          </p>
        )}
      </div>

      <ConfirmModal
        open={!!deletingTag}
        title={`Delete tag ${deletingTag?.name}?`}
        message="This will remove it from all channels. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={async () => {
          await deleteTag(deletingTag.id);
          setDeletingTag(null);
        }}
        onCancel={() => setDeletingTag(null)}
      />
    </div>
  );
}
