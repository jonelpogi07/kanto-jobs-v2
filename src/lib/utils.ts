import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { ChatThreadDTO } from '@/types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function initials(name: string | null | undefined): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function isThreadParticipant(thread: ChatThreadDTO, userId: number): boolean {
  return thread.posterId === userId || thread.otherUser.id === userId;
}

export function isSystemThread(thread: ChatThreadDTO): boolean {
  return thread.id < 0;
}
