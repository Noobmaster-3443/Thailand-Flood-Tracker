<div align="center">
  <img src="public/readme-banner.jpg" alt="Thailand Flood Tracker Hero Banner" width="100%" />

  <br />
  <br />

  <img src="public/logo.png" alt="Thailand Flood Tracker Logo" width="88" height="88" />

  <h1>Thailand Flood Tracker</h1>
  <p><strong>ระบบติดตามสถานการณ์น้ำ อุทกภัย เขื่อน เรดาร์ฝน และคุณภาพอากาศ/น้ำ ทั่วประเทศไทย (77 จังหวัด)</strong></p>

  <p>
    <a href="https://thailand-flood-tracker.vercel.app">
      <img src="https://img.shields.io/badge/Live%20Demo-thailand--flood--tracker.vercel.app-0284c7?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo" />
    </a>
    <img src="https://img.shields.io/badge/Next.js-15.5-000000?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" />
    <img src="https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/MapLibre%20GL%20%2B%20Leaflet-2D%2F3D-0e7490?style=for-the-badge" alt="Maps" />
    <img src="https://img.shields.io/badge/License-MIT-10b981?style=for-the-badge" alt="License" />
  </p>

  <p>
    <a href="#th"><strong>ภาษาไทย</strong></a> &nbsp;|&nbsp; <a href="#en"><strong>English</strong></a>
  </p>
</div>

---

<a id="th"></a>
## ภาษาไทย

### เกี่ยวกับโครงการและวัตถุประสงค์

**Thailand Flood Tracker** เป็นเว็บแอปพลิเคชันสำหรับรวบรวม ประมวลผล และนำเสนอข้อมูลสถานการณ์น้ำทั่วประเทศไทยแบบรวมศูนย์บนแผนที่เชิงโต้ตอบทั้งแบบ **2 มิติ (2D)** และ **3 มิติภูมิประเทศ (3D Terrain)** พร้อมแดชบอร์ดภาพรวมแบบ Bento เพื่อให้คนทั่วไปเปิดดูได้ทันทีว่า *"ตอนนี้แถวบ้านปลอดภัยไหม ระดับน้ำห่างจากตลิ่งกี่เมตร เขื่อนหลักยังรับน้ำได้อีกเท่าไหร่ และต้องติดต่อขอความช่วยเหลือได้ที่ไหน"*

โครงการเริ่มต้นจากโครงงานระดับประกาศนียบัตรวิชาชีพ (ปวช.) เพื่อแก้ปัญหาข้อมูลน้ำภาครัฐที่กระจัดกระจายอยู่หลายเว็บไซต์ และพัฒนาต่อยอดสู่ **เวอร์ชัน 2.0** บนหลักการ 4 ข้อ:

1. **รวมข้อมูลไว้ที่เดียว** — ระดับน้ำ ฝน เขื่อน 35 แห่ง เซนเซอร์น้ำท่วมถนน กทม. เรดาร์ฝน พยากรณ์อากาศ พายุ คุณภาพน้ำ (WQI) และคุณภาพอากาศ (AQI / PM2.5)
2. **สื่อสารภาษาคน ไม่ทำให้ตื่นตระหนกเกินจริง** — แปลงตัวเลขเทคนิคอย่าง `ม.รทก.` ให้เป็น **ระยะห่างจากตลิ่ง / % ความจุลำน้ำ / พื้นที่รับน้ำที่เหลือของเขื่อน** พร้อมแยกแยะ `น้ำมาก (เฝ้าระวัง)` ออกจาก `น้ำล้นตลิ่ง` และแยก `น้ำน้อย` ด้วยโทนสีที่แตกต่าง
3. **โปร่งใสและทนต่อความล้มเหลว** — ระบุความสดใหม่ของทุกแหล่ง (`สด / ช้า / คงที่ / ไม่มีข้อมูลสด`), แยกความล้มเหลวรายผู้ให้บริการด้วย `Promise.allSettled`, และมีระบบ Fallback อัตโนมัติ (เช่น Air4Thai → WAQI → Open-Meteo)
4. **ออกแบบ Mobile-First** — Bottom Sheet แบบ 3 ระดับ, ป๊อปอัปกะทัดรัดไม่บังปุ่มควบคุมแผนที่, และปุ่มโทรฉุกเฉิน `1784` / `1669` / `1460`

เข้าชมเว็บไซต์จริง: **[https://thailand-flood-tracker.vercel.app](https://thailand-flood-tracker.vercel.app)**

---

### ภาพรวมการทำงานของระบบ (Architecture)

```mermaid
flowchart LR
    subgraph Sources["แหล่งข้อมูลเปิด & Fallback"]
        TW["สสน. ThaiWater<br/>(น้ำ/ฝน 77 จว.)"]
        RID["กรมชลประทาน (RID)<br/>(เขื่อน 35 แห่ง)"]
        BMA["สำนักการระบายน้ำ กทม.<br/>(เซนเซอร์ถนน & เรดาร์)"]
        PCD["กรมควบคุมมลพิษ (PCD)<br/>(คุณภาพน้ำ WQI)"]
        AIR["Air4Thai → WAQI<br/>→ Open-Meteo PM2.5"]
        WX["Open-Meteo &<br/>RainViewer"]
    end

    subgraph Backend["Next.js 15 Server API (Vercel sin1)"]
        CACHE["Server Cache<br/>(TTL แยกตามแหล่ง)"]
        AGG["Aggregation &<br/>Outlier / Datum Engine"]
        RULES["Province Status &<br/>Insights Engine"]
    end

    subgraph UI["หน้าเว็บผู้ใช้ (React 19 + Tailwind)"]
        OVERVIEW["ภาพรวม Bento<br/>(Quick Insights)"]
        MAP2D["แผนที่ 2D<br/>(Leaflet + Cluster + Rivers)"]
        MAP3D["แผนที่ 3D Terrain<br/>(MapLibre GL)"]
        WQI["แผนที่คุณภาพน้ำ<br/>(PCD WQI)"]
        SHEET["Mobile Briefing<br/>& Detail Drawers"]
    end

    Sources --> CACHE --> AGG --> RULES
    RULES --> OVERVIEW
    RULES --> MAP2D
    RULES --> MAP3D
    RULES --> WQI
    RULES --> SHEET
```

---

### ความสามารถหลักของระบบ

| หมวดหมู่ | รายละเอียด |
| :--- | :--- |
| **แดชบอร์ดภาพรวม (Quick Insights)** | หน้าสรุปแบบ Bento รวมสถานการณ์พายุ, เขื่อนหลักลุ่มเจ้าพระยา 4 แห่ง, ความเสี่ยงฝน 3 วัน, เฝ้าระวังภัยแล้ง/น้ำน้อย และภาพรวมคุณภาพอากาศ AQI / PM2.5 แบบสด |
| **แผนที่ 2D, 3D Terrain & โครงข่ายแม่น้ำ** | แผนที่ 2D (Leaflet + MarkerCluster) พร้อมเส้นแม่น้ำหลัก/สาขา (`public/data/rivers-*.json`) สลับเป็นแผนที่ภูมิประเทศ 3 มิติ (MapLibre GL) โดยซิงก์ตำแหน่งและซูมอัตโนมัติ |
| **สถานีวัดระดับน้ำแบบเข้าใจง่าย** | ชูค่า **ต่ำกว่า/สูงกว่าตลิ่ง (ม.)**, แถบ `% ความจุลำน้ำ`, ค่า **แนวโน้ม (`↗/↘/→`)** พร้อมจับค่ากระโดดผิดปกติ (`>= 2 ม.*`), tooltip ฐาน `ม.รทก.` และแยกสีโทนอำพันสำหรับ `น้ำน้อย / น้ำน้อยวิกฤติ` |
| **เขื่อนและอ่างเก็บน้ำ (35 แห่ง)** | หมุดแผนที่เปลี่ยนสีตาม `severity` จริง, ป๊อปอัปกะทัดรัดพร้อมขีดเกณฑ์ `80%`/`90%`, ปริมาณพื้นที่รับน้ำที่เหลือ, สมดุลน้ำรายวัน (`ไหลเข้า vs ระบาย / สุทธิ`) และ Detail Drawer แบบ Hero Reservoir Gauge |
| **เซนเซอร์น้ำท่วมถนน กทม. (BMA DDS)** | ติดตามน้ำท่วมขังบนผิวทางและอุโมงค์ทางลอดของสำนักการระบายน้ำ กทม. พร้อมตัวกรองแยกตามเขต/แขวง, blocking cache ที่เสถียร และป๊อปอัปเน้นตัวเลขหลัก |
| **คุณภาพอากาศ (AQI / PM2.5)** | ดึงข้อมูลสดจาก **Air4Thai** พร้อมระบบสำรองสถานีจริงจาก **WAQI** และ **Open-Meteo PM2.5** แสดงสารมลพิษหลักและแจ้งเตือนเมื่อข้อมูลเก่าหรือใช้แหล่งสำรอง (ไม่ปนหน่วย US AQI กับ `µg/m³`) |
| **คุณภาพน้ำผิวดิน (WQI)** | โหมดแผนที่เฉพาะสำหรับข้อมูลกรมควบคุมมลพิษ (PCD) ผ่าน `/api/water-toxins` พร้อมชุดข้อมูลสำรอง (`pcd-wqi-2568.json`) |
| **เรดาร์ฝน & พยากรณ์อากาศ** | เล่นภาพเรดาร์ฝนเคลื่อนไหว (RainViewer & BMA Radar) และพยากรณ์อากาศ 7 วัน (Open-Meteo) |
| **ศูนย์ช่วยเหลือฉุกเฉิน** | รวมเบอร์สายด่วน ปภ. `1784`, กู้ชีพ `1669` และสายด่วนกรมชลประทาน `1460` กดโทรได้ทันที |

---

### สรุปการอัปเดตทั้งหมดที่ผ่านมา (Development Timeline: PR #31 → PR #75)

#### 1. ขยายขอบเขตข้อมูล แผนที่ 3D และแดชบอร์ดภาพรวม (PR #31–#60)
- **BMA Road Flood Command Center (PR #31–#34):** เพิ่มตัวกรองเซนเซอร์น้ำท่วมถนนและอุโมงค์ กทม., โปรไฟล์เซนเซอร์ (`bma-sensor-profiles.json`), และปรับ cache `/api/bkk-road-flood` ให้เสถียรขึ้น (PR #57)
- **แผนที่ภูมิประเทศ 3D & โครงข่ายแม่น้ำ (PR #35–#44):** พัฒนา `TelemetryMap3D.tsx` ด้วย MapLibre GL (`maplibre-gl-worker.mjs`) และเพิ่มเลเยอร์แม่น้ำสายหลัก/แม่น้ำสาขา
- **ความถูกต้องของภาษาและเกณฑ์คำเตือน (PR #45–#52):** ปรับคำนำหน้าพื้นที่ กทม. เป็น `เขต` / `แขวง`, ปรับเกณฑ์คำเตือนไม่ให้เหมาทั้งจังหวัดเป็นวิกฤตเมื่อพบเพียงบางจุด, ลดอีโมจิที่ไม่จำเป็นเปลี่ยนมาใช้ `lucide-react` และจุดสีที่สงบสบายตา
- **ปรับปรุง WQI & Radar Player (PR #53–#54):** แก้ให้ Bottom Sheet บนมือถือพับเก็บได้เมื่อเลือกแหล่งน้ำ และปรับปุ่มปิดเร็วของเรดาร์ฝน
- **Quick Overview (`ภาพรวม`) Bento Dashboard (PR #55–#56):** เพิ่ม `/api/insights` และ `QuickInsightsPanel.tsx` รวมพายุ, เขื่อนหลัก 4 แห่งเจ้าพระยา, ความเสี่ยงฝน 3 วัน, เฝ้าระวังน้ำน้อย, แก้หน่วยเขื่อน และเพิ่มตัวกรองค่าผิดปกติ (outlier filtering)
- **AQI / PM2.5 Overview & Multi-Tier Fallback (PR #58–#60):** เพิ่ม `air4thai.ts` แสดงภาพรวม AQI และสารมลพิษหลัก พร้อม Fallback ไปยัง WAQI สถานีจริง (แยกหน่วย US AQI ออกจาก `µg/m³` ชัดเจน) และ Open-Meteo PM2.5

#### 2. ยกเครื่องหน้าตา UI/UX และความชัดเจนของข้อมูลน้ำ (PR #61–#75)
- **Filter Menu & Map Layers Panel (PR #61–#64):** รีดีไซน์เมนูตัวกรองแบบการ์ดจัดระเบียบ และแผงเลเยอร์แผนที่พร้อมตัวสลับแผนที่ฐานแบบ Segmented Control, สวิตช์ tactile, ยึดตำแหน่ง popover กันทับปุ่มอื่น และรองรับการคลิกด้านนอก/`Escape` เพื่อปิด
- **Mobile Header & Map Legend (PR #65–#66):** ลดความรกของแถบหัวบนมือถือ ตัดชื่อหน่วยงานที่ถูกตัดขาด และออกแบบคำอธิบายสัญลักษณ์ใหม่พร้อมแถบระดับความรุนแรงและตารางความลึกแบบ `tabular-nums`
- **Focal-Metric Popups (PR #67–#68):** ออกแบบป๊อปอัปเซนเซอร์ถนน กทม. และป๊อปอัปสถานีให้เน้นตัวเลขหลักชัดเจนพร้อมรูปแบบวันที่ไทย
- **Mobile Bottom Sheet Briefing (PR #69–#71):** รีดีไซน์แถบสรุปด้านล่างบนมือถือเป็น **Hero Verdict Band** + **Vertical Status Ledger** และจัดแถบตัวกรองเป็น 2 แถวสมมาตร
- **Water-Level Clarity Pass (PR #72–#74):**
  - เพิ่มฟิลด์ `previous_water_level_m_msl`, `water_condition`, `trend`, `trend_delta_m`, `datum_note` ใน `telemetry.ts` และ `thaiwater.ts`
  - ชูค่าระยะห่างจากตลิ่ง (`ต่ำกว่าตลิ่ง` / `สูงกว่าตลิ่ง`), แถบ `% ความจุลำน้ำ`, ป้ายแนวโน้ม (`↗/↘/→` แปลงค่ากระโดด `>= 1 ม.` เป็นเมตร และทำเครื่องหมาย `>= 2 ม.*` สีเทาอ่อน) และหมายเหตุฐานอ้างอิงเฉพาะจุด
  - ปรับโทนสี `น้ำน้อย` เป็นสีอำพันนุ่มแยกจาก `น้ำมาก / เตือนภัย` (ส้ม/แดง), ย่อขนาดป๊อปอัปมือถือเหลือ `236–256px` และซิงก์คำว่า **`น้ำมาก / เฝ้าระวัง`** + **`เขต...`** ใน `province-status.ts` และ `MetricBanner.tsx`
- **Dam UI Redesign (PR #75 — branch `ui/dam-card-and-drawer-redesign`):**
  - ใช้ `dam.severity` เป็น **Single Source of Truth** แก้บั๊กสีไม่ตรงกันระหว่าง `rid.ts` (`>=80%` เหลือง, `>=90%` ส้ม, `>=100%` แดง) กับ Drawer เดิม (`>=85%`/`>=95%`)
  - หมุดแผนที่เปลี่ยนสีจุดไอคอนและเส้นขอบตาม `severity`
  - ป๊อปอัปเขื่อนกะทัดรัด (`236–256px`) พร้อมขีดเกณฑ์ `80%`/`90%`, พื้นที่รับน้ำที่เหลือ, ป้ายสมดุลน้ำสุทธิ (`↗/↘/→`), แถวเทียบ `ไหลเข้า`/`ระบาย`, เปลี่ยน `LIVE` เป็น `สด` และแสดงวันที่ไทย
  - Detail Drawer ใหม่มี **Hero Reservoir Gauge**, การ์ด **สมดุลน้ำรายวัน** พร้อมแถบสัดส่วน `ไหลเข้า vs ระบาย`, ตัดกล่องข้อความซ้ำออก และแก้บั๊กเวลา `07:00:00 น.` จากการแปลงวันที่ `YYYY-MM-DD` แบบ UTC เป็นเวลาไทย

---

### เกณฑ์ประเมินสถานะรายจังหวัด (Province Status Logic)

ระบบคำนวณจากข้อมูลสดเท่านั้น (`data_status !== 'STATIC'`):

| ระดับสถานะ | ป้ายแสดงผล | เงื่อนไข |
| :--- | :--- | :--- |
| `CRITICAL` | **ล้นตลิ่ง / วิกฤต** | มีสถานีน้ำล้นตลิ่ง หรือทางหลวงถูกตัดขาด |
| `FLOODING` | **เสี่ยงภัยน้ำท่วมสูง** | เขื่อน ≥ 95%, มีจุดเตือนภัย ≥ 2 จุดร่วมกับฝน ≥ 35 มม., หรือมีจุดเตือนภัย ≥ 10 จุด (≥ 20% ของสถานีน้ำ) |
| `WARNING` | **เฝ้าระวังเฉพาะจุด (N แห่ง)** | ไม่มีล้นตลิ่ง แต่มีสถานีระดับน้ำมาก (เฝ้าระวัง) (`≥ 85%` หรือระดับ `orange`) |
| `WATCH` | **เฝ้าระวังระดับน้ำ / เฝ้าระวัง** | มีสถานีเฝ้าระวัง (`yellow`), เขื่อน ≥ 85%, หรือฝนสะสม 24 ชม. ≥ 35 มม. |
| `NORMAL` | **สถานการณ์ปกติ** | มีข้อมูลสดและทุกตัวชี้วัดอยู่ในเกณฑ์ปกติ |
| `UNAVAILABLE` / `UNKNOWN` | **ไม่มีข้อมูลสด** | ยังไม่ได้รับข้อมูลโทรมาตรสดจากพื้นที่นั้น |

*หมายเหตุ: ฝนสะสมเพียงอย่างเดียว (แม้ ≥ 90 มม.) จะปรับสถานะได้สูงสุดแค่ระดับ "เฝ้าระวัง" การขึ้นเตือนภัยหรือวิกฤตต้องอิงจากระดับน้ำจริงหรือสภาพเขื่อนเท่านั้น*

---

### แหล่งข้อมูลและ API Routes

| แหล่งข้อมูล | ข้อมูลที่ใช้ | สถานะ | API Endpoint |
| :--- | :--- | :---: | :--- |
| **สสน. (ThaiWater / HII)** | ระดับน้ำ (ม.รทก.), ระยะห่างตลิ่ง, % ความจุ, แนวโน้ม, ฝน 24 ชม. | `LIVE` | `/api/nationwide`, `/api/provinces`, `/api/provinces/[provinceId]` |
| **กรมชลประทาน (RID / SWOC)** | เขื่อน/อ่างเก็บน้ำขนาดใหญ่ 35 แห่ง (กักเก็บ, ไหลเข้า, ระบาย) | `LIVE` | `/api/nationwide`, `/api/insights` |
| **สำนักการระบายน้ำ กทม. (BMA DDS)** | เซนเซอร์ถนน/อุโมงค์ทางลอด กทม. & เรดาร์ฝน | `LIVE` | `/api/bkk-road-flood`, `/api/bma/radar` |
| **Air4Thai / WAQI / Open-Meteo** | ภาพรวมคุณภาพอากาศ AQI, PM2.5, สารมลพิษหลัก | `LIVE / FALLBACK` | `/api/insights` |
| **กรมควบคุมมลพิษ (PCD)** | ดัชนีคุณภาพน้ำผิวดิน (WQI) | `LIVE / STATIC` | `/api/water-toxins` |
| **Open-Meteo & RainViewer** | พยากรณ์อากาศ 7 วัน & เรดาร์ฝนเคลื่อนไหว | `LIVE` | เรียกฝั่งบริการสภาพอากาศ |
| **DOH / TMD / GISTDA** | ทางหลวงน้ำท่วม, เตือนพายุ, พื้นที่น้ำท่วมดาวเทียม | `LIVE / STATIC` | เปิดข้อมูลสดเมื่อตั้งค่า API Key |
| **กรมอุทกศาสตร์ & ปภ.** | ตารางน้ำทะเลหนุน & ทะเบียนศูนย์พักพิง | `STATIC` | ข้อมูลอ้างอิงทางการ |

*(สามารถเช็กสถานะความสดของแหล่งข้อมูลทั้งหมดแบบรวมศูนย์ได้ที่ `/api/nationwide/status`)*

---

### โครงสร้างโปรเจกต์โดยย่อ

```text
src/
├── app/
│   ├── api/                    # Route handlers (nationwide, provinces, insights, bkk-road-flood, radar, water-toxins)
│   ├── area/                   # หน้ารายละเอียดระดับพื้นที่
│   └── page.tsx                # หน้าหลัก (Map + Quick Insights + Bottom Sheet)
├── components/
│   ├── Dashboard/              # MetricBanner, MobileDashboardBottomSheet, ProvinceStatusCard, QuickInsightsPanel
│   ├── Emergency/              # EmergencyDrawer (1784 / 1669 / 1460)
│   ├── Feed/                   # TelemetryStationFeedList
│   ├── Filters/                # TelemetryFilterBar
│   ├── Map/                    # TelemetryMap (2D), TelemetryMap3D (MapLibre), ToxinContaminationMap, RadarAnimationPlayer
│   ├── Navbar/                 # TelemetryNavbar, ApiStatusMenu
│   ├── Radar/                  # BmaRadarModal
│   ├── ReportDrawer/           # TelemetryDetailDrawer (Station, Road, Dam, Flash Flood, Shelter)
│   └── Weather/                # WeatherForecastModal, WeatherQuickWidget
├── data/                       # GeoJSON, รายชื่อจังหวัด, โปรไฟล์เซนเซอร์ กทม., PCD WQI snapshot, เบอร์ฉุกเฉิน
├── lib/
│   ├── aggregation/            # nationwide.ts, province-status.ts
│   ├── cache/                  # server-cache.ts
│   ├── format/                 # bangkok-time.ts
│   └── providers/              # thaiwater, rid, bkk-road-flood, bma, air4thai, insights, pcd-wqi, openmeteo, rainviewer, ...
└── types/                      # telemetry, bkk-road-flood, insights, toxin, weather
```

---

### การติดตั้งและรันบนเครื่องพัฒนา (Local Setup)

```bash
# 1. คัดลอกโปรเจกต์
git clone https://github.com/Noobmaster-3443/Thailand-Flood-Tracker.git
cd Thailand-Flood-Tracker

# 2. ติดตั้งแพ็กเกจ
npm install

# 3. เริ่มต้นเซิร์ฟเวอร์พัฒนา
npm run dev
```

เปิดเบราว์เซอร์ที่ `http://localhost:3000`

```bash
npm run build   # Build สำหรับ Production
npm run start   # รัน Production Server
npm run lint    # ตรวจสอบโค้ดด้วย ESLint
```

*(ระบบรันได้ทันทีโดยไม่ต้องใส่ Environment Variables แต่หากมีคีย์ของ TMD / GISTDA / DOH สามารถคัดลอก `.env.example` เป็น `.env.local` เพื่อเปิดดึงข้อมูลสดเพิ่มเติมได้)*

---

### ข้อจำกัดและสายด่วนฉุกเฉิน

- ข้อมูลทั้งหมดใช้เพื่อติดตามสถานการณ์เบื้องต้นเท่านั้น **มิใช่ประกาศแจ้งเตือนภัยอย่างเป็นทางการ**
- โปรดยึดประกาศจาก ปภ., สำนักการระบายน้ำ กทม., กรมชลประทาน, กรมอุตุนิยมวิทยา และหน่วยงานในพื้นที่เป็นหลัก
- **สายด่วนนิรภัย (ปภ.):** `1784` &nbsp;|&nbsp; **เจ็บป่วยฉุกเฉิน (กู้ชีพ):** `1669` &nbsp;|&nbsp; **สายด่วนกรมชลประทาน:** `1460`

---

<a id="en"></a>
## English

### About the Project & Objectives

**Thailand Flood Tracker** is a full-stack web application aggregating hydrological telemetry, rainfall, major reservoir storage, Bangkok road flood sensors, animated rain radar, surface water quality (WQI), and air quality (AQI / PM2.5) across all **77 provinces of Thailand** on synchronized **2D & 3D terrain** maps alongside a **Quick Overview (Bento)** dashboard.

Started as a vocational certificate project (ปวช.) to unify fragmented government water portals, **v2.0** focuses on four pillars:

1. **Unified Situational View** — Water levels, rain, 35 major dams, BMA road sensors, radar, forecasts, storms, WQI, and AQI in one responsive app.
2. **Plain-Language, Calibrated Alerts** — Leads with bank clearance, capacity percentage, remaining reservoir storage, and localized watches (`เฝ้าระวังเฉพาะจุด`) instead of raw `ม.รทก.` datums or false province-wide alarms.
3. **Resilience & Provenance** — Honest freshness tags (`LIVE`, `STALE`, `STATIC`, `UNAVAILABLE`), `Promise.allSettled` failure isolation, per-provider server caching, and automatic fallbacks (e.g., Air4Thai → WAQI → Open-Meteo).
4. **Mobile-First Utility** — 3-state bottom sheet briefing, compact popups that avoid covering map controls, and one-tap hotlines (`1784` / `1669` / `1460`).

Live Website: **[https://thailand-flood-tracker.vercel.app](https://thailand-flood-tracker.vercel.app)**

---

### System Architecture

```mermaid
flowchart LR
    subgraph Sources["Open Data & Fallbacks"]
        TW["HII ThaiWater<br/>(77 Provinces)"]
        RID["RID<br/>(35 Major Dams)"]
        BMA["BMA DDS<br/>(Road Sensors & Radar)"]
        PCD["PCD<br/>(Water Quality WQI)"]
        AIR["Air4Thai → WAQI<br/>→ Open-Meteo PM2.5"]
        WX["Open-Meteo &<br/>RainViewer"]
    end

    subgraph Backend["Next.js 15 Server API (Vercel sin1)"]
        CACHE["Server Cache<br/>(Per-Provider TTL)"]
        AGG["Aggregation &<br/>Outlier / Datum Engine"]
        RULES["Province Status &<br/>Insights Engine"]
    end

    subgraph UI["Client UI (React 19 + Tailwind)"]
        OVERVIEW["Quick Insights<br/>Bento Dashboard"]
        MAP2D["2D Map<br/>(Leaflet + Cluster + Rivers)"]
        MAP3D["3D Terrain Map<br/>(MapLibre GL)"]
        WQI["Water Quality Map<br/>(PCD WQI)"]
        SHEET["Mobile Briefing<br/>& Detail Drawers"]
    end

    Sources --> CACHE --> AGG --> RULES
    RULES --> OVERVIEW
    RULES --> MAP2D
    RULES --> MAP3D
    RULES --> WQI
    RULES --> SHEET
```

---

### Key Milestones & Updates (PR #31 → PR #75)

- **Data Expansion & 3D Mapping (PR #31–#60):**
  - **BMA Road Flood Command Center (PR #31–#34, #57):** District filtering, sensor profile metadata (`bma-sensor-profiles.json`), and hardened blocking server cache.
  - **3D Terrain & River Networks (PR #35–#44):** Synchronized MapLibre GL 3D terrain (`TelemetryMap3D.tsx`) with major/tributary river GeoJSON overlays.
  - **Alert Calibration & Human-Friendly Copy (PR #45–#52):** Proper Bangkok `เขต`/`แขวง` prefixes, localized warning calibration, and calm `lucide-react` iconography.
  - **WQI & Radar Polish (PR #53–#54):** Collapsible WQI bottom sheet on mobile and quick-close radar player controls.
  - **Quick Insights Bento Dashboard (PR #55–#56):** Added `/api/insights` covering active storms, 4 major Chao Phraya dams, 3-day rain risk, drought watch, outlier filtering, and unit fixes.
  - **AQI / PM2.5 Overview with Real-Station Fallbacks (PR #58–#60):** Added `air4thai.ts` with dominant pollutant summaries, WAQI real-station fallback (keeping US AQI distinct from `µg/m³`), and Open-Meteo PM2.5 fallback.
- **UI/UX Redesign & Telemetry Clarity (PR #61–#75):**
  - **Filter Menu & Map Layers Panel (PR #61–#64):** Structured filter card, segmented basemap switcher, tactile switches, anchored popover, and click-outside/Escape dismissal.
  - **Mobile Header & Legend (PR #65–#66):** Cleaner mobile top bar and severity-ramp legend with tabular depth rows.
  - **Focal-Metric Popups & Mobile Briefing (PR #67–#71):** Redesigned BMA/station popups, hero verdict band, vertical status ledger, and 2-row symmetric mobile filter bar.
  - **Water-Level Clarity Pass (PR #72–#74):** Bank clearance lead metric, river capacity bar, trend delta (`↗/↘/→` with `>= 1 m` meter formatting and `>= 2 m*` jump flagging), datum notes, amber low-water distinction, compact mobile popups (`236–256px`), and consistent `น้ำมาก / เฝ้าระวัง` wording.
  - **Dam UI Redesign (PR #75 — `ui/dam-card-and-drawer-redesign`):** Unified `dam.severity` coloring across markers/popups/drawer (fixing the `>=85`/`>=95` mismatch), compact dam popup with `80%`/`90%` ticks & net daily flow, Hero Reservoir Gauge Detail Drawer with proportional Inflow vs Outflow balance bar, and fixed UTC-parsed `07:00:00` date bug.

---

### Local Development Setup

```bash
git clone https://github.com/Noobmaster-3443/Thailand-Flood-Tracker.git
cd Thailand-Flood-Tracker
npm install
npm run dev
```

Visit `http://localhost:3000`. Optional keys (`TMD_API_UID`, `TMD_API_KEY`, `GISTDA_API_KEY`, `GISTDA_API_URL`, `DOH_API_URL`) can be added in `.env.local` using `.env.example`.

---

### Tech Stack & Credits

- **Core:** Next.js `15.5.28`, React `19.0.0`, TypeScript `5.6.3`, Tailwind CSS `3.4.14`, Lucide React `0.453.0`
- **Maps:** Leaflet `1.9.4`, Leaflet.markercluster `1.5.3`, MapLibre GL `6.19.0`
- **Hosting:** Vercel (`sin1` Singapore region)
- **Data Credits:** [ThaiWater (HII)](https://www.thaiwater.net), [RID / SWOC](https://app.rid.go.th/reservoir), [BMA DDS](https://floodbangkok.bangkok.go.th), [Air4Thai (PCD)](https://air4thai.pcd.go.th), [WAQI](https://waqi.info), [PCD WQI](https://www.pcd.go.th), [TMD](https://www.tmd.go.th), [GISTDA](https://disaster.gistda.or.th), [DOH](https://www.doh.go.th), [Royal Thai Navy Hydrographic Dept.](https://www.navy.mi.th/hydro), [DDPM](https://www.disaster.go.th), [Open-Meteo](https://open-meteo.com), and [RainViewer](https://www.rainviewer.com).

> **Disclaimer:** For preliminary situational awareness only — **not** an official government warning system. In emergencies in Thailand, call **1784** (DDPM), **1669** (EMS), or **1460** (RID).
