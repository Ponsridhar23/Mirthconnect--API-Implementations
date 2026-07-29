import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createUser, deleteUser, getUsers, updateUser } from '../api/mirthApi.js';
import { useToast } from '../context/ToastContext.jsx';

function serverMessage(err) {
  return err.response?.data?.message || err.message;
}

export function useUsers() {
  return useQuery({
    queryKey: ['users'],
    queryFn: getUsers,
    staleTime: 30000,
  });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: createUser,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      showToast(`User ${created.username} created successfully`, 'success');
    },
    onError: (err) => showToast(serverMessage(err), 'error'),
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ id, userData }) => updateUser(id, userData),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      showToast(`User ${updated.username} updated successfully`, 'success');
    },
    onError: (err) => showToast(serverMessage(err), 'error'),
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: (id) => deleteUser(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      showToast('User deleted successfully', 'success');
    },
    onError: (err) => showToast(serverMessage(err), 'error'),
  });
}

export function useToggleUserActive() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  return useMutation({
    mutationFn: ({ id, active }) => updateUser(id, { active }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      showToast(`${updated.username} ${updated.active ? 'activated' : 'deactivated'}`, 'success');
    },
    onError: (err) => showToast(serverMessage(err), 'error'),
  });
}
