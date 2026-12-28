
import React, { useRef, useState } from 'react';
import { StudentResult, School } from '../../types';
import { Download, Printer } from '../icons';

interface ResultCardProps {
  result: StudentResult;
  school: School;
}

const ResultCard: React.FC<ResultCardProps> = ({ result, school }) => {
  const marksheetRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);


  // Always drawn at desktop width on a copy, so the PDF from a phone is the same A4 page as from a laptop.
  const handleDownloadPDF = async () => {
    if (!marksheetRef.current) return;
    setBusy(true);
    // html2canvas measures text with a test image; Tailwind makes images blocks, which pushed every line too low.
    const fix = document.head.appendChild(Object.assign(document.createElement('style'), { textContent: 'body > div > img { display: inline !important; }' }));
    try {
      const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
      const words: { text: string; x: number; y: number; w: number; h: number }[] = [];
      const canvas = await html2canvas(marksheetRef.current, { scale: 2, useCORS: true, logging: false, backgroundColor: '#ffffff', windowWidth: 1280,
        onclone: (_doc, el) => { Object.assign(el.style, { width: '900px', maxWidth: 'none', boxShadow: 'none', border: 'none', minHeight: '1272px' }); let p = el.parentElement; while (p) { p.style.maxWidth = 'none'; p.style.overflow = 'visible'; p = p.parentElement; }
          const doc = el.ownerDocument, box = el.getBoundingClientRect(), walk = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = doc.createRange();
          while (walk.nextNode()) for (const m of walk.currentNode.nodeValue!.matchAll(/\S+/g)) {
            range.setStart(walk.currentNode, m.index); range.setEnd(walk.currentNode, m.index + m[0].length);
            const r = range.getBoundingClientRect(); words.push({ text: m[0], x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height });
          } } });
      const pdf = new jsPDF('p', 'mm', 'a4'), ratio = Math.min(210 / canvas.width, 297 / canvas.height);
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', (210 - canvas.width * ratio) / 2, 0, canvas.width * ratio, canvas.height * ratio);
      // The page is a picture, so the same words go on it unseen, to select and search. shortcut: English letters only, Nepali needs a font inside the PDF
      const mm = ratio * 2, left = (210 - canvas.width * ratio) / 2;
      for (const { text, x, y, w, h } of words) if (w && /^[ -~]+$/.test(text)) {
        pdf.setFontSize(h / 1.7 * mm * 72 / 25.4); // a line of this font is 1.7 times its size
        pdf.text(`${text} `, left + x * mm, (y + h * 0.6) * mm, { renderingMode: 'invisible', horizontalScale: w * mm / pdf.getTextWidth(text) });
      }
      pdf.save(`${result.name || result.roll} ${result.examType}.pdf`.replace(/[\\/:*?"<>|]+/g, ' '));
    } catch (err) { console.error(err); alert('The PDF could not be made. Please use Print and choose Save as PDF.'); }
    fix.remove();
    setBusy(false);
  };

  // Filter keys: Exclude 'total', 'rank', AND empty marks
  const subjectKeys = Object.keys(result.marks).filter(k => {
      if (k === 'total' || k === 'rank') return false;
      const val = result.marks[k];
      if (val === null || val === undefined) return false;
      if (typeof val === 'string' && val.trim() === '') return false;
      return true;
  });

  const optional = new Set((school.optionalSubjects?.[result.class] || []).map((x) => x.toLowerCase()));
  const many = subjectKeys.length > 7 ? 'md:!py-1.5' : 'md:!py-2.5';
  const hasCustomBg = school.marksheetTemplate === 'CUSTOM' && school.customTemplateUrl;

  return (
    <div className="flex flex-col items-center w-full max-w-4xl mx-auto relative print-flat">
      <div className="flex flex-wrap items-center gap-3 mb-4 md:mb-6 w-full no-print">
        <h2 className="text-2xl font-medium w-full sm:w-auto sm:mr-auto">Marksheet</h2>
        <button onClick={handleDownloadPDF} disabled={busy} className="btn">
          <Download size={18} strokeWidth={1.5} /> {busy ? 'Making PDF…' : 'Download PDF'}
        </button>
        <button onClick={() => window.print()} className="btn btn-quiet">
          <Printer size={18} strokeWidth={1.5} /> Print
        </button>
      </div>
      <div 
        ref={marksheetRef}
        className="sheet bg-white w-full p-4 md:p-14 border border-gray-300 relative text-gray-800 flex flex-col"
      >
        {/* a border, because html2canvas does not draw outlines */}
        {school.marksheetTemplate === 'FORMAL' && <div className="absolute inset-1 border-2 md:inset-[10px] md:border-4 pointer-events-none" style={{ borderColor: school.themeColor }} />}
        {hasCustomBg && (
             <div className="absolute inset-0 z-0">
                 <img src={school.customTemplateUrl} className="w-full h-full object-cover" alt="Background Template" />
             </div>
        )}

        <div className="sheet-in relative z-10 flex flex-col flex-grow" style={{ '--fit': Math.min(1, 1 / (1 + (subjectKeys.length - 8) * 0.03)) } as React.CSSProperties}>
            {!hasCustomBg && school.logoUrl && (
                <div className="absolute inset-0 flex items-center justify-center opacity-[0.04] pointer-events-none">
                    <img src={school.logoUrl} alt="Watermark" className="w-2/3 grayscale object-contain" />
                </div>
            )}
            <div className={`flex flex-col items-center mb-5 md:mb-6 pb-4 relative z-10 ${!hasCustomBg ? 'border-b-2 md:border-b-4 border-double border-gray-800' : ''}`} style={school.marksheetTemplate === 'MODERN' ? { borderColor: school.themeColor, borderStyle: 'solid' } : undefined}>
                <div className="flex flex-col md:flex-row items-center gap-2 md:gap-6 w-full justify-center mb-3 md:mb-4">
                    {school.logoUrl && (
                        <img src={school.logoUrl} alt="Logo" className="h-16 w-16 md:h-28 md:w-28 object-contain" />
                    )}
                    <div className="text-center" style={{ color: school.themeColor }}>
                        <p className="text-2xl md:text-4xl font-semibold leading-tight px-4">{school.name}</p>
                        <p className="text-gray-600 text-sm md:text-lg mt-1">{[school.address, school.district].filter(Boolean).join(', ')}</p>
                        {school.phone && <p className="text-xs md:text-sm text-gray-500 mt-1">Tel: {school.phone}</p>}
                    </div>
                </div>
                
                <p className="text-base md:text-xl font-semibold text-gray-900">{result.examType} marksheet</p>
            </div>
            <div className={`mb-4 md:mb-6 py-1 relative z-10 ${hasCustomBg ? 'bg-white/80 px-3' : ''}`}>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-y-2 md:gap-y-6 gap-x-2 md:gap-x-8 text-xs md:text-sm">
                    <div>
                        <span className="text-gray-500 block text-xs md:text-sm mb-0.5">Student name</span>
                        <span className="font-semibold text-gray-900 text-base md:text-lg">{result.name}</span>
                    </div>
                    <div>
                        <span className="text-gray-500 block text-xs md:text-sm mb-0.5">Roll number</span>
                        <span className="font-semibold text-gray-900 text-base md:text-lg">{result.roll}</span>
                    </div>
                    <div>
                        <span className="text-gray-500 block text-xs md:text-sm mb-0.5">Class</span>
                        <span className="font-semibold text-gray-900 text-base md:text-lg">{result.class} {result.section && `(${result.section})`}</span>
                    </div>
                    <div>
                        <span className="text-gray-500 block text-xs md:text-sm mb-0.5">Date of birth</span>
                        <span className="font-semibold text-gray-900 text-base md:text-lg">{result.dob}</span>
                    </div>
                </div>
            </div>

            {/* Marks Table - Responsive Overflow for long subjects */}
            <div className={`mb-5 md:mb-6 relative z-10 overflow-x-auto ${hasCustomBg ? 'bg-white/60' : ''}`}>
                <table className="w-full text-xs md:text-sm border-collapse border border-gray-300 min-w-full">
                    <thead>
                        <tr className="bg-gray-100 text-gray-800 font-semibold text-xs md:text-sm">
                            <th className="px-1 py-2 md:px-4 md:py-3 border border-gray-300 w-8 md:w-16 text-center">SN</th>
                            <th className="px-2 py-2 md:px-4 md:py-3 border border-gray-300 text-left min-w-[100px]">Subjects</th>
                            <th className="px-1 py-2 md:px-4 md:py-3 border border-gray-300 text-center w-8 md:w-24">
                                <span className="md:hidden">FM</span><span className="hidden md:inline">Full marks</span>
                            </th>
                            <th className="px-1 py-2 md:px-4 md:py-3 border border-gray-300 text-center w-8 md:w-24">
                                <span className="md:hidden">PM</span><span className="hidden md:inline">Pass marks</span>
                            </th>
                            <th className="px-1 py-2 md:px-4 md:py-3 border border-gray-300 text-center w-10 md:w-32">
                                <span className="md:hidden">Obt</span><span className="hidden md:inline">Obtained</span>
                            </th>
                            <th className="px-1 py-2 md:px-4 md:py-3 border border-gray-300 text-center w-8 md:w-24">
                                <span className="md:hidden">Grd</span><span className="hidden md:inline">Grade</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {subjectKeys.map((subject, idx) => {
                            const marks = result.marks[subject];
                            const strMarks = String(marks).toUpperCase();
                            const isAbs = strMarks === 'ABS' || strMarks === 'A';
                            const isFailChar = strMarks === 'F';
                            
                            let numMarks = 0;
                            if (typeof marks === 'number') numMarks = marks;
                            else if (!isNaN(parseFloat(strMarks))) numMarks = parseFloat(strMarks);

                            const isFail = isFailChar || isAbs || numMarks < result.passMarks;
                            const share = (numMarks / result.fullMarks) * 100;

                            return (
                            <tr key={idx} className={idx % 2 === 0 ? 'bg-white/80' : 'bg-gray-50/80'}>
                                <td className={`px-1 py-1.5 md:px-4 ${many} text-center border border-gray-300 text-gray-500`}>{idx + 1}</td>
                                <td className={`px-2 py-1.5 md:px-4 ${many} font-medium text-gray-800 border border-gray-300`}>{subject}{optional.has(subject.toLowerCase()) && <span className="text-gray-500"> (Optional)</span>}</td>
                                <td className={`px-1 py-1.5 md:px-4 ${many} text-center border border-gray-300 text-gray-500`}>{result.fullMarks}</td>
                                <td className={`px-1 py-1.5 md:px-4 ${many} text-center border border-gray-300 text-gray-500`}>{result.passMarks}</td>
                                <td className={`px-1 py-1.5 md:px-4 ${many} text-center border border-gray-300 font-semibold ${isFail ? 'text-red-600' : 'text-gray-800'}`}>
                                    {isAbs ? 'ABS' : marks}
                                </td>
                                <td className={`px-1 py-1.5 md:px-4 ${many} text-center border border-gray-300 font-semibold ${isFail ? 'text-red-600' : 'text-gray-700'}`}>
                                    {isAbs ? 'ABS' :
                                     isFail ? 'F' :
                                     share >= 90 ? 'A+' : 
                                     share >= 80 ? 'A' :
                                     share >= 70 ? 'B+' :
                                     share >= 60 ? 'B' :
                                     share >= 50 ? 'C+' :
                                     share >= 40 ? 'C' : 'D'}
                                </td>
                            </tr>
                        )})}
                    </tbody>
                    <tfoot className="bg-gray-100 font-semibold text-gray-900 border-t-2 border-gray-400">
                        <tr>
                            <td colSpan={4} className="px-2 py-2 md:px-4 md:py-4 text-right border border-gray-300 text-xs md:text-base">Grand total</td>
                            <td className="px-1 py-2 md:px-4 md:py-4 text-center border border-gray-300 text-sm md:text-lg">{result.totalMarks}</td>
                            <td className="px-1 py-2 md:px-4 md:py-4 text-center border border-gray-300 text-xs md:text-base">
                                 {result.percentage.toFixed(2)}%
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </div>

            {/* Footer Summary: one ruled row, the result first */}
            <div className={`grid grid-cols-3 border-y-2 border-gray-800 mb-8 relative z-10 ${hasCustomBg ? 'bg-white/90' : ''}`}>
                {[['Result', result.status], ['Position', `${result.rank} / ${result.classTotal}`], ['Percent', `${result.percentage.toFixed(2)}%`]].map(([name, value], i) => (
                    <div key={name} className={`py-2 md:py-4 px-2 md:px-4 ${i ? 'border-l border-gray-300' : ''}`}>
                        <span className="block text-xs md:text-sm text-gray-500">{name}</span>
                        <span className={`block text-lg md:text-3xl font-semibold tabular-nums ${i ? 'text-gray-900' : value === 'PASS' ? 'text-green-700' : 'text-red-700'}`}>{value}</span>
                    </div>
                ))}
            </div>
            <div className="mt-auto flex justify-between items-end px-2 md:px-8 relative z-10 pb-4">
                <div className="text-center relative">
                     <div className="w-20 md:w-40 border-b md:border-b-2 border-gray-800 mb-1 md:mb-2"></div>
                     <p className="text-xs md:text-sm font-semibold text-gray-700">Class teacher</p>
                     {/* hangs below, so both signature lines stay level */}
                     <p className="text-[10px] md:text-xs text-gray-500 mt-0.5 absolute top-full left-1/2 -translate-x-1/2 whitespace-nowrap">Date: {new Date(result.uploadedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kathmandu' })}</p>
                </div>
                
                <div className="text-center flex flex-col items-center relative">
                    {school.stampUrl ? (
                        <img src={school.stampUrl} alt="Stamp" className="h-16 w-16 md:h-24 md:w-24 object-contain mb-[-20px] md:mb-[-30px] opacity-90 rotate-[-12deg]" />
                    ) : null}
                </div>

                <div className="text-center flex flex-col items-center">
                    {school.principalSignatureUrl ? (
                        <img src={school.principalSignatureUrl} alt="Sign" className="max-h-10 md:max-h-14 max-w-[6rem] md:max-w-[10rem] object-contain mb-[-5px] md:mb-[-8px]" />
                    ) : (
                        <div className="h-8 md:h-12"></div>
                    )}
                     <div className="w-20 md:w-40 border-b md:border-b-2 border-gray-800 mb-1 md:mb-2"></div>
                     <p className="text-xs md:text-sm font-semibold text-gray-700">Principal</p>
                </div>
            </div>
            
            <div className="mt-4 text-center text-xs text-gray-500 border-t pt-2">
                ABS means absent. F means below the pass marks. Powered by ResultPublish.
            </div>
        </div>
      </div>
    </div>
  );
};

export default ResultCard;
