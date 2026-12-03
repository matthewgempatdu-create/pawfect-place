import { apiRequest } from "./apiService";

export const PERIOD_OPTIONS = [
  ["today", "Today"],
  ["week", "This Week"],
  ["month", "This Month"],
  ["year", "This Year"],
  ["custom", "Custom Range"],
];

export function validateCustomRange(start, end) {
  if (!start || !end) return "Please choose both a start date and an end date.";
  if (start < "1900-01-01" || end > "2100-12-31") return "Please enter valid dates.";
  if (start > end) return "The start date must be on or before the end date.";
  return "";
}

export function fetchReport({ period, start, end }) {
  const params = new URLSearchParams({ period });

  if (period === "custom") {
    params.set("start", start);
    params.set("end", end);
  }

  return apiRequest(`/admin/reports?${params.toString()}`);
}

function csvCell(value) {
  let text = value === null || value === undefined ? "" : String(value);

  // Stop spreadsheet apps from running text that starts like a formula
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }

  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function percent(count, total) {
  return total ? `${Math.round((count / total) * 100)}%` : "0%";
}

export function buildReportCsv(report) {
  const { period, adoptions, applications, inventory, medical } = report;
  const current = inventory.current;

  const rows = [
    ["Pawfect Place - Reports"],
    ["Period", period.label],
    ["From", period.start],
    ["To", period.end],
    ["Generated", report.generatedAt],
    [],

    ["ADOPTION REPORTS (selected period)"],
    ["Total completed adoptions (all time)", adoptions.allTime],
    ["Adoptions in selected period", adoptions.inPeriod],
    [],
    ["Animal", "Species", "Breed", "Adopter", "Adoption date", "Processed by"],
    ...adoptions.list.map((item) => [
      item.animalName,
      item.species,
      item.breed,
      item.adopterName,
      item.adoptionDate,
      item.processedBy,
    ]),
    [],

    ["APPLICATION REPORTS (applications submitted in selected period)"],
    ["Status", "Count", "Share"],
    ["Total applications", applications.total, ""],
    ["Submitted", applications.submitted, percent(applications.submitted, applications.total)],
    ["Under Review", applications.underReview, percent(applications.underReview, applications.total)],
    ["Approved", applications.approved, percent(applications.approved, applications.total)],
    ["Rejected", applications.rejected, percent(applications.rejected, applications.total)],
    ["Withdrawn", applications.withdrawn, percent(applications.withdrawn, applications.total)],
    [],

    ["ANIMAL INVENTORY REPORTS (current totals as of generation date)"],
    ["Total registered animals", current.total],
    ["Available", current.available],
    ["Pending", current.pending],
    ["Adopted", current.adopted],
    ["Unavailable", current.unavailable],
    ["Animals registered in selected period", inventory.registeredInPeriod],
    [],
    ["Species", "Total", "Available"],
    ...inventory.bySpecies.map((item) => [item.species, item.total, item.available]),
    [],

    ["MEDICAL REPORTS (selected period)"],
    ["Total medical records", medical.total],
    ["Vaccinations", medical.vaccinations],
    ["Checkups", medical.checkups],
    ["Other treatments", medical.treatments],
    [],
    ["Date", "Animal", "Category", "Record type", "Notes", "Next checkup", "Recorded by"],
    ...medical.records.map((item) => [
      item.treatmentDate,
      item.animalName,
      item.category,
      item.recordType,
      item.description,
      item.nextCheckup,
      item.recordedBy,
    ]),
  ];

  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

export function downloadCsv(filename, text) {
  const blob = new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}