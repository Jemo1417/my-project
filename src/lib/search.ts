import { OPPO_LOCKDOWN_PROTOCOL } from './lockdown.ts';
import type {
  MadarState,
  NavTab,
  SecurityControlItem,
} from '../types/network.ts';

export interface SearchResultItem {
  id: string;
  type: 'device' | 'control' | 'sleep' | 'log';
  title: string;
  subtitle: string;
  tab: NavTab;
  badge: string;
}

export function smartSearch(
  query: string,
  state: MadarState,
  controls: SecurityControlItem[]
): SearchResultItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: SearchResultItem[] = [];

  for (const d of state.devices) {
    if (
      d.name.toLowerCase().includes(q) ||
      d.manufacturer.toLowerCase().includes(q) ||
      d.ip.toLowerCase().includes(q) ||
      d.mac.toLowerCase().includes(q)
    ) {
      results.push({
        id: `dev-${d.id}`,
        type: 'device',
        title: d.name,
        subtitle: `${d.ip} • ${d.mac} • ${d.manufacturer}`,
        tab: 'devices',
        badge: d.blocked ? 'محظور' : d.connected ? 'متصل' : 'غير متصل',
      });
    }
  }

  for (const c of controls) {
    if (
      c.title.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q)
    ) {
      results.push({
        id: `ctrl-${c.id}`,
        type: 'control',
        title: c.title,
        subtitle: c.description,
        tab: 'security',
        badge: c.enabled ? 'مفعّل' : 'غير مفعّل',
      });
    }
  }

  for (const step of OPPO_LOCKDOWN_PROTOCOL) {
    if (
      step.title.toLowerCase().includes(q) ||
      step.whyItMatters.toLowerCase().includes(q) ||
      step.neutralizes.toLowerCase().includes(q)
    ) {
      const done = (state.completedHardeningSteps ?? []).includes(step.id);
      results.push({
        id: `lock-${step.id}`,
        type: 'control',
        title: step.title,
        subtitle: step.neutralizes,
        tab: 'lockdown',
        badge: done ? 'منجزة ✓' : 'إغلاق ثغرة',
      });
    }
  }

  for (const r of state.sleepRules) {
    if (
      r.name.toLowerCase().includes(q) ||
      r.startTime.includes(q) ||
      r.endTime.includes(q)
    ) {
      results.push({
        id: `rule-${r.id}`,
        type: 'sleep',
        title: r.name,
        subtitle: `${r.startTime} ← ${r.endTime}`,
        tab: 'sleep',
        badge: r.enabled ? 'نشطة' : 'معطّلة',
      });
    }
  }

  for (const l of state.securityLogs.slice(0, 40)) {
    if (
      l.title.toLowerCase().includes(q) ||
      l.details.toLowerCase().includes(q)
    ) {
      results.push({
        id: `log-${l.id}`,
        type: 'log',
        title: l.title,
        subtitle: l.details,
        tab: 'security',
        badge:
          l.severity === 'critical'
            ? 'حرج'
            : l.severity === 'warning'
            ? 'تحذير'
            : 'معلومة',
      });
    }
  }

  return results.slice(0, 16);
}
