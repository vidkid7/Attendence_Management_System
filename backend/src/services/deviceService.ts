import crypto from 'crypto';
import { getDb } from '../config/database';
import { config } from '../config';
import { logger } from '../utils/logger';
import { createAppError } from '../middleware/errorHandler';
import { AuditService } from './auditService';

export class DeviceService {
  private auditService = new AuditService();

  async registerDevice(data: {
    schoolId: string;
    deviceIdentifier: string;
    location: string;
    firmwareVersion?: string;
  }, registeredBy: string) {
    const db = getDb();

    const existing = await db('devices').where({ device_identifier: data.deviceIdentifier }).first();
    if (existing) {
      throw createAppError('Device with this identifier already exists', 409, 'DEVICE_DUPLICATE');
    }

    const [device] = await db('devices').insert({
      school_id: data.schoolId,
      device_identifier: data.deviceIdentifier,
      location: data.location,
      firmware_version: data.firmwareVersion,
      status: 'Online',
      last_seen: new Date(),
      installation_date: new Date(),
    }).returning('*');

    await this.auditService.log({
      userId: registeredBy,
      action: 'DEVICE_REGISTERED',
      entityType: 'Device',
      entityId: device.id,
      newValues: { deviceIdentifier: data.deviceIdentifier, location: data.location },
    });

    return device;
  }

  async updateDeviceStatus(deviceId: string, status: string) {
    const db = getDb();
    await db('devices').where({ id: deviceId }).update({
      status,
      last_seen: new Date(),
    });
  }

  async heartbeat(deviceIdentifier: string) {
    const db = getDb();
    const device = await db('devices').where({ device_identifier: deviceIdentifier }).first();
    if (!device) {
      throw createAppError('Device not found', 404, 'DEVICE_NOT_FOUND');
    }

    await db('devices').where({ id: device.id }).update({
      status: 'Online',
      last_seen: new Date(),
    });

    return {
      deviceId: device.id,
      serverTime: new Date().toISOString(),
      syncInterval: config.device.timeSyncInterval * 60 * 60 * 1000,
    };
  }

  async checkTimeDrift(deviceIdentifier: string, deviceTime: Date): Promise<{ valid: boolean; drift: number }> {
    const serverTime = new Date();
    const driftMinutes = Math.abs(serverTime.getTime() - deviceTime.getTime()) / (60 * 1000);

    if (driftMinutes > config.device.timeDriftMax) {
      logger.warn('Device time drift detected', { deviceIdentifier, driftMinutes });
      return { valid: false, drift: driftMinutes };
    }

    return { valid: true, drift: driftMinutes };
  }

  async getDeviceHealth(deviceId: string) {
    const db = getDb();
    const device = await db('devices').where({ id: deviceId }).first();
    if (!device) {
      throw createAppError('Device not found', 404, 'DEVICE_NOT_FOUND');
    }

    const lastSeenMinutes = device.last_seen
      ? (Date.now() - new Date(device.last_seen).getTime()) / (60 * 1000)
      : Infinity;

    const isOnline = lastSeenMinutes < config.device.offlineThreshold;

    // Scan count for today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const scanCount = await db('attendance_records')
      .where({ device_id: deviceId })
      .where('timestamp', '>=', today)
      .count('* as count')
      .first();

    return {
      device,
      isOnline,
      lastSeenMinutes: Math.round(lastSeenMinutes),
      todayScanCount: parseInt(scanCount?.count as string || '0'),
    };
  }

  async listDevices(schoolId: string) {
    const db = getDb();
    return db('devices').where({ school_id: schoolId }).orderBy('location');
  }

  async configureDevice(deviceId: string, configuration: Record<string, any>, updatedBy: string) {
    const db = getDb();
    const device = await db('devices').where({ id: deviceId }).first();
    if (!device) {
      throw createAppError('Device not found', 404, 'DEVICE_NOT_FOUND');
    }

    const oldConfig = device.configuration;
    await db('devices').where({ id: deviceId }).update({
      configuration: JSON.stringify(configuration),
    });

    await this.auditService.log({
      userId: updatedBy,
      action: 'DEVICE_CONFIG_UPDATED',
      entityType: 'Device',
      entityId: deviceId,
      oldValues: oldConfig,
      newValues: configuration,
    });
  }

  async replaceDevice(oldDeviceId: string, newDeviceData: {
    schoolId: string;
    deviceIdentifier: string;
    location: string;
  }, replacedBy: string) {
    const db = getDb();

    return db.transaction(async (trx) => {
      // Decommission old device
      await trx('devices').where({ id: oldDeviceId }).update({
        status: 'Decommissioned',
      });

      // Register new device
      const [newDevice] = await trx('devices').insert({
        school_id: newDeviceData.schoolId,
        device_identifier: newDeviceData.deviceIdentifier,
        location: newDeviceData.location,
        status: 'Online',
        last_seen: new Date(),
        installation_date: new Date(),
      }).returning('*');

      // Link old device to new
      await trx('devices').where({ id: oldDeviceId }).update({
        replaced_by: newDevice.id,
      });

      await this.auditService.log({
        userId: replacedBy,
        action: 'DEVICE_REPLACED',
        entityType: 'Device',
        entityId: oldDeviceId,
        newValues: { replacedBy: newDevice.id, newIdentifier: newDeviceData.deviceIdentifier },
      });

      return newDevice;
    });
  }

  async detectOfflineDevices(): Promise<any[]> {
    const db = getDb();
    const threshold = new Date(Date.now() - config.device.offlineThreshold * 60 * 1000);

    const offlineDevices = await db('devices')
      .where('status', '!=', 'Decommissioned')
      .where('status', '!=', 'Offline')
      .where('last_seen', '<', threshold);

    for (const device of offlineDevices) {
      await db('devices').where({ id: device.id }).update({ status: 'Offline' });
      logger.warn('Device marked offline', { deviceId: device.id, lastSeen: device.last_seen });
    }

    return offlineDevices;
  }
}
