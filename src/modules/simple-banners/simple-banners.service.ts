import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { FncDB, DbPoolService, FncCustom, AuditLogService } from '../../toolsAK';
import { UploadsService } from '../uploads';
import { CreateSimpleBannerDto } from './dto/create-simple-banner.dto';
import { UpdateSimpleBannerDto } from './dto/update-simple-banner.dto';
import { QuerySimpleBannerDto } from './dto/query-simple-banner.dto';

@Injectable()
export class SimpleBannersService {
  private readonly logger = new Logger(SimpleBannersService.name);

  constructor(
    private readonly db: FncDB,
    private readonly dbPool: DbPoolService,
    private readonly uploadsService: UploadsService,
    private readonly auditLogService: AuditLogService,
  ) {}

  // =================================================================
  // 1. CREATE: สร้างข้อมูลแบนเนอร์ และผูก ID รูปภาพที่ได้จาก /api/uploads
  // =================================================================
  async create(createBannerDto: CreateSimpleBannerDto, userId: string, req?: any) {
    const client = await this.db.startTransaction();
    try {
      // 1.1 ตรวจสอบว่า ID รูปภาพที่ส่งมามีอยู่ในระบบจริงหรือไม่ (กรณีส่ง image_ids มา)
      if (createBannerDto.image_ids && createBannerDto.image_ids.length > 0) {
        for (const id of createBannerDto.image_ids) {
          const exists = await this.db.exists('uploads', { id, is_active: 1 }, client);
          if (!exists) {
            throw new BadRequestException(`ไม่พบไฟล์รูปภาพ ID: ${id} ในระบบ หรือถูกลบไปแล้ว`);
          }
        }
      }

      // 1.2 เตรียมข้อมูลฟิลด์สำหรับบันทึก (Explicit Field Mapping + Timezone Asia/Bangkok)
      const nowBangkok = FncCustom.dateNowBangkokString();
      const titleMain = createBannerDto.title || createBannerDto.title_th || 'แบนเนอร์ใหม่';
      const titleTh = createBannerDto.title_th || createBannerDto.title || titleMain;
      const titleEn = createBannerDto.title_en || null;
      const linkUrl = createBannerDto.link_url || null;
      const startDate = createBannerDto.start_date
        ? FncCustom.toStandardDateTimeString(createBannerDto.start_date) || createBannerDto.start_date
        : null;
      const endDate = createBannerDto.end_date
        ? FncCustom.toStandardDateTimeString(createBannerDto.end_date) || createBannerDto.end_date
        : null;
      const sortOrder = createBannerDto.sort_order !== undefined ? Number(createBannerDto.sort_order) : 1;
      const isActive = createBannerDto.is_active !== undefined ? Number(createBannerDto.is_active) : 1;

      const bannerData = {
        title: titleMain,
        title_th: titleTh,
        title_en: titleEn,
        link_url: linkUrl,
        start_date: startDate,
        end_date: endDate,
        sort_order: sortOrder,
        is_active: isActive,
        created_at: nowBangkok,
        created_by: userId,
        updated_at: nowBangkok,
        updated_by: userId,
      };

      // 1.3 บันทึกข้อมูลแบนเนอร์ลงตาราง simple_banners
      const banner = await this.db.insert('simple_banners', bannerData, client);

      // 1.4 สั่งย้ายไฟล์จาก temp ไปยัง /public/uploads/simple_banners และเปลี่ยน is_temp = 0
      if (createBannerDto.image_ids && createBannerDto.image_ids.length > 0) {
        await this.uploadsService.linkFiles({
          uploadIds: createBannerDto.image_ids,
          refTable: 'simple_banners',
          refId: Number(banner.id),
          tag: 'cover',
          userId,
          client,
        });
      }

      await this.db.commit(client);

      // 1.5 📝 บันทึก Audit Log (Non-blocking Fire-and-Forget)
      this.auditLogService.log({
        actionType: 'CREATE',
        moduleName: 'simple_banners',
        recordId: banner.id,
        payload: createBannerDto,
        createdBy: userId,
        req,
      });

      return {
        id: banner.id,
        message: 'สร้างแบนเนอร์สำเร็จ',
        data: {
          id: banner.id,
          ...bannerData,
        },
      };
    } catch (error: any) {
      await this.db.rollback(client);
      this.logger.error(`Failed to create simple banner: ${error.message}`);
      throw error;
    }
  }

  // =================================================================
  // 2. FIND ALL: ดึงรายการแบนเนอร์ พร้อม Pagination, ค้นหา (Search), และตัวกรองวันที่
  // =================================================================
  async findAll(query?: QuerySimpleBannerDto) {
    const isPg = this.dbPool.getDbType() === 'postgres';
    const likeOp = isPg ? 'ILIKE' : 'LIKE';
    const whereConditions: string[] = ['b.deleted_at IS NULL'];
    const countParams: any[] = [];
    const dataParams: any[] = [];

    // Helper ในการสร้าง Placeholder ($1, $2 หรือ ?)
    const makePlaceholder = (paramList: any[], val: any) => {
      paramList.push(val);
      return isPg ? `$${paramList.length}` : '?';
    };

    // 2.1 กรองสถานะการใช้งาน (is_active)
    if (query?.is_active !== undefined && query?.is_active !== null && String(query?.is_active) !== '') {
      const activeVal = Number(query.is_active);
      whereConditions.push(`b.is_active = ${makePlaceholder(countParams, activeVal)}`);
      makePlaceholder(dataParams, activeVal);
    }

    // 2.2 ค้นหาคำสำคัญรวม (search) ใน title, title_th, title_en, link_url
    if (query?.search && query.search.trim()) {
      const keyword = `%${query.search.trim()}%`;
      const pCount = makePlaceholder(countParams, keyword);
      const pData = makePlaceholder(dataParams, keyword);
      whereConditions.push(`(
        b.title ${likeOp} ${pData} OR 
        b.title_th ${likeOp} ${pData} OR 
        b.title_en ${likeOp} ${pData} OR 
        b.link_url ${likeOp} ${pData}
      )`);
    }

    // 2.3 กรองเฉพาะชื่อ (title หรือ title_th)
    if (query?.title && query.title.trim()) {
      const keyword = `%${query.title.trim()}%`;
      const pCount = makePlaceholder(countParams, keyword);
      const pData = makePlaceholder(dataParams, keyword);
      whereConditions.push(`(b.title ${likeOp} ${pData} OR b.title_th ${likeOp} ${pData})`);
    }

    // 2.4 ค้นหาตามช่วงวันที่เริ่มต้น (start_date)
    if (query?.start_date && query.start_date.trim()) {
      const stdStart = FncCustom.toStandardDateString(query.start_date) || query.start_date.trim();
      const startParam = `${stdStart} 00:00:00`;
      const pCount = makePlaceholder(countParams, startParam);
      const pData = makePlaceholder(dataParams, startParam);
      whereConditions.push(`b.start_date >= ${pData}`);
    }

    // 2.5 ค้นหาตามช่วงวันที่สิ้นสุด (end_date)
    if (query?.end_date && query.end_date.trim()) {
      const stdEnd = FncCustom.toStandardDateString(query.end_date) || query.end_date.trim();
      const endParam = `${stdEnd} 23:59:59`;
      const pCount = makePlaceholder(countParams, endParam);
      const pData = makePlaceholder(dataParams, endParam);
      whereConditions.push(`b.end_date <= ${pData}`);
    }

    const whereSql = whereConditions.join(' AND ');

    // 2.6 ดึงจำนวนรวมทั้งหมด (Count Total Records)
    // สำหรับ count query ให้สร้าง placeholder ใหม่ตามลำดับใน countParams
    let countWhereSql = whereSql;
    if (isPg) {
      // Re-map placeholder indices for count query
      let paramIdx = 0;
      countWhereSql = 'b.deleted_at IS NULL';
      const cConditions: string[] = ['b.deleted_at IS NULL'];
      const cParams: any[] = [];
      const addC = (val: any) => {
        cParams.push(val);
        return `$${cParams.length}`;
      };

      if (query?.is_active !== undefined && query?.is_active !== null && String(query?.is_active) !== '') {
        cConditions.push(`b.is_active = ${addC(Number(query.is_active))}`);
      }
      if (query?.search && query.search.trim()) {
        const kw = `%${query.search.trim()}%`;
        const p = addC(kw);
        cConditions.push(`(b.title ${likeOp} ${p} OR b.title_th ${likeOp} ${p} OR b.title_en ${likeOp} ${p} OR b.link_url ${likeOp} ${p})`);
      }
      if (query?.title && query.title.trim()) {
        const p = addC(`%${query.title.trim()}%`);
        cConditions.push(`(b.title ${likeOp} ${p} OR b.title_th ${likeOp} ${p})`);
      }
      if (query?.start_date && query.start_date.trim()) {
        const stdStart = FncCustom.toStandardDateString(query.start_date) || query.start_date.trim();
        cConditions.push(`b.start_date >= ${addC(`${stdStart} 00:00:00`)}`);
      }
      if (query?.end_date && query.end_date.trim()) {
        const stdEnd = FncCustom.toStandardDateString(query.end_date) || query.end_date.trim();
        cConditions.push(`b.end_date <= ${addC(`${stdEnd} 23:59:59`)}`);
      }
      countWhereSql = cConditions.join(' AND ');
      const countSql = `SELECT COUNT(*) AS total FROM simple_banners b WHERE ${countWhereSql}`;
      const countRes = await this.db.query(countSql, cParams);
      var total = Number(countRes[0]?.total || 0);
    } else {
      const countSql = `SELECT COUNT(*) AS total FROM simple_banners b WHERE ${whereSql}`;
      const countRes = await this.db.query(countSql, countParams);
      var total = Number(countRes[0]?.total || 0);
    }

    // 2.7 จัดการ Pagination & Sorting
    const page = Number(query?.page) > 0 ? Number(query.page) : 1;
    const limit = Number(query?.limit) > 0 ? Number(query.limit) : 10;
    const offset = (page - 1) * limit;

    const allowedSortCols: Record<string, string> = {
      id: 'b.id',
      sort_order: 'b.sort_order',
      title: 'b.title',
      title_th: 'b.title_th',
      start_date: 'b.start_date',
      end_date: 'b.end_date',
      created_at: 'b.created_at',
      updated_at: 'b.updated_at',
    };
    const sortField = query?.sort && allowedSortCols[query.sort] ? allowedSortCols[query.sort] : 'b.sort_order';
    const sortOrder = String(query?.order || 'ASC').toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

    // 2.8 ดึง Array รูปภาพที่ผูกไว้ (Subquery)
    const imagesSubquery = this.uploadsService.buildFilesSubquery('simple_banners', 'b.id', 'cover');

    // Reconstruct data query cleanly
    const dConditions: string[] = ['b.deleted_at IS NULL'];
    const dParams: any[] = [];
    const addD = (val: any) => {
      dParams.push(val);
      return isPg ? `$${dParams.length}` : '?';
    };

    if (query?.is_active !== undefined && query?.is_active !== null && String(query?.is_active) !== '') {
      dConditions.push(`b.is_active = ${addD(Number(query.is_active))}`);
    }
    if (query?.search && query.search.trim()) {
      const kw = `%${query.search.trim()}%`;
      const p = addD(kw);
      dConditions.push(`(b.title ${likeOp} ${p} OR b.title_th ${likeOp} ${p} OR b.title_en ${likeOp} ${p} OR b.link_url ${likeOp} ${p})`);
    }
    if (query?.title && query.title.trim()) {
      const p = addD(`%${query.title.trim()}%`);
      dConditions.push(`(b.title ${likeOp} ${p} OR b.title_th ${likeOp} ${p})`);
    }
    if (query?.start_date && query.start_date.trim()) {
      const stdStart = FncCustom.toStandardDateString(query.start_date) || query.start_date.trim();
      dConditions.push(`b.start_date >= ${addD(`${stdStart} 00:00:00`)}`);
    }
    if (query?.end_date && query.end_date.trim()) {
      const stdEnd = FncCustom.toStandardDateString(query.end_date) || query.end_date.trim();
      dConditions.push(`b.end_date <= ${addD(`${stdEnd} 23:59:59`)}`);
    }

    const pLimit = addD(limit);
    const pOffset = addD(offset);

    const dataSql = `
      SELECT 
        b.*,
        ${imagesSubquery} AS images
      FROM simple_banners b
      WHERE ${dConditions.join(' AND ')}
      ORDER BY ${sortField} ${sortOrder}, b.id DESC
      LIMIT ${pLimit} OFFSET ${pOffset}
    `;

    const items = await this.db.query(dataSql, dParams);
    const totalPages = Math.ceil(total / limit) || 1;

    return {
      items,
      total,
      page,
      limit,
      totalPages,
    };
  }

  // =================================================================
  // 3. FIND ONE: ดึงข้อมูลแบนเนอร์รายตัวตาม ID พร้อมรูปภาพ
  // =================================================================
  async findOne(id: number) {
    const isPg = this.dbPool.getDbType() === 'postgres';
    const imagesSubquery = this.uploadsService.buildFilesSubquery('simple_banners', 'b.id', 'cover');

    const sql = `
      SELECT 
        b.*,
        ${imagesSubquery} AS images
      FROM simple_banners b
      WHERE b.id = ${isPg ? '$1' : '?'} AND b.deleted_at IS NULL
    `;
    const results = await this.db.query(sql, [id]);

    if (!results || results.length === 0) {
      throw new NotFoundException(`ไม่พบข้อมูลแบนเนอร์ ID: ${id}`);
    }

    return results[0];
  }

  // =================================================================
  // 4. UPDATE: แก้ไขข้อมูล และ Sync รูปภาพใหม่ (คำนวณ Diff เพิ่ม/ลบ/จัดลำดับ ให้อัตโนมัติ)
  // =================================================================
  async update(id: number, updateBannerDto: UpdateSimpleBannerDto, userId: string, req?: any) {
    // 4.1 ตรวจสอบว่าแบนเนอร์มีอยู่จริงในระบบ
    await this.findOne(id);

    const client = await this.db.startTransaction();
    try {
      const bannerData: Record<string, any> = {
        updated_at: FncCustom.dateNowBangkokString(),
        updated_by: userId,
      };

      if (updateBannerDto.title !== undefined) bannerData.title = updateBannerDto.title;
      if (updateBannerDto.title_th !== undefined) bannerData.title_th = updateBannerDto.title_th;
      if (updateBannerDto.title_en !== undefined) bannerData.title_en = updateBannerDto.title_en;
      if (updateBannerDto.link_url !== undefined) bannerData.link_url = updateBannerDto.link_url;
      if (updateBannerDto.start_date !== undefined) {
        bannerData.start_date = updateBannerDto.start_date
          ? FncCustom.toStandardDateTimeString(updateBannerDto.start_date) || updateBannerDto.start_date
          : null;
      }
      if (updateBannerDto.end_date !== undefined) {
        bannerData.end_date = updateBannerDto.end_date
          ? FncCustom.toStandardDateTimeString(updateBannerDto.end_date) || updateBannerDto.end_date
          : null;
      }
      if (updateBannerDto.sort_order !== undefined) bannerData.sort_order = Number(updateBannerDto.sort_order);
      if (updateBannerDto.is_active !== undefined) bannerData.is_active = Number(updateBannerDto.is_active);

      // ถ้ามีการแก้ไข title_th แต่ไม่ได้ระบุ title ให้ sync title ให้ตรงกัน
      if (updateBannerDto.title_th && updateBannerDto.title === undefined) {
        bannerData.title = updateBannerDto.title_th;
      }

      await this.db.update('simple_banners', bannerData, { id }, client);

      // 4.2 Sync รูปภาพ:
      // - รูปที่อยู่ใน DB เดิมแต่ไม่อยู่ใน Array ใหม่ -> จะถูกลบ (Soft delete)
      // - รูปใหม่ที่เพิ่งอัปโหลดมา -> จะถูกย้ายจาก Temp เข้าโฟลเดอร์จริง
      // - รูปเดิมที่ยังมีอยู่ -> ปรับปรุงลำดับ sort_order ให้ตรงกับ Array ใหม่
      if (updateBannerDto.image_ids !== undefined) {
        await this.uploadsService.syncFiles({
          newUploadIds: updateBannerDto.image_ids,
          refTable: 'simple_banners',
          refId: id,
          tag: 'cover',
          userId,
          client,
        });
      }

      await this.db.commit(client);

      // 4.3 📝 บันทึก Audit Log (Non-blocking)
      this.auditLogService.log({
        actionType: 'UPDATE',
        moduleName: 'simple_banners',
        recordId: id,
        payload: updateBannerDto,
        createdBy: userId,
        req,
      });

      return {
        id,
        message: 'อัปเดตข้อมูลแบนเนอร์สำเร็จ',
        data: {
          id,
          ...bannerData,
        },
      };
    } catch (error: any) {
      await this.db.rollback(client);
      this.logger.error(`Failed to update banner ${id}: ${error.message}`);
      throw error;
    }
  }

  // =================================================================
  // 5. DELETE: ลบข้อมูลแบนเนอร์ (Soft Delete) และยกเลิกการผูกรูปทั้งหมด
  // =================================================================
  async remove(id: number, userId: string, req?: any) {
    // 5.1 ตรวจสอบว่าแบนเนอร์มีอยู่จริง
    await this.findOne(id);

    const client = await this.db.startTransaction();
    try {
      const deletedAt = FncCustom.dateNowBangkokString();

      // 5.2 Soft delete แบนเนอร์ (เปลี่ยนสถานะ is_active = 0 และระบุ deleted_at/deleted_by)
      await this.db.update(
        'simple_banners',
        { is_active: 0, deleted_at: deletedAt, deleted_by: userId },
        { id },
        client,
      );

      // 5.3 ยกเลิกการผูกรูปภาพทั้งหมดของแบนเนอร์นี้
      await this.uploadsService.unlinkFiles({
        refTable: 'simple_banners',
        refId: id,
        userId,
        client,
      });

      await this.db.commit(client);

      // 5.4 📝 บันทึก Audit Log (Non-blocking)
      this.auditLogService.log({
        actionType: 'DELETE',
        moduleName: 'simple_banners',
        recordId: id,
        createdBy: userId,
        req,
      });

      return { id, message: 'ลบแบนเนอร์สำเร็จ' };
    } catch (error: any) {
      await this.db.rollback(client);
      this.logger.error(`Failed to remove banner ${id}: ${error.message}`);
      throw error;
    }
  }
}
