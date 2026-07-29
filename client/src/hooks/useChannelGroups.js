import { useQuery } from '@tanstack/react-query';
import { getChannelGroups } from '../api/mirthApi.js';
import { useServer } from '../context/ServerContext.jsx';

export function useChannelGroups() {
  const { selectedServer, isConnected } = useServer();

  const query = useQuery({
    queryKey: ['channelGroups', selectedServer?.id],
    queryFn: getChannelGroups,
    enabled: isConnected,
    staleTime: 30000,
    refetchInterval: isConnected ? 30000 : false,
  });

  return { ...query, data: isConnected ? query.data : [] };
}
