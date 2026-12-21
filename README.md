<div align="center">
  <img src="public/logo.png" alt="Thailand Flood Tracker Logo" width="120" height="120" />

  <h1>Thailand Flood Tracker</h1>
  <p><strong>ระบบติดตามสถานการณ์น้ำและอุทกภัยทั่วประเทศไทย (77 จังหวัด)</strong></p>

  <p>
    <a href="https://thailand-flood-tracker.vercel.app">
      <img src="https://img.shields.io/badge/Live%20Demo-thailand--flood--tracker.vercel.app-0284c7?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo" />
    </a>
    <img src="https://img.shields.io/badge/Next.js-15.5-000000?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React" />
    <img src="https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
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

**Thailand Flood Tracker** เป็นเว็บแอปพลิเคชันสำหรับรวบรวม ประมวลผล และนำเสนอข้อมูลสถานการณ์น้ำทั่วประเทศไทยแบบรวมศูนย์บนแผนที่เชิงโต้ตอบทั้งแบบ **2 มิติ (2D)** และ **3 มิติภูมิประเทศ (3D Terrain)** เพื่อให้คนทั่วไปสามารถเปิดเข้ามาดูได้ทันทีว่า *"ตอนนี้แถวบ้านปลอดภัยไหม ต้องระวังจุดไหน และติดต่อขอความช่วยเหลือได้ที่ไหน"*

โครงการนี้เริ่มต้นจากโครงงานระดับประกาศนียบัตรวิชาชีพ (ปวช.) เพื่อแก้ปัญหาที่ข้อมูลด้านน้ำของภาครัฐกระจัดกระจายอยู่คนละเว็บไซต์ และถูกพัฒนาต่อยอดมาสู่ **เวอร์ชัน 2.0** โดยมีวัตถุประสงค์หลัก 4 ข้อ:

1. **รวมข้อมูลไว้ที่เดียว** — เชื่อมโยงข้อมูลระดับน้ำ ฝน เขื่อน เซนเซอร์ถนนใน กทม. เรดาร์ฝน และคุณภาพน้ำ (WQI) จากหลายหน่วยงานมาแสดงผลร่วมกัน
2. **สื่อสารแบบคนเข้าใจง่าย ไม่ทำให้ตื่นตระหนกเกินจริง** — สรุปสถานการณ์เป็นประโยคภาษาคน แยกแยะระหว่างจุดเสี่ยงเฉพาะจุดกับวิกฤตทั้งจังหวัด และแสดงเวลาแบบไทยที่อ่านง่าย (เช่น *"เมื่อ 5 นาทีที่แล้ว"*)
3. **โปร่งใสและตรวจสอบได้** — ระบุแหล่งที่มาและระดับความสดใหม่ของข้อมูลอย่างตรงไปตรงมา (`LIVE`, `STALE`, `STATIC`, `UNAVAILABLE`) ไม่ปนข้อมูลจำลองเก่าเข้ากับคำเตือนสด
4. **ใช้งานสะดวกบนมือถือ** — ออกแบบหน้าจอแบบ Mobile-First มีแถบสรุปด้านล่าง (Bottom Sheet) และปุ่มโทรฉุกเฉิน `1784` / `1669` ที่กดใช้งานได้ทันที

เข้าชมเว็บไซต์จริง: **[https://thailand-flood-tracker.vercel.app](https://thailand-flood-tracker.vercel.app)**

---

### ภาพรวมการทำงานของระบบ (Architecture)

```mermaid
flowchart LR
    subgraph Sources["แหล่งข้อมูลเปิด (Open Data)"]
        TW["สสน. ThaiWater<br/>(น้ำ/ฝน 77 จว.)"]
        RID["กรมชลประทาน<br/>(เขื่อน 35 แห่ง)"]
        BMA["สำนักการระบายน้ำ กทม.<br/>(เซนเซอร์ถนน & เรดาร์)"]
        PCD["กรมควบคุมมลพิษ<br/>(คุณภาพน้ำ WQI)"]
        WX["Open-Meteo &<br/>RainViewer"]
    end

    subgraph Backend["Next.js Server API (Vercel sin1)"]
        AGG["Aggregation &<br/>Failure Isolation<br/>(Promise.allSettled)"]
        CACHE["In-Memory Cache<br/>(TTL แยกตามแหล่ง)"]
        RULES["Province Status Engine<br/>(คำนวณเกณฑ์ + สรุปภาษาคน)"]
    end

    subgraph UI["หน้าเว็บผู้ใช้ (React 19 + Tailwind)"]
        MAP2D["แผนที่ 2D<br/>(Leaflet + Cluster)"]
        MAP3D["แผนที่ 3D Terrain<br/>(MapLibre GL)"]
        WQI["แผนที่คุณภาพน้ำ<br/>(PCD WQI)"]
        LIST["หน้ารายการ &<br/>การ์ดสรุปจังหวัด"]
    end

    Sources --> AGG --> CACHE --> RULES
    RULES --> MAP2D
    RULES --> MAP3D
    RULES --> WQI
    RULES --> LIST
```

---

### ความสามารถหลักของระบบ

| หมวดหมู่ | รายละเอียด |
| :--- | :--- |
| **แผนที่ 2D & 3D Terrain** | แผนที่ 2D ด้วย Leaflet & MarkerCluster สำหรับดู 77 จังหวัดอย่างลื่นไหล สลับเป็นโหมดภูมิประเทศ 3 มิติ (MapLibre GL) โดยซิงก์ตำแหน่งและระดับซูมกันอัตโนมัติ |
| **เซนเซอร์น้ำท่วมถนน กทม.** | ติดตามจุดตรวจวัดน้ำท่วมขังบนผิวจราจรและอุโมงค์ทางลอดของสำนักการระบายน้ำ กทม. (BMA DDS) พร้อมตัวกรองแยกตามเขต/แขวง |
| **แผนที่คุณภาพน้ำ (WQI)** | โหมดแยกเฉพาะสำหรับติดตามดัชนีคุณภาพน้ำผิวดินจากกรมควบคุมมลพิษ (PCD) ผ่าน `/api/water-toxins` พร้อมระบบ snapshot สำรอง |
| **เขื่อนและเรดาร์ฝน** | ดูปริมาณน้ำเก็บกักและอัตราไหลเข้า-ออกของเขื่อนขนาดใหญ่ 35 แห่ง (RID) พร้อมเรดาร์ฝนเคลื่อนไหว (RainViewer) และพยากรณ์อากาศ 7 วัน (Open-Meteo) |
| **ประสบการณ์แบบเป็นมิตรกับผู้ใช้** | ถอดอีโมจิส่วนเกินออกใช้ไอคอน `lucide-react` และจุดสีที่สงบสบายตา (เก็บอีโมจิไว้เฉพาะหมวดอากาศ), ปัดตัวเลขชั้นแรกให้อ่านง่าย, แสดงเวลาไทยแบบสัมพัทธ์, และป้ายคำเตือนชุดเดียวกันทั้งเว็บ |
| **ศูนย์ช่วยเหลือฉุกเฉิน** | รวมเบอร์สายด่วน ปภ. `1784` และกู้ชีพ `1669` กดโทรได้ทันที พร้อมแบนเนอร์ย้ำว่าให้ยึดประกาศทางการเป็นหลัก |

---

### สรุปพัฒนาการล่าสุด (จากระบบข้อมูล → ระบบที่คุยกับคน)

ในช่วงการพัฒนาเวอร์ชัน 2.0 เราได้ปรับปรุงทั้งความถูกต้องของข้อมูลและประสบการณ์การใช้งานอย่างต่อเนื่อง:

- **ปรับเกณฑ์คำเตือนให้สมจริง (Alert Calibration):** ไม่ตีตราทั้งจังหวัดว่า *"เสี่ยงภัยน้ำท่วมสูง"* หากมีเพียงไม่กี่จุดที่น้ำสูงและยังไม่มีน้ำล้นตลิ่ง/ฝนหนัก/เขื่อนสูง แต่จะแจ้งอย่างตรงไปตรงมาว่า **`เฝ้าระวังเฉพาะจุด (N แห่ง)`**
- **เพิ่มประโยคสรุปภาษาคน:** การ์ดจังหวัดจะสรุปสถานการณ์ 1–2 บรรทัดก่อนตัวเลขเทคนิค เช่น *"ภาพรวมส่วนใหญ่ยังปกติ แต่มี 7 จุดที่ระดับน้ำสูง ควรติดตามใกล้ชิด"* พร้อมระบุชื่อสถานที่จริงคู่กับรหัสสถานี
- **แก้ปัญหาข้อมูลขัดแย้งและคำซ้ำ:**
  - แปลงเวลาตรวจวัดเป็นเขตเวลาไทย (`Asia/Bangkok`) แบบสัมพัทธ์ เช่น `เมื่อ 12 นาทีที่แล้ว (16:00 น.)`
  - ฝน `0.0 มม.` แสดงเป็น `ไม่มีฝน (0.0 มม.)`
  - ปรับคำนำหน้าพื้นที่ กทม. เป็น `เขต` / `แขวง` ให้ถูกต้อง
  - ตัดคำซ้ำเช่น `ลุ่มน้ำลุ่มน้ำ...`, วงเล็บซ้อน และชื่อแหล่งข้อมูลซ้ำ
  - เพิ่มคำอธิบายสั้น ๆ ใต้ `% ความจุลำน้ำ` เทียบกับส่วนต่างระดับตลิ่ง
- **ลดความรกทางสายตา (Human-Friendly UI):** เปลี่ยนอีโมจิใน UI ที่ไม่ใช่หมวดอากาศทั้งหมดเป็นไอคอนเส้นบางและจุดสี ใช้ชุดคำเตือน 4 ระดับเดียวกันทั้งเว็บ (`ล้นตลิ่ง / วิกฤต`, `เตือนภัย (น้ำสูง)`, `เฝ้าระวัง`, `ปกติ`)
- **ปรับปรุง Layout และการสลับหน้า:** แก้ปุ่มควบคุมแผนที่ (`สัญลักษณ์`, `โหมด 3D`) ไม่ให้โดนแถบด้านบนบังบนจอแคบ ป้องกันแท็บ `เจ้าพระยา` โดนข้อความจำนวนจุดทับบนจอ `1440px` และคลิกดูสถานีในหน้ารายการได้โดยไม่สลับกลับไปหน้าแผนที่เอง

---

### เกณฑ์ประเมินสถานะรายจังหวัด (Province Status Logic)

ระบบคำนวณจากข้อมูลสดเท่านั้น (`data_status !== 'STATIC'`):

| ระดับสถานะ | ป้ายแสดงผล | เงื่อนไข |
| :--- | :--- | :--- |
| `CRITICAL` | **ล้นตลิ่ง / วิกฤต** | มีสถานีน้ำล้นตลิ่ง หรือทางหลวงถูกตัดขาด |
| `FLOODING` | **เสี่ยงภัยน้ำท่วมสูง** | เขื่อน ≥ 95%, มีจุดเตือนภัย ≥ 2 จุดร่วมกับฝน ≥ 35 มม., หรือมีจุดเตือนภัย ≥ 10 จุด (≥ 20% ของสถานีน้ำ) |
| `WARNING` | **เฝ้าระวังเฉพาะจุด (N แห่ง)** | ไม่มีล้นตลิ่ง แต่มีสถานีระดับน้ำสูงใกล้ตลิ่ง (≥ 85% หรือระดับ `orange`) |
| `WATCH` | **เฝ้าระวังระดับน้ำ / เฝ้าระวัง** | มีสถานีเฝ้าระวัง (`yellow`), เขื่อน ≥ 85%, หรือฝนสะสม 24 ชม. ≥ 35 มม. |
| `NORMAL` | **สถานการณ์ปกติ** | มีข้อมูลสดและทุกตัวชี้วัดอยู่ในเกณฑ์ปกติ |
| `UNAVAILABLE` / `UNKNOWN` | **ไม่มีข้อมูลสด** | ยังไม่ได้รับข้อมูลโทรมาตรสดจากพื้นที่นั้น |

*หมายเหตุ: ฝนสะสมเพียงอย่างเดียว (แม้ ≥ 90 มม.) จะปรับสถานะได้สูงสุดแค่ระดับ "เฝ้าระวัง" การขึ้นเตือนภัยหรือวิกฤตต้องอิงจากระดับน้ำจริงหรือสภาพเขื่อนเท่านั้น*

---

### แหล่งข้อมูลและ API Routes

| แหล่งข้อมูล | ข้อมูลที่ใช้ | สถานะ | API Endpoint |
| :--- | :--- | :---: | :--- |
| **สสน. (ThaiWater / HII)** | ระดับน้ำ (ม.รทก.), % ความจุลำน้ำ, ฝน 24 ชม. | `LIVE` | `/api/nationwide`, `/api/provinces` |
| **กรมชลประทาน (RID)** | เขื่อน/อ่างเก็บน้ำขนาดใหญ่ 35 แห่ง | `LIVE` | `/api/nationwide` |
| **สำนักการระบายน้ำ กทม. (BMA DDS)** | เซนเซอร์ถนน/อุโมงค์ทางลอด กทม. & เรดาร์ | `LIVE` | `/api/bkk-road-flood`, `/api/bma/radar` |
| **กรมควบคุมมลพิษ (PCD)** | ดัชนีคุณภาพน้ำผิวดิน (WQI) | `LIVE / STATIC` | `/api/water-toxins` |
| **Open-Meteo & RainViewer** | พยากรณ์อากาศ 7 วัน & เรดาร์ฝนเคลื่อนไหว | `LIVE` | เรียกฝั่งบริการสภาพอากาศ |
| **DOH / TMD / GISTDA** | ทางหลวงน้ำท่วม, เตือนพายุ, พื้นที่น้ำท่วมดาวเทียม | `LIVE / STATIC` | เปิดข้อมูลสดเมื่อตั้งค่า API Key |
| **กรมอุทกศาสตร์ & ปภ.** | ตารางน้ำทะเลหนุน & ทะเบียนศูนย์พักพิง | `STATIC` | ข้อมูลอ้างอิงทางการ |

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

คำสั่งเพิ่มเติม:
```bash
npm run build   # Build สำหรับ Production
npm run start   # รัน Production Server
npm run lint    # ตรวจสอบโค้ดด้วย ESLint
```

*(ระบบรันได้ทันทีโดยไม่ต้องใส่ Environment Variables แต่หากมีคีย์ของ TMD / GISTDA / DOH สามารถคัดลอก `.env.example` เป็น `.env.local` เพื่อเปิดดึงข้อมูลสดเพิ่มเติมได้)*

---

### ข้อจำกัดและสายด่วนฉุกเฉิน

- ข้อมูลทั้งหมดใช้เพื่อติดตามสถานการณ์เบื้องต้นเท่านั้น **มิใช่ประกาศแจ้งเตือนภัยอย่างเป็นทางการ**
- โปรดยึดประกาศจาก ปภ., สำนักการระบายน้ำ กทม., กรมอุตุนิยมวิทยา และหน่วยงานในพื้นที่เป็นหลัก
- **สายด่วนนิรภัย (ปภ.):** `1784` (โทรฟรี 24 ชม.) &nbsp;|&nbsp; **เจ็บป่วยฉุกเฉิน (กู้ชีพ):** `1669`

---

<a id="en"></a>
## English

### About the Project & Objectives

**Thailand Flood Tracker** is a full-stack web application that aggregates and visualizes hydrological telemetry, rainfall, reservoir storage, Bangkok road inundation, animated rain radar, and surface water quality (WQI) across all **77 provinces of Thailand** on an interactive **2D & 3D terrain** map.

Originally started as a vocational certificate project (ปวช.) to solve the fragmentation of public water data across government portals, it has evolved into **v2.0** with four core goals:

1. **One Unified View** — Bring together water levels, rainfall, dams, BMA road sensors, radar, and water quality into a single map and list experience.
2. **Human-Friendly & Honest Alerts** — Summarize conditions in plain Thai before showing technical metrics, avoid over-alarming whole provinces for a few localized stations, and show relative local timestamps.
3. **Resilience & Provenance** — Clearly label every source's freshness (`LIVE`, `STALE`, `STATIC`, `UNAVAILABLE`) and isolate upstream failures with `Promise.allSettled` and per-provider TTL caching.
4. **Mobile-First Utility** — Built with a 3-state bottom sheet, clean icon-based controls, and one-tap `1784` / `1669` emergency hotlines.

Live Website: **[https://thailand-flood-tracker.vercel.app](https://thailand-flood-tracker.vercel.app)**

---

### System Architecture

```mermaid
flowchart LR
    subgraph Sources["Open Data Providers"]
        TW["HII ThaiWater<br/>(77 Provinces)"]
        RID["RID<br/>(35 Major Dams)"]
        BMA["BMA DDS<br/>(Road Sensors & Radar)"]
        PCD["PCD<br/>(Water Quality WQI)"]
        WX["Open-Meteo &<br/>RainViewer"]
    end

    subgraph Backend["Next.js Server API (Vercel sin1)"]
        AGG["Parallel Fetch &<br/>Failure Isolation"]
        CACHE["In-Memory Cache<br/>(Per-Provider TTL)"]
        RULES["Province Status Engine<br/>(Calibrated Rules & Copy)"]
    end

    subgraph UI["Client UI (React 19 + Tailwind)"]
        MAP2D["2D Map<br/>(Leaflet + Cluster)"]
        MAP3D["3D Terrain Map<br/>(MapLibre GL)"]
        WQI["Water Quality Map<br/>(PCD WQI)"]
        LIST["Feed List &<br/>Province Card"]
    end

    Sources --> AGG --> CACHE --> RULES
    RULES --> MAP2D
    RULES --> MAP3D
    RULES --> WQI
    RULES --> LIST
```

---

### Core Features

- **Interactive 2D & 3D Terrain Maps:** Leaflet + MarkerCluster for fast nationwide browsing, with synchronized MapLibre GL 3D terrain toggle.
- **Bangkok Road Flood Telemetry:** Real-time monitoring of BMA DDS road and underpass flood sensors with district-level filtering.
- **Surface Water Quality Map (WQI):** Dedicated map view powered by Pollution Control Department (PCD) data via `/api/water-toxins` with resilient snapshot fallback.
- **Dams, Radar & Forecasts:** 35 major RID reservoirs, RainViewer animated radar playback, and 7-day Open-Meteo forecasts.
- **Calm, Human-Centered UI:** Non-weather emojis replaced with crisp `lucide-react` icons and color dots (weather emojis intentionally retained), rounded first-glance metrics, relative Bangkok timestamps, and consistent 4-tier wording across every view.
- **Emergency Access:** One-tap `1784` (DDPM) and `1669` (EMS) hotline actions with clear preliminary-monitoring disclaimers.

---

### Recent Development Highlights (v2.0 Clarity & UX Pass)

- **Localized Alert Calibration:** Prevents an entire province from showing *"High Flood Risk"* when only a few stations are elevated with zero bank overflow; now surfaces **`เฝ้าระวังเฉพาะจุด (N แห่ง)`** (localized watch) until broader thresholds are met.
- **Plain-Language Province Summaries:** Added concise human-readable `summaryTh` sentences and real station names alongside codes.
- **Consistency & Data Hygiene:** Fixed UTC-to-Bangkok relative timestamps (`formatRelativeBangkokTime`), changed `0.0 mm` rain label from *"light rain"* to *"no rain"*, normalized Bangkok prefixes (`เขต` / `แขวง`), removed duplicate basin/agency text, and clarified river capacity percentages relative to bank height.
- **Unified Visual Language:** Replaced cluttered emojis across navigation, filters, cards, drawers, and map legends/popups with consistent icons and a single 4-tier severity vocabulary (`red`, `orange`, `yellow`, `green`).
- **Layout Polish:** Fixed compact-viewport map control overlap, prevented `1440px` filter bar clipping, and kept List view active when opening station details.

---

### Local Development Setup

```bash
git clone https://github.com/Noobmaster-3443/Thailand-Flood-Tracker.git
cd Thailand-Flood-Tracker
npm install
npm run dev
```

Visit `http://localhost:3000`.

```bash
npm run build   # Production build
npm run start   # Start production server
npm run lint    # ESLint check
```

Optional environment variables (`TMD_API_UID`, `TMD_API_KEY`, `GISTDA_API_KEY`, `GISTDA_API_URL`, `DOH_API_URL`) can be configured in `.env.local` using `.env.example` as a template.

---

### Tech Stack & Credits

- **Core:** Next.js `15.5.28`, React `19.0.0`, TypeScript `5.6.3`, Tailwind CSS `3.4.14`, Lucide React `0.453.0`
- **Maps:** Leaflet `1.9.4`, Leaflet.markercluster `1.5.3`, MapLibre GL `6.19.0`
- **Hosting:** Vercel (`sin1` Singapore region)
- **Data Credits:** [ThaiWater (HII)](https://www.thaiwater.net), [RID](https://app.rid.go.th/reservoir), [BMA DDS](https://floodbangkok.bangkok.go.th), [PCD](https://www.pcd.go.th), [TMD](https://www.tmd.go.th), [GISTDA](https://disaster.gistda.or.th), [DOH](https://www.doh.go.th), [Royal Thai Navy Hydrographic Dept.](https://www.navy.mi.th/hydro), [DDPM](https://www.disaster.go.th), [Open-Meteo](https://open-meteo.com), and [RainViewer](https://www.rainviewer.com).

> **Disclaimer:** This project is for preliminary situational awareness only and is **not** an official government warning system. In emergencies in Thailand, call **1784** (DDPM) or **1669** (EMS).
