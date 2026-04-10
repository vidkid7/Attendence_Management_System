import { getDb } from '../config/database';
import { createAppError } from '../middleware/errorHandler';
import { AuditService } from './auditService';
import { createTenantSchema } from '../config/database';

export class TenantService {
  private auditService = new AuditService();

  async createTenant(data: {
    municipalityName: string;
    contactEmail: string;
    contactPhone?: string;
    configuration?: Record<string, any>;
  }, createdBy: string) {
    const db = getDb();
    const schemaName = `tenant_${data.municipalityName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

    const existing = await db('tenants').where({ schema_name: schemaName }).first();
    if (existing) {
      throw createAppError('Tenant with this name already exists', 409, 'TENANT_DUPLICATE');
    }

    const [tenant] = await db('tenants').insert({
      municipality_name: data.municipalityName,
      contact_email: data.contactEmail,
      contact_phone: data.contactPhone,
      schema_name: schemaName,
      configuration: JSON.stringify(data.configuration || {
        correctionWindowHours: 24,
        lateThresholdMinutes: 15,
        absentThresholdMinutes: 30,
        lowAttendanceThreshold: 75,
      }),
    }).returning('*');

    // Create database schema
    await createTenantSchema(schemaName);

    await this.auditService.logGlobal({
      userId: createdBy,
      action: 'TENANT_CREATED',
      entityType: 'Tenant',
      entityId: tenant.id,
      newValues: { municipalityName: data.municipalityName, schemaName },
    });

    return tenant;
  }

  async getTenants() {
    const db = getDb();
    return db('tenants').orderBy('municipality_name');
  }

  async getTenant(tenantId: string) {
    const db = getDb();
    const tenant = await db('tenants').where({ id: tenantId }).first();
    if (!tenant) throw createAppError('Tenant not found', 404, 'TENANT_NOT_FOUND');
    return tenant;
  }

  async updateTenant(tenantId: string, data: Record<string, any>, updatedBy: string) {
    const db = getDb();
    const tenant = await db('tenants').where({ id: tenantId }).first();
    if (!tenant) throw createAppError('Tenant not found', 404, 'TENANT_NOT_FOUND');

    const [updated] = await db('tenants').where({ id: tenantId }).update({
      ...data,
      updated_at: new Date(),
    }).returning('*');

    await this.auditService.logGlobal({
      userId: updatedBy,
      action: 'TENANT_UPDATED',
      entityType: 'Tenant',
      entityId: tenantId,
      oldValues: tenant,
      newValues: data,
    });

    return updated;
  }

  async deactivateTenant(tenantId: string, deactivatedBy: string) {
    const db = getDb();
    await db('tenants').where({ id: tenantId }).update({ is_active: false });

    await this.auditService.logGlobal({
      userId: deactivatedBy,
      action: 'TENANT_DEACTIVATED',
      entityType: 'Tenant',
      entityId: tenantId,
    });
  }
}
