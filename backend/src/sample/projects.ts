import type { LandUnit, Project, ProjectStatus } from "./types.js";

const LAKH = 100_000;

interface Row {
  id: string;
  code: string;
  name: string;
  type: string;
  status: ProjectStatus;
  description: string;
  location: [division: string, district: string, upazila: string, union: string, area: string, address: string, lat: number, lng: number];
  land: [area: number, unit: LandUnit, purchase: number, registration: number, development: number, ownership: string];
  /** Land, construction and additional estimates, in lakh. */
  budget: [number, number, number];
  dates: [start: string, expected: string, actual?: string];
  manager?: string;
  notes: string;
  /** Completion of each construction stage, in order. */
  stages: number[];
}

export const projectRows: Row[] = [
  {
    id: "prj-cumilla",
    code: "CUM-RES-001",
    name: "Cumilla Residential Building",
    type: "Residential",
    status: "active",
    description: "Seven-storey residential building with 24 flats, ground-floor parking and a rooftop community room.",
    location: ["Chattogram", "Cumilla", "Cumilla Adarsha Sadar", "Cumilla City Corporation", "Bagichagaon", "House 14, Bagichagaon Main Road", 23.4607, 91.1809],
    land: [18, "Decimal", 126 * LAKH, 11.34 * LAKH, 2.4 * LAKH, "Purchased from the heirs of Late Abdul Quddus; mutation completed in the company's name."],
    budget: [142, 296, 18],
    dates: ["2025-11-10", "2027-06-30"],
    manager: "emp-01",
    notes: "Construction capital released against floor castings.",
    stages: [100, 100, 100, 82, 45, 20, 18, 0, 0, 0],
  },
  {
    id: "prj-vatara",
    code: "DHK-APT-002",
    name: "Vatara Heights Apartments",
    type: "Apartment",
    status: "active",
    description: "Ten-storey apartment block with two basements, 36 units and a 40 ft road frontage.",
    location: ["Dhaka", "Dhaka", "Vatara", "Dhaka North City Corporation", "Vatara Notun Bazar", "Plot 27, Road 5, Vatara", 23.7979, 90.4246],
    land: [10, "Katha", 520 * LAKH, 46.8 * LAKH, 8 * LAKH, "Joint venture with land owner Mst. Rahela Khatun; 60:40 sharing on finished units."],
    budget: [575, 920, 45],
    dates: ["2025-09-01", "2028-03-31"],
    manager: "emp-02",
    notes: "Bank construction loan sanctioned in three tranches.",
    stages: [100, 100, 100, 38, 0, 0, 0, 0, 0, 0],
  },
  {
    id: "prj-gazipur",
    code: "GAZ-IND-003",
    name: "Sreepur Garments Factory Shed",
    type: "Industrial",
    status: "active",
    description: "Pre-engineered steel factory shed of 48,000 sq ft with a two-storey office and an effluent plant base.",
    location: ["Dhaka", "Gazipur", "Sreepur", "Telihati", "Mulaid", "Mulaid, beside Dhaka–Mymensingh Highway", 24.1986, 90.4707],
    land: [3.5, "Bigha", 210 * LAKH, 18.9 * LAKH, 12 * LAKH, "Company owned; six deeds amalgamated in 2025."],
    budget: [242, 385, 20],
    dates: ["2025-08-15", "2026-12-15"],
    manager: "emp-03",
    notes: "Client pays milestone advances.",
    stages: [100, 100, 100, 100, 90, 70, 65, 35, 0, 0],
  },
  {
    id: "prj-sylhet",
    code: "SYL-COM-004",
    name: "Sylhet Commercial Plaza",
    type: "Commercial",
    status: "active",
    description: "Five-storey shopping plaza with 68 shops, two lifts and a generator room.",
    location: ["Sylhet", "Sylhet", "Sylhet Sadar", "Sylhet City Corporation", "Subidbazar", "Subidbazar Point, Sylhet–Sunamganj Road", 24.9045, 91.8611],
    land: [14, "Decimal", 238 * LAKH, 21.4 * LAKH, 4 * LAKH, "Purchased from a single owner; khatian and DCR verified."],
    budget: [265, 410, 25],
    dates: ["2026-02-01", "2027-12-31"],
    manager: "emp-04",
    notes: "Shop pre-booking money is recorded as partner investment.",
    stages: [100, 100, 85, 22, 0, 0, 0, 0, 0, 0],
  },
  {
    id: "prj-rajshahi",
    code: "RAJ-RES-005",
    name: "Rajshahi Student Housing",
    type: "Residential",
    status: "completed",
    description: "Four-storey student hostel with 96 beds, dining hall and reading room near the university.",
    location: ["Rajshahi", "Rajshahi", "Matihar", "Rajshahi City Corporation", "Kajla", "Kajla Gate, Rajshahi", 24.3636, 88.6358],
    land: [9, "Decimal", 54 * LAKH, 4.86 * LAKH, 1.2 * LAKH, "Company owned."],
    budget: [61, 118, 8],
    dates: ["2025-07-01", "2026-09-30", "2026-10-18"],
    notes: "Handed over to the operator in October.",
    stages: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  },
  {
    id: "prj-khulna",
    code: "KHU-WRH-006",
    name: "Khulna Riverside Warehouse",
    type: "Warehouse",
    status: "on-hold",
    description: "Bonded warehouse of 22,000 sq ft on the Rupsha river with a jetty approach.",
    location: ["Khulna", "Khulna", "Rupsa", "Naihati", "Rupsa Ferry Ghat", "Beside the old ferry ghat, Rupsa", 22.7989, 89.5876],
    land: [1.2, "Acre", 96 * LAKH, 8.64 * LAKH, 9 * LAKH, "Purchased; part of the river-side boundary is under survey."],
    budget: [114, 172, 12],
    dates: ["2026-01-15", "2027-04-30"],
    notes: "Work stopped until the river-side boundary survey is settled.",
    stages: [100, 80, 30, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: "prj-coxsbazar",
    code: "COX-HTL-007",
    name: "Kolatoli Beach Hotel",
    type: "Hotel",
    status: "active",
    description: "Eight-storey, 72-room hotel with a sea-facing restaurant and salt-resistant concrete specification.",
    location: ["Chattogram", "Cox's Bazar", "Cox's Bazar Sadar", "Cox's Bazar Municipality", "Kolatoli", "Kolatoli Road, 200 m from the beach", 21.4157, 91.9836],
    land: [12, "Decimal", 312 * LAKH, 28.08 * LAKH, 6 * LAKH, "Long lease converted to purchase in April 2026."],
    budget: [348, 780, 40],
    dates: ["2026-05-01", "2028-10-31"],
    manager: "emp-05",
    notes: "Two hospitality partners hold 45% between them.",
    stages: [100, 100, 55, 0, 0, 0, 0, 0, 0, 0],
  },
  {
    id: "prj-rangpur",
    code: "RAN-CLD-008",
    name: "Rangpur Cold Storage",
    type: "Industrial",
    status: "active",
    description: "Potato cold storage of 8,000 tons with four chambers and an ammonia plant building.",
    location: ["Rangpur", "Rangpur", "Pirgachha", "Pirgachha", "Itakumari", "Itakumari Bazar Road, Pirgachha", 25.6552, 89.4183],
    land: [2.5, "Acre", 72 * LAKH, 6.48 * LAKH, 8 * LAKH, "Company owned; land class changed to commercial."],
    budget: [87, 140, 12],
    dates: ["2025-12-01", "2027-01-20"],
    manager: "emp-06",
    notes: "Must open before the March potato season.",
    stages: [100, 100, 100, 88, 60, 25, 20, 0, 0, 0],
  },
  {
    id: "prj-barishal",
    code: "BAR-VIL-009",
    name: "Barishal Duplex Villas",
    type: "Residential",
    status: "completed",
    description: "Four duplex villas with a shared boundary wall, pond-side walkway and internal road.",
    location: ["Barishal", "Barishal", "Barishal Sadar", "Barishal City Corporation", "Rupatali", "Rupatali Housing, Block C", 22.6793, 90.3467],
    land: [22, "Decimal", 66 * LAKH, 5.94 * LAKH, 5 * LAKH, "Company owned; two villas sold and registered."],
    budget: [77, 124, 9],
    dates: ["2025-06-15", "2026-08-31", "2026-08-22"],
    notes: "Two of four villas sold at handover.",
    stages: [100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
  },
  {
    id: "prj-mymensingh",
    code: "MYM-COM-010",
    name: "Mymensingh Market Complex",
    type: "Commercial",
    status: "planning",
    description: "Three-storey kitchen market and shop complex planned beside the Brahmaputra embankment road.",
    location: ["Mymensingh", "Mymensingh", "Mymensingh Sadar", "Mymensingh City Corporation", "Kachijhuli", "Kachijhuli Mor, Mymensingh", 24.7636, 90.3957],
    land: [16, "Decimal", 144 * LAKH, 12.96 * LAKH, 3 * LAKH, "Agreement signed; final deed due after the last instalment."],
    budget: [162, 240, 15],
    dates: ["2026-10-15", "2028-06-30"],
    notes: "Construction starts once plan approval is issued.",
    stages: [70, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
];

export const projects: Project[] = projectRows.map((row) => {
  const [division, district, upazila, union, area, address, latitude, longitude] = row.location;
  const [landArea, unit, purchasePrice, registrationCost, developmentCost, ownership] = row.land;
  const [land, construction, additional] = row.budget;
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    type: row.type,
    description: row.description,
    status: row.status,
    archived: false,
    location: { division, district, upazila, union, area, address, latitude, longitude },
    land: { area: landArea, unit, purchasePrice, registrationCost, developmentCost, ownership, documents: [] },
    budget: { land: land * LAKH, construction: construction * LAKH, additional: additional * LAKH },
    investmentNotes: row.notes,
    startDate: row.dates[0],
    expectedEndDate: row.dates[1],
    actualEndDate: row.dates[2],
    managerId: row.manager,
  };
});
