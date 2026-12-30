import type { Supplier } from "./types.js";

type Row = [
  id: string,
  company: string,
  owner: string,
  phone: string,
  email: string,
  address: string,
  business: string,
  contact: string,
  notes?: string,
];

const ROWS: Row[] = [
  ["sup-gomti", "Gomti Steel Corner", "Abdul Mannan", "01711-482936", "sales@gomtisteel.example", "Chawkbazar, Cumilla", "Rod & steel", "Shahidul Islam", "Gives 30 days credit above 10 tons."],
  ["sup-padma", "Padma Iron & Steel House", "Haji Nurul Amin", "01819-337204", "order@padmairon.example", "English Road, Dhaka", "Rod & steel", "Rakib Hasan"],
  ["sup-shitalakshya", "Shitalakshya Cement Agency", "Mizanur Rahman", "01912-605518", "info@shitalakshyacement.example", "Rupganj, Narayanganj", "Cement", "Tanvir Ahmed", "Own covered vans; delivery free within 40 km."],
  ["sup-karnaphuli", "Karnaphuli Building Materials", "Jahangir Alam", "01817-220945", "karnaphuli.bm@mail.example", "Agrabad, Chattogram", "Cement", "Imran Chowdhury"],
  ["sup-madina", "Madina Auto Bricks", "Golam Mostafa", "01715-908812", "madinabricks@mail.example", "Burichang, Cumilla", "Bricks", "Golam Mostafa"],
  ["sup-turag", "Turag Bricks & Block", "Anwar Hossain", "01552-419073", "turagblock@mail.example", "Kaliakair, Gazipur", "Bricks", "Sumon Mia"],
  ["sup-surma", "Surma Sand & Stone Traders", "Foyez Uddin", "01716-553201", "surmastone@mail.example", "Companiganj, Sylhet", "Sand & stone", "Kamrul Islam", "Bholaganj stone; price moves with the river season."],
  ["sup-jamuna", "Jamuna Aggregates", "Rezaul Karim", "01740-886129", "jamuna.agg@mail.example", "Sirajganj Sadar, Sirajganj", "Sand & stone", "Rezaul Karim"],
  ["sup-bidyut", "Bidyut Bitan Electric", "Subrata Saha", "01675-344890", "bidyutbitan@mail.example", "Nawabpur Road, Dhaka", "Electrical", "Pranab Saha"],
  ["sup-jolodhara", "Jolodhara Sanitary Mart", "Kazi Ashraful", "01913-772465", "jolodhara@mail.example", "Hatirpool, Dhaka", "Plumbing & sanitary", "Kazi Ashraful"],
  ["sup-rupsha", "Rupsha Tiles Gallery", "Nasrin Sultana", "01718-190357", "rupshatiles@mail.example", "Sonadanga, Khulna", "Tiles", "Arif Billah"],
  ["sup-rongdhonu", "Rongdhonu Paint House", "Delwar Hossain", "01822-641780", "rongdhonu@mail.example", "Shaheb Bazar, Rajshahi", "Paint", "Delwar Hossain"],
  ["sup-uttara", "Uttara Transport Agency", "Moznu Mia", "01733-058214", "uttaratransport@mail.example", "Tongi, Gazipur", "Transport", "Moznu Mia", "Ten-wheel trucks and 7-ton pickups."],
  ["sup-nirman", "Nirman Jantrapati Rental", "Shafiqul Alam", "01614-927336", "nirmanrental@mail.example", "Mirpur, Dhaka", "Equipment hire", "Rubel Hossain"],
];

export const suppliers: Supplier[] = ROWS.map(
  ([id, company, name, phone, email, address, businessType, contactPerson, notes = ""]) => ({
    id,
    company,
    name,
    phone,
    email,
    address,
    businessType,
    contactPerson,
    notes,
  }),
);
