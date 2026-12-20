import { useState } from 'react';
import {
  AlertTriangle,
  Droplets,
  Lightbulb,
  MapPin,
  ShieldAlert,
  Trash2,
  Trees,
} from 'lucide-react';
import type { ComplaintCategory, ComplaintPriority, ComplaintStatus } from '../types';

export function getStatusTextClass(status: ComplaintStatus): string {
  switch (status) {
    case 'Resolved':
      return 'text-emerald-700 font-semibold';
    case 'In Progress':
      return 'text-amber-700 font-semibold';
    case 'Assigned':
      return 'text-blue-700 font-semibold';
    case 'Under Review':
      return 'text-slate-700 font-semibold';
    case 'Rejected':
      return 'text-red-700 font-semibold';
    default:
      return 'text-slate-600 font-medium';
  }
}

export function getPriorityTextClass(priority: ComplaintPriority): string {
  switch (priority) {
    case 'Critical':
      return 'text-red-700 font-semibold';
    case 'High':
      return 'text-amber-700 font-semibold';
    case 'Medium':
      return 'text-slate-700 font-medium';
    default:
      return 'text-slate-500 font-medium';
  }
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getCategoryIcon(category: ComplaintCategory) {
  switch (category) {
    case 'Road Damage':
      return AlertTriangle;
    case 'Streetlights':
      return Lightbulb;
    case 'Water & Drainage':
      return Droplets;
    case 'Sanitation':
      return Trash2;
    case 'Public Safety':
      return ShieldAlert;
    case 'Parks & Trees':
      return Trees;
    default:
      return MapPin;
  }
}

interface ComplaintImageProps {
  src: string | null;
  alt: string;
  category: ComplaintCategory;
  className?: string;
}

export function ComplaintImage({ src, alt, category, className = '' }: ComplaintImageProps) {
  const [failed, setFailed] = useState(false);
  const Icon = getCategoryIcon(category);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 text-slate-500 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Icon className="w-7 h-7 stroke-[1.5] text-slate-400 mb-2" />
        <span className="text-xs font-medium text-slate-500">{category}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-slate-100 ${className}`}
    />
  );
}
