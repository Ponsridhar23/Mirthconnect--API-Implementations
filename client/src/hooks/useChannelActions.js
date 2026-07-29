import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  pauseChannel,
  redeployChannel,
  resumeChannel,
  startChannel,
  stopChannel,
} from '../api/mirthApi.js';
import { useToast } from '../context/ToastContext.jsx';

const ACTIONS = {
  start: { fn: startChannel, verb: 'started' },
  stop: { fn: stopChannel, verb: 'stopped' },
  pause: { fn: pauseChannel, verb: 'paused' },
  resume: { fn: resumeChannel, verb: 'resumed' },
  redeploy: { fn: redeployChannel, verb: 'redeployed' },
};

export function useChannelActions() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const mutation = useMutation({
    mutationFn: async ({ action, channelId }) => {
      const entry = ACTIONS[action];
      if (!entry) throw new Error(`Unknown action: ${action}`);
      await entry.fn(channelId);
      return entry.verb;
    },
    onSuccess: (verb, { channelName }) => {
      showToast(`Channel ${channelName} ${verb} successfully`, 'success');
      queryClient.invalidateQueries({ queryKey: ['channels'] });
    },
    onError: (error, { action, channelName }) => {
      const verb = ACTIONS[action]?.verb || action;
      showToast(
        `Failed to ${verb.replace(/ed$/, '')} ${channelName} — check server logs (${error.message})`,
        'error'
      );
    },
  });

  function runAction(action, channel) {
    mutation.mutate({ action, channelId: channel.id, channelName: channel.name });
  }

  return {
    startChannel: (c) => runAction('start', c),
    stopChannel: (c) => runAction('stop', c),
    pauseChannel: (c) => runAction('pause', c),
    resumeChannel: (c) => runAction('resume', c),
    redeployChannel: (c) => runAction('redeploy', c),
    runBulk: async (action, channels) => {
      const entry = ACTIONS[action];
      const results = await Promise.allSettled(channels.map((c) => entry.fn(c.id)));
      const failed = results.filter((r) => r.status === 'rejected').length;
      const ok = results.length - failed;
      if (ok > 0) showToast(`${entry.verb.charAt(0).toUpperCase() + entry.verb.slice(1)} ${ok} channel(s)`, 'success');
      if (failed > 0) showToast(`Failed to ${entry.verb.replace(/ed$/, '')} ${failed} channel(s)`, 'error');
      queryClient.invalidateQueries({ queryKey: ['channels'] });
    },
    isBusy: mutation.isPending,
  };
}
