import { escapeHtml } from '../handlers/utils/helpers';
import type { ApplicationItem, StatusGroup } from './types';

export interface StatusChangeNotification {
  barcode: string;
  dogName: string;
  documentName: string;
  oldStatus?: string;
  newStatus: string;
  statusGroup: StatusGroup;
  isImportant: boolean;
}

export function detectStatusChanges(
  previousApps: Record<string, { status: string; statusGroup: StatusGroup; lastUpdated: string }>,
  currentApps: ApplicationItem[],
  receivedBarcodes: string[] = [],
): StatusChangeNotification[] {
  const notifications: StatusChangeNotification[] = [];

  for (const app of currentApps) {
    if (receivedBarcodes.includes(app.barcode)) continue;
    const prev = previousApps[app.barcode];

    if (!prev) {
      if (app.statusGroup === 'ready') {
        notifications.push({
          barcode: app.barcode,
          dogName: app.dogName,
          documentName: app.documentName,
          newStatus: app.currentStatus,
          statusGroup: app.statusGroup,
          isImportant: true,
        });
      }
      continue;
    }

    if (prev.status !== app.currentStatus) {
      notifications.push({
        barcode: app.barcode,
        dogName: app.dogName,
        documentName: app.documentName,
        oldStatus: prev.status,
        newStatus: app.currentStatus,
        statusGroup: app.statusGroup,
        isImportant: app.statusGroup === 'ready' || app.statusGroup === 'rejected',
      });
    }
  }

  return notifications;
}

export function formatChangeMessage(change: StatusChangeNotification): string {
  const badge =
    change.statusGroup === 'ready'
      ? '🏆 <b>Документ готов к выдаче</b>'
      : change.statusGroup === 'rejected'
        ? '❌ <b>Документ отклонён</b>'
        : '📋 <b>Обновление статуса заявки РКФ</b>';

  const dog = change.dogName ? `\nСобака: ${escapeHtml(change.dogName)}` : '';
  const oldSt = change.oldStatus ? `\nПредыдущий статус: ${escapeHtml(change.oldStatus)}` : '';

  return `${badge}\nДокумент: ${escapeHtml(change.documentName)} (№ ${escapeHtml(change.barcode)})${dog}${oldSt}\nНовый статус: <b>${escapeHtml(change.newStatus)}</b>`;
}
