import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { createShareLinkKey, encryptForShareLink } from "@/lib/crypto/share-link";
import type { SecretPayload, ShareLinkDto, ShareLinkListResponse } from "@/types/api";

export function useShareLinks() {
  return useQuery({
    queryKey: ["share-links"],
    queryFn: () => api.get<ShareLinkListResponse>("/share-links"),
    refetchInterval: 30_000,
  });
}

export function useCreateShareLink() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      title: string;
      category: string;
      payload: SecretPayload;
      expiresInHours: number;
    }) => {
      const { key, ...encrypted } = await encryptForShareLink(input.payload, createShareLinkKey());
      const response = await api.post<{ shareLink: ShareLinkDto }>("/share-links", {
        title: input.title,
        category: input.category,
        expiresInHours: input.expiresInHours,
        ...encrypted,
      });
      return { shareLink: response.shareLink, key };
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["share-links"] }),
  });
}

export function useRevokeShareLink() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => api.delete(`/share-links/${id}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["share-links"] }),
  });
}
