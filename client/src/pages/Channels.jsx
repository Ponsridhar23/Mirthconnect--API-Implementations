import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Folder,
  Inbox,
  Lock,
  RefreshCw,
  Search,
  Tag as TagIcon,
  X,
} from 'lucide-react';
import Header from '../components/Header.jsx';
import Breadcrumb from '../components/Breadcrumb.jsx';
import { tagRgba } from '../components/TagChip.jsx';
import TagsPanel from '../components/TagsPanel.jsx';
import { useChannels } from '../hooks/useChannels.js';
import { useChannelTags, useChannelTagActions } from '../hooks/useChannelTags.js';
import { useChannelGroups } from '../hooks/useChannelGroups.js';
import { formatDateTime, timeAgo } from '../utils/dateFormat.js';
import { useRole } from '../hooks/useRole.js';
import { useServer } from '../context/ServerContext.jsx';
import ServerEmptyState from '../components/ServerEmptyState.jsx';

const GROUP_STATE_KEY = 'mirthops_group_state';
const OTHER_GROUP_ID = '__ungrouped__';
// Tightened so the six columns fit the content area without a horizontal
// scrollbar. The ID column was the offender at a flat 320px — a UUID is now
// allowed to truncate (the copy button beside it still yields the full value).
const GRID_COLS =
  'grid-cols-[96px_minmax(180px,1fr)_minmax(150px,240px)_92px_132px_132px]';

const DATA_TYPE_STYLES = {
  HL7V2: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 ring-purple-500/30',
  XML: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 ring-blue-500/30',
  JSON: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-emerald-500/30',
  RAW: 'bg-gray-500/15 text-gray-700 dark:text-gray-300 ring-gray-500/30',
  FHIR: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 ring-orange-500/30',
  DICOM: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 ring-teal-500/30',
};

function DataTypePill({ type }) {
  const style = DATA_TYPE_STYLES[type] || DATA_TYPE_STYLES.RAW;
  return (
    <span className={`inline-flex rounded-full px-1.5 py-[3px] text-xs font-medium ring-1 ring-inset ${style}`}>
      {type}
    </span>
  );
}

function EnabledStatusText({ enabled }) {
  return enabled ? (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
      <span className="h-2 w-2 rounded-full bg-emerald-500" />
      Enabled
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600 dark:text-red-400">
      <span className="h-2 w-2 rounded-full bg-red-500" />
      Disabled
    </span>
  );
}

/** Copy button is revealed on hover of the nearest `.group` ancestor
 * (a group header or a channel row) rather than always visible. */
function CopyId({ id }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative inline-flex items-center gap-1.5">
      <span className="truncate font-mono text-xs text-gray-400 dark:text-slate-400">{id}</span>
      <button
        onClick={async (e) => {
          e.stopPropagation();
          await navigator.clipboard.writeText(id);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
        aria-label="Copy ID"
        className="shrink-0 rounded p-1 text-gray-400 opacity-0 transition-opacity hover:bg-gray-200 hover:text-gray-700 focus:opacity-100 group-hover:opacity-100 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-200"
      >
        {copied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
      </button>
      {copied && (
        <span className="absolute -top-7 left-0 rounded bg-slate-800 px-2 py-0.5 text-[10px] text-white shadow">
          Copied
        </span>
      )}
    </div>
  );
}

const MAX_INLINE_NAME_TAGS = 3;

function NameTagChips({ channelId, tags }) {
  const channelTags = tags.filter((t) => t.channelIds.includes(channelId));
  if (channelTags.length === 0) return null;

  const overflow = channelTags.length > MAX_INLINE_NAME_TAGS;
  const visible = overflow ? channelTags.slice(0, 2) : channelTags;
  const remaining = overflow ? channelTags.length - 2 : 0;

  return (
    <>
      {visible.map((t) => (
        <span
          key={t.id}
          title={t.name}
          style={{ backgroundColor: tagRgba(t.backgroundColor) }}
          className="rounded-full px-[6px] py-[2px] text-[10px] font-medium leading-none text-white"
        >
          {t.name}
        </span>
      ))}
      {remaining > 0 && (
        <span
          title={`${remaining} more tag${remaining === 1 ? '' : 's'}`}
          className="rounded-full bg-gray-500 px-[6px] py-[2px] text-[10px] font-medium leading-none text-white"
        >
          +{remaining} more
        </span>
      )}
    </>
  );
}

function HighlightedName({ name, query }) {
  const q = query.trim();
  if (!q) return name;
  const idx = name.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return name;
  return (
    <>
      {name.slice(0, idx)}
      <mark className="rounded-sm bg-yellow-200 px-0.5 text-inherit dark:bg-yellow-400/70">
        {name.slice(idx, idx + q.length)}
      </mark>
      {name.slice(idx + q.length)}
    </>
  );
}

/**
 * Animates height from 0 to the content's natural height (and back) using a
 * measured max-height rather than the CSS keyword `auto`, since `auto` isn't
 * animatable — this is the standard way to fake a "0 to auto" transition.
 */
function Collapse({ expanded, children }) {
  const ref = useRef(null);
  const [maxHeight, setMaxHeight] = useState(expanded ? 'none' : '0px');

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (expanded) {
      setMaxHeight(`${el.scrollHeight}px`);
      const t = setTimeout(() => setMaxHeight('none'), 220);
      return () => clearTimeout(t);
    }
    setMaxHeight(`${el.scrollHeight}px`);
    const raf = requestAnimationFrame(() => setMaxHeight('0px'));
    return () => cancelAnimationFrame(raf);
  }, [expanded]);

  return (
    <div ref={ref} style={{ maxHeight, overflow: 'hidden', transition: 'max-height 200ms ease' }}>
      {children}
    </div>
  );
}

function GroupHeader({ group, expanded, onToggle }) {
  const Icon = group.isOther ? Inbox : Folder;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onToggle}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onToggle()}
      className={`group flex h-11 w-full cursor-pointer items-center justify-between gap-3 pl-4 pr-3 text-left transition hover:bg-gray-200 dark:hover:bg-slate-600 ${
        group.isOther
          ? 'border-t border-dashed border-gray-300 bg-gray-50/70 dark:border-slate-600 dark:bg-slate-800/70'
          : 'bg-gray-100 dark:bg-slate-700'
      }`}
    >
      <span className="flex min-w-0 items-center gap-2">
        <ChevronRight
          size={15}
          className={`shrink-0 text-gray-500 transition-transform duration-200 dark:text-slate-300 ${
            expanded ? 'rotate-90' : ''
          }`}
        />
        <Icon size={15} className={`shrink-0 ${group.isOther ? 'text-gray-400 dark:text-slate-400' : 'text-gray-500 dark:text-slate-300'}`} />
        <span className={`truncate text-sm font-semibold ${group.isOther ? 'text-gray-700 dark:text-slate-200' : 'text-gray-900 dark:text-white'}`}>
          {group.name}
        </span>
        <span className="shrink-0 rounded-full bg-gray-300 px-2 py-0.5 text-xs font-medium text-gray-700 dark:bg-slate-500 dark:text-slate-100">
          ({group.channels.length})
        </span>
      </span>
    </div>
  );
}

function DateWithRelative({ date, nullLabel = 'Never' }) {
  if (!date) {
    return nullLabel === 'Never' ? (
      <span className="italic text-gray-400 dark:text-slate-500">Never</span>
    ) : (
      <span className="text-sm text-gray-600 dark:text-slate-300">{nullLabel}</span>
    );
  }
  return (
    <div className="text-sm text-gray-700 dark:text-slate-300">
      <div>{formatDateTime(date)}</div>
      <div className="text-xs text-gray-400 dark:text-slate-500">{timeAgo(date)}</div>
    </div>
  );
}

function GroupedLoadingSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800">
      {Array.from({ length: 3 }).map((_, gi) => (
        <div key={gi} className="border-b border-gray-200 last:border-b-0 dark:border-slate-700">
          <div className="flex h-11 items-center gap-2 bg-gray-100 pl-4 dark:bg-slate-700">
            <div className="h-3.5 w-3.5 animate-pulse rounded bg-gray-300 dark:bg-slate-600" />
            <div className="h-3.5 w-3.5 animate-pulse rounded bg-gray-300 dark:bg-slate-600" />
            <div className="h-3.5 w-36 animate-pulse rounded bg-gray-300 dark:bg-slate-600" />
            <div className="h-4 w-8 animate-pulse rounded-full bg-gray-300 dark:bg-slate-600" />
          </div>
          {Array.from({ length: 2 }).map((_, ri) => (
            <div
              key={ri}
              className="flex min-h-12 items-center gap-8 border-b border-gray-100 py-3 pl-8 pr-3 last:border-b-0 dark:border-slate-800/60"
            >
              <div className="h-3 w-16 animate-pulse rounded bg-gray-200 dark:bg-slate-700" />
              <div className="h-3 w-40 animate-pulse rounded bg-gray-200 dark:bg-slate-700" />
              <div className="h-3 w-56 animate-pulse rounded bg-gray-200 dark:bg-slate-700" />
              <div className="h-3 w-16 animate-pulse rounded bg-gray-200 dark:bg-slate-700" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function NoSearchResults({ query, onClear }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-16 text-center">
      <div className="mb-1 text-4xl">🔍</div>
      <p className="text-sm font-medium text-gray-700 dark:text-slate-200">
        No channels found matching your search
      </p>
      <p className="text-xs text-gray-400 dark:text-slate-500">Try a different search term</p>
      <button
        onClick={onClear}
        className="mt-3 rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
      >
        Clear search
      </button>
      <p className="sr-only">{query}</p>
    </div>
  );
}

export default function Channels() {
  const { canViewChannelDetail } = useRole();
  const canOpenDetail = canViewChannelDetail();
  const { isConnected } = useServer();
  const { data: channels, isLoading, isFetching, dataUpdatedAt, refetch } = useChannels();
  const { data: tags, isLoading: tagsLoading, dataUpdatedAt: tagsUpdatedAt } = useChannelTags();
  const { data: groups, isLoading: groupsLoading } = useChannelGroups();
  const { createTag, updateTag, deleteTag } = useChannelTagActions();

  const [search, setSearch] = useState('');
  const [selectedTagIds, setSelectedTagIds] = useState(new Set());
  const [noTagsSelected, setNoTagsSelected] = useState(false);
  // The tags UI is a toolbar dropdown now, not a docked sidebar.
  const [tagsOpen, setTagsOpen] = useState(false);
  const tagsRef = useRef(null);
  const [groupState, setGroupState] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(GROUP_STATE_KEY)) || {};
    } catch {
      return {};
    }
  });

  const tagList = tags || [];
  const groupList = groups || [];
  const activeTagFilters = noTagsSelected ? 1 : selectedTagIds.size;

  // Close the dropdown on an outside click, the way a menu is expected to behave.
  useEffect(() => {
    if (!tagsOpen) return undefined;
    function onDocMouseDown(e) {
      if (tagsRef.current && !tagsRef.current.contains(e.target)) setTagsOpen(false);
    }
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [tagsOpen]);

  function toggleSelectTag(tagId) {
    setNoTagsSelected(false);
    setSelectedTagIds((prev) => {
      const next = new Set(prev);
      next.has(tagId) ? next.delete(tagId) : next.add(tagId);
      return next;
    });
  }

  function isGroupExpanded(groupId) {
    return groupState[groupId] !== undefined ? groupState[groupId] : true;
  }

  function toggleGroup(groupId) {
    setGroupState((prev) => {
      const next = { ...prev, [groupId]: !isGroupExpanded(groupId) };
      localStorage.setItem(GROUP_STATE_KEY, JSON.stringify(next));
      return next;
    });
  }

  function setAllGroups(expandedValue, groupIds) {
    setGroupState(() => {
      const next = {};
      groupIds.forEach((id) => {
        next[id] = expandedValue;
      });
      localStorage.setItem(GROUP_STATE_KEY, JSON.stringify(next));
      return next;
    });
  }

  const groupViewModels = useMemo(() => {
    if (!channels) return [];

    const q = search.trim().toLowerCase();
    // A query matches on three axes: the channel's own name, the name of any
    // tag attached to it, or the name of the group it lives in. A group-name
    // hit keeps every channel in that group, which is what makes searching a
    // group name behave like "show me this group".
    const tagIdsMatchingQuery = q
      ? new Set(tagList.filter((t) => t.name.toLowerCase().includes(q)).map((t) => t.id))
      : new Set();

    const applyFilters = (list, groupName = '') => {
      let result = list;
      if (q && !groupName.toLowerCase().includes(q)) {
        result = result.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            tagList.some((t) => tagIdsMatchingQuery.has(t.id) && t.channelIds.includes(c.id))
        );
      }
      if (noTagsSelected) {
        result = result.filter((c) => !tagList.some((t) => t.channelIds.includes(c.id)));
      } else if (selectedTagIds.size > 0) {
        result = result.filter((c) => tagList.some((t) => selectedTagIds.has(t.id) && t.channelIds.includes(c.id)));
      }
      return result;
    };

    const byId = new Map(channels.map((c) => [c.id, c]));
    const realGroups = groupList.map((g) => ({
      id: g.id,
      name: g.name,
      isOther: false,
      channels: applyFilters(g.channelIds.map((id) => byId.get(id)).filter(Boolean), g.name),
    }));

    const groupedIds = new Set(groupList.flatMap((g) => g.channelIds));
    const ungrouped = channels.filter((c) => !groupedIds.has(c.id));
    const groupsOut = [...realGroups];
    if (ungrouped.length > 0) {
      groupsOut.push({
        id: OTHER_GROUP_ID,
        name: 'Default channels',
        isOther: true,
        channels: applyFilters(ungrouped, 'Default channels'),
      });
    }
    return groupsOut;
  }, [channels, groupList, search, noTagsSelected, selectedTagIds, tagList]);

  const visibleGroups = search.trim() ? groupViewModels.filter((g) => g.channels.length > 0) : groupViewModels;
  const allGroupIds = groupViewModels.map((g) => g.id);
  const isSearching = search.trim().length > 0;

  return (
    <>
      <Header
        title="Channels"
        dataUpdatedAt={dataUpdatedAt}
        isFetching={isFetching}
        onRefresh={refetch}
        disableRefresh={!isConnected}
      />
      <Breadcrumb items={['Home', 'Channels']} />

      <div>
        <div className="space-y-4 p-6">
          {/* Single toolbar row: tag management and group controls sit on the
              left, immediately above the channel list; search is pinned to the
              top-right corner. */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
            <div className="relative" ref={tagsRef}>
              <button
                onClick={() => setTagsOpen((v) => !v)}
                aria-expanded={tagsOpen}
                className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition ${
                  activeTagFilters > 0 || tagsOpen
                    ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-500/50 dark:bg-blue-500/10 dark:text-blue-300'
                    : 'border-gray-300 text-gray-600 hover:bg-gray-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <TagIcon size={14} />
                Tags
                {activeTagFilters > 0 && (
                  <span className="rounded-full bg-blue-600 px-1.5 text-[10px] font-semibold text-white">
                    {activeTagFilters}
                  </span>
                )}
                <ChevronDown size={13} className={`transition-transform ${tagsOpen ? 'rotate-180' : ''}`} />
              </button>

              {tagsOpen && !tagsLoading && (
                <TagsPanel
                  tags={tagList}
                  channels={channels || []}
                  selectedTagIds={selectedTagIds}
                  noTagsSelected={noTagsSelected}
                  onSelectAll={() => {
                    setSelectedTagIds(new Set());
                    setNoTagsSelected(false);
                  }}
                  onSelectNoTags={() => {
                    setSelectedTagIds(new Set());
                    setNoTagsSelected(true);
                  }}
                  onToggleTag={toggleSelectTag}
                  dataUpdatedAt={tagsUpdatedAt}
                  createTag={createTag}
                  updateTag={updateTag}
                  deleteTag={deleteTag}
                  onClose={() => setTagsOpen(false)}
                />
              )}
            </div>

              <div className="flex items-center gap-1.5 text-xs">
                <button
                  onClick={() => setAllGroups(true, allGroupIds)}
                  className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  Expand all
                </button>
                <span className="text-gray-300 dark:text-slate-600">|</span>
                <button
                  onClick={() => setAllGroups(false, allGroupIds)}
                  className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  Collapse all
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative h-9" style={{ width: 300 }}>
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-500"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search channels, groups, or tags"
                  className="h-9 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-8 text-sm text-gray-900 placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/40 dark:border-slate-600 dark:bg-slate-700 dark:text-white dark:placeholder-slate-400"
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:text-slate-500 dark:hover:text-slate-300"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                {!isConnected ? (
                  <span className="flex items-center gap-1.5 rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs font-medium text-gray-400 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-500">
                    <RefreshCw size={13} />
                    Not connected
                  </span>
                ) : (
                  <button
                    onClick={() => refetch()}
                    disabled={isFetching}
                    className="flex items-center gap-1.5 rounded-md border border-gray-300 px-2.5 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-60 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />
                    Refresh
                  </button>
                )}
                <span className="whitespace-nowrap text-xs text-gray-400 dark:text-slate-500">
                  {dataUpdatedAt ? `Updated ${timeAgo(new Date(dataUpdatedAt))}` : ''}
                </span>
              </div>
            </div>
          </div>

          {isLoading || groupsLoading ? (
            <GroupedLoadingSkeleton />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-800">
              <div>
                {/* pl-8/pr-3 and gap-2 must match the data rows below exactly,
                    or every header sits offset from the column it labels. */}
                <div
                  className={`sticky top-0 z-10 grid h-10 ${GRID_COLS} items-center gap-2 border-b-2 border-gray-200 bg-gray-50 pl-8 pr-3 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400`}
                >
                  <div>Status</div>
                  <div>Name</div>
                  <div>ID</div>
                  <div>Data Type</div>
                  <div>Last Deployed</div>
                  <div>Last Modified</div>
                </div>

                {!isConnected ? (
                  <ServerEmptyState title="No channels to display" />
                ) : (
                  <>
                {visibleGroups.map((group) => {
                  const expanded = isSearching ? true : isGroupExpanded(group.id);
                  return (
                    <div key={group.id} className="border-b border-gray-200 last:border-b-0 dark:border-slate-700">
                      <GroupHeader group={group} expanded={expanded} onToggle={() => toggleGroup(group.id)} />
                      <Collapse expanded={expanded}>
                        {group.channels.map((c, idx) => (
                          <div
                            key={c.id}
                            className={`group grid ${GRID_COLS} min-h-12 items-center gap-2 border-b border-gray-100 py-3 pl-8 pr-3 last:border-b-0 transition hover:bg-gray-50 dark:border-slate-800/60 dark:hover:bg-slate-700/40 ${
                              idx % 2 === 0 ? 'bg-white dark:bg-slate-800' : 'bg-gray-50/50 dark:bg-slate-800/60'
                            }`}
                          >
                            <div>
                              <EnabledStatusText enabled={c.enabled} />
                            </div>
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                              {canOpenDetail ? (
                                <Link
                                  to={`/channel/${c.id}`}
                                  className="truncate font-medium text-gray-900 hover:text-blue-600 hover:underline dark:text-white dark:hover:text-blue-400"
                                >
                                  <HighlightedName name={c.name} query={search} />
                                </Link>
                              ) : (
                                <span
                                  className="flex min-w-0 items-center gap-1.5 truncate font-medium text-gray-900 dark:text-white"
                                  title="You do not have access to channel details"
                                >
                                  <Lock size={12} className="shrink-0 text-gray-400 dark:text-slate-500" />
                                  <HighlightedName name={c.name} query={search} />
                                </span>
                              )}
                              <NameTagChips channelId={c.id} tags={tagList} />
                            </div>
                            <div>
                              <CopyId id={c.id} />
                            </div>
                            <div>
                              <DataTypePill type={c.inboundDataType} />
                            </div>
                            <div>
                              <DateWithRelative date={c.deployedDate} />
                            </div>
                            <div>
                              <DateWithRelative date={c.lastModified} nullLabel="—" />
                            </div>
                          </div>
                        ))}
                        {group.channels.length === 0 && (
                          <div className="px-4 py-6 text-center text-sm text-gray-400 dark:text-slate-500">
                            No channels in this group.
                          </div>
                        )}
                      </Collapse>
                    </div>
                  );
                })}

                {visibleGroups.length === 0 &&
                  (isSearching ? (
                    <NoSearchResults query={search} onClear={() => setSearch('')} />
                  ) : (
                    <div className="px-4 py-10 text-center text-gray-400 dark:text-slate-500">
                      No channels match the current filters.
                    </div>
                  ))}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
