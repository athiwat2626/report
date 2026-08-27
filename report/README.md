# KU Lost&Found — Report Review Center

Full-stack: static HTML/CSS/JS frontend + Node.js/Express API + PostgreSQL.

```
lost-found-admin/
├── index.html            ← หน้าเว็บ (เปิดตรง ๆ หรือใช้ Live Server)
├── css/style.css
├── js/
│   ├── api.js            ← เรียก API (แก้ API_BASE ถ้า deploy backend คนละที่)
│   └── script.js          ← render UI จากข้อมูลที่ได้จาก api.js
└── backend/
    ├── server.js          ← Express entry point
    ├── routes/reports.js
    ├── controllers/reportsController.js
    ├── db/
    │   ├── pool.js        ← PostgreSQL connection pool
    │   ├── schema.sql     ← สร้างตารางทั้งหมด
    │   └── seed.sql       ← ข้อมูลตัวอย่าง (ตรงกับ mockup เดิม)
    ├── package.json
    └── .env.example
```

## 1. ตั้งค่าฐานข้อมูล

```bash
createdb lost_found_db
psql -d lost_found_db -f backend/db/schema.sql
psql -d lost_found_db -f backend/db/seed.sql
```

## 2. ตั้งค่า backend

```bash
cd backend
npm install
cp .env.example .env
# แก้ .env ให้ตรงกับ PostgreSQL ของคุณ (DATABASE_URL หรือ PGHOST/PGUSER/...)
npm start
```

API จะรันที่ `http://localhost:4000`. ทดสอบได้ที่ `http://localhost:4000/api/stats`

## 3. เปิด frontend

เปิด `index.html` ด้วย VS Code Live Server (หรือดับเบิลคลิกเปิดในเบราว์เซอร์ก็ได้)
ตรวจสอบว่า `js/api.js` มี `API_BASE = "http://localhost:4000/api"` ตรงกับ backend ที่รันอยู่

## API Endpoints

| Method | Path                        | ทำอะไร |
|--------|-----------------------------|--------|
| GET    | `/api/stats`                | นับจำนวน pending / review / suspended / resolved |
| GET    | `/api/reports`              | รายการ report ทั้งหมด (query: `?status=&search=`) |
| GET    | `/api/reports/:id`          | รายละเอียด report เดียว (people, evidence, timeline, AI insight) |
| POST   | `/api/reports/:id/actions`  | ทำ action: `dismiss` / `warning` / `suspend` / `ban` |
| GET    | `/api/reports/export`       | ดาวน์โหลด CSV ของรายการ report |

## หมายเหตุ

- `CURRENT_ADMIN_ID` ใน `js/api.js` ถูก hardcode ไว้ที่ `1` — เมื่อทำระบบ login จริงให้เปลี่ยนเป็น id ของแอดมินที่ล็อกอินอยู่
- `ACTION_CONFIG` ใน `backend/controllers/reportsController.js` กำหนดว่าแต่ละปุ่ม action จะเปลี่ยนสถานะ report/ผู้ใช้อย่างไร ปรับได้ตามต้องการ (เช่น จำนวนวันที่ suspend)
- ทุก action จะถูกบันทึกลงตาราง `report_actions` เป็น audit log อัตโนมัติ
