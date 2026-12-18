import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import {
  FncDB,
  DbPoolService,
  FncCustom,
  AuditLogService,
} from '../../toolsAK';
import { SaveUserPermissionsOverrideDto } from './dto/user-permission-override.dto';
import { CreatePermissionGroupDto } from './dto/create-permission-group.dto';
import { UpdatePermissionGroupDto } from './dto/update-permission-group.dto';
import { CreatePermissionDto } from './dto/create-permission.dto';
import { UpdatePermissionDto } from './dto/update-permission.dto';
import {
  QueryPermissionCatalogDto,
  QueryPermissionItemsDto,
} from './dto/query-permission.dto';
import { SyncGroupDto, SyncPermissionsDto } from './dto/sync-permissions.dto';
import { UpdateUserPermissionStatusDto } from './dto/update-user-permission-status.dto';

export type PermissionSourceType =
  | 'KILL_SWITCH'
  | 'ADMIN_BYPASS'
  | 'OVERRIDE_DENY'
  | 'OVERRIDE_ALLOW'
  | 'ROLE'
  | 'NONE';

@Injectable()
export class PermissionsService {
  private readonly logger = new Logger(PermissionsService.name);

  constructor(
    private readonly db: FncDB,
    private readonly dbPool: DbPoolService,
    private readonly auditLog: AuditLogService,
  ) {}

  private ph(index: number): string {
    return this.dbPool.getDbType() === 'postgres' ? `$${index}` : '?';
  }

  // =================================================================
  // 🔎 Helper: ตรวจป้องกัน Cycle ของ parent_id ใน permission_groups
  // =================================================================
  private async ensureNoParentCycle(groupId: number, parentId: number | null) {
    if (parentId === null) return;
    if (parentId === groupId) {
      throw new BadRequestException('ไม่สามารถตั้งกลุ่มแม่เป็นตัวเองได้');
    }

    const groups = await this.db.query(
      'SELECT group_id, parent_id FROM permission_groups',
    );
    const parentMap = new Map<number, number | null>();
    for (const g of groups) {
      parentMap.set(
        Number(g.group_id),
        g.parent_id !== null && g.parent_id !== undefined ? Number(g.parent_id) : null,
      );
    }

    if (!parentMap.has(parentId)) {
      throw new BadRequestException(`ไม่พบกลุ่มสิทธิ์แม่รหัส ${parentId}`);
    }

    // เดินย้อนขึ้นหาบรรพบุรุษของ parentId เพื่อตรวจว่าชน groupId หรือไม่
    let cursor: number | null = parentId;
    const seen = new Set<number>();
    while (cursor !== null && !seen.has(cursor)) {
      if (cursor === groupId) {
        throw new BadRequestException(
          'ไม่สามารถย้ายกลุ่มไปอยู่ภายใต้กลุ่มลูกของตัวเองได้ (Circular Reference)',
        );
      }
      seen.add(cursor);
      cursor = parentMap.get(cursor) ?? null;
    }
  }

  // =================================================================
  // 📚 1. ดึงแคตตาล็อกสิทธิ์ทั้งหมด จัดกลุ่มตามหมวดหมู่ (Catalog Flat-Grouped)
  // =================================================================
  async getPermissionsCatalog(query?: QueryPermissionCatalogDto) {
    const includeInactive = query?.includeInactive === true;
    const includeUngrouped = query?.includeUngrouped !== false;
    const activeFilter = includeInactive ? '' : 'WHERE is_active = 1';

    // 1. ดึงกลุ่มสิทธิ์ทั้งหมด
    const groups = await this.db.query(`
      SELECT group_id, group_name, parent_id, sort_order, is_active
      FROM permission_groups
      ${activeFilter}
      ORDER BY sort_order ASC, group_id ASC
    `);

    // 2. ดึงรายการสิทธิ์ทั้งหมด
    const permissions = await this.db.query(`
      SELECT permission_id, p_key, p_label, group_id, sort_order, is_active
      FROM permissions
      ${activeFilter}
      ORDER BY sort_order ASC, permission_id ASC
    `);

    // 3. ประกอบร่างสิทธิ์เข้ากับแต่ละกลุ่ม
    const groupedGroupIds = new Set(groups.map((g: any) => Number(g.group_id)));
    const catalog: any[] = groups.map((g: any) => ({
      groupId: Number(g.group_id),
      groupName: g.group_name,
      parentId:
        g.parent_id !== null && g.parent_id !== undefined ? Number(g.parent_id) : null,
      sortOrder: Number(g.sort_order ?? 0),
      isActive: Number(g.is_active ?? 1),
      permissions: permissions
        .filter((p: any) => Number(p.group_id) === Number(g.group_id))
        .map((p: any) => ({
          permissionId: Number(p.permission_id),
          pKey: p.p_key,
          pLabel: p.p_label,
          groupId: p.group_id !== null ? Number(p.group_id) : null,
          sortOrder: Number(p.sort_order ?? 0),
          isActive: Number(p.is_active ?? 1),
        })),
    }));

    // 4. รวบรวมสิทธิ์ที่ยังไม่ถูกจัดเข้ากลุ่ม (หรือกลุ่มถูกปิดใช้งาน) ไม่ให้ตกหล่น
    if (includeUngrouped) {
      const ungrouped = permissions.filter(
        (p: any) =>
          p.group_id === null ||
          p.group_id === undefined ||
          !groupedGroupIds.has(Number(p.group_id)),
      );
      if (ungrouped.length > 0) {
        catalog.push({
          groupId: null,
          groupName: 'สิทธิ์อื่นๆ (ยังไม่จัดกลุ่ม)',
          parentId: null,
          sortOrder: 9999,
          isActive: 1,
          permissions: ungrouped.map((p: any) => ({
            permissionId: Number(p.permission_id),
            pKey: p.p_key,
            pLabel: p.p_label,
            groupId: p.group_id ?? null,
            sortOrder: Number(p.sort_order ?? 0),
            isActive: Number(p.is_active ?? 1),
          })),
        });
      }
    }

    return catalog;
  }

  // =================================================================
  // 🌳 2. ดึงโครงสร้างสิทธิ์แบบ Hierarchy Tree (ซ้อนชั้นด้วย parent_id)
  // =================================================================
  async getPermissionsTree(query?: QueryPermissionCatalogDto) {
    const includeInactive = query?.includeInactive === true;
    const includeUngrouped = query?.includeUngrouped !== false;
    const activeFilter = includeInactive ? '' : 'WHERE is_active = 1';

    // 1. ดึงกลุ่มสิทธิ์และสิทธิ์ทั้งหมด
    const groups = await this.db.query(`
      SELECT group_id, group_name, parent_id, sort_order, is_active
      FROM permission_groups
      ${activeFilter}
      ORDER BY sort_order ASC, group_id ASC
    `);

    const permissions = await this.db.query(`
      SELECT permission_id, p_key, p_label, group_id, sort_order, is_active
      FROM permissions
      ${activeFilter}
      ORDER BY sort_order ASC, permission_id ASC
    `);

    const visibleGroupIds = new Set(groups.map((g: any) => Number(g.group_id)));
    const visited = new Set<number>();

    // 2. ฟังก์ชันประกอบ Tree แบบ Recursive (ป้องกัน cycle ด้วย visited)
    const buildTree = (parentId: number | null): any[] => {
      return groups
        .filter((g: any) => {
          const gParent =
            g.parent_id !== null && g.parent_id !== undefined
              ? Number(g.parent_id)
              : null;
          if (parentId === null) {
            return gParent === null || !visibleGroupIds.has(gParent);
          }
          return gParent === parentId;
        })
        .map((g: any) => {
          const gid = Number(g.group_id);
          if (visited.has(gid)) return null;
          visited.add(gid);

          return {
            groupId: gid,
            groupName: g.group_name,
            parentId:
              g.parent_id !== null && g.parent_id !== undefined
                ? Number(g.parent_id)
                : null,
            sortOrder: Number(g.sort_order ?? 0),
            isActive: Number(g.is_active ?? 1),
            permissions: permissions
              .filter((p: any) => Number(p.group_id) === gid)
              .map((p: any) => ({
                permissionId: Number(p.permission_id),
                pKey: p.p_key,
                pLabel: p.p_label,
                groupId: gid,
                sortOrder: Number(p.sort_order ?? 0),
                isActive: Number(p.is_active ?? 1),
              })),
            children: buildTree(gid),
          };
        })
        .filter(Boolean);
    };

    const tree = buildTree(null);

    // 3. รวมสิทธิ์ที่ยังไม่จัดเข้ากลุ่มไว้ท้าย Tree
    if (includeUngrouped) {
      const ungrouped = permissions.filter(
        (p: any) =>
          p.group_id === null ||
          p.group_id === undefined ||
          !visibleGroupIds.has(Number(p.group_id)),
      );
      if (ungrouped.length > 0) {
        tree.push({
          groupId: null,
          groupName: 'สิทธิ์อื่นๆ (ยังไม่จัดกลุ่ม)',
          parentId: null,
          sortOrder: 9999,
          isActive: 1,
          permissions: ungrouped.map((p: any) => ({
            permissionId: Number(p.permission_id),
            pKey: p.p_key,
            pLabel: p.p_label,
            groupId: p.group_id ?? null,
            sortOrder: Number(p.sort_order ?? 0),
            isActive: Number(p.is_active ?? 1),
          })),
          children: [],
        });
      }
    }

    return tree;
  }

  // =================================================================
  // 🔄 3. Bulk Sync Permissions Tree (Upsert + Delete ทั้ง Tree ใน Transaction เดียว)
  // =================================================================
  async syncPermissions(
    dto: SyncPermissionsDto,
    currentUsername: string,
    req?: any,
  ) {
    const nowBangkok = FncCustom.dateNowBangkokString();
    const client = await this.db.startTransaction();

    try {
      let deletedPermCount = 0;
      let deletedGroupCount = 0;
      let upsertedGroupCount = 0;
      let upsertedPermCount = 0;

      // 1. ลบกุญแจสิทธิ์ที่ระบุใน deleted_permissions
      if (dto.deleted_permissions && dto.deleted_permissions.length > 0) {
        for (const pid of dto.deleted_permissions) {
          await this.db.queryTx(
            client,
            `DELETE FROM role_permissions WHERE permission_id = ${this.ph(1)}`,
            [pid],
          );
          await this.db.queryTx(
            client,
            `DELETE FROM user_permissions WHERE permission_id = ${this.ph(1)}`,
            [pid],
          );
          await this.db.queryTx(
            client,
            `DELETE FROM permissions WHERE permission_id = ${this.ph(1)}`,
            [pid],
          );
          deletedPermCount++;
        }
      }

      // 2. ลบกลุ่มสิทธิ์ (รวมกลุ่มลูกและสิทธิ์ภายในกลุ่มนั้นแบบถอนรากอย่างปลอดภัย)
      if (dto.deleted_groups && dto.deleted_groups.length > 0) {
        const allGroups = await this.db.queryTx(
          client,
          'SELECT group_id, parent_id FROM permission_groups',
        );

        // หา group_id ทั้งหมดในสายตระกูลของกลุ่มที่สั่งลบด้วย BFS
        const toDeleteIds = new Set<number>(dto.deleted_groups.map(Number));
        const queue = [...toDeleteIds];
        while (queue.length > 0) {
          const current = queue.shift()!;
          for (const g of allGroups) {
            if (g.parent_id !== null && Number(g.parent_id) === current) {
              const childId = Number(g.group_id);
              if (!toDeleteIds.has(childId)) {
                toDeleteIds.add(childId);
                queue.push(childId);
              }
            }
          }
        }

        const deleteGroupArr = Array.from(toDeleteIds);
        if (deleteGroupArr.length > 0) {
          // ปลด FK parent_id กัน error ก่อนลบทั้งตระกูล
          for (const gid of deleteGroupArr) {
            const permsInGroup = await this.db.queryTx(
              client,
              `SELECT permission_id FROM permissions WHERE group_id = ${this.ph(1)}`,
              [gid],
            );
            for (const p of permsInGroup) {
              await this.db.queryTx(
                client,
                `DELETE FROM role_permissions WHERE permission_id = ${this.ph(1)}`,
                [p.permission_id],
              );
              await this.db.queryTx(
                client,
                `DELETE FROM user_permissions WHERE permission_id = ${this.ph(1)}`,
                [p.permission_id],
              );
            }
            await this.db.queryTx(
              client,
              `DELETE FROM permissions WHERE group_id = ${this.ph(1)}`,
              [gid],
            );
            await this.db.queryTx(
              client,
              `UPDATE permission_groups SET parent_id = NULL WHERE parent_id = ${this.ph(1)}`,
              [gid],
            );
          }

          for (const gid of deleteGroupArr) {
            await this.db.queryTx(
              client,
              `DELETE FROM permission_groups WHERE group_id = ${this.ph(1)}`,
              [gid],
            );
            deletedGroupCount++;
          }
        }
      }

      // 3. Upsert กลุ่มสิทธิ์และรายการสิทธิ์แบบ Recursive
      const processGroup = async (group: SyncGroupDto, parentId: number | null) => {
        const trimmedGroupName = group.group_name.trim();
        let currentGroupId = group.group_id ? Number(group.group_id) : null;

        if (currentGroupId) {
          // ตรวจสอบชื่อซ้ำกับกลุ่มอื่น
          const dupGroup = await this.db.queryTx(
            client,
            `SELECT group_id FROM permission_groups WHERE LOWER(TRIM(group_name)) = ${this.ph(1)} AND group_id <> ${this.ph(2)} LIMIT 1`,
            [trimmedGroupName.toLowerCase(), currentGroupId],
          );
          if (dupGroup.length > 0) {
            throw new BadRequestException(
              `ชื่อกลุ่มสิทธิ์ "${trimmedGroupName}" ซ้ำกับกลุ่มอื่นในระบบ`,
            );
          }

          await this.db.update(
            'permission_groups',
            {
              group_name: trimmedGroupName,
              parent_id: parentId,
              sort_order: group.sort_order ?? 0,
              is_active: group.is_active ?? 1,
              updated_at: nowBangkok,
            },
            { group_id: currentGroupId },
            client,
          );
        } else {
          // ตรวจสอบชื่อกลุ่มซ้ำก่อนสร้างใหม่
          const dupGroup = await this.db.queryTx(
            client,
            `SELECT group_id FROM permission_groups WHERE LOWER(TRIM(group_name)) = ${this.ph(1)} LIMIT 1`,
            [trimmedGroupName.toLowerCase()],
          );
          if (dupGroup.length > 0) {
            throw new BadRequestException(
              `ชื่อกลุ่มสิทธิ์ "${trimmedGroupName}" มีอยู่ในระบบแล้ว (กรุณาระบุ group_id หากต้องการแก้ไข)`,
            );
          }

          const insertedGroup = await this.db.insert(
            'permission_groups',
            {
              group_name: trimmedGroupName,
              parent_id: parentId,
              sort_order: group.sort_order ?? 0,
              is_active: group.is_active ?? 1,
              created_at: nowBangkok,
              updated_at: nowBangkok,
            },
            client,
          );
          currentGroupId = Number(
            insertedGroup?.group_id || insertedGroup?.insertId || insertedGroup?.id,
          );
        }
        upsertedGroupCount++;

        // จัดการกุญแจสิทธิ์ภายในกลุ่มนี้
        if (group.permissions && group.permissions.length > 0) {
          for (const p of group.permissions) {
            const normalizedKey = p.p_key.trim().toLowerCase();
            const trimmedLabel = p.p_label.trim();

            if (p.permission_id) {
              const dupPerm = await this.db.queryTx(
                client,
                `SELECT permission_id FROM permissions WHERE LOWER(p_key) = ${this.ph(1)} AND permission_id <> ${this.ph(2)} LIMIT 1`,
                [normalizedKey, p.permission_id],
              );
              if (dupPerm.length > 0) {
                throw new BadRequestException(
                  `คีย์สิทธิ์ "${normalizedKey}" ซ้ำกับรายการอื่นในระบบ`,
                );
              }

              await this.db.update(
                'permissions',
                {
                  p_key: normalizedKey,
                  p_label: trimmedLabel,
                  group_id: currentGroupId,
                  sort_order: p.sort_order ?? 0,
                  is_active: p.is_active ?? 1,
                  updated_at: nowBangkok,
                },
                { permission_id: p.permission_id },
                client,
              );
            } else {
              const dupPerm = await this.db.queryTx(
                client,
                `SELECT permission_id FROM permissions WHERE LOWER(p_key) = ${this.ph(1)} LIMIT 1`,
                [normalizedKey],
              );
              if (dupPerm.length > 0) {
                throw new BadRequestException(
                  `คีย์สิทธิ์ "${normalizedKey}" มีอยู่ในระบบแล้ว (กรุณาระบุ permission_id หากต้องการแก้ไข)`,
                );
              }

              await this.db.insert(
                'permissions',
                {
                  p_key: normalizedKey,
                  p_label: trimmedLabel,
                  group_id: currentGroupId,
                  sort_order: p.sort_order ?? 0,
                  is_active: p.is_active ?? 1,
                  created_at: nowBangkok,
                  updated_at: nowBangkok,
                },
                client,
              );
            }
            upsertedPermCount++;
          }
        }

        // วนลูปจัดการกลุ่มลูกต่อ
        if (group.children && group.children.length > 0) {
          for (const child of group.children) {
            await processGroup(child, currentGroupId);
          }
        }
      };

      if (dto.children && dto.children.length > 0) {
        for (const rootGroup of dto.children) {
          await processGroup(rootGroup, null);
        }
      }

      // 4. ยืนยัน Transaction และบันทึก Audit Log
      await this.db.commit(client);

      this.auditLog.log({
        actionType: 'UPDATE',
        moduleName: 'permissions',
        recordId: 'SYNC',
        payload: {
          upsertedGroupCount,
          upsertedPermCount,
          deletedGroupCount,
          deletedPermCount,
          dto,
        },
        remark: 'ซิงค์โครงสร้างสิทธิ์แบบ Hierarchy Tree (Bulk Sync)',
        createdBy: currentUsername,
        req,
      });

      return {
        upsertedGroupCount,
        upsertedPermCount,
        deletedGroupCount,
        deletedPermCount,
        message: 'ซิงค์โครงสร้างสิทธิ์ทั้งหมดสำเร็จเรียบร้อยแล้ว',
      };
    } catch (error: any) {
      await this.db.rollback(client);
      this.logger.error(`Sync permissions error: ${error.message}`);
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException(
        error?.message || 'ไม่สามารถบันทึกโครงสร้างสิทธิ์ได้ กรุณาตรวจสอบข้อมูล',
      );
    }
  }

  // =================================================================
  // 🗂️ 4. จัดการกลุ่มสิทธิ์แบบรายตัว (Permission Groups Single CRUD)
  // =================================================================
  async findAllGroups(includeInactive: boolean = true) {
    const whereClause = includeInactive ? '' : 'WHERE pg.is_active = 1';
    const sql = `
      SELECT
        pg.group_id,
        pg.group_name,
        pg.parent_id,
        parent.group_name AS parent_name,
        pg.sort_order,
        pg.is_active,
        pg.created_at,
        pg.updated_at,
        COUNT(p.permission_id) AS permission_count
      FROM permission_groups pg
      LEFT JOIN permission_groups parent ON pg.parent_id = parent.group_id
      LEFT JOIN permissions p ON p.group_id = pg.group_id
      ${whereClause}
      GROUP BY pg.group_id, pg.group_name, pg.parent_id, parent.group_name, pg.sort_order, pg.is_active, pg.created_at, pg.updated_at
      ORDER BY pg.sort_order ASC, pg.group_id ASC
    `;

    const rows = await this.db.query(sql);
    return rows.map((g: any) => ({
      groupId: Number(g.group_id),
      groupName: g.group_name,
      parentId:
        g.parent_id !== null && g.parent_id !== undefined ? Number(g.parent_id) : null,
      parentName: g.parent_name ?? null,
      sortOrder: Number(g.sort_order ?? 0),
      isActive: Number(g.is_active ?? 1),
      permissionCount: Number(g.permission_count ?? 0),
      createdAt: g.created_at,
      updatedAt: g.updated_at,
    }));
  }

  async createGroup(
    dto: CreatePermissionGroupDto,
    currentUsername: string,
    req?: any,
  ) {
    const trimmedName = dto.groupName.trim();

    // 1. ตรวจสอบชื่อกลุ่มสิทธิ์ซ้ำ
    const existing = await this.db.query(
      `SELECT group_id FROM permission_groups WHERE LOWER(TRIM(group_name)) = ${this.ph(1)} LIMIT 1`,
      [trimmedName.toLowerCase()],
    );
    if (existing.length > 0) {
      throw new BadRequestException(`ชื่อกลุ่มสิทธิ์ "${trimmedName}" มีอยู่ในระบบแล้ว`);
    }

    // 2. ตรวจสอบ parentId (ถ้ามี)
    const targetParentId = dto.parentId ?? null;
    if (targetParentId !== null) {
      const parentExists = await this.db.exists('permission_groups', {
        group_id: targetParentId,
      });
      if (!parentExists) {
        throw new BadRequestException(`ไม่พบกลุ่มสิทธิ์แม่รหัส ${targetParentId}`);
      }
    }

    const nowBangkok = FncCustom.dateNowBangkokString();
    const client = await this.db.startTransaction();
    try {
      // 3. บันทึกกลุ่มสิทธิ์ใหม่ลงฐานข้อมูล
      const inserted = await this.db.insert(
        'permission_groups',
        {
          group_name: trimmedName,
          parent_id: targetParentId,
          sort_order: dto.sortOrder ?? 0,
          is_active: dto.isActive ?? 1,
          created_at: nowBangkok,
          updated_at: nowBangkok,
        },
        client,
      );

      const groupId = Number(inserted?.group_id || inserted?.insertId || inserted?.id);
      await this.db.commit(client);

      this.auditLog.log({
        actionType: 'CREATE',
        moduleName: 'permission_groups',
        recordId: groupId,
        payload: { newData: { groupId, groupName: trimmedName, parentId: targetParentId } },
        remark: `สร้างกลุ่มสิทธิ์ "${trimmedName}"`,
        createdBy: currentUsername,
        req,
      });

      this.logger.log(`สร้างกลุ่มสิทธิ์ "${trimmedName}" (ID: ${groupId}) โดย ${currentUsername}`);

      return {
        groupId,
        groupName: trimmedName,
        parentId: targetParentId,
        sortOrder: dto.sortOrder ?? 0,
        isActive: dto.isActive ?? 1,
        message: 'สร้างกลุ่มสิทธิ์สำเร็จเรียบร้อยแล้ว',
      };
    } catch (error: any) {
      await this.db.rollback(client);
      this.logger.error(`เกิดข้อผิดพลาดในการสร้างกลุ่มสิทธิ์: ${error.message}`);
      throw error;
    }
  }

  async updateGroup(
    groupId: number,
    dto: UpdatePermissionGroupDto,
    currentUsername: string,
    req?: any,
  ) {
    // 1. ตรวจสอบว่ามีกลุ่มสิทธิ์นี้อยู่จริงหรือไม่
    const existing = await this.db.query(
      `SELECT * FROM permission_groups WHERE group_id = ${this.ph(1)} LIMIT 1`,
      [groupId],
    );
    if (existing.length === 0) {
      throw new NotFoundException(`ไม่พบกลุ่มสิทธิ์รหัส ${groupId}`);
    }

    const current = existing[0];
    const updateData: Record<string, any> = {
      updated_at: FncCustom.dateNowBangkokString(),
    };

    // 2. ตรวจสอบชื่อกลุ่มซ้ำ (กรณีมีการเปลี่ยนชื่อ)
    if (dto.groupName !== undefined) {
      const trimmedName = dto.groupName.trim();
      const dup = await this.db.query(
        `SELECT group_id FROM permission_groups WHERE LOWER(TRIM(group_name)) = ${this.ph(1)} AND group_id <> ${this.ph(2)} LIMIT 1`,
        [trimmedName.toLowerCase(), groupId],
      );
      if (dup.length > 0) {
        throw new BadRequestException(`ชื่อกลุ่มสิทธิ์ "${trimmedName}" มีอยู่ในระบบแล้ว`);
      }
      updateData.group_name = trimmedName;
    }

    // 3. ตรวจสอบ parentId ป้องกัน circular reference
    if (dto.parentId !== undefined) {
      await this.ensureNoParentCycle(groupId, dto.parentId);
      updateData.parent_id = dto.parentId;
    }

    if (dto.sortOrder !== undefined) updateData.sort_order = dto.sortOrder;
    if (dto.isActive !== undefined) updateData.is_active = dto.isActive;

    // 4. บันทึกการแก้ไขภายใต้ Transaction
    const client = await this.db.startTransaction();
    try {
      await this.db.update('permission_groups', updateData, { group_id: groupId }, client);
      await this.db.commit(client);

      this.auditLog.log({
        actionType: 'UPDATE',
        moduleName: 'permission_groups',
        recordId: groupId,
        payload: { oldData: current, newData: updateData },
        remark: `แก้ไขกลุ่มสิทธิ์ "${updateData.group_name ?? current.group_name}"`,
        createdBy: currentUsername,
        req,
      });

      this.logger.log(`แก้ไขกลุ่มสิทธิ์ ID: ${groupId} โดย ${currentUsername}`);

      return {
        groupId,
        groupName: updateData.group_name ?? current.group_name,
        parentId:
          updateData.parent_id !== undefined ? updateData.parent_id : current.parent_id,
        sortOrder: updateData.sort_order ?? current.sort_order,
        isActive: updateData.is_active ?? current.is_active,
        message: 'แก้ไขกลุ่มสิทธิ์สำเร็จเรียบร้อยแล้ว',
      };
    } catch (error: any) {
      await this.db.rollback(client);
      this.logger.error(`เกิดข้อผิดพลาดในการแก้ไขกลุ่มสิทธิ์: ${error.message}`);
      throw error;
    }
  }

  async deleteGroup(groupId: number, currentUsername: string, req?: any) {
    // 1. ตรวจสอบว่ามีกลุ่มสิทธิ์นี้อยู่จริงหรือไม่
    const existing = await this.db.query(
      `SELECT * FROM permission_groups WHERE group_id = ${this.ph(1)} LIMIT 1`,
      [groupId],
    );
    if (existing.length === 0) {
      throw new NotFoundException(`ไม่พบกลุ่มสิทธิ์รหัส ${groupId}`);
    }

    const groupNameLower = String(existing[0].group_name || '').trim().toLowerCase();
    if (groupNameLower === 'backend' || groupNameLower === 'frontend') {
      throw new BadRequestException(
        `ไม่อนุญาตให้ลบกลุ่มสิทธิ์หลัก '${existing[0].group_name}'`,
      );
    }

    const nowBangkok = FncCustom.dateNowBangkokString();
    const client = await this.db.startTransaction();
    try {
      // 2. ปลด parent_id ของกลุ่มลูกให้ขยับขึ้นระดับเดียวกับแม่ที่ถูกลบ
      await this.db.queryTx(
        client,
        `UPDATE permission_groups SET parent_id = ${this.ph(1)}, updated_at = ${this.ph(2)} WHERE parent_id = ${this.ph(3)}`,
        [existing[0].parent_id ?? null, nowBangkok, groupId],
      );

      // 3. ปลด group_id ของสิทธิ์ที่ผูกอยู่ให้เป็น NULL ก่อนลบกลุ่ม (รักษา Key สิทธิ์เดิมไว้)
      const linked = await this.db.queryTx(
        client,
        `SELECT permission_id FROM permissions WHERE group_id = ${this.ph(1)}`,
        [groupId],
      );
      if (linked.length > 0) {
        await this.db.queryTx(
          client,
          `UPDATE permissions SET group_id = NULL, updated_at = ${this.ph(1)} WHERE group_id = ${this.ph(2)}`,
          [nowBangkok, groupId],
        );
      }

      // 4. ลบกลุ่มสิทธิ์
      await this.db.queryTx(
        client,
        `DELETE FROM permission_groups WHERE group_id = ${this.ph(1)}`,
        [groupId],
      );

      await this.db.commit(client);

      this.auditLog.log({
        actionType: 'DELETE',
        moduleName: 'permission_groups',
        recordId: groupId,
        payload: { oldData: existing[0], ungroupedCount: linked.length },
        remark: `ลบกลุ่มสิทธิ์ "${existing[0].group_name}"`,
        createdBy: currentUsername,
        req,
      });

      this.logger.log(
        `ลบกลุ่มสิทธิ์ "${existing[0].group_name}" (ID: ${groupId}) โดย ${currentUsername} (ปลดกลุ่มให้ ${linked.length} สิทธิ์)`,
      );

      return {
        groupId,
        ungroupedCount: linked.length,
        message: 'ลบกลุ่มสิทธิ์สำเร็จเรียบร้อยแล้ว',
      };
    } catch (error: any) {
      await this.db.rollback(client);
      this.logger.error(`เกิดข้อผิดพลาดในการลบกลุ่มสิทธิ์: ${error.message}`);
      throw error;
    }
  }

  // =================================================================
  // 🔑 5. จัดการกุญแจสิทธิ์แบบรายตัว (Permissions Single CRUD)
  // =================================================================
  async findAllItems(query?: QueryPermissionItemsDto) {
    const conditions: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    // 1. กรองสถานะ active/inactive
    if (query?.includeInactive === false) {
      conditions.push('p.is_active = 1');
    }

    // 2. กรองตามกลุ่มสิทธิ์ (0 = ยังไม่มีกลุ่ม)
    if (query?.groupId !== undefined && !Number.isNaN(query.groupId)) {
      if (Number(query.groupId) === 0) {
        conditions.push('p.group_id IS NULL');
      } else {
        conditions.push(`p.group_id = ${this.ph(paramIndex++)}`);
        params.push(Number(query.groupId));
      }
    }

    // 3. กรองคำค้นหา (p_key, p_label, group_name)
    if (query?.search && query.search.trim() !== '') {
      const keyword = `%${query.search.trim().toLowerCase()}%`;
      const p1 = this.ph(paramIndex++);
      const p2 = this.ph(paramIndex++);
      const p3 = this.ph(paramIndex++);
      conditions.push(
        `(LOWER(p.p_key) LIKE ${p1} OR LOWER(p.p_label) LIKE ${p2} OR LOWER(COALESCE(pg.group_name, '')) LIKE ${p3})`,
      );
      params.push(keyword, keyword, keyword);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT
        p.permission_id,
        p.p_key,
        p.p_label,
        p.group_id,
        pg.group_name,
        p.sort_order,
        p.is_active,
        p.created_at,
        p.updated_at
      FROM permissions p
      LEFT JOIN permission_groups pg ON p.group_id = pg.group_id
      ${whereClause}
      ORDER BY COALESCE(pg.sort_order, 9999) ASC, p.sort_order ASC, p.permission_id ASC
    `;

    const rows = await this.db.query(sql, params);
    return rows.map((p: any) => ({
      permissionId: Number(p.permission_id),
      pKey: p.p_key,
      pLabel: p.p_label,
      groupId: p.group_id !== null && p.group_id !== undefined ? Number(p.group_id) : null,
      groupName: p.group_name ?? null,
      sortOrder: Number(p.sort_order ?? 0),
      isActive: Number(p.is_active ?? 1),
      createdAt: p.created_at,
      updatedAt: p.updated_at,
    }));
  }

  async createPermission(
    dto: CreatePermissionDto,
    currentUsername: string,
    req?: any,
  ) {
    const normalizedKey = dto.pKey.trim().toLowerCase();
    const trimmedLabel = dto.pLabel.trim();

    // 1. ตรวจสอบคีย์สิทธิ์ (p_key) ซ้ำ
    const existing = await this.db.query(
      `SELECT permission_id FROM permissions WHERE LOWER(p_key) = ${this.ph(1)} LIMIT 1`,
      [normalizedKey],
    );
    if (existing.length > 0) {
      throw new BadRequestException(`คีย์สิทธิ์ "${normalizedKey}" มีอยู่ในระบบแล้ว`);
    }

    // 2. ตรวจสอบว่า groupId ที่ระบุมีอยู่จริง (ถ้าส่งมา)
    const targetGroupId = dto.groupId ?? null;
    if (targetGroupId !== null) {
      const groupExists = await this.db.exists('permission_groups', {
        group_id: targetGroupId,
      });
      if (!groupExists) {
        throw new BadRequestException(`ไม่พบกลุ่มสิทธิ์รหัส ${targetGroupId}`);
      }
    }

    const nowBangkok = FncCustom.dateNowBangkokString();
    const client = await this.db.startTransaction();
    try {
      // 3. บันทึกสิทธิ์ใหม่ลงฐานข้อมูล
      const inserted = await this.db.insert(
        'permissions',
        {
          p_key: normalizedKey,
          p_label: trimmedLabel,
          group_id: targetGroupId,
          sort_order: dto.sortOrder ?? 0,
          is_active: dto.isActive ?? 1,
          created_at: nowBangkok,
          updated_at: nowBangkok,
        },
        client,
      );

      const permissionId = Number(
        inserted?.permission_id || inserted?.insertId || inserted?.id,
      );
      await this.db.commit(client);

      this.auditLog.log({
        actionType: 'CREATE',
        moduleName: 'permissions',
        recordId: permissionId,
        payload: {
          newData: { permissionId, pKey: normalizedKey, pLabel: trimmedLabel, groupId: targetGroupId },
        },
        remark: `สร้างสิทธิ์ใหม่ "${normalizedKey}"`,
        createdBy: currentUsername,
        req,
      });

      this.logger.log(
        `สร้างสิทธิ์ใหม่ "${normalizedKey}" (ID: ${permissionId}) โดย ${currentUsername}`,
      );

      return {
        permissionId,
        pKey: normalizedKey,
        pLabel: trimmedLabel,
        groupId: targetGroupId,
        sortOrder: dto.sortOrder ?? 0,
        isActive: dto.isActive ?? 1,
        message: 'สร้างสิทธิ์ใหม่สำเร็จเรียบร้อยแล้ว',
      };
    } catch (error: any) {
      await this.db.rollback(client);
      this.logger.error(`เกิดข้อผิดพลาดในการสร้างสิทธิ์: ${error.message}`);
      throw error;
    }
  }

  async updatePermission(
    permissionId: number,
    dto: UpdatePermissionDto,
    currentUsername: string,
    req?: any,
  ) {
    // 1. ตรวจสอบว่ามีสิทธิ์นี้อยู่จริงหรือไม่
    const existing = await this.db.query(
      `SELECT * FROM permissions WHERE permission_id = ${this.ph(1)} LIMIT 1`,
      [permissionId],
    );
    if (existing.length === 0) {
      throw new NotFoundException(`ไม่พบข้อมูลสิทธิ์รหัส ${permissionId}`);
    }

    const current = existing[0];
    const updateData: Record<string, any> = {
      updated_at: FncCustom.dateNowBangkokString(),
    };

    // 2. ตรวจสอบคีย์ซ้ำ (กรณีแก้ไข pKey)
    if (dto.pKey !== undefined) {
      const normalizedKey = dto.pKey.trim().toLowerCase();
      const dup = await this.db.query(
        `SELECT permission_id FROM permissions WHERE LOWER(p_key) = ${this.ph(1)} AND permission_id <> ${this.ph(2)} LIMIT 1`,
        [normalizedKey, permissionId],
      );
      if (dup.length > 0) {
        throw new BadRequestException(`คีย์สิทธิ์ "${normalizedKey}" มีอยู่ในระบบแล้ว`);
      }
      updateData.p_key = normalizedKey;
    }

    if (dto.pLabel !== undefined) {
      updateData.p_label = dto.pLabel.trim();
    }

    // 3. ตรวจสอบกลุ่มสิทธิ์ใหม่ (รองรับ null เพื่อนำออกจากกลุ่ม)
    if (dto.groupId !== undefined) {
      if (dto.groupId !== null) {
        const groupExists = await this.db.exists('permission_groups', {
          group_id: dto.groupId,
        });
        if (!groupExists) {
          throw new BadRequestException(`ไม่พบกลุ่มสิทธิ์รหัส ${dto.groupId}`);
        }
      }
      updateData.group_id = dto.groupId;
    }

    if (dto.sortOrder !== undefined) updateData.sort_order = dto.sortOrder;
    if (dto.isActive !== undefined) updateData.is_active = dto.isActive;

    // 4. บันทึกการแก้ไขภายใต้ Transaction
    const client = await this.db.startTransaction();
    try {
      await this.db.update(
        'permissions',
        updateData,
        { permission_id: permissionId },
        client,
      );
      await this.db.commit(client);

      this.auditLog.log({
        actionType: 'UPDATE',
        moduleName: 'permissions',
        recordId: permissionId,
        payload: { oldData: current, newData: updateData },
        remark: `แก้ไขสิทธิ์ "${updateData.p_key ?? current.p_key}"`,
        createdBy: currentUsername,
        req,
      });

      this.logger.log(`แก้ไขสิทธิ์ ID: ${permissionId} โดย ${currentUsername}`);

      return {
        permissionId,
        pKey: updateData.p_key ?? current.p_key,
        pLabel: updateData.p_label ?? current.p_label,
        groupId:
          updateData.group_id !== undefined ? updateData.group_id : current.group_id,
        sortOrder: updateData.sort_order ?? current.sort_order,
        isActive: updateData.is_active ?? current.is_active,
        message: 'แก้ไขสิทธิ์สำเร็จเรียบร้อยแล้ว',
      };
    } catch (error: any) {
      await this.db.rollback(client);
      this.logger.error(`เกิดข้อผิดพลาดในการแก้ไขสิทธิ์: ${error.message}`);
      throw error;
    }
  }

  async deletePermission(permissionId: number, currentUsername: string, req?: any) {
    // 1. ตรวจสอบว่ามีสิทธิ์นี้อยู่จริงหรือไม่
    const existing = await this.db.query(
      `SELECT * FROM permissions WHERE permission_id = ${this.ph(1)} LIMIT 1`,
      [permissionId],
    );
    if (existing.length === 0) {
      throw new NotFoundException(`ไม่พบข้อมูลสิทธิ์รหัส ${permissionId}`);
    }

    const client = await this.db.startTransaction();
    try {
      // 2. ลบการผูกสิทธิ์ใน role_permissions และ user_permissions ก่อน
      await this.db.queryTx(
        client,
        `DELETE FROM role_permissions WHERE permission_id = ${this.ph(1)}`,
        [permissionId],
      );
      await this.db.queryTx(
        client,
        `DELETE FROM user_permissions WHERE permission_id = ${this.ph(1)}`,
        [permissionId],
      );

      // 3. ลบสิทธิ์ออกจากตาราง permissions
      await this.db.queryTx(
        client,
        `DELETE FROM permissions WHERE permission_id = ${this.ph(1)}`,
        [permissionId],
      );

      await this.db.commit(client);

      this.auditLog.log({
        actionType: 'DELETE',
        moduleName: 'permissions',
        recordId: permissionId,
        payload: { oldData: existing[0] },
        remark: `ลบสิทธิ์ "${existing[0].p_key}"`,
        createdBy: currentUsername,
        req,
      });

      this.logger.log(
        `ลบสิทธิ์ "${existing[0].p_key}" (ID: ${permissionId}) โดย ${currentUsername}`,
      );

      return {
        permissionId,
        pKey: existing[0].p_key,
        message: 'ลบสิทธิ์สำเร็จเรียบร้อยแล้ว',
      };
    } catch (error: any) {
      await this.db.rollback(client);
      this.logger.error(`เกิดข้อผิดพลาดในการลบสิทธิ์: ${error.message}`);
      throw error;
    }
  }

  // =================================================================
  // 🎯 6. คำนวณสิทธิ์รวมสุทธิของพนักงาน (getEffectivePermissions + Kill Switch)
  // =================================================================
  async getEffectivePermissions(userId: number): Promise<{
    roles: string[];
    permissions: string[];
  }> {
    // 1. ตรวจสอบว่าพนักงานมีตัวตน, เปิดใช้งาน, และไม่ถูก Kill Switch (permission_status = 1)
    const userRes = await this.db.query(
      `SELECT user_id, is_active, permission_status
       FROM users
       WHERE user_id = ${this.ph(1)} AND deleted_at IS NULL`,
      [userId],
    );

    if (
      userRes.length === 0 ||
      Number(userRes[0].is_active) !== 1 ||
      (userRes[0].permission_status !== undefined &&
        userRes[0].permission_status !== null &&
        Number(userRes[0].permission_status) !== 1)
    ) {
      return { roles: [], permissions: [] };
    }

    // 2. ดึงบทบาท (Roles) ทั้งหมดที่พนักงานถืออยู่ (เฉพาะ role ที่เปิดและไม่ถูกระงับ role_status = 1)
    const rolesRes = await this.db.query(
      `SELECT r.role_id, r.role_name
       FROM user_roles ur
       JOIN roles r ON ur.role_id = r.role_id
       WHERE ur.user_id = ${this.ph(1)}
         AND r.is_active = 1
         AND COALESCE(r.role_status, 1) = 1`,
      [userId],
    );

    const roles: string[] = rolesRes.map((r: any) => String(r.role_name));

    // 🌟 กรณีเป็น ADMIN / SUPER_ADMIN ให้สิทธิ์ครอบคลุมทั้งหมดทุกตัวในระบบทันที
    const upperRoles = roles.map((r) => r.toUpperCase());
    if (upperRoles.includes('ADMIN') || upperRoles.includes('SUPER_ADMIN')) {
      const allPerms = await this.db.query(
        `SELECT p_key FROM permissions WHERE is_active = 1`,
      );
      return {
        roles,
        permissions: allPerms.map((p: any) => String(p.p_key)),
      };
    }

    // 3. ดึงสิทธิ์พื้นฐานที่ได้จาก Roles (Base Permissions)
    const rolePermsRes = await this.db.query(
      `SELECT DISTINCT p.permission_id, p.p_key
       FROM user_roles ur
       JOIN role_permissions rp ON ur.role_id = rp.role_id
       JOIN permissions p ON rp.permission_id = p.permission_id
       JOIN roles r ON r.role_id = ur.role_id
       WHERE ur.user_id = ${this.ph(1)}
         AND p.is_active = 1
         AND r.is_active = 1
         AND COALESCE(r.role_status, 1) = 1`,
      [userId],
    );

    const effectiveSet = new Set<string>();
    rolePermsRes.forEach((p: any) => effectiveSet.add(String(p.p_key)));

    // 4. ดึงสิทธิ์พิเศษเฉพาะบุคคล (User Permissions Override)
    const overridesRes = await this.db.query(
      `SELECT p.p_key, up.is_deny
       FROM user_permissions up
       JOIN permissions p ON up.permission_id = p.permission_id
       WHERE up.user_id = ${this.ph(1)} AND p.is_active = 1`,
      [userId],
    );

    // ปรับปรุงสิทธิ์: ถ้า is_deny = 0 (อนุญาตพิเศษ) -> เพิ่ม, ถ้า is_deny = 1 (ห้ามพิเศษ) -> ตัดออก
    for (const ov of overridesRes) {
      if (Number(ov.is_deny) === 0) {
        effectiveSet.add(String(ov.p_key));
      } else {
        effectiveSet.delete(String(ov.p_key));
      }
    }

    return {
      roles,
      permissions: Array.from(effectiveSet),
    };
  }

  // =================================================================
  // 🔍 7. Permission Breakdown รายบุคคล (แสดงที่มาของสิทธิ์แต่ละตัว: Role vs Override vs Kill Switch)
  // =================================================================
  async getPermissionBreakdown(userId: number) {
    // 1. ดึงข้อมูลพื้นฐานและสถานะ Kill Switch ของพนักงาน
    const userRows = await this.db.query(
      `SELECT user_id, username, full_name, is_active, permission_status, permission_remark
       FROM users
       WHERE user_id = ${this.ph(1)} AND deleted_at IS NULL
       LIMIT 1`,
      [userId],
    );

    if (userRows.length === 0) {
      throw new NotFoundException(`ไม่พบข้อมูลพนักงานรหัส ${userId}`);
    }

    const u = userRows[0];
    const permissionStatus =
      u.permission_status !== undefined && u.permission_status !== null
        ? Number(u.permission_status)
        : 1;
    const isKilled = Number(u.is_active) !== 1 || permissionStatus !== 1;

    // 2. ดึงบทบาททั้งหมดที่พนักงานถืออยู่พร้อมรายการสิทธิ์ของแต่ละ Role
    const userRolesRows = await this.db.query(
      `SELECT r.role_id, r.role_name, r.description, r.is_active,
              COALESCE(r.role_status, 1) AS role_status, r.role_remark
       FROM user_roles ur
       JOIN roles r ON ur.role_id = r.role_id
       WHERE ur.user_id = ${this.ph(1)}
       ORDER BY r.role_id ASC`,
      [userId],
    );

    const rolePermRows = await this.db.query(
      `SELECT ur.role_id, r.role_name, r.is_active AS role_is_active,
              COALESCE(r.role_status, 1) AS role_status, p.p_key
       FROM user_roles ur
       JOIN roles r ON ur.role_id = r.role_id
       JOIN role_permissions rp ON r.role_id = rp.role_id
       JOIN permissions p ON rp.permission_id = p.permission_id
       WHERE ur.user_id = ${this.ph(1)} AND p.is_active = 1`,
      [userId],
    );

    const permsByRoleId = new Map<number, string[]>();
    const activeRolesByPKey = new Map<string, string[]>();

    for (const rp of rolePermRows) {
      const rid = Number(rp.role_id);
      const pKey = String(rp.p_key);
      if (!permsByRoleId.has(rid)) permsByRoleId.set(rid, []);
      permsByRoleId.get(rid)!.push(pKey);

      if (Number(rp.role_is_active) === 1 && Number(rp.role_status) === 1) {
        if (!activeRolesByPKey.has(pKey)) activeRolesByPKey.set(pKey, []);
        activeRolesByPKey.get(pKey)!.push(String(rp.role_name));
      }
    }

    const roles = userRolesRows.map((r: any) => ({
      roleId: Number(r.role_id),
      roleName: r.role_name,
      description: r.description ?? null,
      isActive: Number(r.is_active ?? 1),
      roleStatus: Number(r.role_status ?? 1),
      roleRemark: r.role_remark ?? null,
      permissions: permsByRoleId.get(Number(r.role_id)) ?? [],
    }));

    const isSuperAdmin = roles.some(
      (r) =>
        r.isActive === 1 &&
        r.roleStatus === 1 &&
        (String(r.roleName).toUpperCase() === 'ADMIN' ||
          String(r.roleName).toUpperCase() === 'SUPER_ADMIN'),
    );

    // 3. ดึง Overrides ของ User (แยกฝั่งอนุญาตเพิ่ม และสั่งห้ามพิเศษ)
    const overrideRows = await this.db.query(
      `SELECT up.*, p.p_key, p.p_label
       FROM user_permissions up
       JOIN permissions p ON up.permission_id = p.permission_id
       WHERE up.user_id = ${this.ph(1)} AND p.is_active = 1
       ORDER BY p.sort_order ASC, p.permission_id ASC`,
      [userId],
    );

    const overrideMap = new Map<string, { isDeny: number; remark: string | null }>();
    const grantedOverrides: any[] = [];
    const deniedOverrides: any[] = [];

    for (const ov of overrideRows) {
      const item = {
        userPermissionId: Number(ov.user_permission_id ?? ov.user_permissions_id ?? 0),
        permissionId: Number(ov.permission_id),
        pKey: String(ov.p_key),
        pLabel: ov.p_label,
        isDeny: Number(ov.is_deny),
        remark: ov.remark ?? null,
      };
      overrideMap.set(item.pKey, { isDeny: item.isDeny, remark: item.remark });
      if (item.isDeny === 0) grantedOverrides.push(item);
      else deniedOverrides.push(item);
    }

    // 4. ดึงสิทธิ์ทั้งหมดในระบบเพื่อสร้าง Breakdown รายคีย์อย่างละเอียด
    const allPerms = await this.db.query(`
      SELECT p.permission_id, p.p_key, p.p_label, p.group_id, pg.group_name
      FROM permissions p
      LEFT JOIN permission_groups pg ON p.group_id = pg.group_id
      WHERE p.is_active = 1
      ORDER BY COALESCE(pg.sort_order, 9999) ASC, p.sort_order ASC, p.permission_id ASC
    `);

    const effectivePermissions: string[] = [];
    const details = allPerms.map((p: any) => {
      const pKey = String(p.p_key);
      const fromRoles = activeRolesByPKey.get(pKey) ?? [];
      const ov = overrideMap.get(pKey);

      let allowed = false;
      let source: PermissionSourceType = 'NONE';
      let remark: string | null = null;

      if (isKilled) {
        allowed = false;
        source = 'KILL_SWITCH';
        remark = u.permission_remark ?? null;
      } else if (isSuperAdmin) {
        allowed = true;
        source = 'ADMIN_BYPASS';
      } else if (ov && ov.isDeny === 1) {
        allowed = false;
        source = 'OVERRIDE_DENY';
        remark = ov.remark;
      } else if (ov && ov.isDeny === 0) {
        allowed = true;
        source = fromRoles.length > 0 ? 'ROLE' : 'OVERRIDE_ALLOW';
        remark = ov.remark;
      } else if (fromRoles.length > 0) {
        allowed = true;
        source = 'ROLE';
      }

      if (allowed) {
        effectivePermissions.push(pKey);
      }

      return {
        permissionId: Number(p.permission_id),
        pKey,
        pLabel: p.p_label,
        groupId: p.group_id !== null && p.group_id !== undefined ? Number(p.group_id) : null,
        groupName: p.group_name ?? null,
        allowed,
        source,
        fromRoles,
        remark,
      };
    });

    return {
      user: {
        userId: Number(u.user_id),
        username: u.username,
        fullName: u.full_name,
        isActive: Number(u.is_active),
        permissionStatus,
        permissionRemark: u.permission_remark ?? null,
      },
      isSuperAdmin,
      roles,
      rolePermissions: Array.from(activeRolesByPKey.keys()),
      overrides: {
        granted: grantedOverrides,
        denied: deniedOverrides,
      },
      effectivePermissions,
      details,
    };
  }

  // =================================================================
  // 🛑 8. เปิด/ปิดสิทธิ์รายบุคคลชั่วคราว (User Permission Kill Switch)
  // =================================================================
  async updateUserPermissionStatus(
    userId: number,
    dto: UpdateUserPermissionStatusDto,
    currentUsername: string,
    req?: any,
  ) {
    const existing = await this.db.query(
      `SELECT user_id, username, permission_status, permission_remark
       FROM users
       WHERE user_id = ${this.ph(1)} AND deleted_at IS NULL
       LIMIT 1`,
      [userId],
    );
    if (existing.length === 0) {
      throw new NotFoundException(`ไม่พบข้อมูลพนักงานรหัส ${userId}`);
    }

    const oldData = existing[0];
    const nowBangkok = FncCustom.dateNowBangkokString();
    const updateData = {
      permission_status: Number(dto.permissionStatus),
      permission_remark: dto.permissionRemark ?? null,
      updated_at: nowBangkok,
      updated_by: currentUsername,
    };

    const client = await this.db.startTransaction();
    try {
      await this.db.update('users', updateData, { user_id: userId }, client);
      await this.db.commit(client);

      this.auditLog.log({
        actionType: 'UPDATE',
        moduleName: 'user_permission_status',
        recordId: userId,
        payload: { oldData, newData: updateData },
        remark:
          Number(dto.permissionStatus) === 0
            ? `ระงับสิทธิ์ชั่วคราว (${dto.permissionRemark || 'ไม่ระบุเหตุผล'})`
            : 'เปิดคืนสิทธิ์การใช้งานปกติ',
        createdBy: currentUsername,
        req,
      });

      this.logger.log(
        `อัปเดต Kill Switch (permission_status=${dto.permissionStatus}) พนักงาน ID: ${userId} โดย ${currentUsername}`,
      );

      return {
        userId,
        permissionStatus: Number(dto.permissionStatus),
        permissionRemark: dto.permissionRemark ?? null,
        message:
          Number(dto.permissionStatus) === 0
            ? 'ระงับสิทธิ์การใช้งานชั่วคราวเรียบร้อยแล้ว (มีผลทันที)'
            : 'เปิดคืนสิทธิ์การใช้งานปกติเรียบร้อยแล้ว',
      };
    } catch (error: any) {
      await this.db.rollback(client);
      this.logger.error(`เกิดข้อผิดพลาดในการอัปเดตสถานะสิทธิ์: ${error.message}`);
      throw error;
    }
  }

  // =================================================================
  // ⚙️ 9. ดูรายการสิทธิ์พิเศษเฉพาะบุคคล (User Overrides)
  // =================================================================
  async getUserOverrides(userId: number) {
    const sql = `
      SELECT up.*, p.p_key, p.p_label
      FROM user_permissions up
      JOIN permissions p ON up.permission_id = p.permission_id
      WHERE up.user_id = ${this.ph(1)}
      ORDER BY p.sort_order ASC, p.permission_id ASC
    `;
    const rows = await this.db.query(sql, [userId]);
    return rows.map((row: any) => ({
      userPermissionId: Number(row.user_permission_id ?? row.user_permissions_id ?? 0),
      userId: Number(row.user_id),
      permissionId: Number(row.permission_id),
      pKey: row.p_key,
      pLabel: row.p_label,
      isDeny: Number(row.is_deny),
      remark: row.remark ?? null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  // =================================================================
  // 💾 10. บันทึกสิทธิ์พิเศษเฉพาะบุคคล (Save User Overrides + AuditLog)
  // =================================================================
  async saveUserOverrides(
    userId: number,
    dto: SaveUserPermissionsOverrideDto,
    currentUsername: string,
    req?: any,
  ) {
    const exists = await this.db.exists('users', { user_id: userId, deleted_at: null });
    if (!exists) {
      throw new NotFoundException(`ไม่พบข้อมูลพนักงานรหัส ${userId}`);
    }

    const oldOverrides = await this.getUserOverrides(userId);
    const client = await this.db.startTransaction();
    try {
      // 1. ล้างสิทธิ์พิเศษเดิมของพนักงานคนนี้ออกก่อน
      await this.db.queryTx(
        client,
        `DELETE FROM user_permissions WHERE user_id = ${this.ph(1)}`,
        [userId],
      );

      // 2. บันทึกสิทธิ์พิเศษชุดใหม่เข้าไป
      const nowBangkok = FncCustom.dateNowBangkokString();
      if (dto.overrides && dto.overrides.length > 0) {
        for (const item of dto.overrides) {
          await this.db.insert(
            'user_permissions',
            {
              user_id: userId,
              permission_id: item.permissionId,
              is_deny: item.isDeny !== undefined ? Number(item.isDeny) : 0,
              remark: item.remark || null,
              created_at: nowBangkok,
              updated_at: nowBangkok,
            },
            client,
          );
        }
      }

      await this.db.commit(client);

      this.auditLog.log({
        actionType: 'UPDATE',
        moduleName: 'user_permissions',
        recordId: userId,
        payload: { oldData: oldOverrides, newData: dto.overrides },
        remark: `อัปเดตสิทธิ์พิเศษเฉพาะบุคคล (${dto.overrides?.length ?? 0} รายการ)`,
        createdBy: currentUsername,
        req,
      });

      this.logger.log(
        `บันทึกสิทธิ์พิเศษเฉพาะบุคคลให้พนักงาน ID: ${userId} โดย ${currentUsername}`,
      );

      return {
        userId,
        overrideCount: dto.overrides?.length ?? 0,
        message: 'บันทึกสิทธิ์พิเศษเฉพาะบุคคลสำเร็จเรียบร้อยแล้ว',
      };
    } catch (error: any) {
      await this.db.rollback(client);
      this.logger.error(`เกิดข้อผิดพลาดในการบันทึกสิทธิ์พิเศษ: ${error.message}`);
      throw error;
    }
  }
}
