'use client';

import React from 'react';
import { ExternalLink, AlertTriangle, Github, ShieldCheck } from 'lucide-react';

const DATA_SOURCES = [
  { name: 'สสน. (ThaiWater)', url: 'https://www.thaiwater.net' },
  { name: 'กรมชลประทาน', url: 'https://app.rid.go.th/reservoir' },
  { name: 'สำนักการระบายน้ำ กทม.', url: 'https://dds.bangkok.go.th' },
  { name: 'กรมทางหลวง', url: 'https://hdms.doh.go.th' },
  { name: 'กรมอุตุนิยมวิทยา', url: 'https://www.tmd.go.th' },
  { name: 'กรมอุทกศาสตร์ กองทัพเรือ', url: 'https://www.hydro.navy.mi.th' },
  { name: 'GISTDA', url: 'https://flood.gistda.or.th' },
  { name: 'กรมควบคุมมลพิษ (Air4Thai)', url: 'https://air4thai.pcd.go.th' },
  { name: 'Open-Meteo', url: 'https://open-meteo.com' },
  { name: 'RainViewer', url: 'https://www.rainviewer.com' },
  { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org' },
];

export const AppFooter: React.FC = () => {
  return (
    <footer className="w-full border-t border-slate-200/90 bg-white/90 text-slate-600 font-sans mt-6">
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-4">
        {/* Data Sources */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <ShieldCheck className="w-4 h-4 text-blue-600 flex-shrink-0" />
            <span>แหล่งข้อมูลเปิดและเครดิตหน่วยงาน</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {DATA_SOURCES.map((src) => (
              <a
                key={src.name}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-blue-50 text-[11px] font-medium text-slate-700 hover:text-blue-700 border border-slate-200/80 transition-colors"
              >
                <span>{src.name}</span>
                <ExternalLink className="w-2.5 h-2.5 text-slate-400" />
              </a>
            ))}
          </div>
        </div>

        {/* Disclaimer & Contact */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-[11px] leading-relaxed">
          <div className="flex items-start gap-2 text-slate-500 max-w-2xl">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
            <p>
              ข้อมูลในระบบนี้รวบรวมจากข้อมูลเปิดภาครัฐเพื่อใช้ติดตามสถานการณ์เบื้องต้นเท่านั้น
              อาจมีความล่าช้าหรือคลาดเคลื่อนจากข้อจำกัดของเซนเซอร์และระบบต้นทาง
              โปรดยึดประกาศอย่างเป็นทางการจากหน่วยงานที่เกี่ยวข้องเป็นหลัก
              กรณีฉุกเฉินติดต่อสายด่วน ปภ. <strong className="text-slate-700">1784</strong> หรือ <strong className="text-slate-700">1669</strong> (โทรฟรี 24 ชม.)
            </p>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <a
              href="https://github.com/Noobmaster-3443/Thailand-Flood-Tracker/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
            >
              <Github className="w-3.5 h-3.5" />
              <span>แจ้งปัญหา / ติดต่อ (GitHub Issues)</span>
            </a>
          </div>
        </div>

        <div className="text-[10.5px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <span>Thailand Flood Tracker • ระบบติดตามสถานการณ์น้ำ 77 จังหวัด</span>
          <span>พัฒนาเพื่อประโยชน์สาธารณะจากข้อมูลเปิด</span>
        </div>
      </div>
    </footer>
  );
};
