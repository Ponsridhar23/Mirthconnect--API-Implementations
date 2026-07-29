import { useQuery } from '@tanstack/react-query';
import { fetchUnifiedChannels } from '../api/mirthApi.js';
import { useSettings } from '../context/SettingsContext.jsx';
import { useServer } from '../context/ServerContext.jsx';

export function useChannels() {
  const { settings } = useSettings();
  const { selectedServer, isConnected } = useServer();

  const query = useQuery({
    queryKey: ['channels', selectedServer?.id],
    queryFn: fetchUnifiedChannels,
    enabled: isConnected,
    refetchInterval: isConnected && settings.refreshInterval > 0 ? settings.refreshInterval : false,
  });

  return { ...query, data: isConnected ? query.data : [] };
}

export function useChannel(id) {
  const { data, ...rest } = useChannels();
  return { data: data?.find((c) => c.id === id), ...rest };
}
