export const SyncPermissionsExamples = {
  '1. สร้างโครงสร้าง Tree ใหม่ (Create Tree)': {
    summary: 'สร้างกลุ่มแม่-กลุ่มลูกและรายการสิทธิ์ย่อยในคำสั่งเดียว',
    value: {
      children: [
        {
          group_name: 'ระบบรายงาน',
          sort_order: 10,
          permissions: [
            { p_key: 'report.view', p_label: 'ดูรายงาน', sort_order: 1 },
            { p_key: 'report.export', p_label: 'ส่งออกรายงาน', sort_order: 2 },
          ],
          children: [
            {
              group_name: 'รายงานผู้บริหาร',
              sort_order: 1,
              permissions: [
                { p_key: 'report.exec.view', p_label: 'ดู Dashboard ผู้บริหาร', sort_order: 1 },
              ],
            },
          ],
        },
      ],
    },
  },
  '2. แก้ไขของเดิม (Update Existing)': {
    summary: 'แนบ group_id / permission_id ของเดิมเพื่ออัปเดตชื่อหรือย้ายตำแหน่งใน Tree',
    value: {
      children: [
        {
          group_id: 1,
          group_name: 'ระบบจัดการพนักงานและผู้ใช้งาน',
          sort_order: 1,
          permissions: [
            { permission_id: 1, p_key: 'users.view', p_label: 'ดูรายชื่อและข้อมูลพนักงาน', sort_order: 1 },
          ],
        },
      ],
    },
  },
  '3. ลบกลุ่มและสิทธิ์ (Delete)': {
    summary: 'ระบุ deleted_groups / deleted_permissions เพื่อลบทิ้งอย่างปลอดภัย',
    value: {
      children: [],
      deleted_groups: [99],
      deleted_permissions: [100],
    },
  },
};
