import type { ActivityAction, DocumentType, ModuleKey } from "./types.js";

type DocumentRow = [title: string, type: DocumentType, project: string, file: string, sizeKb: number, uploaded: string, user: string, notes?: string];

export const documentRows: DocumentRow[] = [
  ["Bagichagaon land deed no. 4471", "Land Deed", "prj-cumilla", "deed-4471-bagichagaon.pdf", 2840, "2025-11-25", "usr-02", "Original held in the Cumilla office safe."],
  ["Mutation khatian, Bagichagaon", "Ownership Document", "prj-cumilla", "mutation-khatian-cumilla.pdf", 960, "2025-12-02", "usr-02"],
  ["Structural drawing set, revision 3", "Project Drawing", "prj-cumilla", "cumilla-structural-r3.pdf", 7420, "2025-12-18", "usr-02"],
  ["City corporation building approval", "Government Approval", "prj-cumilla", "ccc-approval-2025.pdf", 1130, "2025-12-22", "usr-04"],
  ["Joint venture agreement, Vatara", "Construction Agreement", "prj-vatara", "jv-agreement-vatara.pdf", 3310, "2025-09-12", "usr-01", "60:40 sharing schedule in annex B."],
  ["Plan approval, Vatara Plot 27", "Government Approval", "prj-vatara", "plan-approval-plot27.pdf", 1480, "2025-12-20", "usr-03"],
  ["Basement and pile drawing", "Project Drawing", "prj-vatara", "vatara-basement-pile.pdf", 8860, "2026-01-08", "usr-03"],
  ["Loan sanction letter", "Other Document", "prj-vatara", "loan-sanction-letter.pdf", 720, "2026-03-30", "usr-04"],
  ["Amalgamated deeds, Mulaid", "Land Deed", "prj-gazipur", "mulaid-deeds-amalgamated.pdf", 5120, "2025-09-10", "usr-04"],
  ["Steel structure supply contract", "Construction Agreement", "prj-gazipur", "steel-structure-contract.pdf", 1960, "2026-03-22", "usr-01"],
  ["Environmental clearance, factory shed", "Government Approval", "prj-gazipur", "doe-clearance-gazipur.pdf", 880, "2025-10-28", "usr-04"],
  ["Subidbazar land deed", "Land Deed", "prj-sylhet", "subidbazar-deed.pdf", 2210, "2026-02-20", "usr-04"],
  ["Plaza architectural drawing", "Project Drawing", "prj-sylhet", "sylhet-plaza-arch.pdf", 9240, "2026-03-15", "usr-01"],
  ["Hostel handover certificate", "Other Document", "prj-rajshahi", "handover-certificate.pdf", 540, "2026-10-18", "usr-01"],
  ["Kajla ownership papers", "Ownership Document", "prj-rajshahi", "kajla-ownership.pdf", 1650, "2025-07-24", "usr-04"],
  ["River-side boundary survey, draft", "Other Document", "prj-khulna", "boundary-survey-draft.pdf", 1290, "2026-07-12", "usr-01", "Disputed strip marked in red on sheet 2."],
  ["Kolatoli purchase deed", "Land Deed", "prj-coxsbazar", "kolatoli-deed.pdf", 2470, "2026-05-22", "usr-02"],
  ["Coastal environmental clearance", "Government Approval", "prj-coxsbazar", "coastal-clearance.pdf", 1010, "2026-07-30", "usr-02"],
  ["Hotel concept elevations", "Project Drawing", "prj-coxsbazar", "hotel-elevations.pdf", 6680, "2026-06-12", "usr-02"],
  ["Ammonia plant agreement", "Construction Agreement", "prj-rangpur", "ammonia-plant-agreement.pdf", 1540, "2026-09-05", "usr-01"],
  ["Itakumari land deed", "Land Deed", "prj-rangpur", "itakumari-deed.pdf", 1980, "2025-12-22", "usr-04"],
  ["Villa sale deeds, units 1 and 3", "Ownership Document", "prj-barishal", "villa-sale-deeds.pdf", 3020, "2026-09-02", "usr-04"],
  ["Payment receipt, land instalment 1", "Payment Receipt", "prj-mymensingh", "receipt-instalment-1.pdf", 310, "2026-10-28", "usr-04"],
  ["Soil test report", "Other Document", "prj-mymensingh", "soil-test-kachijhuli.pdf", 2130, "2026-12-01", "usr-03"],
];

/** Stage order is 1-based, matching the construction sequence. */
type ProgressRow = [project: string, stage: number, percent: number, date: string, notes: string, user: string];

export const progressRows: ProgressRow[] = [
  ["prj-cumilla", 3, 100, "2026-02-08", "Foundation and grade beam complete. Cube test at 28 days passed.", "usr-02"],
  ["prj-cumilla", 4, 45, "2026-06-18", "Third-floor slab cast; curing for 21 days.", "usr-05"],
  ["prj-cumilla", 4, 70, "2026-10-05", "Fifth-floor slab cast. Rain cost six working days.", "usr-05"],
  ["prj-cumilla", 5, 45, "2026-12-14", "Partition walls finished on floors 1 to 3.", "usr-05"],
  ["prj-cumilla", 4, 82, "2026-12-23", "Sixth-floor column casting finished. Slab shuttering starts next week.", "usr-02"],
  ["prj-vatara", 3, 100, "2026-10-12", "Both basements watertight; mat foundation signed off by the consultant.", "usr-03"],
  ["prj-vatara", 4, 24, "2026-11-22", "Ground-floor slab cast in two pours.", "usr-03"],
  ["prj-vatara", 4, 38, "2026-12-20", "First-floor columns up; beam rod binding under way.", "usr-03"],
  ["prj-gazipur", 4, 100, "2026-07-28", "Steel frame erected and bolts torque-checked.", "usr-06"],
  ["prj-gazipur", 6, 70, "2026-12-10", "Distribution boards mounted. Cable pulling left in bays 7 to 10.", "usr-06"],
  ["prj-gazipur", 8, 35, "2026-12-21", "Floor hardener applied in half of the shed.", "usr-06"],
  ["prj-sylhet", 3, 85, "2026-12-02", "Raft cast. Lift pit waterproofing remains.", "usr-01"],
  ["prj-sylhet", 4, 22, "2026-12-19", "Ground-floor columns cast on the front grid.", "usr-01"],
  ["prj-rajshahi", 10, 100, "2026-10-18", "Handover certificate signed with the operator.", "usr-01"],
  ["prj-khulna", 3, 30, "2026-05-30", "Pile caps cast on the road side. Work stopped for the boundary survey.", "usr-01"],
  ["prj-coxsbazar", 3, 55, "2026-12-15", "62 of 110 piles complete; integrity tests satisfactory.", "usr-02"],
  ["prj-rangpur", 4, 88, "2026-12-08", "Chamber 4 roof beam cast.", "usr-01"],
  ["prj-rangpur", 5, 60, "2026-12-22", "Double wall finished for chambers 1 and 2.", "usr-01"],
  ["prj-barishal", 10, 100, "2026-08-22", "All four villas handed over; snag list closed.", "usr-01"],
  ["prj-mymensingh", 1, 70, "2026-12-01", "Second instalment paid. Final deed pending.", "usr-03"],
];

type ActivityRow = [user: string, action: ActivityAction, module: ModuleKey, record: string, project: string | null, at: string, description: string];

export const activityRows: ActivityRow[] = [
  ["usr-04", "created", "expenses", "Trailer haulage from Dhaka", "prj-coxsbazar", "2026-12-22T16:48:00", "Added a transport bill for nine trailer trips"],
  ["usr-02", "updated", "projects", "Structural Work", "prj-cumilla", "2026-12-23T15:20:00", "Moved structural work from 70% to 82%"],
  ["usr-01", "updated", "projects", "Brickwork", "prj-rangpur", "2026-12-22T12:05:00", "Moved brickwork to 60% after chamber 2 was closed"],
  ["usr-06", "updated", "projects", "Finishing", "prj-gazipur", "2026-12-21T17:32:00", "Moved finishing to 35%"],
  ["usr-03", "updated", "projects", "Structural Work", "prj-vatara", "2026-12-20T18:10:00", "Moved structural work to 38%"],
  ["usr-04", "created", "expenses", "Motor control panel and cable", "prj-rangpur", "2026-12-18T11:25:00", "Added an electrical bill, 35% paid in advance"],
  ["usr-04", "created", "expenses", "Cement purchase, first floor", "prj-sylhet", "2026-12-16T10:40:00", "Added a bill for 900 bags of cement"],
  ["usr-05", "recorded", "materials", "First-class brick", "prj-cumilla", "2026-12-15T17:55:00", "Recorded brick use on the third floor"],
  ["usr-04", "created", "expenses", "Brickwork contract, floors 1 to 3", "prj-cumilla", "2026-12-14T13:15:00", "Added a mason contract bill"],
  ["usr-04", "created", "expenses", "Boom lift and scaffolding hire", "prj-gazipur", "2026-12-12T09:50:00", "Added an equipment hire bill for 30 days"],
  ["usr-04", "created", "finance", "Flat booking advances", "prj-vatara", "2026-12-11T14:22:00", "Recorded an investment for construction"],
  ["usr-01", "updated", "settings", "Notification preferences", null, "2026-12-10T10:12:00", "Changed the budget alert threshold to 85%"],
  ["usr-04", "created", "expenses", "Cement purchase, floors 1 and 2", "prj-vatara", "2026-12-09T12:35:00", "Added a bill for 1,600 bags of cement"],
  ["usr-02", "created", "expenses", "Epoxy-coated rod, raft", "prj-coxsbazar", "2026-12-07T15:44:00", "Added a rod bill for 24 tons"],
  ["usr-04", "created", "finance", "Flat booking advances", "prj-cumilla", "2026-12-03T11:08:00", "Recorded an investment for construction"],
  ["usr-03", "uploaded", "documents", "Soil test report", "prj-mymensingh", "2026-12-01T16:27:00", "Uploaded the Kachijhuli soil test"],
  ["usr-04", "paid", "finance", "Mason wages, November", "prj-cumilla", "2026-11-30T18:00:00", "Paid November wages in cash"],
  ["usr-01", "updated", "users", "Zahirul Haque", null, "2026-11-28T10:30:00", "Deactivated the user account"],
  ["usr-01", "updated", "projects", "Rajshahi Student Housing", "prj-rajshahi", "2026-10-18T17:15:00", "Marked the project as completed"],
  ["usr-01", "created", "projects", "Mymensingh Market Complex", "prj-mymensingh", "2026-10-15T09:20:00", "Created the project"],
  ["usr-01", "updated", "projects", "Khulna Riverside Warehouse", "prj-khulna", "2026-06-02T12:40:00", "Put the project on hold"],
];

/** Counting corrections made after physical stock checks. */
export const adjustmentRows: [project: string, material: string, quantity: number, date: string, note: string][] = [
  ["prj-cumilla", "mat-cement", -14, "2026-10-30", "Bags hardened by damp in the site store"],
  ["prj-vatara", "mat-cement", -22, "2026-09-26", "Water-damaged bags written off"],
  ["prj-gazipur", "mat-bricks", -650, "2026-08-02", "Broken during unloading"],
  ["prj-rangpur", "mat-bricks", 400, "2026-10-12", "Recount found uncounted stack"],
];
