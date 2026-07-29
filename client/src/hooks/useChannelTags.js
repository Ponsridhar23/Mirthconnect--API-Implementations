import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createChannelTag, deleteChannelTag, getChannelTags, updateChannelTag } from '../api/mirthApi.js';
import { useToast } from '../context/ToastContext.jsx';
import { useServer } from '../context/ServerContext.jsx';

export function useChannelTags() {
  const { selectedServer, isConnected } = useServer();

  const query = useQuery({
    queryKey: ['channelTags', selectedServer?.id],
    queryFn: getChannelTags,
    enabled: isConnected,
    staleTime: 30000,
    refetchInterval: isConnected ? 30000 : false,
  });

  return { ...query, data: isConnected ? query.data : [] };
}

export function useChannelTagActions() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { isConnected } = useServer();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['channelTags'] });

  // TagsPanel's create/edit/delete controls aren't otherwise gated by
  // connection state, and calling mutateAsync bypasses useQuery's `enabled`
  // guard entirely — so each mutationFn no-ops here rather than reaching the
  // proxy when there's no real server behind the current selection.
  const createMutation = useMutation({
    mutationFn: (tag) => (isConnected ? createChannelTag(tag) : Promise.resolve(null)),
    onSuccess: (result) => {
      if (!result) return;
      showToast('Tag created', 'success');
      invalidate();
    },
    onError: (err) => showToast(`Failed to create tag — ${err.message}`, 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, tag }) => (isConnected ? updateChannelTag(id, tag) : Promise.resolve(null)),
    onSuccess: (result) => {
      if (!result) return;
      showToast('Tag updated', 'success');
      invalidate();
    },
    onError: (err) => showToast(`Failed to update tag — ${err.message}`, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (tagId) => (isConnected ? deleteChannelTag(tagId) : Promise.resolve(null)),
    onSuccess: (result) => {
      if (!result) return;
      showToast('Tag deleted', 'success');
      invalidate();
    },
    onError: (err) => showToast(`Failed to delete tag — ${err.message}`, 'error'),
  });

  return {
    createTag: createMutation.mutateAsync,
    updateTag: (id, tag) => updateMutation.mutateAsync({ id, tag }),
    deleteTag: deleteMutation.mutateAsync,
    isMutating: createMutation.isPending || updateMutation.isPending || deleteMutation.isPending,
  };
}
