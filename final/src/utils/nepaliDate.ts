export interface NepaliDateInfo {
  year: number;
  monthIndex: number; // 0-11
  monthNumber: number; // 1-12
  monthName: string;
  monthNepali: string;
  day: number;
  weekdayEn: string;
  weekdayNp: string;
  formattedIso: string; // YYYY-MM-DD
  formattedFull: string; // e.g. "19 Mangsir 2083 BS"
  timeFormatted: string; // e.g. "09:45:12 AM"
}

export const BS_MONTHS_EN = [
  'Baisakh',
  'Jestha',
  'Asar',
  'Shrawan',
  'Bhadra',
  'Ashwin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
] as const;

export const BS_MONTHS_NP = [
  'वैशाख',
  'जेठ',
  'असार',
  'श्रावण',
  'भदौ',
  'असोज',
  'कार्तिक',
  'मंसिर',
  'पुष',
  'माघ',
  'फाल्गुन',
  'चैत्र',
] as const;

const WEEKDAYS_EN = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const WEEKDAYS_NP = [
  'आइतबार',
  'सोमबार',
  'मंगलबार',
  'बुधबार',
  'बिहिबार',
  'शुक्रबार',
  'शनिबार',
] as const;

/**
 * Verified Bikram Sambat month lengths (Baisakh..Chaitra)
 * Anchor: 2082 Baisakh 1 = 2025-04-14 AD
 */
const BS_CALENDAR_DATA: Record<number, number[]> = {
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 365 days -> 2083 Baisakh 1 = 2026-04-14
  2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 365 days -> 2084 Baisakh 1 = 2027-04-14
  2084: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 31], // 366 days -> 2085 Baisakh 1 = 2028-04-13
  2085: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30], // 365 days fallback
};

// Anchor in UTC milliseconds at midnight UTC for 2025-04-14 (which is 2082-01-01 BS)
const ANCHOR_AD_UTC = Date.UTC(2025, 3, 14);
const ANCHOR_BS_YEAR = 2082;

export function getKathmanduDateParts(now: Date = new Date()): {
  adYear: number;
  adMonth: number;
  adDay: number;
  weekdayIndex: number;
  timeFormatted: string;
} {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const parts = formatter.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '';

  const adYear = parseInt(get('year'), 10);
  const adMonth = parseInt(get('month'), 10);
  const adDay = parseInt(get('day'), 10);
  const weekdayShort = get('weekday');
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const weekdayIndex = weekdayMap[weekdayShort] ?? now.getDay();
  const hour = get('hour');
  const minute = get('minute');
  const second = get('second');
  const dayPeriod = get('dayPeriod');

  return {
    adYear,
    adMonth,
    adDay,
    weekdayIndex,
    timeFormatted: `${hour}:${minute}:${second} ${dayPeriod}`,
  };
}

export function getCurrentNepaliDateTime(now: Date = new Date()): NepaliDateInfo {
  const { adYear, adMonth, adDay, weekdayIndex, timeFormatted } = getKathmanduDateParts(now);
  const targetUtc = Date.UTC(adYear, adMonth - 1, adDay);
  let daysRemaining = Math.floor((targetUtc - ANCHOR_AD_UTC) / 86400000);

  let bsYear = ANCHOR_BS_YEAR;
  let bsMonthIdx = 0;
  let bsDay = 1;

  if (daysRemaining >= 0) {
    while (true) {
      const months = BS_CALENDAR_DATA[bsYear] || BS_CALENDAR_DATA[2083];
      const daysInYear = months.reduce((a, b) => a + b, 0);
      if (daysRemaining < daysInYear) {
        for (let m = 0; m < 12; m++) {
          if (daysRemaining < months[m]) {
            bsMonthIdx = m;
            bsDay = daysRemaining + 1;
            break;
          }
          daysRemaining -= months[m];
        }
        break;
      }
      daysRemaining -= daysInYear;
      bsYear += 1;
    }
  } else {
    // Fallback for dates before 2025-04-14
    bsYear = 2081;
    bsMonthIdx = 11;
    bsDay = Math.max(1, 30 + daysRemaining);
  }

  const monthNumber = bsMonthIdx + 1;
  const mm = String(monthNumber).padStart(2, '0');
  const dd = String(bsDay).padStart(2, '0');

  return {
    year: bsYear,
    monthIndex: bsMonthIdx,
    monthNumber,
    monthName: BS_MONTHS_EN[bsMonthIdx],
    monthNepali: BS_MONTHS_NP[bsMonthIdx],
    day: bsDay,
    weekdayEn: WEEKDAYS_EN[weekdayIndex],
    weekdayNp: WEEKDAYS_NP[weekdayIndex],
    formattedIso: `${bsYear}-${mm}-${dd}`,
    formattedFull: `${bsDay} ${BS_MONTHS_EN[bsMonthIdx]} ${bsYear} BS`,
    timeFormatted,
  };
}

export function getBSMonthDays(year: number, monthIndex: number): number {
  const months = BS_CALENDAR_DATA[year] || BS_CALENDAR_DATA[2083];
  return months[monthIndex] ?? 30;
}
