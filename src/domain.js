// Pure domain rules; testable without a database or HTTP server.
export const STATUSES = ['CREATED','MATCHING','HANDOVER_PENDING','ASSIGNED','IN_TRANSIT','DELIVERED','CANCELLED'];
export const SIZES = ['SMALL','MEDIUM','LARGE'];
export const key = s => s.trim().toLowerCase().replace(/\s+/g,' ');
export const canEditParcel = p => ['CREATED','MATCHING'].includes(p.status);
export const canCancelParcel = p => ['CREATED','MATCHING','HANDOVER_PENDING'].includes(p.status);
export const canTransition = (from,to) => ({CREATED:['IN_TRANSIT'],MATCHING:['IN_TRANSIT'],ASSIGNED:['IN_TRANSIT'],IN_TRANSIT:['DELIVERED']}[from] || []).includes(to);
export const parcelScope = companyId => ({ $or:[{ownerCompanyId:companyId},{assignedCompanyId:companyId}] });
export const handoverScope = companyId => ({ $or:[{senderCompanyId:companyId},{receiverCompanyId:companyId}] });
export function compatible(parcel, capacity, at = new Date()) {
  return capacity.active === true && capacity.companyId !== parcel.ownerCompanyId &&
    key(parcel.origin) === key(capacity.origin) && key(parcel.destination) === key(capacity.destination) &&
    capacity.availableSlots >= 1 && capacity.availableWeightKg >= parcel.weightKg &&
    SIZES.indexOf(capacity.maxParcelSize) >= SIZES.indexOf(parcel.size) &&
    new Date(capacity.startAt) >= at && new Date(capacity.endAt) <= new Date(parcel.deadline);
}
export function matchScore(parcel, capacity) {
  // Deterministic ranking, not a probability. Earlier completion wins; spare slots break ties.
  const hours = Math.max(0,(new Date(parcel.deadline)-new Date(capacity.endAt))/3600000);
  return Math.round(1000 * (Math.min(hours,24)/24 * 0.8 + Math.min(capacity.availableSlots,50)/50 * 0.2))/10;
}
export function csvCell(value) {
  let s = String(value ?? '');
  if (/^[\s]*[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"','""') + '"';
}
