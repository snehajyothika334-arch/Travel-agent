// Utility helpers for TravelMart AI (INR currency, date math, validation, storage)

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatINR(amount) {
  const safe = Number.isFinite(Number(amount)) ? Math.round(Number(amount)) : 0;
  return inrFormatter.format(safe);
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function toISODate(date) {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(isoDate, days) {
  const base = isoDate ? new Date(`${isoDate}T00:00:00`) : new Date();
  base.setDate(base.getDate() + days);
  return toISODate(base);
}

export function getTodayISO() {
  return toISODate(new Date());
}

export function getDefaultDates() {
  const today = getTodayISO();
  return {
    checkIn: addDays(today, 10),
    checkOut: addDays(today, 13),
  };
}

export function nightsBetween(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(`${checkIn}T00:00:00`);
  const end = new Date(`${checkOut}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
}

export function validateStayDates(checkIn, checkOut) {
  const today = getTodayISO();
  if (!checkIn) return 'Please select a check-in date.';
  if (!checkOut) return 'Please select a check-out date.';
  if (checkIn < today) return 'Check-in date cannot be in the past.';
  const nights = nightsBetween(checkIn, checkOut);
  if (nights <= 0) return 'Check-out date must be at least 1 night after check-in.';
  if (nights > 30) return 'Demo stays are limited to 30 nights per booking.';
  return null;
}

export function formatDateReadable(isoDate) {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateRange(checkIn, checkOut) {
  const nights = nightsBetween(checkIn, checkOut);
  if (!checkIn || !checkOut || nights <= 0) return 'Select valid dates';
  return `${formatDateReadable(checkIn)} – ${formatDateReadable(checkOut)} (${nights} ${nights === 1 ? 'night' : 'nights'})`;
}

/**
 * Computes transparent Indian Rupee pricing breakdown.
 * Standard Indian hotel GST slabs: 12% up to ₹7,500/night, 18% above ₹7,500/night.
 */
export function calculateStayPricing(nightlyRate, nights, rooms = 1) {
  const safeNightly = Math.max(0, Math.round(Number(nightlyRate) || 0));
  const safeNights = Math.max(1, Math.round(Number(nights) || 1));
  const safeRooms = Math.max(1, Math.round(Number(rooms) || 1));

  const roomCost = safeNightly * safeNights * safeRooms;
  const gstRate = safeNightly <= 7500 ? 0.12 : 0.18;
  const gstPercent = Math.round(gstRate * 100);
  const taxes = Math.round(roomCost * gstRate);
  const convenienceFee = 350 * safeRooms;
  const total = roomCost + taxes + convenienceFee;

  return {
    nightlyRate: safeNightly,
    nights: safeNights,
    rooms: safeRooms,
    roomCost,
    gstRate,
    gstPercent,
    taxes,
    convenienceFee,
    total,
  };
}

export function loadJSON(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function saveJSON(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in demo mode
  }
}

export function generateBookingId() {
  const num = Math.floor(10000 + Math.random() * 89999);
  return `TM-DEMO-${num}`;
}
