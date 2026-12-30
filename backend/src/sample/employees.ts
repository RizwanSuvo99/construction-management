import type { Designation, Employee, EmploymentStatus } from "./types.js";

type Row = [
  name: string,
  phone: string,
  address: string,
  designation: Designation,
  project: string,
  joined: string,
  wage: number,
  status?: EmploymentStatus,
];

const ROWS: Row[] = [
  ["Mahbubur Rahman", "01711-204518", "Kandirpar, Cumilla", "Project Manager", "prj-cumilla", "2021-03-14", 95000],
  ["Farhana Akter", "01819-660273", "Vatara, Dhaka", "Project Manager", "prj-vatara", "2020-08-02", 110000],
  ["Kamal Uddin", "01715-339041", "Sreepur, Gazipur", "Project Manager", "prj-gazipur", "2019-11-20", 98000],
  ["Syed Rafiqul Islam", "01712-874430", "Zindabazar, Sylhet", "Project Manager", "prj-sylhet", "2022-01-09", 92000],
  ["Tasnim Jahan", "01916-425807", "Kolatoli, Cox's Bazar", "Project Manager", "prj-coxsbazar", "2023-06-18", 90000],
  ["Arifur Rahman", "01717-550926", "Dhap, Rangpur", "Project Manager", "prj-rangpur", "2022-09-05", 85000],
  ["Nazmul Huda", "01814-093752", "Adarsha Sadar, Cumilla", "Site Engineer", "prj-cumilla", "2023-02-12", 58000],
  ["Sadia Islam", "01921-718340", "Badda, Dhaka", "Site Engineer", "prj-vatara", "2022-05-22", 62000],
  ["Rashedul Karim", "01750-286619", "Joydebpur, Gazipur", "Site Engineer", "prj-gazipur", "2021-10-03", 60000],
  ["Tawhidul Alam", "01677-904125", "Ambarkhana, Sylhet", "Site Engineer", "prj-sylhet", "2024-01-15", 52000],
  ["Jahid Hasan", "01839-471286", "Ramu, Cox's Bazar", "Site Engineer", "prj-coxsbazar", "2024-07-01", 50000],
  ["Abdur Razzak", "01724-615097", "Barura, Cumilla", "Supervisor", "prj-cumilla", "2020-12-10", 32000],
  ["Monir Hossain", "01556-320841", "Tongi, Gazipur", "Supervisor", "prj-gazipur", "2019-04-25", 34000],
  ["Billal Mia", "01732-889450", "Dakshin Surma, Sylhet", "Supervisor", "prj-sylhet", "2023-08-19", 28000],
  ["Shahin Alam", "01941-206733", "Pirgachha, Rangpur", "Supervisor", "prj-rangpur", "2022-10-11", 27000],
  ["Abul Kalam", "01816-547902", "Debidwar, Cumilla", "Mason", "prj-cumilla", "2022-03-01", 950],
  ["Rafiq Mia", "01743-130568", "Chandina, Cumilla", "Mason", "prj-cumilla", "2022-03-01", 900],
  ["Sohrab Ali", "01768-452079", "Bhola Sadar, Bhola", "Mason", "prj-vatara", "2021-07-16", 1000],
  ["Jamal Sheikh", "01925-683314", "Kapasia, Gazipur", "Mason", "prj-gazipur", "2020-02-08", 980],
  ["Nur Islam", "01785-917246", "Kaunia, Rangpur", "Mason", "prj-rangpur", "2023-01-21", 850],
  ["Habibur Rahman", "01859-024617", "Muradnagar, Cumilla", "Laborer", "prj-cumilla", "2024-02-04", 650],
  ["Suruj Mia", "01747-368205", "Trishal, Mymensingh", "Laborer", "prj-vatara", "2023-11-13", 700],
  ["Rokeya Begum", "01964-751893", "Sreepur, Gazipur", "Laborer", "prj-gazipur", "2022-06-27", 620],
  ["Alauddin", "01771-840536", "Teknaf, Cox's Bazar", "Laborer", "prj-coxsbazar", "2025-03-09", 680],
  ["Bishwajit Das", "01718-296450", "Laksam, Cumilla", "Electrician", "prj-cumilla", "2021-09-30", 1100],
  ["Liton Sarker", "01835-507128", "Savar, Dhaka", "Electrician", "prj-gazipur", "2020-05-17", 1150],
  ["Humayun Kabir", "01926-413079", "Homna, Cumilla", "Plumber", "prj-cumilla", "2022-11-06", 1050, "on-leave"],
  ["Ruhul Amin", "01757-662984", "Bakerganj, Barishal", "Other Worker", "prj-khulna", "2021-01-24", 18000, "inactive"],
];

const MONTHLY: Designation[] = ["Project Manager", "Site Engineer", "Supervisor", "Other Worker"];

export const employees: Employee[] = ROWS.map(
  ([name, phone, address, designation, projectId, joiningDate, wage, status = "active"], index) => ({
    id: `emp-${String(index + 1).padStart(2, "0")}`,
    code: `NL-${String(index + 1).padStart(4, "0")}`,
    name,
    phone,
    address,
    designation,
    projectId,
    joiningDate,
    wage,
    wageType: MONTHLY.includes(designation) ? "monthly" : "daily",
    status,
  }),
);
